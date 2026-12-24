// Gera dublagem/dados.js (as falas da página de gravação) a partir de src/falas.js, sem o narrador e sem as falas que já têm gravação em vozes/ (use --todas para incluir tudo). Uso: node ferramentas/dublagem.mjs
import { ROTEIRO } from '../src/falas.js'; import fs from 'node:fs';
const tem = (id, a) => !process.argv.includes('--todas') && fs.readdirSync(new URL(`../vozes/${id}/`, import.meta.url)).some((x) => x.replace(/\.[^.]+$/, '') === a);
const d = Object.entries(ROTEIRO).filter(([id]) => id !== 'narrador').map(([id, p]) => ({ id, nome: p.nome, jeito: p.jeito, falas: p.falas.filter((f) => !tem(id, f.arquivo)).map(({ arquivo, evento, base, quando, texto, como }) => ({ arquivo, evento, pose: base, quando, texto, como })) })).filter((p) => p.falas.length);
fs.writeFileSync(new URL('../dublagem/dados.js', import.meta.url), '// Gerado por ferramentas/dublagem.mjs a partir de src/falas.js\nconst ROTEIRO = ' + JSON.stringify(d, null, 1) + ';\n');
