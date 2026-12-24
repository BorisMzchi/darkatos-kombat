import * as THREE from 'three';
import { aquecer } from './cenario.js';
import { PERSONAGENS } from './personagens.js';
import { Corpo, reflexo } from './modelo.js';
import { Arena } from './arena.js';
import { Efeitos } from './efeitos.js';
import { Lutador, REGRAS } from './lutador.js';
import { IA, NIVEIS } from './ia.js';
import { Torre } from './torre.js';
import { Entrada, ESQUEMAS, TECLAS, TECLAS_J1, TECLAS_J2, controles } from './entrada.js';
import { Especial } from './especial.js';
import { FOGO, novaBola, labareda } from './fogo.js';
import { novoTiro, vestirTiro, novoLaser, luzes } from './energia.js';
import { Pos } from './pos.js';
import { limparFinal } from './finais.js';
import { Vitrine } from './vitrine.js';
import { ligarSom, tocar, mudo, som, falar, carregarVoz, carregarDublagem, dizer, calar, duracaoFala, volume, musica, listarMusicas, adiantar } from './som.js';
import { prepararMusica, tocarMusica } from './temas.js';
import { ROTEIRO, falaPara, quemComeca } from './falas.js';

import { ESTILOS } from './golpes.js';
const $ = (s, r = document) => r.querySelector(s), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const PASSO = 1 / 60, calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;

const render = new THREE.WebGLRenderer({ canvas: $('#tela'), antialias: true, powerPreference: 'high-performance' });
render.shadowMap.enabled = true; render.shadowMap.type = THREE.PCFSoftShadowMap;
const cena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 1, 0.1, 1500), cam2 = cam.clone();
let escala = Math.min(devicePixelRatio, 1.75); const imagem = new Pos(render, calmo); // imagem em HDR com clarão de lente
function medir() { render.setPixelRatio(escala); render.setSize(innerWidth, innerHeight, false); imagem.medir(); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); const alt = innerHeight * escala * 0.9; fx.brilho.m.material.uniforms.alt.value = alt; fx.poeira.m.material.uniforms.alt.value = alt; }

const arena = new Arena(cena), cenario = cena.children.filter((o) => !o.isLight && o !== arena.sol.target), hemi = cena.children.find((o) => o.isHemisphereLight), contra = new THREE.PointLight('#fff', 0, 12); cena.add(contra);
cena.environment = reflexo(render); cena.onBeforeRender = () => { cena.environmentIntensity = hemi.intensity * 0.32; }; // o reflexo escurece junto com a luz do ambiente
const fx = new Efeitos(cena), entrada = new Entrada(), entrada2 = new Entrada({}, -1), entradas = [entrada, entrada2]; fx.camera = cam; // a segunda só vale com dois jogadores
addEventListener('resize', medir); medir();

/* ---------- estado do jogo ---------- */
const jogo = window.jogo = {
  cena, arena, fx, fase: 'menu', t: 0, tFase: 0, l: [null, null], ia: [null, null], projeteis: [], gelo: 0, lento: 1, pausado: false, choque: null, demo: new URLSearchParams(location.search).has('demo'),
  congelar(s) { this.gelo = Math.max(this.gelo, s); },
  // um combo da lista terminou: mostra o nome (os comandos ficam só na pausa e no menu)
  combo(quem, cmd, nome) { if (!nome) return; this.aviso(quem, nome.toUpperCase() + '!'); quem.ki = Math.min(REGRAS.ki, quem.ki + 3); },
  aviso(quem, txt) { const e = $('#golpe'); e.textContent = txt; e.style.color = quem === this.l[0] ? '#fff' : '#ffc4b8'; e.className = quem === this.l[0] ? 'j1' : 'j2'; reanimar(e); },
  projetil(de, pos, vel, bola = 0) {
    const fogo = !!de.pod.fogo; const laser = !!de.pod.olhos && !bola; let m = (fogo ? this.livresF : laser ? this.livresL : this.livres).pop(); if (!m) { if (laser) m = novoLaser(de.corR); else if (fogo) m = novaBola(); else m = novoTiro(); }
    if (fogo) m.scale.setScalar(bola ? 0.3 + bola * 0.5 : 0.24); m.position.copy(pos); if (!fogo) m.lookAt(pos.clone().add(vel)); cena.add(m); const cor = fogo ? FOGO.cor : de.corR; if (!fogo && !laser) vestirTiro(m, cor, bola ? 0.3 + bola * 0.35 : 0.16, bola ? 3.4 + bola * 2 : 2.4); this.projeteis.push({ de, m, vel, bola, t: 0, fogo, laser, cor }); fx.brilho.solta(pos, V(), fx.cor(cor), 1.2, 0.1);
  },
  // a fala feita para este rival, se já foi gravada; senão a comum, desde que não cite outro lutador
  evento(l, ev) { const id = l.cfg.id, r = l.alvo?.cfg.id, f = falaPara(id, ev, r); if (f?.base && duracaoFala(id, f.evento)) return f.evento; const c = ROTEIRO[id]?.falas.find((x) => x.evento === ev); return c?.rival && c.rival !== r ? null : ev; },
  fala(l, ev) { if (!ev || this.fase === 'menu') return false; const e = ev === 'provocacao' && Math.random() < 0.4 ? ev : this.evento(l, ev); return !!e && dizer(l.cfg.id, e); },
  iniciarCena(a, v) { limparProjeteis(); this.cine = new Especial(this, a, v, clarao); document.body.classList.add('cine'); },
  /* rounds: vit = rounds vencidos por cada um; alvo = quantos fecham a luta; tempo = segundos que faltam (null = sem limite) */
  vit: [0, 0], alvo: 1, round: 1, tempo: null, limite: null, acabou: false, empate: false,
  /** true se vencer este round acaba a luta para l: só aí o especial vira ultimate */
  decide(l) { return !this.treino && this.vit[this.l.indexOf(l)] + 1 >= this.alvo; },
  ganhou(l) { this.vencedor = l; this.acabou = this.decide(l); this.vit[this.l.indexOf(l)]++; },
  // acabou o tempo: ganha quem tem mais vida; com vidas iguais ninguém pontua e o round se repete
  esgotou() {
    const [a, b] = this.l, d = Math.round(a.vida) - Math.round(b.vida); limparProjeteis(); this.fase = 'ko'; this.tFase = 0; this.lento = 1; this.acabou = false; this.empate = d === 0; this.vencedor = a;
    for (const l of this.l) { l.pararRaio(); l.sopro = null; l.muda('livre'); } if (d) this.ganhou(d > 0 ? a : b); letreiro('Tempo!', 1.6); dizer('narrador', 'tempo'); tocar('gongo');
  },
  nocaute(quem, de) { if (this.fase !== 'luta') return; this.fase = 'ko'; this.tFase = 0; this.vencedor = de; this.lento = 0.22; de.pararRaio(); if (['raio', 'laser'].includes(de.estado)) de.muda('livre'); this.ganhou(de); letreiro('K.O.', 2.2); dizer('narrador', 'ko'); this.fala(quem, this.acabou ? 'derrota' : 'dano_forte'); tocar('explosao'); clarao(0.8); },
};
jogo.livres = []; jogo.livresF = []; jogo.livresL = [];
const guardar = (p) => { p.m.removeFromParent(); (p.fogo ? jogo.livresF : p.laser ? jogo.livresL : jogo.livres).push(p.m); };

// opções da partida, escolhidas depois dos lutadores: [valor, nome]; a lista de músicas cresce com o que houver em musicas/, menos os temas e as músicas próprias dos lutadores
const OPCOES = {
  rounds: [[1, '1 round'], [3, 'Melhor de 3'], [5, 'Melhor de 5']],
  tempo: [[30, '30 segundos'], [60, '60 segundos'], [99, '99 segundos'], [180, '3 minutos'], [0, 'Sem limite']],
  musica: [['', 'Sem música']],
  controles: [['tt', 'Dois no teclado']], // só com dois jogadores; cresce com os controles ligados
};
const escolha = { luta: { rounds: 3, tempo: 99, musica: 'sorteio' }, p: [0, 1], nivel: 'normal', dois: false, fotos: [], extra: null };
try { const s = JSON.parse(localStorage.luta || '{}'); if (NIVEIS[s.nivel]) escolha.nivel = s.nivel; if (NIVEIS[s.nivelLuta]) escolha.nivelLuta = s.nivelLuta; for (const k of ['rounds', 'tempo']) if (OPCOES[k].some(([v]) => v === s.luta?.[k])) escolha.luta[k] = s.luta[k]; if (typeof s.luta?.musica === 'string') escolha.luta.musica = s.luta.musica; for (const k in som.vol) if (s.vol?.[k] >= 0 && s.vol[k] <= 1) som.vol[k] = s.vol[k]; if (ESQUEMAS[s.esquema]) entrada.esquema = s.esquema; if (s.p?.every((i) => PERSONAGENS[i])) escolha.p = s.p; } catch { /* sem armazenamento */ }
const elenco = [...PERSONAGENS]; for (const c of elenco) carregarVoz(c.voz); for (const id in ROTEIRO) carregarDublagem(id, ROTEIRO[id].falas);

/* ---------- interface ---------- */
function reanimar(e) { e.classList.remove('pula'); void e.offsetWidth; e.classList.add('pula'); }
function letreiro(txt, dur = 1) { const e = $('#letreiro'); e.textContent = txt; e.style.animationDuration = dur + 's'; reanimar(e); }
let claro = 0; function clarao(v) { if (!calmo) claro = Math.max(claro, v); }

// fotografa a cabeça de cada lutador para as cartas e o placar
const estudio = new THREE.Scene(); estudio.environment = cena.environment; estudio.environmentIntensity = 0.45; estudio.add(new THREE.HemisphereLight('#fff', '#99a', 1.7)); const luzE = new THREE.DirectionalLight('#fff', 2.4); luzE.position.set(2, 3, 4); estudio.add(luzE);
function foto(corpo) {
  const c = document.createElement('canvas'); c.width = 240; c.height = 192; const cf = new THREE.PerspectiveCamera(20, 1.25, 0.1, 20), pai = corpo.raiz.parent, pos = corpo.raiz.position.clone(), rot = corpo.raiz.rotation.y;
  estudio.add(corpo.raiz); corpo.raiz.position.set(0, 0, 0); corpo.raiz.rotation.y = 0; for (let i = 0; i < 3; i++) corpo.animar(corpo.cfg.postura ? { clipe: corpo.cfg.postura, t: 0 } : corpo.cfg.repouso || 'heroi', 1, 30); corpo.raiz.updateMatrixWorld(true);
  const h = corpo.j.head.getWorldPosition(V()); h.y += 0.07; cf.position.set(h.x + 0.35, h.y + 0.05, h.z + 1.35); cf.lookAt(h);
  render.setPixelRatio(1); render.setSize(240, 192, false); render.setClearColor(0, 0); render.clear(); render.render(estudio, cf); c.getContext('2d').drawImage(render.domElement, 0, 0);
  corpo.raiz.removeFromParent(); if (pai) pai.add(corpo.raiz); corpo.raiz.position.copy(pos); corpo.raiz.rotation.y = rot; medir(); return c.toDataURL();
}

// tela de escolha: etapa -1 = menu principal, 0 = você, 1 = rival, 2 = opções da partida, 3 = "VS"
const VAGAS = 12, COLUNAS = 3; let etapa = -1, cur = escolha.p[0], espera = 0, vestindo = [null, null];
const entradaBusto = [0, 0];
function desenharMenu() {
  const total = Math.max(VAGAS, Math.ceil((elenco.length + 1) / COLUNAS) * COLUNAS), tinha = $('#grade').contains(document.activeElement);
  $('#grade').replaceChildren(...Array.from({ length: total }, (_, i) => {
    if (i > elenco.length) { const d = document.createElement('div'); d.className = 'vaga vazia'; return d; }
    const b = document.createElement('button'), c = elenco[i]; b.className = 'vaga' + (c ? '' : ' sorteio');
    if (c) { const im = new Image(); im.alt = c.nome; if (escolha.fotos[i]) im.src = escolha.fotos[i]; b.append(im); } else { b.textContent = '?'; b.setAttribute('aria-label', 'Sorteio'); }
    b.onpointermove = () => { if (i !== cur) apontar(i); }; b.onfocus = () => { if (i !== cur) apontar(i); }; b.onclick = () => { if (i !== cur) apontar(i); confirmar(); }; return b;
  }));
  if (tinha) $('#grade').children[cur]?.focus(); pintarMenu();
}
const cfgDe = (l) => (l && jogo.andar?.rival) || elenco[escolha.p[l]]; // na torre, o rival vem do andar
function pintarMenu() {
  const casa = [etapa === 0 ? cur : escolha.p[0], etapa === 1 ? cur : etapa > 0 ? escolha.p[1] : -1];
  [...$('#grade').children].forEach((b, i) => {
    b.classList.toggle('c1', casa[0] === i); b.classList.toggle('c2', casa[1] === i); b.classList.toggle('vivo', etapa < 2 && casa[etapa] === i); b.querySelectorAll('i').forEach((x) => x.remove());
    casa.forEach((q, l) => { if (q === i) { const m = document.createElement('i'); m.className = 'm' + (l + 1); m.textContent = escolha.dois ? 'J' + (l + 1) : l ? 'Rival' : 'Você'; b.append(m); } });
  });
  [0, 1].forEach((l) => {
    const c = etapa === l && cur === elenco.length ? null : cfgDe(l), f = $('#f' + (l + 1)); $('b', f).textContent = c ? c.nome : 'Sorteio';
    $('p', f).textContent = c ? `${c.estilo}. ${c.raio}${c.poderes?.sopro || c.poderes?.agarrao || c.poderes?.trovao ? ', ' + (c.poderes.sopro || c.poderes.agarrao || c.poderes.trovao) : ''}${c.especial ? ', ' + c.especial.nome : ''}` : 'Pode vir qualquer um'; f.classList.toggle('longe', l > etapa); $('#fundo').style.setProperty('--luz' + (l + 1), c ? c.corUI || c.corRaio || c.cor : '#000');
  });
  $('#etapa').textContent = etapa === 0 ? (escolha.dois ? 'Jogador 1, escolha' : 'Escolha seu lutador') : etapa === 1 ? (escolha.dois ? 'Jogador 2, escolha' : 'Escolha o rival') : 'Prepare a luta'; $('#menu').classList.toggle('pronto', etapa === 3); $('#menu').classList.toggle('torre', !!escolha.torre && etapa === 0); $('#menu').classList.toggle('partida', etapa === 2); $('#menu').classList.toggle('inicio', etapa < 0); document.querySelectorAll('#nivel button').forEach((b) => { b.hidden = escolha.nivel === 'treino'; });
  $('#nivel').style.visibility = escolha.dois ? 'hidden' : ''; $('#nivel span').textContent = NIVEIS[escolha.nivel].nome;
  const x = entrada.controle, [ant, prox] = document.querySelectorAll('#nivel button'); ant.textContent = x ? (entrada.ps ? '◂ L1' : '◂ LB') : '◂ Q'; prox.textContent = x ? (entrada.ps ? 'R1 ▸' : 'RB ▸') : 'E ▸';
  $('#verControles').textContent = x ? (entrada.ps ? '△' : 'Y') + '  Controles' : 'Controles';
  $('#teclas').innerHTML = x ? `<kbd class="xbox">${xb('A')}</kbd>Escolher<kbd class="xbox">${xb('B')}</kbd>Voltar` : '<kbd>Setas</kbd>Mover<kbd>Enter</kbd>Escolher<kbd>Esc</kbd>Voltar';
}
function apontar(i) {
  if (etapa > 1 || etapa < 0) return; cur = i; tocar('menu'); const l = etapa;
  if (elenco[i] && escolha.p[l] !== i) { escolha.p[l] = i; clearTimeout(espera); espera = setTimeout(() => { vestindo[l] = vestirMenu(l); }, 90); }
  pintarMenu();
}
const prepararLutador = (c) => { for (const t of ['entrada', 'especial', 'ultimate']) prepararMusica(t, c); }; // músicas próprias dele
function confirmar() {
  if (etapa > 1 || etapa < 0) return; $('#recado').textContent = ''; const l = etapa; ligarSom(); tocar('escolhe'); clearTimeout(espera);
  if (!elenco[cur]) escolha.p[l] = Math.floor(Math.random() * elenco.length);
  if (jogo.l[l]?.cfg !== elenco[escolha.p[l]]) vestindo[l] = vestirMenu(l);
  prepararLutador(elenco[escolha.p[l]]);
  if (!dizer('narrador', elenco[escolha.p[l]].id)) falar(elenco[escolha.p[l]].voz); salvar(); if (escolha.torre) { clarao(0.35); return torre.escolher(elenco[escolha.p[0]].id); } etapa++; clarao(0.35); if (etapa === 1) { cur = escolha.p[1]; $('#grade').children[cur].focus(); } pintarMenu();
  if (etapa === 2) { if (escolha.nivel === 'treino') mostrarVS(); else { listarControles(); $('#irLuta').focus(); } }
}
function mostrarVS() { etapa = 3; clarao(0.35); document.activeElement?.blur(); pintarMenu(); setTimeout(async () => { await Promise.all(vestindo); if (etapa === 3 && jogo.fase === 'menu') comecar(); }, 2300); }
// opções da partida: clique, A ou direita avança; esquerda volta
const botoesP = [...document.querySelectorAll('#partida button')];
const botoesVisiveis = () => botoesP.filter((b) => b.dataset.o !== 'controles' || escolha.dois);
const QUEM = { tt: ['Jogador 1: W A S D, J soco, N chute, K ki, L defesa, V ou Shift passo.', 'Jogador 2: setas e teclado numérico: 1 soco, 2 chute, 3 ki, 4 defesa, 0 passo.'], tc: ['Jogador 1 no teclado.', 'Jogador 2 no controle.'], ct: ['Jogador 1 no controle.', 'Jogador 2 no teclado.'], cc: ['Jogador 1 no primeiro controle.', 'Jogador 2 no segundo.'], cd: ['Jogador 1 no segundo controle.', 'Jogador 2 no primeiro.'] };
/** monta as combinações possíveis com os controles ligados agora; a escolha da pessoa fica, se ainda der */
let escolheuControles = false;
function listarControles() {
  const n = controles().length, L = OPCOES.controles = [...(n > 1 ? [['cc', 'Controle 1 e controle 2'], ['cd', 'Controle 2 e controle 1']] : []), ...(n ? [['tc', 'Teclado e controle'], ['ct', 'Controle e teclado']] : []), ['tt', 'Dois no teclado']];
  if (!escolheuControles || !L.some(([v]) => v === escolha.luta.controles)) { escolha.luta.controles = L[0][0]; escolheuControles = false; } pintarPartida();
}
/** entrega a cada jogador o teclado ou o controle escolhido */
function ligarEntradas() {
  const p = controles().map((g) => g.index), k = escolha.luta.controles, poe = (e, teclas, pad) => { e.teclas = teclas; e.pad = pad ?? -1; e.esquema = entrada.esquema; };
  if (!jogo.dois) { poe(entrada, TECLAS, 'auto'); poe(entrada2, {}, -1); return; }
  const [x, y] = { tc: [[TECLAS, -1], [{}, p[0]]], ct: [[{}, p[0]], [TECLAS, -1]], cc: [[{}, p[0]], [{}, p[1]]], cd: [[{}, p[1]], [{}, p[0]]] }[k] || [[TECLAS_J1, -1], [TECLAS_J2, -1]]; poe(entrada, ...x); poe(entrada2, ...y);
}
addEventListener('gamepadconnected', (e) => {
  if (jogo.fase === 'menu') { listarControles(); return; } if (!jogo.dois) return; const i = e.gamepad.index; if (entradas.some((x) => x.pad === i)) return; // o controle voltou em outro lugar: vai para quem ficou sem
  const vago = entradas.find((x) => x.pad !== -1 && !x.aparelho()); if (vago) vago.pad = i;
});
addEventListener('gamepaddisconnected', (e) => { if (jogo.fase === 'menu') listarControles(); else if (jogo.dois && !jogo.pausado && entradas.some((x) => x.pad === e.gamepad.index)) { pausar(true); if (jogo.pausado) $('#painelTitulo').textContent = 'Controle desconectado'; } });
function pintarPartida() { $('#opControles').hidden = !escolha.dois; $('#quemJoga').replaceChildren(QUEM[escolha.luta.controles]?.[0] || '', document.createElement('br'), QUEM[escolha.luta.controles]?.[1] || '', ...(controles().length ? [] : [document.createElement('br'), 'Tem controle? Ligue e aperte um botão dele.'])); for (const b of botoesP) { const L = OPCOES[b.dataset.o]; if (L) b.textContent = `◂  ${(L.find(([v]) => v === escolha.luta[b.dataset.o]) || L[0])[1]}  ▸`; } }
function trocarPartida(b, d) { const k = b.dataset.o, L = OPCOES[k], i = Math.max(0, L.findIndex(([v]) => v === escolha.luta[k])); escolha.luta[k] = L[(i + d + L.length) % L.length][0]; if (k === 'controles') escolheuControles = true; ligarSom(); salvar(); pintarPartida(); }
for (const b of botoesP) { b.onpointermove = () => { if (document.activeElement !== b) b.focus(); }; b.onfocus = () => { if (etapa === 2) tocar('menu'); }; b.onclick = () => { if (etapa !== 2) return; if (b.dataset.o) trocarPartida(b, 1); else mostrarVS(); }; }
listarMusicas().then((L) => {
  const M = L.filter((u) => !PERSONAGENS.some((p) => p.tema === u) && !/^musicas\/(escolha|entrada|especial|ultimate)_/i.test(u)).map((u) => { const n = u.slice(8).replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '); return [u, n[0].toUpperCase() + n.slice(1)]; });
  if (M.length) OPCOES.musica.unshift(['sorteio', 'Sorteada'], ...M); if (!OPCOES.musica.some(([v]) => v === escolha.luta.musica)) escolha.luta.musica = OPCOES.musica[0][0]; pintarPartida(); // o arquivo escolhido pode ter saído da pasta
});
function mudarNivel(d) { if (escolha.nivel === 'treino' || escolha.dois || escolha.torre) return; const n = Object.keys(NIVEIS).filter((x) => x !== 'treino'); escolha.nivel = n[(n.indexOf(escolha.nivel) + d + n.length) % n.length]; tocar('menu'); salvar(); pintarMenu(); }
// menu principal
ligarSom(); for (const ev of ['keydown', 'pointerdown']) addEventListener(ev, ligarSom, true); // carrega os sons já na abertura e libera no primeiro aperto
addEventListener('click', (e) => { if (e.target.closest?.('button') && !e.target.closest('#nivel')) { ligarSom(); tocar(e.target.closest('#torre .gira') ? 'menu' : 'escolhe'); } }, true); // todo botão confirmado soa igual
const INICIO = [...document.querySelectorAll('#inicio button')];
function irEtapa(e) { if (e < 0 && etapa >= 0) vitrine.sorteia(); etapa = e; cur = escolha.p[0]; pintarMenu(); (e < 0 ? INICIO[0] : $('#grade').children[cur])?.focus(); }
function abrirModo(treino, dois = false, naTorre = false) { escolha.dois = dois; escolha.torre = naTorre; ligarSom(); tocar('escolhe'); if (treino) { if (escolha.nivel !== 'treino') escolha.nivelLuta = escolha.nivel; escolha.nivel = 'treino'; } else if (escolha.nivel === 'treino') escolha.nivel = escolha.nivelLuta || 'normal'; irEtapa(0); }
INICIO.forEach((b, i) => { b.onpointermove = () => { if (document.activeElement !== b) b.focus(); }; b.onfocus = () => { tocar('menu'); $('#marca').style.setProperty('--i', i); INICIO.forEach((o) => o.classList.toggle('sel', o === b)); }; b.onclick = () => ({ lutar: () => abrirModo(false), treino: () => abrirModo(true), dois: () => abrirModo(false, true), torre: () => { if (torre.s) { escolha.dois = false; torre.abrir(); } else abrirModo(false, false, true); }, controles: () => $('#verControles').click(), opcoes: () => abrirOpcoes(true) })[b.dataset.a](); });
/* torre: as regras e as telas ficam em torre.js; aqui, a ligação com as lutas */
const indice = (id) => PERSONAGENS.findIndex((p) => p.id === id), fotosChefe = {};
const torre = jogo.torre = new Torre($('#torre'), {
  lutadores: PERSONAGENS, foto: (id) => escolha.fotos[indice(id)], fotoChefe: (id) => fotosChefe[id], som: tocar, lutar: lutarTorre, opcao: (k) => (OPCOES[k].find(([v]) => v === escolha.luta[k]) || OPCOES[k][0])[1],
  trocar(k, d) { const L = OPCOES[k], i = Math.max(0, L.findIndex(([v]) => v === escolha.luta[k])); escolha.luta[k] = L[(i + d + L.length) % L.length][0]; salvar(); pintarPartida(); },
  sair: () => { irEtapa(-1); INICIO.find((b) => b.dataset.a === 'torre').focus(); }, escolher: () => abrirModo(false, false, true),
});
function lutarTorre() {
  jogo.andar = torre.luta; escolha.dois = escolha.torre = false; escolha.p = [indice(jogo.andar.eu), jogo.andar.chefe ? escolha.p[1] : indice(jogo.andar.rival.id)]; torre.fechar(); for (const l of [0, 1]) prepararLutador(cfgDe(l));
  vestindo = [0, 1].map((l) => (jogo.l[l]?.cfg === cfgDe(l) ? null : vestirMenu(l)));
  if (jogo.andar.chefe) vestindo[1] = vestindo[1].then(() => { fotosChefe[jogo.andar.eu] ||= foto(jogo.l[1].corpo); }); mostrarVS();
}
function voltarTorre(subiu = false) { irMenu(-1); torre.abrir(subiu); }
// opções de som e tela; voltam para onde o foco estava
let focoAntes = null;
function abrirOpcoes(v) { if (v) focoAntes = document.activeElement; $('#opcoes').hidden = !v; if (v) $('#opcoes input').focus(); else focoAntes?.focus(); }
document.querySelectorAll('#opcoes input').forEach((i) => { const mostra = () => { i.nextElementSibling.textContent = i.value + '%'; }; i.value = Math.round(som.vol[i.dataset.v] * 100); mostra(); i.oninput = () => { ligarSom(); volume(i.dataset.v, i.value / 100); mostra(); salvar(); if (i.dataset.v === 'vozes') { calar(); dizer('narrador', 'prontos'); } else if (i.dataset.v !== 'musica') tocar('punho'); }; });
$('#fecharOpcoes').onclick = () => abrirOpcoes(false); $('#verOpcoes').onclick = () => abrirOpcoes(true); $('#telaCheia').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); };
function acaoMenu(m) {
  if (etapa > 2) return;
  if (etapa === 2) {
    const B = botoesVisiveis(), i = Math.max(0, B.indexOf(document.activeElement)), b = B[i];
    if (m === 'cima' || m === 'baixo') B[(i + (m === 'cima' ? -1 : 1) + B.length) % B.length].focus();
    else if ((m === 'esq' || m === 'dir') && b.dataset.o) { tocar('menu'); trocarPartida(b, m === 'dir' ? 1 : -1); }
    else if (m === 'menu') $('#irLuta').click(); else if (m === 'ok') b.click(); else if (m === 'ajuda') $('#verControles').click();
    else if (m === 'nivel-' || m === 'nivel+') mudarNivel(m === 'nivel+' ? 1 : -1);
    else if (m === 'volta') { etapa = 1; cur = escolha.p[1]; tocar('volta'); pintarMenu(); $('#grade').children[cur].focus(); }
    return;
  }
  if (etapa < 0) { const i = INICIO.indexOf(document.activeElement); if (m === 'cima' || m === 'baixo') INICIO[(i + (m === 'cima' ? (i < 0 ? 0 : -1) : 1) + INICIO.length) % INICIO.length].focus(); else if (m === 'ok' || m === 'menu') INICIO[Math.max(0, i)].click(); else if (m === 'ajuda') $('#verControles').click(); return; }
  if (m === 'nivel-' || m === 'nivel+') return mudarNivel(m === 'nivel+' ? 1 : -1);
  if (m === 'ajuda') return $('#verControles').click();
  if (m === 'volta') { if (etapa === 1) { etapa = 0; cur = escolha.p[0]; tocar('volta'); $('#grade').children[cur].focus(); pintarMenu(); } else { tocar('volta'); irEtapa(-1); } return; }
  if (m === 'ok' || m === 'menu') return confirmar();
  const n = elenco.length + 1, linhas = Math.ceil(n / COLUNAS); let c = cur % COLUNAS, r = Math.floor(cur / COLUNAS), i;
  do { if (m === 'esq') c = (c + COLUNAS - 1) % COLUNAS; else if (m === 'dir') c = (c + 1) % COLUNAS; else r = (r + (m === 'baixo' ? 1 : linhas - 1)) % linhas; i = r * COLUNAS + c; } while (i >= n);
  if (i !== cur) { apontar(i); $('#grade').children[i].focus(); }
}
// desenha os dois bustos gigantes, cada um com a sua câmera e a sua luz
const camB = new THREE.PerspectiveCamera(22, 1, 0.1, 50), alvoB = V(), vitrine = jogo.vitrine = new Vitrine(cena, arena.sol, hemi, contra, calmo);
function salao(dt) {
  const W = innerWidth, H = innerHeight, larg = Math.max(120, Math.round((W - $('#moldura').offsetWidth) / 2 + 40)), sol = arena.sol;
  for (const o of cenario) o.visible = false; const sh = sol.shadow, sc = sh.camera; if (sc.right !== 1.4) { sc.left = sc.bottom = -1.4; sc.right = sc.top = 1.4; sh.normalBias = 0.012; sc.updateProjectionMatrix(); }
  render.setClearColor(0, 0); render.setScissorTest(false); render.clear(); render.setScissorTest(true); const auto = render.autoClear; render.autoClear = false;
  if (etapa < 0) { jogo.l.forEach((l) => { if (l) l.corpo.raiz.visible = false; }); vitrine.desenhar(render, dt, W, H); } else
  jogo.l.forEach((l, i) => {
    if (!l) return; const s = i ? 1 : -1, c = etapa === i && cur === elenco.length, k = c || (i > etapa && escolha.torre) ? 0 : i > etapa ? 0.3 : 1, e = l.cfg.altura / 1.8; entradaBusto[i] *= Math.exp(-dt * 9);
    const cab = l.corpo.j.head.getWorldPosition(alvoB), x = l.pos.x, z = l.pos.z, w = etapa === 3 ? W / 2 : larg, asp = w / H;
    camB.aspect = asp; camB.updateProjectionMatrix(); const d = 2.15 * e * Math.max(1, 0.62 / asp), y = cab.y - 0.03 * e;
    camB.position.set(x + s * entradaBusto[i] * 0.9, y - 0.03, z + d); camB.lookAt(x + s * entradaBusto[i] * 0.9, y, z); camB.updateMatrixWorld();
    sol.target.position.copy(cab); sol.position.set(cab.x - s * 14, cab.y + 11, cab.z + 13); sol.target.updateMatrixWorld(); sol.intensity = 2.9 * k; hemi.intensity = 0.55 * k + 0.05;
    contra.color.set(l.corR); contra.position.set(x + s * 0.75, cab.y + 0.35, z - 0.55); contra.intensity = c ? 1.5 : 5 * k;
    jogo.l.forEach((o) => { if (o) o.corpo.raiz.visible = o === l; }); render.setViewport(i ? W - w : 0, 0, w, H); render.setScissor(i ? W - w : 0, 0, w, H); render.render(cena, camB);
  });
  jogo.l.forEach((o) => { if (o) o.corpo.raiz.visible = true; }); render.autoClear = auto; render.setScissorTest(false); render.setViewport(0, 0, W, H);
}
function voltarArena() {
  for (const o of cenario) o.visible = true; arena.reiniciar(); const sh = arena.sol.shadow, sc = sh.camera; sc.left = sc.bottom = -26; sc.right = sc.top = 26; sh.normalBias = 0.12; sc.updateProjectionMatrix(); arena.sol.intensity = 2.6; hemi.intensity = 1.5; contra.intensity = 0;
}
function salvar() { try { localStorage.luta = JSON.stringify({ p: escolha.p.map((i) => Math.min(i, PERSONAGENS.length - 1)), nivel: escolha.nivel, nivelLuta: escolha.nivelLuta, vol: som.vol, luta: escolha.luta, esquema: entrada.esquema }); } catch { /* sem armazenamento */ } }

const vez = [0, 0];
async function vestirMenu(lado) {
  const id = ++vez[lado], cfg = cfgDe(lado), corpo = await new Corpo(cfg).montar();
  if (id !== vez[lado]) { corpo.descartar(); return; }
  entradaBusto[lado] = 1; jogo.l[lado]?.descartar(); cena.add(corpo.raiz); jogo.l[lado] = new Lutador(cfg, corpo, jogo); if (corpo.aviso) $('#recado').textContent = corpo.aviso;
  const [a, b] = jogo.l; if (a && b) { a.alvo = b; b.alvo = a; if (jogo.fase === 'menu') posarMenu(); }
}
function posarMenu() { jogo.l.forEach((l, i) => { const s = i ? 1 : -1; l.reset(V(s * 4, 0, 0)); l.dir.set(s * -0.62, 0, 1).normalize(); l.estado = 'menu'; }); }

// música de fundo: a escolhida na tela da partida. O tema de um lutador só toca nas cenas dele: fala de entrada, ataque especial, ultimate e vitória
const sortearTrilha = () => { const k = escolha.luta.musica, L = OPCOES.musica.map(([v]) => v).filter((v) => v && v !== 'sorteio'); return (k === 'sorteio' ? L[Math.floor(Math.random() * L.length)] : k) || null; };
// a música do especial (src/temas.js) vale mais que tudo: entra no trecho marcado da cena, vai até o fim dela e some aos poucos
const SOME = 2.5; // segundos para sumir depois da cena
function reger() {
  const final = document.body.classList.contains('final');
  if (final && jogo.cine && jogo.fase !== 'menu' && tocarMusica('ultimate', jogo.cine.a.cfg, jogo.pausado ? 0.3 : jogo.fase === 'fim' ? 0.6 : 1)) { jogo.musicaEsp = null; return; } // a do ultimate vale mais que a do especial
  let volta = false; const c = jogo.cine, m = c?.a.cfg.musicaEspecial; if (m && c.i >= m.trecho && jogo.cineMusica !== c) { jogo.cineMusica = c; jogo.musicaEsp = c.a.cfg; volta = true; } if (c) jogo.fimCena = jogo.t; // uma vez por cena
  if (m?.batida && jogo.cineMusica === c && jogo.cineBatida !== c && (c.i >= m.batida.trecho || final)) { jogo.cineBatida = c; if (jogo.musicaEsp) adiantar(m.batida.em); } // o golpe que mata troca o último trecho pela cena final
  if (jogo.musicaEsp && jogo.fase !== 'menu') { const some = 1 - (jogo.t - jogo.fimCena) / SOME; if (some > 0 && (!c || c === jogo.cineMusica) && tocarMusica('especial', jogo.musicaEsp, some * (jogo.pausado ? 0.3 : jogo.fase === 'fim' ? 0.6 : 1), volta)) return; jogo.musicaEsp = null; }
  const foco = document.activeElement?.dataset, primeira = OPCOES.musica.map(([v]) => v).find((v) => v && v !== 'sorteio');
  if (!$('#opcoes').hidden && foco?.v === 'musica') return musica(jogo.trilha || primeira || PERSONAGENS.find((p) => p.tema)?.tema || null); // amostra ao ajustar o volume
  if (jogo.fase === 'menu') {
    if (etapa === 2 && foco?.o === 'musica') return musica((escolha.luta.musica === 'sorteio' ? primeira : escolha.luta.musica) || null); // amostra ao escolher
    // a do lutador sob o cursor; ao escolher o rival, a do seu continua até outro ser confirmado
    const L = etapa < 0 ? [] : etapa === 0 ? [elenco[cur]] : etapa === 1 ? [elenco[cur], elenco[escolha.p[0]]] : [elenco[escolha.p[1]]]; if (!L.some((e) => e && tocarMusica('escolha', e, 1))) musica(null); return;
  }
  const venceu = (jogo.fase === 'fim' || (jogo.fase === 'ko' && jogo.tFase > 2)) && !jogo.empate ? jogo.vencedor : null, dono = jogo.cine?.a || (jogo.fase === 'intro' ? jogo.quemFala : venceu);
  if (jogo.fase === 'intro' && dono && tocarMusica('entrada', dono.cfg, jogo.pausado ? 0.3 : 0.6)) return;
  if (dono?.cfg.tema) return musica(dono.cfg.tema, jogo.pausado ? 0.3 : jogo.cine ? (final ? 0.5 : 0.7) : 0.5);
  if (jogo.fase === 'intro' && dono && tocarMusica('escolha', dono.cfg, jogo.pausado ? 0.3 : 0.6)) return; // quem não tem tema nem música de entrada entra com a música da escolha
  musica(jogo.trilha, jogo.pausado ? 0.3 : final ? 0 : jogo.cine || jogo.fase === 'intro' ? 0.45 : jogo.fase === 'luta' ? 1 : 0.6, !jogo.trilhaNova); if (jogo.trilha) jogo.trilhaNova = false; // na cena final, silêncio; depois das cenas, continua de onde parou
}
// começa uma luta nova: zera o placar de rounds. As opções valem até o fim da luta, mesmo se mudarem na pausa
function comecar() {
  const [a, b] = jogo.l; if (!a || !b) return; ligarSom(); tocar('gongo'); musica(null); jogo.trilha = sortearTrilha(); jogo.trilhaNova = true; jogo.musicaEsp = jogo.cineMusica = null;
  $('#menu').hidden = $('#fim').hidden = $('#painel').hidden = true; $('#hud').hidden = false; document.activeElement?.blur();
  jogo.dois = escolha.dois && !jogo.demo; const A = jogo.andar; jogo.nivel = A?.nivel || escolha.nivel; jogo.treino = !jogo.dois && !!NIVEIS[jogo.nivel].parado; Object.assign(jogo, { vit: [0, 0], round: 1, alvo: jogo.treino ? 1 : (escolha.luta.rounds + 1) / 2, limite: jogo.treino ? null : escolha.luta.tempo || null, pausado: false });
  ['.p1', '.p2'].forEach((s, i) => { const e = $(s), l = jogo.l[i]; e.style.setProperty('--c', l.cfg.corUI || l.cfg.cor); $('.nome', e).textContent = (jogo.dois ? `J${i + 1} ` : '') + l.cfg.nome; $('img', e).src = (i && A?.chefe ? fotosChefe[A.eu] : escolha.fotos[escolha.p[i]]) || ''; });
  $('#tempo').hidden = jogo.treino; document.querySelectorAll('#tempo span').forEach((e) => e.replaceChildren(...Array.from({ length: jogo.alvo > 1 ? jogo.alvo : 0 }, () => document.createElement('u'))));
  ligarEntradas(); for (const e of entradas) { e.limpar(); e.prender(); e.ativa = true; } dica(true); iniciarRound();
}
const NUMERO = ['', 'um', 'dois', 'tres', 'quatro'];
function iniciarRound() {
  const [a, b] = jogo.l, st = jogo.round > 1 || jogo.empate ? [a.stats, b.stats] : null; limparFinal(jogo); voltarArena(); limparProjeteis(); a.reset(V(0, 0, 9)); b.reset(V(0, 0, -9)); if (st) [a.stats, b.stats] = st; a.dir.set(0, 0, -1); b.dir.set(0, 0, 1); a.estado = b.estado = 'espera'; const primeiro = !st;
  jogo.ia = [jogo.demo ? new IA(jogo.nivel) : null, jogo.dois ? null : new IA(jogo.nivel)]; Object.assign(jogo, { fase: 'intro', tFase: 0, lento: 1, gelo: 0, choque: null, vencedor: null, cine: null, acabou: false, empate: false, falaFim: null, tempo: jogo.limite }); document.body.classList.remove('cine'); b.multDano = jogo.dois ? 1 : jogo.andar?.bate ?? NIVEIS[jogo.nivel].forca ?? 1; a.multDano = jogo.andar?.couro ?? 1; a.cine = b.cine = null; $('#choque').hidden = true; $('#golpe').classList.remove('pula');
  vistas[0].yaw = Math.PI; vistas[1].yaw = 0; soltarCam();
  // conversa antes da luta, própria de cada dupla e com legenda; sem gravação, aparece só a legenda (qualquer golpe pula)
  const conversa = jogo.demo || !primeiro ? [] : a.cfg === b.cfg ? [a] : quemComeca(a.cfg.id, b.cfg.id) === a.cfg.id ? [a, b] : [b, a]; jogo.roteiroI = []; let t = 0.15; jogo.quemFala = null;
  for (const l of conversa) { const f = falaPara(l.cfg.id, 'entrada', l.alvo.cfg.id) || (l.cfg.frase && { evento: 'entrada', texto: l.cfg.frase }); if (!f) continue; jogo.roteiroI.push([t, () => { jogo.quemFala = l; $('#legenda').textContent = f.texto; dizer(l.cfg.id, f.evento); }]); t += (Math.min(6, duracaoFala(l.cfg.id, f.evento)) || 1.1 + f.texto.length * 0.05) + 0.35; } if (t < 0.2) t = 0;
  const rounds = jogo.alvo > 1, ultimo = rounds && jogo.vit.every((v) => v === jogo.alvo - 1), fala = !rounds ? 'prontos' : ultimo ? 'round_final' : 'round_' + NUMERO[jogo.round], anuncio = rounds ? Math.max(1.5, duracaoFala('narrador', fala) - 0.5) : 1.2; jogo.introFim = t + anuncio; jogo.anuncio = anuncio;
  jogo.roteiroI.push([t, () => { if (jogo.quemFala) soltarCam(); jogo.quemFala = null; $('#legenda').textContent = ''; letreiro(!rounds ? 'Prontos?' : ultimo ? 'Round final' : 'Round ' + jogo.round, anuncio - 0.1); dizer('narrador', fala); }]);
}
// desenha os botões com a cara do controle: xb('RT + X'). Os textos usam sempre os nomes do Xbox; com um controle da Sony, saem como R2 + □. ↑ e ↓ são o analógico esquerdo, LS e RS os analógicos, + sem espaço fica junto
const XB = { '↑': ['ana', '↑', 'analógico esquerdo para cima'], '↓': ['ana', '↓', 'analógico esquerdo para baixo'], LS: ['ana', 'L', 'analógico esquerdo'], RS: ['ana', 'R', 'analógico direito'], L3: ['ana aperta', 'L', 'apertar o analógico esquerdo'], R3: ['ana aperta', 'R', 'apertar o analógico direito'], CRUZ: ['cruz', '', 'direcional para cima'], '☰': ['mini', '☰', 'Menu'], '⧉': ['mini', '⧉', 'View'] };
const PS = { A: ['psA', '✕', 'xis'], B: ['psB', '○', 'bola'], X: ['psX', '□', 'quadrado'], Y: ['psY', '△', 'triângulo'], LB: ['omb', 'L1', 'L1'], RB: ['omb', 'R1', 'R1'], LT: ['gat', 'L2', 'L2'], RT: ['gat', 'R2', 'R2'], '☰': ['omb pal', 'Options', 'Options'], '⧉': ['omb pal', 'Create', 'Create'] };
const deQuemE = () => (jogo.dois && jogo.fase !== 'menu' ? entradas[combosDe] : entrada); // na pausa com dois jogadores, os botões são do controle de quem se vê a lista
const xb = (t) => t.replace(/(?<![\wÀ-ú])(?:LB|RB|LT|RT|LS|RS|L3|R3|CRUZ|[ABXY])(?![\wÀ-ú])|[↑↓☰⧉]/g, (b) => { const [c, l, nome] = (deQuemE().ps && PS[b]) || XB[b] || [b.length > 1 ? (b[1] === 'T' ? 'gat' : 'omb') : 'bt' + b, b, b]; return `<i class="xb ${c}" role="img" aria-label="${nome}">${l}</i>`; });
// mostra os comandos do aparelho que está em uso: teclado ou controle
let dicaDe = null;
function dica(forcar) {
  if (!forcar && dicaDe === entrada.controle) return; const c = dicaDe = entrada.controle, t = ESQUEMAS[entrada.esquema].t, p = (jogo.l[0].pod.sopro || jogo.l[0].pod.agarrao || jogo.l[0].pod.trovao || 'onda explosiva').toLowerCase(), d = (k, v) => `<kbd>${c ? xb(k) : k}</kbd>${v}`;
  $('#dica').innerHTML = (c ? d('X', 'soco') + d('B', 'chute') + d('Y', 'ki') + d('A', 'passo') + d(t.defesa, 'defesa') + d(t.percep, 'percepção') + d(t.carregar, 'carregar') + d(t.carregar + '+Y', 'raio') + d(t.carregar + '+X', p) + d('X+A', 'investida') + d(t.carregar + '+B', 'ESPECIAL')
    : d('J', 'soco') + d('N', 'chute') + d('K', 'ki') + d('Shift', 'passo') + d('L', 'defesa') + d('H', 'percepção') + d('U', 'carregar') + d('I', 'raio') + d('O', p) + d('J+Shift', 'investida') + d('P', 'ESPECIAL')) + (jogo.treino ? d(c ? '⧉' : 'R', 'recomeça') : '');
}
// lista de combos: aparece na pausa e no menu, nunca durante a luta. Mostra os botões do teclado ou do controle, como o jogador escolher
let combosDe = 0, verAgora = null; // na pausa com dois jogadores: de quem são os combos e que botões mostrar
const vendo = () => (jogo.dois && jogo.fase !== 'menu' && verAgora) || escolha.verCombos || (entrada.controle ? 'controle' : 'teclado');
const BOTAO = () => vendo() === 'controle' ? { s: 'X', f: '↑X', t: '↓X', c: 'B', u: '↑B', b: '↓B', k: 'Y', h: ESQUEMAS[entrada.esquema].t.carregar + '+X' } : jogo.dois && jogo.fase !== 'menu' && entradas[combosDe].teclas === TECLAS_J2 ? { s: 'Num 1', f: '↑+1', t: '↓+1', c: 'Num 2', u: '↑+2', b: '↓+2', k: 'Num 3', h: 'Num 7' } : { s: 'J', f: 'W+J', t: 'S+J', c: 'N', u: 'W+N', b: 'S+N', k: 'K', h: 'O' };
const tecla = (c) => { const b = BOTAO()[c]; return vendo() === 'controle' ? `<kbd class="xbox">${xb(b)}</kbd>` : `<kbd class="${c}">${b}</kbd>`; }, botoes = (cmd) => [...cmd].map(tecla).join('');
function pintarCombos() {
  const cfg = jogo.fase === 'menu' ? elenco[escolha.p[0]] ?? elenco[0] : jogo.l[combosDe].cfg, E = ESTILOS[cfg.golpes] || ESTILOS.dedos, col = (t, L) => `<section><h3>${t}</h3><ul>${L.map(([nome, cmd]) => `<li><b>${nome}</b><span>${botoes(cmd)}</span></li>`).join('')}</ul></section>`;
  $('#deQuem').hidden = !jogo.dois || jogo.fase === 'menu'; document.querySelectorAll('#deQuem button').forEach((b, i) => { b.textContent = `J${i + 1} ${jogo.l[i]?.cfg.nome || ''}`; b.setAttribute('aria-pressed', i === combosDe); });
  const regra = (cs, txt) => `<li><span>${cs.map(tecla).join('')}</span>${txt}</li>`; document.querySelectorAll('#comoVer button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === vendo()));
  $('#combos').innerHTML = `<p>Combos de <strong>${cfg.nome}</strong>. Aperte cada botão enquanto o golpe anterior acerta.</p><div>${col('No chão', E.combos)}${col('No ar', E.ar)}<section class="regras"><h3>Para inventar os seus</h3><ul>${regra(['s', 'c'], 'Soco e chute: misture na ordem que quiser, até 5 golpes')}${regra(['f', 'u'], 'Do 3º golpe em diante, jogam o rival para cima')}${regra(['t', 'b'], 'Do 3º golpe em diante, jogam para baixo')}${regra(['k'], 'Fecha com ki (gasta um pouco)')}${regra(['s', 'c'], 'Com o rival voando, vai atrás e bate de novo (até 3 vezes)')}</ul></section></div>`;
}
function abaPainel(q) { document.querySelectorAll('#abas button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.aba === q)); $('#combos').hidden = $('#comoVer').hidden = q !== 'combos'; if (q !== 'combos') $('#deQuem').hidden = true; $('#esquemas').hidden = $('#tabelas').hidden = q === 'combos'; if (q === 'combos') pintarCombos(); }
document.querySelectorAll('#abas button').forEach((b) => { b.onclick = () => { abaPainel(b.dataset.aba); tocar('escolhe'); }; });
document.querySelectorAll('#comoVer button').forEach((b) => { b.onclick = () => { escolha.verCombos = verAgora = b.dataset.v; pintarCombos(); tocar('escolhe'); }; });
const verDe = (i) => { combosDe = i; verAgora = entradas[i].pad === -1 ? 'teclado' : 'controle'; }, donoTeclado = () => (Object.keys(entrada.teclas).length ? 0 : Object.keys(entrada2.teclas).length ? 1 : 0);
document.querySelectorAll('#deQuem button').forEach((b, i) => { b.onclick = () => { verDe(i); pintarCombos(); }; });
addEventListener('keydown', (e) => { if (e.code === 'Tab' && ['intro', 'luta'].includes(jogo.fase) && !jogo.pausado) { e.preventDefault(); if (!e.repeat) pausar(true); } });
// controle nos menus; nas janelas, anda para o botão mais próximo naquela direção
function menuControle() {
  const m = entrada.menu(); if (!m) return; document.body.classList.add('controle'); ligarSom();
  const raiz = ['#opcoes', '#painel', '#fim', '#torre', '#menu'].map((x) => $(x)).find((e) => !e.hidden); if (!raiz) return;
  if (raiz.id === 'menu') { acaoMenu(m); return; }
  if (raiz.id === 'torre') return acaoTorre(m);
  if (m === 'menu' || m === 'volta') { (raiz.id === 'opcoes' ? $('#fecharOpcoes') : raiz.id === 'painel' ? $('#continuar') : m === 'volta' ? (jogo.andar ? $('#aoMenu') : $('#trocar')) : $('#revanche')).click(); return; }
  andarFoco(raiz, m);
}
function acaoTorre(m) {
  const b = document.activeElement; if (m === 'volta') { tocar('volta'); return torre.voltar(); } if (m === 'menu') return ($('#torre .principal') || b)?.click();
  if (b?.gira && (m === 'esq' || m === 'dir')) { tocar('menu'); return b.gira(m === 'dir' ? 1 : -1); } if (!/nivel|ajuda/.test(m)) andarFoco($('#torre'), m);
}
// anda para o botão mais próximo naquela direção
function andarFoco(raiz, m) {
  const L = [...raiz.querySelectorAll('button,input')].filter((b) => !b.hidden && b.offsetParent), at = L.indexOf(document.activeElement);
  if (at < 0) { L[0]?.focus(); if (m === 'ok') L[0]?.click(); return; }
  if (L[at].type === 'range' && (m === 'esq' || m === 'dir')) { L[at].value = +L[at].value + (m === 'dir' ? 5 : -5); L[at].oninput(); return; }
  if (m === 'ok') { L[at].click(); return; }
  const c = (b) => { const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, [x, y] = c(L[at]), hor = m === 'esq' || m === 'dir', s = m === 'dir' || m === 'baixo' ? 1 : -1; let melhor = null, nota = 1e9;
  for (const b of L) { const [bx, by] = c(b), f = (hor ? bx - x : by - y) * s, l = Math.abs(hor ? by - y : bx - x); if (f > 8 && f + l * 2.5 < nota) { nota = f + l * 2.5; melhor = b; } }
  melhor?.focus();
}
function estoura(p, pos) { fx.explosao(pos, p.cor, (p.fogo ? 2.2 : 1.4) + p.bola); if (p.fogo) { labareda(fx, pos, 1.6, null, 18); fx.onda(pos, FOGO.claro, 6, 0.4); fx.tremor = Math.max(fx.tremor, 0.6); if (pos.y < 2.5) arena.marcar(V(pos.x, 0, pos.z), 2.4, '#2a1a12'); } tocar('blast_forte'); }
function limparProjeteis() { jogo.projeteis.forEach(guardar); jogo.projeteis.length = 0; }
function irMenu(e = 0) { limparFinal(jogo); for (const x of entradas) x.ativa = false; jogo.dois = false; jogo.andar = null; combosDe = 0; dividir(); $('#hud').hidden = $('#fim').hidden = $('#painel').hidden = true; $('#menu').hidden = false; limparProjeteis(); arena.reiniciar(); Object.assign(jogo, { fase: 'menu', pausado: false, choque: null, lento: 1, cine: null }); document.body.classList.remove('cine'); posarMenu(); irEtapa(e); }
function pausar(v, quem = donoTeclado()) { if (!['luta', 'intro'].includes(jogo.fase)) return; jogo.pausado = v; if (jogo.dois) verDe(quem); else combosDe = 0; $('#painel').hidden = !v; if (v) abaPainel('combos'); $('#painelTitulo').textContent = 'Jogo pausado'; $('#sair').hidden = $('#verOpcoes').hidden = false; $('#sair').textContent = jogo.andar ? 'Voltar à torre' : 'Menu principal'; for (const e of entradas) e.limpar(); if (v) $('#continuar').focus(); else document.activeElement?.blur(); }

jogo.encerrar = () => { jogo.ganhou(jogo.cine.a); document.body.classList.remove('cine'); $('#final').hidden = true; encerrar(); }; jogo.comecar = comecar; document.querySelectorAll('#nivel button').forEach((b) => { b.onclick = () => mudarNivel(+b.dataset.n); }); $('#revanche').onclick = () => { if (jogo.andar?.ganhou) voltarTorre(true); else comecar(); }; $('#trocar').onclick = () => irMenu(0); $('#aoMenu').onclick = () => irMenu(-1); $('#sair').onclick = () => (jogo.andar ? voltarTorre() : irMenu(-1));
$('#verControles').onclick = () => { $('#painel').hidden = false; abaPainel('comandos'); $('#painelTitulo').textContent = 'Controles'; $('#sair').hidden = $('#verOpcoes').hidden = true; $('#continuar').focus(); };
// tabela de comandos, conforme o esquema escolhido
function tabelaControles() {
  const t = ESQUEMAS[entrada.esquema].t, m = t.carregar, aparelho = entrada.ps ? 'PlayStation' : 'Xbox'; $('#comoVer [data-v=controle]').textContent = aparelho;
  const basico = [['Mover', 'W A S D', 'LS'], ['Câmera', '', 'RS'], ['Soco e chute. Cada golpe que acerta abre um caminho: veja a aba Combos', 'J e N', 'X e B'], ['Golpe esmagador (cima = alto, baixo = baixo)', 'segure J ou N', 'segure X ou B'], ['Rajada de ki. Segurada: laser contínuo dos olhos, que gasta muito ki (Dedos), várias seguidas (Marcão) ou bola de fogo gigante (Boris)', 'K', 'Y'], ['Passo. Segurado corre, gastando ki', 'Shift', 'A'], ['Defesa (cima = alta, baixo = baixa)', 'L', t.defesa], ['Percepção: desvia sozinho, gastando ki', 'segure H', 'segure ' + t.percep + ' (aperte o analógico)'], ['Subir / descer', 'Espaço / C', t.subir + ' / ' + t.descer], ['Carregar ki', 'U', m], ['Pausa, com a lista de combos', 'Esc ou Tab', '☰ ou CRUZ'], ['Recomeçar o Treino', 'R', '⧉']];
  const segundo = [['Mover', 'Setas'], ['Soco, chute e ki', '1, 2 e 3'], ['Passo', '0'], ['Defesa', '4'], ['Carregar ki', '5'], ['Raio especial', '6'], ['Habilidade', '7'], ['Percepção', '8'], ['Ataque especial', '9'], ['Subir e descer', '+ e Enter'], ['Vingança', 'vírgula (Del)']];
  const tecnicas = [['Ataque especial, com cena (Fúria de Aço, Final Flash, Tempestade Final). No round que fecha a luta, vira Ultimate', '5 barras, 1 por round', 'P', m + ' + B'], ['Raio especial', '3 barras', 'I', m + ' + Y'], ['Habilidade: Sopro Congelante (Dedos), Agarrão (Marcão) ou Passo do Trovão (Boris)', '2 estoques', 'O', m + ' + X'], ['Dragon Dash: voa até o rival', 'ki', 'U + Shift', m + ' + A'], ['Z Burst Dash: surge atrás do rival', '1 barra', 'U + Shift Shift', m + ' + A A'], ['Investida Desaparecedora', '1 barra, espera de 4 s', 'J + Shift juntos', 'X + A juntos'], ['Perseguir o rival arremessado', 'ki', 'J ou N', 'X ou B'], ['Z Counter: defesa no instante do golpe', 'ki', 'L', t.defesa], ['Super Contra-ataque: apanhando, na hora do golpe', 'grátis', 'W + J', '↑ + X'], ['Escapar do agarrão', 'grátis', 'J várias vezes', 'X várias vezes'], ['Vingança: apanhando, a qualquer hora', '2 estoques', 'F', 'R3 (aperte o analógico)']];
  const linha = (l) => '<tr>' + l.map((x, i) => `<td>${i === l.length - 1 ? xb(x) : x}</td>`).join('') + '</tr>', tab = (nome, cab, ls) => `<table><caption>${nome}</caption><thead><tr>${cab.map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>${ls.map(linha).join('')}</tbody></table>`;
  $('#tabelas').innerHTML = tab('Básico', ['Ação', 'Teclado', aparelho], basico) + tab('Técnicas', ['Golpe', 'Custo', 'Teclado', aparelho], tecnicas) + tab('Jogador 2, com os dois no teclado', ['Ação', 'Teclado numérico'], segundo);
  document.querySelectorAll('#esquemas button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.e === entrada.esquema));
}
document.querySelectorAll('#esquemas button').forEach((b) => { b.onclick = () => { entrada.esquema = entrada2.esquema = b.dataset.e; salvar(); tabelaControles(); if (jogo.fase !== 'menu') dica(true); tocar('escolhe'); }; });
tabelaControles();
// os ícones seguem o aparelho em uso: PlayStation, Xbox ou teclado. Trocar de aparelho desfaz a escolha manual da lista de combos
let aparelhoAntes = '';
function seguirAparelho() {
  const a = entrada.olhar(jogo.pausado || jogo.fase === 'menu' || jogo.fase === 'fim') + entrada2.olhar(); if (a === aparelhoAntes) return; aparelhoAntes = a; escolha.verCombos = null;
  tabelaControles(); if (!$('#painel').hidden) pintarCombos(); if (jogo.fase === 'menu') pintarMenu(); else if (jogo.treino) dica(true);
}
$('#continuar').onclick = () => { if (jogo.pausado) pausar(false); else { $('#painel').hidden = true; if (etapa < 0) INICIO.find((b) => b.dataset.a === 'controles').focus(); else if (etapa === 2) $('#irLuta').focus(); } };
const TECLA_MENU = { ArrowLeft: 'esq', KeyA: 'esq', ArrowRight: 'dir', KeyD: 'dir', ArrowUp: 'cima', KeyW: 'cima', ArrowDown: 'baixo', KeyS: 'baixo', KeyJ: 'ok', Escape: 'volta', KeyQ: 'nivel-', KeyE: 'nivel+' };
addEventListener('keydown', (e) => {
  if (jogo.fase !== 'menu' || !$('#painel').hidden || !$('#opcoes').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
  if (torre.aberta) { const m = e.code === 'Enter' ? null : TECLA_MENU[e.code]; if (m && !(m === 'ok' && e.repeat)) { e.preventDefault(); e.stopImmediatePropagation(); if (m === 'ok') document.activeElement?.click(); else acaoTorre(m); } return; }
  pintarMenu(); let m = TECLA_MENU[e.code];
  if (e.code === 'Enter' && (document.activeElement === document.body || $('#menu').classList.contains('pronto'))) m = 'ok'; if (!m) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat || /esq|dir|cima|baixo/.test(m)) acaoMenu(m);
});
addEventListener('keydown', (e) => { if (e.repeat) return; if (e.code === 'Escape') { if (!$('#opcoes').hidden) abrirOpcoes(false); else if (jogo.fase === 'menu') $('#painel').hidden = true; else pausar(!jogo.pausado); } if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey && jogo.treino && jogo.fase === 'luta' && !jogo.pausado) comecar(); if (e.code === 'KeyM' && !(jogo.fase === 'luta' && !jogo.pausado)) mudo(!som.mudo); });
addEventListener('blur', () => { if (jogo.fase === 'luta' && !jogo.demo) pausar(true); });
async function testarModelo(url, nome) {
  const cfg = { ...PERSONAGENS[escolha.p[0]] ?? PERSONAGENS[0], id: 'teste', nome, estilo: 'Modelo em teste', modelo: url, giro: 0 }, i = PERSONAGENS.length; elenco[i] = cfg; escolha.fotos[i] = null;
  $('#recado').textContent = 'Abrindo o modelo…'; escolha.p[0] = cur = i; etapa = 0; desenharMenu(); await vestirMenu(0); const c = jogo.l[0].corpo; escolha.fotos[i] = foto(c); desenharMenu();
  $('#recado').textContent = c.aviso || 'Modelo aberto e com esqueleto reconhecido. Ele vale até você recarregar a página. Para deixar fixo, siga o LEIAME.'; return c;
}
jogo.testarModelo = testarModelo;
jogo.vestir = (lado, i) => { escolha.p[lado] = i; return vestirMenu(lado); }; // usado nos testes
$('#arquivo').onchange = (e) => { const f = e.target.files[0]; if (f) testarModelo(URL.createObjectURL(f), f.name.replace(/\.glb$/i, '').slice(0, 14)); e.target.value = ''; };

/* ---------- simulação ---------- */
const NADA = { x: 0, z: 0 };
function simular(dt) {
  const [a, b] = jogo.l; jogo.t += dt; jogo.tFase += dt;
  if (jogo.fase === 'intro') { while (jogo.roteiroI.length && jogo.tFase >= jogo.roteiroI[0][0]) jogo.roteiroI.shift()[1](); }
  if (jogo.fase === 'intro' && jogo.tFase > jogo.introFim) { dizer('narrador', 'lutem'); jogo.fase = 'luta'; jogo.tFase = 0; a.muda('livre'); b.muda('livre'); letreiro('Lutem!', 0.8); }
  const cmd = [a, b].map((l, i) => { const h = !jogo.demo && (i === 0 || jogo.dois) ? entradas[i].ler() : null; if (h && jogo.fase === 'intro' && jogo.quemFala && (h.socoP || h.defesaP || h.kiP)) { calar(); jogo.tFase = jogo.introFim - jogo.anuncio; jogo.roteiroI.splice(0, jogo.roteiroI.length - 1); } if (jogo.fase !== 'luta') return NADA; return h || jogo.ia[i].pensar(dt, l, jogo); });
  if (jogo.treino) dica(); else { $('#dica').innerHTML = ''; dicaDe = null; } // na luta valendo, nenhum comando na tela
  // treino: ki volta rápido e a vida enche 1,5 s depois do último golpe
  if (jogo.treino && jogo.fase === 'luta') for (const l of jogo.l) { if (l.estado === 'livre') l.ki = Math.min(REGRAS.ki, l.ki + 60 * dt); l.hab = REGRAS.habMax; if (l.tCombo < -0.4) l.vida = REGRAS.vida; }
  if (jogo.cine) { jogo.cine.passo(dt); if (!jogo.cine) { document.body.classList.remove('cine'); soltarCam(); } return; }
  choque(dt, a, b, cmd); a.atualizar(dt, cmd[0]); if (!jogo.cine) b.atualizar(dt, cmd[1]); if (jogo.cine) return;
  for (let i = jogo.projeteis.length - 1; i >= 0; i--) {
    const p = jogo.projeteis[i], o = p.de.alvo, pos = p.m.position; p.t += dt; let fim = p.t > 2.2;
    const passos = 2; for (let k = 0; k < passos && !fim; k++) {
      pos.addScaledVector(p.vel, dt / passos); const c = o.meio(V());
      if (c.distanceTo(pos) < 0.95 + p.bola * 0.45) { const r = o.receber(p.bola ? { dano: REGRAS.bolaDano * (0.6 + p.bola * 0.6) * p.de.cfg.energia, dir: p.vel.clone().normalize(), tipo: 'forte', lanca: 26, de: p.de } : { dano: (p.dano ?? REGRAS.rajadaDano) * p.de.cfg.energia, dir: p.vel.clone().normalize(), tipo: 'rajada', de: p.de }); if (r === 'acertou' || r === 'defendeu') { fim = true; if (p.bola) { estoura(p, pos); } } }
      else if (pos.y < 0.1 || arena.pedraEm(pos, 0)) { if (p.bola) { estoura(p, pos); } fx.impacto(pos, p.cor, 0.3); if (pos.y < 0.4) fx.po(pos, 0.6); fim = true; }
    }
    if (p.fogo) labareda(fx, pos, p.m.scale.x, p.vel, p.bola ? 3 : 1);
    else if (Math.random() < 0.5) fx.fagulhas.solta(pos, p.vel.clone().multiplyScalar(0.25).add(V(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).multiplyScalar(5)), p.cor, { vida: 0.35, larg: 0.012, g: 6 });
    if (!p.laser) luzes.pisca(pos, p.cor, 9 + p.bola * 22, 16, 0.05); if (fim) { guardar(p); jogo.projeteis.splice(i, 1); }
  }
  // o relógio para nas cenas, na disputa de raios e enquanto alguém solta o especial
  if (jogo.fase === 'luta' && jogo.tempo !== null && !jogo.choque && a.estado !== 'especial' && b.estado !== 'especial' && (jogo.tempo = Math.max(0, jogo.tempo - dt)) <= 0) jogo.esgotou();
  if (jogo.fase === 'ko' && jogo.empate) { if (jogo.tFase > 1.7 && !jogo.falouEmpate) { jogo.falouEmpate = true; letreiro('Empate!', 1.6); dizer('narrador', 'empate'); } if (jogo.tFase > 3.6) { jogo.falouEmpate = false; iniciarRound(); } }
  else if (jogo.fase === 'ko') {
    if (jogo.tFase > 0.5) jogo.lento = 1;
    if (jogo.tFase > 2 && jogo.vencedor.estado !== 'vitoria') { jogo.vencedor.muda('vitoria'); { const v = jogo.vencedor, perfeito = v.vida >= REGRAS.vida; const ev = perfeito && duracaoFala('narrador', 'perfeito') ? 'perfeito' : 'vence_' + v.cfg.id; dizer('narrador', ev); jogo.fimNarra = 2 + Math.max(duracaoFala('narrador', ev), 0.2); jogo.falaFim = jogo.acabou ? v : null; } jogo.vencedor.dir.subVectors(cam.position, jogo.vencedor.pos).setY(0).normalize(); }
    if (jogo.falaFim && jogo.tFase > jogo.fimNarra) { jogo.fala(jogo.falaFim, 'vitoria'); jogo.falaFim = null; }
    if (jogo.tFase > Math.max(4.2, (jogo.fimNarra || 0) + 0.3)) { if (jogo.acabou) encerrar(); else { jogo.round++; clarao(0.6); iniciarRound(); } }
  }
}
// tela de resultado
function encerrar() {
  { const a = jogo.l[0]; jogo.fase = 'fim'; const v = jogo.vencedor, ganhou = v === a; for (const x of entradas) x.ativa = false; $('#hud').hidden = true; $('#fim').hidden = false; $('#fim h2').textContent = jogo.demo ? v.cfg.nome + ' venceu!' : jogo.dois ? `Jogador ${ganhou ? 1 : 2} venceu!` : ganhou ? 'Você venceu!' : 'Você perdeu'; $('#fim p').textContent = `${jogo.alvo > 1 ? `Rounds: ${jogo.vit[0]} a ${jogo.vit[1]}. ` : ''}${jogo.dois ? jogo.l.map((l, i) => `J${i + 1} ${l.cfg.nome}: maior combo ${l.stats.maiorCombo}, dano ${Math.round(l.stats.dano)}.`).join(' ') : `Seu maior combo: ${a.stats.maiorCombo} golpes. Dano causado: ${Math.round(a.stats.dano)}.`}`; 
    const A = jogo.andar; $('#trocar').hidden = !!A; $('#revanche').textContent = 'Revanche';
    if (A) { A.ganhou = ganhou; torre.resultado(ganhou); $('#fim h2').textContent = !ganhou ? 'Você caiu' : A.chefe ? 'Você venceu o chefão!' : `Andar ${torre.s.andar} vencido!`; $('#revanche').textContent = !ganhou ? 'Tentar de novo' : A.chefe ? 'Chegar ao topo' : 'Subir'; }
    $('#revanche').focus(); }
}
// dois raios ao mesmo tempo viram disputa de força
function choque(dt, a, b, cmd) {
  let c = jogo.choque; const fogo = (l) => l.raio?.fase === 'fogo';
  if (!c) { if (!(fogo(a) && fogo(b)) || a.dist < 3) return; c = jogo.choque = { pos: 0.5, t: 0 }; a.raio.choque = b.raio.choque = true; $('#choque').hidden = false; $('#choque').style.setProperty('--c1', a.cfg.corUI || a.cfg.cor); $('#choque').style.setProperty('--c2', b.cfg.corUI || b.cfg.cor); tocar('raio'); clarao(0.6); }
  c.t += dt; const forca = (l, k) => (k.forca ? k.forca * dt * (0.7 + Math.random() * 0.6) : k.socoP || k.chuteP || k.raioP || k.kiP || k.esp2P ? 1 : 0) * 0.03 * l.cfg.energia;
  c.pos += forca(a, cmd[0]) - forca(b, cmd[1]);
  const d = Math.max(1, a.raio.orig.distanceTo(b.raio.orig)); a.raio.comp = d * c.pos; b.raio.comp = d * (1 - c.pos); a.raio.t = b.raio.t = 0.2;
  const p = V().lerpVectors(a.raio.orig, b.raio.orig, c.pos); if (Math.random() < 0.5) fx.impacto(p, Math.random() < 0.5 ? a.corR : b.corR, 0.7); fx.brilho.solta(p, V(), fx.cor('#ffffff'), 5, 0.08);
  $('#choque i').style.width = Math.min(100, Math.max(0, c.pos * 100)) + '%';
  if (c.pos > 0.88 || c.pos < 0.12 || c.t > 6) {
    const g = c.pos >= 0.5 ? a : b, q = g.alvo; jogo.choque = null; $('#choque').hidden = true; q.pararRaio(); g.raio.choque = false; g.raio.t = 0.1; q.atordoado = 1; q.muda('atingido'); fx.explosao(p, g.corR, 4); tocar('explosao'); clarao(0.5);
  }
}

/* ---------- câmera ---------- */
// uma vista por jogador; a segunda só trabalha com a tela dividida. Cenas, falas, disputa de raios e K.O. usam a tela inteira
const vistas = [cam, cam2].map((c, i) => ({ cam: c, i, giro: 0, alto: 0, yaw: i ? 0 : Math.PI, pronta: false, plano: '', pos: V(), olha: V() })), qPos = V(), qOlha = V(), soltarCam = () => { for (const v of vistas) v.pronta = false; }; let tTremor = 0;
let partida = false; // tela dividida agora?
function dividir() {
  const d = !!jogo.dois && !jogo.cine && !jogo.choque && (jogo.fase === 'luta' || (jogo.fase === 'intro' && !jogo.roteiroI.length)); if (d === partida) return; partida = d; document.body.classList.toggle('dividido', d); soltarCam();
}
function camera(dt, vista = vistas[0]) {
  const a = jogo.l[vista.i], b = jogo.l[1 - vista.i], { cam, pos: cPos, olha: cOlha } = vista, olho = entradas[vista.i].camera; let fov = partida ? 64 : 58, k = 9, corte = !vista.pronta;
  if (jogo.fase === 'intro' && jogo.quemFala) { const q = jogo.quemFala, g = Math.atan2(q.dir.x, q.dir.z) + 0.4, d = 2.7 - Math.min(0.5, jogo.tFase * 0.12), h = q.cfg.altura; corte ||= jogo.focoAntes !== q; jogo.focoAntes = q; qPos.set(q.pos.x + Math.sin(g) * d, q.pos.y + h * 0.72, q.pos.z + Math.cos(g) * d); qOlha.copy(q.pos).setY(q.pos.y + h * 0.8); fov = 40; k = 6; }
  else if (jogo.cine) { const c = jogo.cine.cam; qPos.copy(c.pos); qOlha.copy(c.olha); fov = c.fov; k = c.k; corte = c.corte; c.corte = false; }
  else if (jogo.fase === 'ko' || jogo.fase === 'fim') {
    const v = jogo.vencedor, q = v.alvo;
    if (jogo.tFase < 2) { const g = jogo.tFase * 0.5; qPos.set(q.pos.x + Math.sin(vista.yaw + 2 + g) * 6, q.pos.y + 2.4, q.pos.z + Math.cos(vista.yaw + 2 + g) * 6); qOlha.copy(q.pos).setY(q.pos.y + 0.9); k = 5; }
    else { const g = Math.atan2(v.dir.x, v.dir.z) + 0.35; qPos.set(v.pos.x + Math.sin(g) * 3.4, v.pos.y + 1.2, v.pos.z + Math.cos(g) * 3.4); qOlha.copy(v.pos).setY(v.pos.y + 1.15); fov = 46; k = 4; }
  } else {
    const alvoYaw = Math.atan2(a.dir.x, a.dir.z), dif = Math.atan2(Math.sin(alvoYaw - vista.yaw), Math.cos(alvoYaw - vista.yaw)); vista.yaw += dif * (1 - Math.exp(-dt * 8));
    // analógico direito espia em volta; ao soltar, a câmera volta a mirar o rival
    const kc = 1 - Math.exp(-dt * 6); vista.giro += (olho.x * -1.5 - vista.giro) * kc; vista.alto += (olho.y * 2.4 - vista.alto) * kc;
    const fx_ = Math.sin(vista.yaw + vista.giro), fz = Math.cos(vista.yaw + vista.giro), dx = b.pos.x - a.pos.x, dy = b.pos.y - a.pos.y, dz = b.pos.z - a.pos.z, dist = Math.hypot(dx, dy, dz) || 1, perto = Math.max(0, 1 - dist / 9), inc = Math.max(-0.75, Math.min(0.75, dy / dist));
    const atras = 4.3 + perto * 1.1 - Math.abs(inc) * 0.9, ld = (0.95 + perto * 1.9) * (partida ? 0.62 : 1); // na meia tela sobra menos lado
    qPos.set(a.pos.x - fx_ * atras - fz * ld, Math.max(0.35, a.pos.y + 2.15 - inc * 4.2 + vista.alto), a.pos.z - fz * atras + fx_ * ld);
    const m = Math.min(dist, 16) * 0.5 / dist; qOlha.set(a.pos.x + dx * m, a.pos.y + 1.15 + dy * m, a.pos.z + dz * m);
    if (a.dashing) fov = partida ? 73 : 68;
    if (a.vel.lengthSq() > 400) k = 20;
    if (a.raio?.fase === 'fogo') { qPos.x -= fx_ * 1.4 + fz * 1.1; qPos.z -= fz * 1.4 - fx_ * 1.1; qPos.y += 0.5; fov = 64; }
    if (jogo.choque) { const l = Math.min(dist * 0.75 + 5, 40); qPos.set(a.pos.x + dx * 0.4 - fz * l, Math.max(1, (a.pos.y + b.pos.y) / 2 + 3 + l * 0.12), a.pos.z + dz * 0.4 + fx_ * l); qOlha.set(a.pos.x + dx / 2, a.pos.y + dy / 2 + 1, a.pos.z + dz / 2); k = 5; }
    else if ((a.raio?.fase === 'carga' || (a.estado === 'especial' && a.t < 0.78)) && !jogo.demo) { if (vista.plano !== 'close') { corte = true; vista.plano = 'close'; } const z = 3.1 - a.t * 0.8; qPos.set(a.pos.x + fx_ * z + fz * -1.5, a.pos.y + 1.25, a.pos.z + fz * z + fx_ * 1.5); qOlha.set(a.pos.x, a.pos.y + 1.2, a.pos.z); fov = 50; }
    else if (vista.plano === 'close') { vista.plano = ''; corte = true; }
  }
  const f = corte ? 1 : 1 - Math.exp(-dt * k); cPos.lerp(qPos, f); cOlha.lerp(qOlha, corte ? 1 : 1 - Math.exp(-dt * (k + 4))); vista.pronta = true;
  if (jogo.fase !== 'menu') { const p = arena.pedraEm(cPos, 0.2); if (!p) cPos.y = Math.max(0.3, cPos.y); }
  cam.position.copy(cPos); const t = calmo ? 0 : fx.tremor * 0.35; if (!vista.i) tTremor += dt; cam.position.x += (Math.sin(tTremor * 47) + Math.sin(tTremor * 83 + 2)) * 0.25 * t; cam.position.y += (Math.sin(tTremor * 59 + 1) + Math.sin(tTremor * 71 + 4)) * 0.25 * t; cam.lookAt(cOlha);
  cam.fov += (fov - cam.fov) * (corte ? 1 : 1 - Math.exp(-dt * 7)); cam.aspect = innerWidth / innerHeight / (partida ? 2 : 1); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}
/** desenha a luta: inteira, ou uma metade para cada jogador */
const centro = V();
function desenharLuta() {
  if (!partida) { arena.desobstruir(cam.position, jogo.fase === 'ko' ? jogo.vencedor.alvo.pos : jogo.l[0].pos); imagem.desenhar(cena, cam); return; }
  // perto um do outro, a mesma sombra serve para as duas metades; longe, cada um tem a sua
  const [a, b] = jogo.l, juntos = a.pos.distanceTo(b.pos) < 30;
  imagem.desenhar(cena, cam, vistas.map((v, i) => ({ cam: v.cam, x: i / 2, larg: 0.5, antes() {
    const l = jogo.l[i]; arena.atualizar(jogo.t, juntos ? centro.lerpVectors(a.pos, b.pos, 0.5) : l.pos); arena.ceu.position.set(l.pos.x, 0, l.pos.z); arena.desobstruir(v.cam.position, l.pos); fx.virar(v.cam); render.shadowMap.autoUpdate = !(i && juntos);
  } })));
  render.shadowMap.autoUpdate = true;
}



/* ---------- placar ---------- */
const comboVisto = [0, 0]; // número de golpes na tela
 const tela = V();
function hud() {
  jogo.l.forEach((l, i) => { const e = $(i ? '.p2' : '.p1'); $('.cheia', e).style.transform = `scaleX(${l.vida / REGRAS.vida})`; $('.fant', e).style.transform = `scaleX(${l.vidaFantasma / REGRAS.vida})`; $('.ki i', e).style.transform = `scaleX(${l.ki / REGRAS.ki})`; [...$('.hab', e).children].forEach((x, k) => { x.style.setProperty('--n', Math.max(0, Math.min(1, l.hab - k))); x.classList.toggle('ok', l.hab >= k + 1); }); { const q = $('.laser', e); q.hidden = !l.pod.olhos; if (l.pod.olhos) { $('i', q).style.transform = `scaleX(${l.cargaL})`; q.classList.toggle('vazio', l.recarga && !l.laser); q.classList.toggle('nega', l.negou > 0); } } $('.esp', e).classList.toggle('usado', !l.temEspecial); e.classList.toggle('baixa', l.vida < 300); e.classList.toggle('cheio', l.ki >= REGRAS.ki - 0.5); });
  if (!jogo.treino) { const s = jogo.tempo === null ? '∞' : String(Math.ceil(jogo.tempo)), e = $('#tempo b'); if (e.textContent !== s) { e.textContent = s; e.classList.toggle('acaba', jogo.tempo !== null && jogo.tempo <= 10); } document.querySelectorAll('#tempo span').forEach((p, i) => [...p.children].forEach((u, k) => u.classList.toggle('ok', jogo.vit[i] > k))); }
  jogo.l.forEach((a, i) => {
    const b = a.alvo, suf = i ? '2' : '', cb = $('#combo' + suf), al = $('#alvo' + suf), ln = $('#linhas' + suf); if (i && !jogo.dois) { cb.style.opacity = ln.style.opacity = 0; al.hidden = true; return; }
    const n = b.comboTomado; if (n >= 2 && n !== comboVisto[i]) { cb.innerHTML = `${n}<small> golpes</small>`; cb.style.opacity = 1; } if (n < 2) cb.style.opacity = 0; comboVisto[i] = n;
    const larg = partida ? innerWidth / 2 : innerWidth; tela.copy(b.pos); tela.y += b.cfg.altura + 0.45; tela.project(vistas[i].cam); const fora = (jogo.dois && !partida) || tela.z > 1 || Math.abs(tela.x) > 1.02 || Math.abs(tela.y) > 1.02 || jogo.fase !== 'luta' || a.raio?.fase === 'carga' || jogo.cine; al.hidden = !!fora;
    if (!fora) { al.style.transform = `translate(${(tela.x + 1) / 2 * larg + i * larg}px,${(1 - tela.y) / 2 * innerHeight}px)`; $('span', al).textContent = a.dist > 6 ? Math.round(a.dist) + ' m' : ''; }
    ln.style.opacity = a.dashing && !calmo && (!i || partida) ? 0.75 : 0;
  });
}

/* ---------- laço ---------- */
let sobra = 0;
/* A luta anda em passos fixos de 1/60 s, mas o monitor pode ter 75, 144 ou 165 Hz, e nem a 60 os quadros caem na hora exata. Sem isto, há quadros com nenhum passo e outros com dois, e o lutador treme.
   Por isso a tela mostra sempre o ponto entre os dois últimos passos; depois de desenhar, tudo volta ao valor real. Quem andou mais que PULO num passo se teletransportou: aparece direto no lugar novo */
const PULO = 1.8, meio = (ant, v, u) => { if (ant.distanceToSquared(v) < PULO * PULO) v.lerpVectors(ant, v, u); };
let camAntes = null;
function guardarPasso() {
  for (const l of jogo.l) l.guardar(); for (const p of jogo.projeteis) (p.antes ||= V()).copy(p.m.position);
  const c = jogo.cine; if (c) { if (camAntes?.c !== c) camAntes = { c, pos: V(), olha: V() }; camAntes.pos.copy(c.cam.pos); camAntes.olha.copy(c.cam.olha); } else camAntes = null;
}
function entrePassos(u) {
  const volta = jogo.l.map((l) => l.entre(u, meio)), mexe = (ant, v) => { const real = v.clone(); meio(ant, v, u); volta.push(() => v.copy(real)); };
  for (const p of jogo.projeteis) if (p.antes) mexe(p.antes, p.m.position);
  const c = jogo.cine; if (c && camAntes?.c === c) { mexe(camAntes.pos, c.cam.pos); mexe(camAntes.olha, c.cam.olha); }
  return () => volta.forEach((f) => f());
}
function quadro(real, desenhar = true) {
  reger();
  if (jogo.pausado || !jogo.l[0] || !jogo.l[1]) { if (jogo.l[0] && jogo.l[1] && desenhar) desenharLuta(); return; }
  let dt = real; if (jogo.gelo > 0) { jogo.gelo -= real; dt = 0; } dt *= jogo.fase === 'ko' && jogo.lento < 1 ? jogo.lento : 1;
  if (jogo.fase === 'ko' && jogo.lento < 1) jogo.tFase += real * 0.5;
  if (jogo.fase === 'menu') jogo.t += real; else { sobra += dt; let n = 0; while (sobra >= PASSO && n++ < 5) { sobra -= PASSO; guardarPasso(); simular(PASSO); } if (n >= 5) sobra = 0; }
  const voltar = jogo.fase === 'menu' ? null : entrePassos(sobra / PASSO);
  for (const l of jogo.l) { l.desenhar(dt, voltar ? jogo.t - PASSO + sobra : jogo.t); if (jogo.fase === 'menu') l.aura.atualizar(real); }
  dividir(); if (jogo.fase !== 'menu') { camera(real); if (partida) camera(real, vistas[1]); } fx.atualizar(jogo.gelo > 0 ? real * 0.3 : dt || (jogo.fase === 'menu' ? real : 0)); if (jogo.fase !== 'menu') { arena.atualizar(jogo.t, jogo.l[0].pos); hud(); }
  for (const l of jogo.l) if (l.cfg.sombra && l.corpo.raiz.visible) for (const s of [1, -1]) { const p = l.corpo.rosto(s, V()), d = V().subVectors(jogo.fase === 'menu' ? camB.position : cam.position, p), n = d.length(); if (d.dot(l.dir) > 0) fx.brilho.agora(p.addScaledVector(d, Math.min(0.3, 0.09 / n)), fx.cor(l.cfg.sombra), 0.16); }
  // brilho nos olhos: com a pose deste quadro já pronta, exatamente sobre a pupila; só a profundidade vem para a frente
  if (jogo.brilhoOlhos) { const { l, tam } = jogo.brilhoOlhos; jogo.brilhoOlhos = null; for (const s of [1, -1]) { const p = l.corpo.rosto(s, V()), d = V().subVectors(cam.position, p), n = d.length(); fx.brilho.agora(p.addScaledVector(d, Math.min(0.3, 0.09 / n)), fx.cor(l.corR), tam); } }
  claro *= Math.exp(-real * 5); $('#flash').style.opacity = claro < 0.02 ? 0 : claro;
  if (desenhar) { if (jogo.fase === 'menu') salao(real); else desenharLuta(); }
  voltar?.();
}
// usado nos testes: avança a luta sem esperar o relógio
jogo.avancar = (s, desenhar = true) => { for (let i = 1; i < s * 60; i++) quadro(PASSO, false); quadro(PASSO, desenhar); };
let ultimo = 0, lentos = 0; jogo.auto = true;
function laco(t) {
  requestAnimationFrame(laco); const real = Math.min(0.05, (t - ultimo) / 1000 || PASSO); ultimo = t; if (!jogo.auto) return; seguirAparelho();
  if (jogo.pausado || jogo.fase === 'menu' || jogo.fase === 'fim') { menuControle(); for (const e of entradas) { e.pausa = false; if (!jogo.pausado && jogo.fase !== 'menu' && jogo.fase !== 'fim') e.prender(); } } else entradas.forEach((e, i) => { if (e.pausa) { e.pausa = false; entrada.segurarMenu('menu'); if (!jogo.pausado) pausar(true, i); } });
  entradas.forEach((e, i) => { if (e.verLista) { e.verLista = false; if (['intro', 'luta'].includes(jogo.fase) && !jogo.pausado) { entrada.segurarMenu('cima'); pausar(true, i); } } });
  if (entrada.recomecar) { entrada.recomecar = false; if (jogo.treino && jogo.fase === 'luta' && !jogo.pausado) comecar(); }
  // se o computador não acompanha, tira a suavização das bordas e depois baixa a resolução aos poucos
  if (document.visibilityState === 'visible') { lentos = real > 0.024 ? lentos + 1 : Math.max(0, lentos - 1); if (lentos > 70 && imagem.aliviar()) lentos = 0; else if (lentos > 70 && escala > 0.7) { escala = Math.max(0.7, escala - 0.25); lentos = 0; medir(); } }
  quadro(real);
}

/* ---------- partida ---------- */
// desenha uma vez, escondido atrás do menu, tudo que aparece numa explosão: a placa de vídeo prepara isso agora, e não no meio da luta
function aquecerTudo() {
  aquecer(render); const vis = cenario.map((o) => o.visible), c = new THREE.PerspectiveCamera(70, 1, 0.1, 900), p = new THREE.Vector3(0, 1, 0); for (const o of cenario) o.visible = true; c.position.set(0, 3, 9); c.lookAt(p); c.updateMatrixWorld();
  arena.marcar(p, 2); fx.explosao(p, '#ff5533', 2); fx.explosao(p, '#000000', 2); fx.onda(p, '#ffffff', 2, 0.3); fx.pedra(p, 6, 0.6); fx.po(p, 1); fx.impacto(p, '#ff5533', 1); fx.relampago(p, c.position, '#ffffff'); const L = jogo.l.filter(Boolean), tiros = [novoTiro(), novaBola()]; for (const m of tiros) { m.position.copy(p); cena.add(m); } for (const l of L) { l.rv.mostrar(p, V(0, 0, -1), 5, 0.3, 0); l.aura.alvo = 1; l.aura.atualizar(1); }
  fx.atualizar(PASSO); fx.atualizar(PASSO); imagem.desenhar(cena, c);
  for (const l of L) { l.rv.esconder(); l.aura.alvo = 0; l.aura.atualizar(9); } for (const m of tiros) m.removeFromParent(); fx.filmes.apagar(); for (const d of fx.dl) d.vida = 0; fx.tremor = 0; fx.atualizar(3); fx.atualizar(PASSO); arena.reiniciar(); cenario.forEach((o, i) => { o.visible = vis[i]; });
}
(async () => {
  for (const p of elenco) prepararMusica('escolha', p); desenharMenu(); INICIO[0].focus(); await Promise.all([vestirMenu(0), vestirMenu(1)]); requestAnimationFrame(laco);
  for (let i = 0; i < PERSONAGENS.length; i++) { const c = await new Corpo(PERSONAGENS[i]).montar(); escolha.fotos[i] = foto(c); cena.add(c.raiz); vitrine.entra(new Lutador(PERSONAGENS[i], c, jogo)); }
  desenharMenu(); if (document.activeElement === document.body && etapa < 0) INICIO[0].focus(); aquecerTudo(); jogo.pronto = true; if (jogo.demo) comecar();
})();
