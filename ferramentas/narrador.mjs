// Gera as falas do narrador em vozes/narrador/ (Kokoro pm_alex + efeito grave). Uso: node narrador.mjs [evento...]
// Usa o kokoro-js de ~/Downloads/animated-shorts-skill e o fonetizador de ~/projetos/passado-secreto.
import { pathToFileURL } from 'node:url'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { ROTEIRO } from '../src/falas.js';
const so = process.argv.slice(2), L = ROTEIRO.narrador.falas.filter((f) => (so.length ? so.includes(f.evento) : !fs.existsSync(new URL(`../vozes/narrador/${f.arquivo}.mp3`, import.meta.url)))); // sem nomes de evento, só faz o que falta: a voz do narrador é a do Boris (cortar_narrador.py)
const { KokoroTTS } = await import(pathToFileURL(os.homedir() + '/Downloads/animated-shorts-skill/node_modules/kokoro-js/dist/kokoro.js').href), PT = os.homedir() + '/projetos/passado-secreto/', d = fs.mkdtempSync(path.join(os.tmpdir(), 'narrador-'));
fs.writeFileSync(d + '/in.json', JSON.stringify(L.map((f) => f.texto))); execFileSync(PT + '.ptvenv/bin/python', ['-I', PT + 'ph.py', d + '/in.json', d + '/out.json'], { stdio: 'inherit' }); const ph = JSON.parse(fs.readFileSync(d + '/out.json'));
L.forEach((f, i) => { if (f.texto === 'Lutem!') ph[i] = 'lˈuteɪ̃ɲ!'; }); // o fonetizador lê "Lutang"
L.forEach((f, i) => { ph[i] = ph[i].replace(/^boɾˈi/, 'bˈɔɾi'); }); // Bóris, com o acento no começo
L.forEach((f, i) => { ph[i] = ph[i].replace(/^\S+/, (x) => (/^Round /.test(f.texto) ? 'ɹˈaʊnd' : x)); }); // em inglês
L.forEach((f, i) => { if (f.evento === 'ultimate') ph[i] = 'ˈʌltɪmət!'; }); // em inglês
const t = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' }), dest = new URL('../vozes/narrador/', import.meta.url).pathname;
for (let i = 0; i < L.length; i++) {
  const grita = /^ult/.test(L[i].evento), alto = L[i].evento === 'ultimate'; // o ULTIMATE é a fala mais alta do jogo
  const { input_ids } = t.tokenizer(ph[i], { truncation: true }), wav = `${d}/${i}.wav`, curto = `${d}/c${i}.wav`, sai = dest + L[i].arquivo + '.mp3'; await (await t.generate_from_ids(input_ids, { voice: 'pm_alex', speed: alto ? 0.62 : 0.78 })).save(wav);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse', curto]);
  const fala = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', curto]) / 0.9, fim = fala + 0.9;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', curto, '-filter_complex', `[0:a]apad=pad_dur=1.6,asplit=3[a][b][c];[a]rubberband=pitch=0.72:tempo=0.9:formant=shifted[a1];[b]rubberband=pitch=0.54:tempo=0.9:formant=shifted,volume=0.6[b1];[c]rubberband=pitch=0.735:tempo=0.9:formant=shifted,adelay=18,volume=0.35[c1];[a1][b1][c1]amix=3:normalize=0,acompressor=threshold=-20dB:ratio=5:attack=4:makeup=3,asoftclip=type=tanh,bass=g=5:f=110,treble=g=4:f=3500,aecho=0.8:0.6:55|97|163|241|377:0.3|0.24|0.18|0.12|0.08,${grita ? `acompressor=threshold=-24dB:ratio=8:attack=2:release=80:makeup=4,volume=${alto ? 9 : 6}dB,alimiter=limit=0.89:level=false` : 'loudnorm=I=-13:TP=-1.5'},atrim=0:${fim},afade=t=out:st=${fala + 0.25}:d=0.65`, '-ar', '44100', '-ac', '1', '-b:a', '96k', sai]);
  console.log(L[i].arquivo, L[i].texto, ph[i], 'fala', fala.toFixed(2), 'total', fim.toFixed(2));
}
fs.rmSync(d, { recursive: true, force: true });
