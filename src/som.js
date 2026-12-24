// Efeitos em sons/ (gravações CC0, montadas por ferramentas/sons.py), narrador e dublagem em vozes/.
// Mistura: cada grupo tem o próprio compressor, para uma explosão não abaixar a música junto.
//   efeitos: compressor (segura os picos) -> menos médios -> volume      música: compressor por faixa -> abaixa nas falas -> menos graves -> volume
//   no fim, um limitador só para os picos somados não estourarem. MIX é o equilíbrio entre os grupos, antes dos volumes das Opções
const MIX = { geral: 0.6, efeitos: 0.62, vozes: 1.1, musica: 2.3 };
let ctx, saida, efeitos, chegaEf, vozesG, musicaG, falaG; export const som = { mudo: false, vol: { geral: 0.7, efeitos: 1, vozes: 1, musica: 0.7 } };
export function ligarSom() {
  if (ctx) { ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)(); for (const id in dub) decodificar(dub[id]);
    saida = ctx.createGain(); efeitos = ctx.createGain(); vozesG = ctx.createGain(); musicaG = ctx.createGain(); falaG = ctx.createGain(); chegaEf = compressor(-18, 12, 3, 0.008, 0.2);
    ligar(chegaEf, filtro('peaking', 900, -4, 0.6), efeitos, saida); ligar(falaG, filtro('lowshelf', 130, -3), musicaG, saida); vozesG.connect(saida); ajustar(); ligar(saida, compressor(-6, 6, 14, 0.002, 0.15), ctx.destination); decodificarSons();
  } catch { ctx = null; }
}
function compressor(limiar, joelho, razao, ataque, solta) { const c = ctx.createDynamicsCompressor(); c.threshold.value = limiar; c.knee.value = joelho; c.ratio.value = razao; c.attack.value = ataque; c.release.value = solta; return c; }
function filtro(tipo, freq, ganho, q = 1) { const f = ctx.createBiquadFilter(); f.type = tipo; f.frequency.value = freq; f.gain.value = ganho; f.Q.value = q; return f; }
function ligar(...nos) { nos.reduce((a, b) => (a.connect(b), b)); }
/** a música abaixa enquanto alguém fala; seg = 0 devolve o volume */
function abrirEspaco(seg, espera = 0) { const g = falaG.gain, t = ctx.currentTime; g.cancelScheduledValues(t); if (seg) g.setTargetAtTime(0.7, t + espera, 0.08); g.setTargetAtTime(1, t + espera + seg, 0.3); }
// narrador: os arquivos são baixados antes e tocados quando o lutador é escolhido
const vozes = {}; let falando;
export function carregarVoz(u) { if (u && !vozes[u]) vozes[u] = fetch(u).then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); }).catch(() => null); }
export async function falar(u) {
  if (!ctx || !u || som.mudo) return; carregarVoz(u); let b = await vozes[u]; if (!b) return;
  if (b instanceof ArrayBuffer) { try { b = await ctx.decodeAudioData(b.slice(0)); } catch { return; } vozes[u] = Promise.resolve(b); }
  try { falando?.stop(); } catch { /* já parou */ } const s = falando = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = 1.9; s.buffer = b; s.connect(g); g.connect(vozesG); s.start(); abrirEspaco(b.duration);
}
/* ---- dublagem: vozes/<pasta>/<pasta>_<evento>[_n].<qualquer formato de áudio> ---- */
const dub = {}; // pasta -> { regras, eventos: { evento: [url] }, buffers, som tocando }
export async function carregarDublagem(id, falas) {
  const d = dub[id] = { regras: {}, eventos: {}, buf: {}, ultima: {}, atual: null, prio: -1, vez: {} }; for (const f of falas) d.regras[f.evento] ||= f;
  try { // o servidor do jogo lista a pasta; o que não existe simplesmente não toca
    const r = await fetch(`vozes/${id}/`); if (!r.ok) return; const base = new URL(`vozes/${id}/`, location.href), doc = new DOMParser().parseFromString(await r.text(), 'text/html');
    for (const x of doc.querySelectorAll('a[href]')) {
      const u = new URL(x.getAttribute('href'), base), n = decodeURIComponent(u.pathname.split('/').pop()).toLowerCase().trim(), m = n.match(/^(.+?)(?:_\d+)?\.(mp3|wav|ogg|oga|opus|m4a|aac|flac|webm|mp4)$/); if (!m || !m[1].startsWith(id + '_')) continue;
      const ev = m[1].slice(id.length + 1); if (d.regras[ev]) (d.eventos[ev] ||= []).push(u.href); else console.warn('Áudio com nome desconhecido:', n);
    }
  } catch { /* sem servidor com lista de pastas: fica sem dublagem */ }
  await Promise.all(Object.values(d.eventos).flat().map(async (u) => { try { d.buf[u] = await (await fetch(u)).arrayBuffer(); } catch { /* ignora */ } }));
  if (ctx) decodificar(d);
}
async function decodificar(d) { for (const u in d.buf) if (d.buf[u] instanceof ArrayBuffer) { const cru = d.buf[u]; d.buf[u] = null; try { d.buf[u] = await ctx.decodeAudioData(cru); } catch { console.warn('Não consegui abrir o áudio', u); } } }
const opcoes = (id, ev) => (dub[id]?.eventos[ev] || []).filter((u) => dub[id].buf[u]?.duration);
export const duracaoFala = (id, ev) => Math.max(0, ...opcoes(id, ev).map((u) => dub[id].buf[u].duration));
// falas que continuam a anterior: esperam ela acabar, em vez de cortar
const EMENDA = { raio_fogo: 'raio_carga', habilidade_acerto: 'habilidade' };
/** segundos que faltam para acabar a fala que este lutador está dizendo */
export const restaFala = (id) => (dub[id]?.atual && ctx ? Math.max(0, dub[id].fim - ctx.currentTime) : 0);
/** toca a fala, se houver gravação e se for a hora dela; devolve true se tocou */
export function dizer(id, ev) {
  const d = dub[id], r = d?.regras[ev]; if (!r || !ctx || ctx.state !== 'running' || som.mudo) return false; const L = opcoes(id, ev), t = ctx.currentTime; if (!L.length) return false;
  if (d.atual && r.prio <= d.prio && !(r.prio === d.prio && r.prio >= 3)) return false; if (t - (d.ultima[ev] ?? -99) < r.espera || Math.random() > r.chance) return false;
  // "Galick..." e "GUN!" são uma frase só: o segundo espera o primeiro acabar, se faltar pouco
  const resta = d.atual && EMENDA[ev] === d.evento ? d.fim - t : 0, emenda = resta > 0 && resta < 0.7 ? resta : 0;
  if (!emenda) { try { d.atual?.stop(); } catch { /* já parou */ } } d.ultima[ev] = t; d.vez[ev] = ((d.vez[ev] ?? Math.floor(Math.random() * L.length)) + 1) % L.length;
  const s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = ev === 'ultimate' ? 3 : 1.9; s.buffer = d.buf[L[d.vez[ev]]]; s.connect(g); g.connect(vozesG); s.start(t + emenda); abrirEspaco(s.buffer.duration, emenda); d.evento = ev; d.fim = t + emenda + s.buffer.duration; d.atual = s; d.prio = r.prio; s.onended = () => { if (d.atual === s) { d.atual = null; d.prio = -1; } }; return true;
}
export function calar() { for (const id in dub) { try { dub[id].atual?.stop(); } catch { /* já parou */ } } if (ctx) abrirEspaco(0); }
function ajustar() { const v = som.vol; saida.gain.value = som.mudo ? 0 : MIX.geral * v.geral; efeitos.gain.value = v.efeitos * MIX.efeitos; vozesG.gain.value = v.vozes * MIX.vozes; musicaG.gain.value = v.musica * MIX.musica; }
/* ---- música: uma por vez, em repetição ---- */
/** os arquivos de áudio da pasta musicas/, para escolher antes da luta (o servidor do jogo lista a pasta) */
export async function listarMusicas() {
  try {
    const r = await fetch('musicas/'); if (!r.ok) return []; const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
    return [...doc.querySelectorAll('a[href]')].map((x) => decodeURIComponent(x.getAttribute('href'))).filter((n) => /^[^/?]+\.(mp3|ogg|oga|opus|wav|m4a|aac|flac)$/i.test(n)).map((n) => 'musicas/' + n).sort();
  } catch { return []; }
}
let faixa = null; const FAIXAS = {};
/** toca a música do arquivo u no nível dado (0 a 1); null desliga. Pode ser chamada a cada quadro. segue = se estava parada, continuar de onde parou em vez de começar do início.
 *  inicio = segundo em que ela começa; volta = recomeçar agora; unica = não repete, e devolve true quando acabou */
export function musica(u, nivel = 1, segue = false, { inicio = 0, volta = false, unica = false } = {}) {
  if (!ctx) return; const t = ctx.currentTime;
  if (faixa && faixa.u !== u) { const f = faixa; faixa = null; f.nivel = 0; f.g.gain.setTargetAtTime(0, t, 0.25); setTimeout(() => { if (faixa !== f) f.el.pause(); }, 1200); }
  if (!u) return;
  if (!faixa) {
    if (!FAIXAS[u]) { const el = new Audio(u), g = ctx.createGain(); el.loop = true; g.gain.value = 0; ligar(ctx.createMediaElementSource(el), compressor(-34, 10, 3, 0.02, 0.4), g, falaG); FAIXAS[u] = { u, el, g, nivel: 0 }; }
    faixa = FAIXAS[u]; faixa.el.loop = !unica; if (!segue) volta = true;
  }
  if (volta) faixa.el.currentTime = inicio; else if (unica && faixa.el.ended) return true;
  if (faixa.el.paused && !document.hidden) faixa.el.play().catch(() => {});
  if (nivel !== faixa.nivel) { faixa.nivel = nivel; faixa.g.gain.setTargetAtTime(nivel, t, 0.35); }
}
/** adianta a música que está tocando até o segundo s, se ela ainda não chegou lá */
export function adiantar(s) { if (faixa && faixa.el.currentTime < s) faixa.el.currentTime = s; }
document.addEventListener('visibilitychange', () => { if (document.hidden) faixa?.el.pause(); });
/** muda um volume: geral, efeitos, vozes ou musica, de 0 a 1 */
export function volume(qual, v) { som.vol[qual] = v; if (ctx) ajustar(); }
/** baixa os efeitos por uns segundos, para a voz do narrador passar por cima */
export function abafar(seg) { if (!ctx) return; const g = efeitos.gain, t = ctx.currentTime, v = som.vol.efeitos * MIX.efeitos; g.cancelScheduledValues(t); g.setValueAtTime(v * 0.25, t); g.setValueAtTime(v * 0.25, t + seg); g.linearRampToValueAtTime(v, t + seg + 0.6); }
export function mudo(v) { som.mudo = v; if (ctx) ajustar(); }
/* ---- efeitos ---- */
// quantas versões cada som tem: sons/<nome>_1.ogg, _2.ogg... Uma é sorteada a cada vez, sem repetir a última
const SONS = { punho: 20, punho_forte: 11, chute: 4, vento: 5, defesa: 3, dash: 3, sumir: 3, falhou: 1, pronto: 1, carga: 1, raio: 2, tremor: 3, explosao: 4, sopro: 1, gelo: 3, contra: 3, clique: 1, eletrico: 3, fogo: 3, fogao: 1, fera: 2, asa: 2, trovao: 3, menu: 1, volta: 1, gongo: 1, flash_maos: 1, flash_raio: 1, tempestade_faiscas: 1, tempestade_rugido: 1, tempestade_estalo: 1, tempestade_explosao: 1, olhos_tiro: 3, olhos_abre: 1, olhos_maxabre: 1, pouso: 1, pouso_forte: 1, astro_racha: 1, astro_estouro: 1, blast: 3, blast_rapido: 3, blast_forte: 1, katana: 1, esp_vento: 5, esp_corte: 5, esp_forte: 2, esp_aco: 5, esp_saca: 1, barreira: 2, barreira_forte: 1, decola: 1, decola_forte: 1, escolhe: 1, relampago: 3, relampago_forte: 1 }; // flash_*: Final Flash do Marcão; tempestade_*: especial do Boris; olhos_*: laser do Dedos, do mais fraco ao mais forte e grave: tiro, laser, raio, max
// sons contínuos: tocam enquanto tocar() for chamado de novo dentro desse tempo (s)
const LACOS = { voo: 0.16, ki: 0.42, olhos_laser: 0.24, olhos_raio: 0.24, olhos_max: 0.32 };
const arq = {}, vivo = {}, ultimo = {}, quando = {};
for (const n of [...Object.keys(SONS).flatMap((k) => Array.from({ length: SONS[k] }, (_, i) => `${k}_${i + 1}`)), ...Object.keys(LACOS).map((k) => k + '_laco')]) arq[n] = fetch(new URL(`../sons/${n}.ogg`, import.meta.url)).then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); }).catch(() => { console.warn('Sem o som', n); return null; });
async function decodificarSons() { for (const n in arq) arq[n].then?.(async (b) => { try { arq[n] = b && await ctx.decodeAudioData(b); } catch { console.warn('Não consegui abrir o som', n); arq[n] = null; } }); }
function fonte(b, v, ritmo, laco) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = !!laco; s.playbackRate.value = ritmo; g.gain.value = v; s.connect(g); g.connect(chegaEf); return { s, g }; }
const DE_MENU = { menu: 1, escolhe: 1, volta: 1 };
export function tocar(n) {
  // o navegador só libera som depois do primeiro clique ou tecla: o som desse primeiro aperto espera a liberação
  if (ctx?.state === 'suspended' && DE_MENU[n] && !som.mudo) { if (navigator.userActivation?.isActive) { const t0 = performance.now(); ctx.resume().then(() => { if (ctx.state === 'running' && performance.now() - t0 < 300) tocar(n); }); } return; }
  if (!ctx || som.mudo || ctx.state !== 'running') return; const t = ctx.currentTime;
  if (LACOS[n]) {
    const b = arq[n + '_laco'], fim = t + LACOS[n]; if (!b?.duration) return; let l = vivo[n];
    if (!l || t > l.fim + 0.1) { l = vivo[n] = fonte(b, 0, 1, true); l.s.start(t, Math.random() * b.duration); l.g.gain.setValueAtTime(0.0001, t); }
    const g = l.g.gain; g.cancelScheduledValues(t); g.setTargetAtTime(1, t, 0.03); g.setTargetAtTime(0, fim, 0.05); l.s.stop(fim + 0.35); l.fim = fim; return;
  }
  if (!SONS[n] || t - (quando[n] ?? -9) < 0.04) return; if (n === 'menu' && t - Math.max(quando.volta ?? -9, quando.escolhe ?? -9) < 0.1) return; quando[n] = t; // dois iguais no mesmo instante só somam volume
  let i = Math.floor(Math.random() * SONS[n]); if (SONS[n] > 1 && i === ultimo[n]) i = (i + 1) % SONS[n]; ultimo[n] = i;
  const b = arq[`${n}_${i + 1}`]; if (b?.duration) fonte(b, 1, n === 'menu' || n === 'escolhe' || n === 'volta' || n === 'gongo' || /^(flash|tempestade|astro)_/.test(n) ? 1 : 0.95 + Math.random() * 0.1).s.start(t);
}
