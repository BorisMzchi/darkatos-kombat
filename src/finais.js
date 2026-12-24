// Cenas finais (ultimate): tocam no lugar do último trecho do ataque especial quando ele vai matar o rival E esse round decide a luta (jogo.decide).
// dano = o dano que o último trecho daria; partes = trechos iguais aos dos ROTEIROS de especial.js. A última parte fica no ar até o jogador sair da tela de resultado.
import * as THREE from 'three';
import { tocar, dizer, duracaoFala, calar, abafar } from './som.js';
import { ROTEIRO } from './falas.js';
import { Terra, CENTRO } from './terra.js';
import { Astros, RS, RL } from './astros.js';
const $ = (s) => document.querySelector(s), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), suave = (k) => k * k * (3 - 2 * k), mix = (a, b, k) => a + (b - a) * k, ale = (a, b) => a + Math.random() * (b - a);
let terra, astros;

/** fala com legenda, cartão ULTIMATE e tela de resultado, a partir do segundo t0 da última parte */
function encerramento(c, t, t0, nome) {
  const id = c.a.cfg.id, fala = ROTEIRO[id]?.falas.find((f) => f.evento === 'final'), dura = Math.max(3, duracaoFala(id, 'final') + 0.5);
  // fala do lutador, "ULTIMATE!", o nome do ultimate e, por fim, quem venceu
  const t1 = t0 + dura, t2 = t1 + Math.max(1.1, duracaoFala('narrador', 'ultimate') - 0.35), t3 = t2 + Math.max(2.2, duracaoFala('narrador', 'ult_' + id) + 0.3), n = [t0, t1, t2, t3].filter((x) => t >= x).length;
  if (n === c.passoF) return; c.passoF = n;
  if (n === 1) { $('#legenda').textContent = fala?.texto || ''; c.jogo.fala(c.a, 'final'); }
  if (n === 2) { calar(); $('#legenda').textContent = ''; $('#final b').textContent = 'ULTIMATE'; $('#final span').textContent = ''; $('#final').hidden = false; tocar('gongo'); tocar('explosao'); c.clarao(0.5); abafar(t3 - t1); dizer('narrador', 'ultimate'); }
  if (n === 3) { $('#final span').textContent = nome; dizer('narrador', 'ult_' + id); }
  if (n === 4) { c.jogo.encerrar(); dizer('narrador', 'vence_' + id); }
}
/** desfaz tudo que uma cena final deixou no ar; pode chamar sempre */
export function limparFinal(jogo) { if (terra) terra.g.visible = false; if (astros) astros.g.visible = false; jogo.arena.ceu.visible = true; if (jogo.cine?.fera) jogo.cine.fera.g.visible = false; $('#final').hidden = true; $('#legenda').textContent = ''; document.body.classList.remove('final'); for (const l of jogo.l) if (l) l.corpo.raiz.visible = true; }

// explosão que mata o rival e abre a cena
function estouro(c, cor2, marca) { const { a, v, fx, jogo } = c; document.body.classList.add('final'); a.pararRaio(); c.dano(FINAIS[a.cfg.especial.cena].dano); v.vida = 0; c.clarao(1.2); for (const [r, cor] of [[15, a.corR], [10, cor2], [7, '#ffffff']]) fx.explosao(v.meio(V()), cor, r); fx.pedra(v.meio(V()), 60, 3, 22); fx.onda(v.pos, '#ffffff', 40, 1.2); fx.tremor = 1.4; jogo.arena.marcar(v.pos, 7, marca); tocar('explosao'); c.p0 = v.pos.clone(); c.tick = 0; }
function aoEspaco(c, qual) { c.clarao(0.8); astros.mostrar(qual); c.a.corpo.raiz.visible = c.v.corpo.raiz.visible = false; c.fx.tremor = 0; c.bateu = c.berrou = false; c.tick = 0; }
const fixa = (c, z, x = 0) => { c.cam.pos.copy(CENTRO).add(V(ale(-x, x), ale(-x, x), z)); c.cam.olha.copy(CENTRO); c.cam.fov = 45; c.cam.k = 40; if (c.t < 0.03) c.cam.corte = true; };
const lim = (x) => Math.min(1, Math.max(0, x));

export const FINAIS = {
  /* Dedos, Fim do Mundo: a visão de calor atravessa o chão, a Terra racha e explode, e ele sobe com as mãos na cintura no meio dos destroços */
  aco: { dano: 45, partes: [
    { dur: 1.7, ini(c) { const { a, v, fx, jogo } = c; document.body.classList.add('final'); a.pararRaio(); c.dano(45); v.vida = 0; c.clarao(1.2); for (const [r, cor] of [[13, a.corR], [9, '#ffb27a'], [6, '#ffffff']]) fx.explosao(v.meio(V()), cor, r); fx.pedra(v.meio(V()), 60, 3, 22); fx.onda(v.pos, '#ffffff', 40, 1.2); fx.tremor = 1.4; jogo.arena.marcar(v.pos, 7, '#2c1810'); tocar('explosao'); c.p0 = v.pos.clone(); c.tick = 0; terra ||= new Terra(jogo.cena); terra.comecar(); terra.g.visible = false; },
      passo(c, k, dt) { const { a, v, fx } = c, s = k ** 2.6; c.pose(v, 'caido', 14, true); c.pose(a, 'pairar', 6, false); fx.tremor = Math.max(fx.tremor, 0.6); if ((c.tick -= dt) <= 0) { c.tick = 0.13; const p = V(c.p0.x + ale(-1, 1) * (6 + 60 * k), 0, c.p0.z + ale(-1, 1) * (6 + 60 * k)); fx.explosao(p, Math.random() < 0.5 ? a.corR : '#ffb27a', 5 + k * 9); tocar('explosao'); }
        c.cam.pos.copy(c.p0).addScaledVector(c.lado, 26 + s * 60); c.cam.pos.y = 5 + s * 620; c.cam.olha.copy(c.p0); c.cam.olha.y = 3; c.cam.fov = 60; c.cam.k = 30; if (c.t < 0.03) c.cam.corte = true; } },
    { dur: 3.5, ini(c) { c.clarao(0.8); terra.g.visible = true; c.a.corpo.raiz.visible = c.v.corpo.raiz.visible = false; c.tick = 0; c.fx.tremor = 0; tocar('astro_racha'); }, // a câmera se afasta enquanto o planeta racha
      passo(c, k, dt) { const r = Math.max(0, (k - 0.16) / 0.84) ** 1.3, x = r * r * 1.6; terra.passo(dt, r, -1); if ((c.tick -= dt) <= 0) { c.tick = 0.5 - r * 0.3; tocar('tremor'); }
        c.cam.pos.copy(CENTRO).add(V(ale(-x, x), ale(-x, x), mix(84, 205, 1 - (1 - k) ** 2.4))); c.cam.olha.copy(CENTRO); c.cam.fov = 45; c.cam.k = 40; if (c.t < 0.03) c.cam.corte = true; } },
    { dur: 2.9, ini(c) { c.clarao(1.6); tocar('astro_estouro'); }, // explode
      passo(c, k, dt, t) { const x = 2.6 * (1 - k) ** 3; terra.passo(dt, 1, t); c.cam.pos.copy(CENTRO).add(V(ale(-x, x), ale(-x, x), 205)); c.cam.olha.copy(CENTRO); c.cam.fov = 45; c.cam.k = 40; c.cam.corte = c.t < 0.03; } },
    { dur: Infinity, ini(c) { c.a.corpo.raiz.visible = true; c.passoF = 0; c.a.pos.copy(CENTRO).add(V(0, -4.4, 201.6)); c.a.dir.set(0, 0, 1); tocar('vento'); }, // sobe com as mãos na cintura, com a câmera parada
      passo(c, _, dt, t) { const { a } = c, s = 1 - (1 - Math.min(1, t / 2.2)) ** 3; terra.passo(dt, 1, 2.9 + t); a.pos.y = CENTRO.y + mix(-4.4, -1.32, s) + Math.sin(t * 1.5) * 0.035 * s; a.dir.set(0, 0, 1); a.aura.alvo = 0;
        c.pose(a, 'heroi', 9, false, { head: [suave(Math.min(1, t / 2.4)) * -8 + 8, 0, 0], shinR: [22, 0, 0], legR: [-8, 0, 0], footL: [38, 0, 0], footR: [42, 0, 0] });
        c.cam.pos.copy(CENTRO).add(V(0, 0, 205)); c.cam.olha.copy(CENTRO); c.cam.fov = 45; c.cam.k = 40; c.cam.corte = c.t < 0.03; encerramento(c, t, 2.4, 'Fim do Mundo'); } },
  ] },
  /* Boris, Noite sem Lua: o dragão de raios sobe ao céu, engole a lua, e ele guarda a espada no escuro */
  tempestade: { dano: 120, partes: [
    { dur: 2, ini(c) { estouro(c, '#c9a6ff', '#1c0f33'); astros ||= new Astros(c.jogo.cena); const F = c.fera; F.g.visible = true; F.g.scale.setScalar(5); F.u.a.value = 1; F.u.nasce.value = 0; tocar('tempestade_rugido'); tocar('trovao'); },
      passo(c, k, dt, t) { const { a, v, fx, jogo } = c, F = c.fera; jogo.arena.tempestade(1, 6.5 + t); c.pose(v, 'caido', 14, true); c.pose(a, 'corteDesceFim', 10, true, null, { carga: 1 }); a.aura.alvo = 0.4; F.u.t.value = t; F.u.nasce.value = lim(t / 0.45); F.g.position.copy(c.p0); F.g.position.y = 3 + 210 * k ** 2.2; F.g.rotation.set(0, Math.atan2(c.dir.x, c.dir.z), 0); F.g.rotateX(-1.2); F.voar(t * 2, 0, 0.55); F.faiscar(fx, a.corR, 5, 2); fx.tremor = Math.max(fx.tremor, 0.3);
        if ((c.tick -= dt) <= 0) { c.tick = 0.28; tocar('asa'); fx.relampago(V(c.p0.x + ale(-14, 14), 70, c.p0.z + ale(-14, 14)), V(c.p0.x + ale(-9, 9), 0, c.p0.z + ale(-9, 9)), a.corR, 0.4, 0.3, 0.05); }
        c.cam.pos.copy(a.pos).addScaledVector(c.dir, -4.4).addScaledVector(c.lado, 2); c.cam.pos.y = 0.7; c.cam.olha.copy(F.g.position); c.cam.fov = 66; c.cam.k = 14; if (t < 0.03) c.cam.corte = true; } },
    { dur: 4.3, ini(c) { aoEspaco(c, 'lua'); c.fera.g.scale.setScalar(34); c.fera.g.visible = false; }, // engole a lua
      passo(c, k, dt, t) { const { a, fx } = c, F = c.fera, T = 2.5, abre = lim((t - 1) / 0.6) * (1 - lim((t - T + 0.05) / 0.12)), d = t < T ? -230 * (1 - lim((t - 0.9) / (T - 0.9))) ** 1.25 : (t - T) ** 1.4 * 75; F.g.visible = t > 0.9; F.u.t.value = t; F.u.nasce.value = 1; F.u.a.value = 1 - lim((t - 3.6) / 0.6); F.g.rotation.set(0, Math.PI / 2, 0); F.g.position.set(0, 0, 0); F.voar(t * 1.1, abre, 0.25); F.g.updateMatrixWorld(true); const g = F.goela(V()); F.g.position.copy(CENTRO).sub(g).add(V(d, Math.sin(t * 2) * 1.5 * lim(-d / 60), 0)); if (F.g.visible && F.u.a.value > 0.3) F.faiscar(fx, a.corR, 34, 2);
        if (t > 0.9 && !c.berrou) { c.berrou = true; tocar('tempestade_rugido'); } if (t > 0.9 && t < 3.6 && (c.tick -= dt) <= 0) { c.tick = 0.45; tocar('asa'); }
        if (t >= T && !c.bateu) { c.bateu = true; c.clarao(0.45); tocar('astro_estouro'); } astros.lua.visible = t < T + 0.06; astros.passo(dt); astros.u.brilho.value = c.bateu ? Math.max(0.3, 1 - (t - T) * 1.2) : 1; astros.fundo.visible = t < T + 0.06;
        fixa(c, 26 + 124 * suave(lim((t - 0.35) / 1.7)), c.bateu ? 2 * Math.max(0, 1 - (t - T) * 1.6) : 0); } },
    { dur: Infinity, ini(c) { const { a, v, jogo } = c; c.fera.g.visible = false; a.corpo.raiz.visible = v.corpo.raiz.visible = true; c.passoF = 0; a.pos.y = v.pos.y = 0; c.tick = 0.1; c.forte = true; c.luz = 0; c.guardou = false; jogo.arena.ceu.visible = false; astros.mostrar('noite', a.pos); astros.u.brilho.value = 0.45; for (const d of c.fx.dl) d.vida = 0; tocar('vento'); }, // guarda a espada no escuro
      passo(c, _, dt, t) { const { a, v, fx, jogo } = c, A = jogo.arena; A.tempestade(1, 0); A.sol.intensity = 0.45 + c.luz * 2.4; A.hemi.intensity = 0.42 + c.luz * 0.7; jogo.cena.fog.color.set('#07040f'); c.luz *= Math.exp(-dt * 6); astros.passo(dt); c.pose(v, 'caido', 14, true); a.aura.alvo = 0; const g = t > 1.25; c.pose(a, g ? 'maoNaEspada' : 'embainha', 6, true, null, g ? null : { fio: 80, carga: 0.5 }); if (g && !c.guardou) { c.guardou = true; tocar('clique'); }
        if ((c.tick -= dt) <= 0) { c.tick = c.forte ? 2.2 : ale(1.7, 2.8); c.luz = 1; tocar(c.forte ? 'relampago_forte' : 'relampago'); c.forte = false; const p = V().copy(a.pos).addScaledVector(a.dir, -ale(22, 34)).addScaledVector(c.lado, ale(-18, 18)); fx.relampago(V(p.x + ale(-8, 8), 48, p.z), p.setY(0), a.corR, 0.45, 0.35, 0.06); }
        jogo.brilhoOlhos = { l: a, tam: 0.034 };
        c.cam.pos.copy(a.pos).addScaledVector(a.dir, 2.9).addScaledVector(c.lado, -0.45); c.cam.pos.y = 0.95; c.cam.olha.copy(a.pos); c.cam.olha.y = 1.02; c.cam.fov = 45; c.cam.k = 40; if (t < 0.03) c.cam.corte = true; encerramento(c, t, 2, 'Noite sem Lua'); } },
  ] },
  /* Marcão do Mal, Último Pôr do Sol: o Final Flash sobe para o céu, atravessa o sol, e o sol se apaga atrás dele */
  flash: { dano: 45, partes: [
    { dur: 1.7, ini(c) { estouro(c, '#cfcbe0', '#141218'); astros ||= new Astros(c.jogo.cena); c.r = { orig: V(), dir: V() }; },
      passo(c, k, dt, t) { const { a, v, fx } = c, s = suave(lim(t / 1.1)), r = c.r; c.pose(v, 'caido', 14, true); a.aura.alvo = 1; c.pose(a, 'flashFogo', 20, false, { hips: [-34 * s + Math.sin(t * 70) * 1.5, 0, 0] }); a.corpo.mao('L', r.orig).add(a.corpo.mao('R', V())).multiplyScalar(0.5).addScaledVector(a.dir, 0.3); r.dir.copy(c.p0).setY(1).sub(r.orig).normalize().lerp(V().copy(c.dir).setY(0.85).normalize(), s).normalize(); a.rv.mostrar(r.orig, r.dir, 900, 0.5 + k * 0.45, t); fx.tremor = Math.max(fx.tremor, 0.6);
        if ((c.tick -= dt) <= 0) { c.tick = 0.3; tocar('tremor'); fx.po(a.pos, 1.5); } c.cam.pos.copy(a.pos).addScaledVector(c.dir, -4.2).addScaledVector(c.lado, 3.4); c.cam.pos.y = Math.max(0.6, a.pos.y + 0.6); c.cam.olha.copy(a.pos).addScaledVector(r.dir, 5 + k * 5); c.cam.olha.y += 0.6; c.cam.fov = 64; c.cam.k = 12; if (t < 0.03) c.cam.corte = true; } },
    { dur: 3.9, ini(c) { aoEspaco(c, 'sol'); c.r.orig.copy(CENTRO).add(V(-78, -46, 158)); c.r.dir.copy(CENTRO).sub(c.r.orig).normalize(); astros.u.alvo.value.copy(c.r.dir).negate(); tocar('flash_raio'); }, // o raio atravessa o sol
      passo(c, k, dt, t) { const { a } = c, r = c.r, D = r.orig.distanceTo(CENTRO), T = 0.85, some = lim((3.1 - t) * 3), f = lim((t - T) / 2.2); astros.passo(dt); astros.u.furo.value = f; if (t >= T && !c.bateu) { c.bateu = true; c.clarao(0.9); tocar('astro_estouro'); }
        if (some > 0) { a.rv.mostrar(r.orig, r.dir, t < T ? (D - RS) * (t / T) ** 1.4 : D, (2.2 + f * 3.4) * Math.max(0.05, some), t); if (t > T + 0.35) a.rv2.mostrar(V().copy(CENTRO).addScaledVector(r.dir, RS * 0.9), r.dir, 500 * lim((t - T - 0.35) / 0.5), 7 * Math.max(0.05, some), t); } else { a.rv.esconder(); a.rv2.esconder(); }
        if (c.bateu && (c.tick -= dt) <= 0) { c.tick = 0.4; tocar('tremor'); } fixa(c, 176 + k * 16, c.bateu ? 1.6 * (1 - f) + 0.25 : 0); } },
    { dur: Infinity, ini(c) { const { a } = c; a.rv.esconder(); a.rv2.esconder(); a.corpo.raiz.visible = true; c.passoF = 0; c.apagou = false; a.pos.copy(CENTRO).add(V(0, 3, 188.6)); a.dir.set(0, 0, 1); tocar('vento'); }, // desce de braços cruzados enquanto o sol se apaga
      passo(c, _, dt, t) { const { a, jogo } = c, A = jogo.arena, s = 1 - (1 - lim(t / 1.9)) ** 3, treme = t > 2.4 && t < 4.3 ? (Math.sin(t * 31) * Math.sin(t * 13) > 0.25 ? 0.35 : 0) : 0, ap = lim(suave(lim((t - 2.6) / 2.2)) + treme * lim((t - 2.4) / 0.6)); astros.passo(dt); astros.u.apaga.value = ap; if (t > 4.6 && !c.apagou) { c.apagou = true; tocar('tremor'); tocar('falhou'); }
        A.tp = 1; A.sol.intensity = 2.6 - 1.5 * ap; A.hemi.intensity = 1.5 - 0.75 * ap; a.pos.y = CENTRO.y + mix(3, -1.32, s) + Math.sin(t * 1.4) * 0.03 * s; a.dir.set(0, 0, 1); a.aura.alvo = 0; c.pose(a, 'menu', 9, false, { shinL: [18, 0, 0], legL: [-6, 0, 0], footL: [40, 0, 0], footR: [40, 0, 0] }); fixa(c, 192); encerramento(c, t, 2, 'Último Pôr do Sol'); } },
  ] },
};
