// Movimento com cara de gente: molas, golpe em cadeia (quadril, tronco, braço, punho), baque de quem apanha e pés presos no chão.
// Só mexe no desenho: dano, alcance e tempo dos golpes continuam em lutador.js e golpes.js.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), G = Math.PI / 180;
const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = (x) => x * x * (3 - 2 * x);

/* ---------- giros como vetor (eixo x ângulo) ---------- */
export function paraVetor(q, v) { const s = q.w < 0 ? -1 : 1, l = Math.hypot(q.x, q.y, q.z), k = l > 1e-6 ? 2 * Math.atan2(l, q.w * s) / l * s : 2 * s; return v.set(q.x * k, q.y * k, q.z * k); }
export function paraGiro(v, q) { const a = v.length(); if (a < 1e-6) return q.set(v.x / 2, v.y / 2, v.z / 2, 1).normalize(); const s = Math.sin(a / 2) / a; return q.set(v.x * s, v.y * s, v.z * s, Math.cos(a / 2)); }
const _a = Q(), _b = Q(), _v = V(), _j = V();
/** diferença entre dois giros, como vetor: aplicada em "de", chega em "ate" */
export function diferenca(de, ate, v) { return paraVetor(_a.copy(ate).multiply(_b.copy(de).invert()), v); }
/** leva o vetor x (velocidade w) até zero sem tranco; y = rapidez */
export function assenta(x, w, y, dt) { const e = Math.exp(-y * dt); _j.copy(w).addScaledVector(x, y); x.addScaledVector(_j, dt).multiplyScalar(e); w.addScaledVector(_j, -y * dt).multiplyScalar(e); }
/** leva o giro q (velocidade w) até o alvo: começa macio, acelera e assenta */
export function mola(q, w, alvo, y, dt) { diferenca(alvo, q, _v); assenta(_v, w, y, dt); q.copy(paraGiro(_v, _a)).multiply(alvo).normalize(); }

/* ---------- golpe em cadeia ---------- */
// quanto cada junta sai antes das outras (fração do golpe) e o quanto deixa para acelerar no fim: a força nasce no quadril e estala no punho ou no pé
const SAI = { hips: 0.16, spine: 0.08, head: 0.12, legL: 0.06, legR: 0.06 }, ESTALA = { hips: 1, spine: 1.3, head: 1, armL: 1.7, armR: 1.7, foreL: 2.5, foreR: 2.5, legL: 1.5, legR: 1.5, shinL: 2.4, shinR: 2.4, footL: 2, footR: 2 };
const EXAGERA = { hips: 1, spine: 1, armL: 0.8, armR: 0.8, legL: 0.7, legR: 0.7 };
/** instante da animação para a junta n. g = { u: 0 a 1 até o impacto, v: 0 a 1 depois, i0, iw, im, fi: começo, fim da preparação, impacto e fim da animação, arma: parte do tempo gasta na preparação, segura } */
export function tempoJunta(n, g) {
  if (g.inteiro) return g.u < 1 ? g.i0 + (g.im - g.i0) * g.u ** 1.25 : g.im + (g.fi - g.im) * g.v ** 1.1; // movimento capturado: o corpo todo no mesmo instante, a cadeia já vem nele
  if (g.u < 1) { if (g.u < g.arma && g.iw > g.i0) return g.i0 + (g.iw - g.i0) * suave(g.u / g.arma); const c = Math.max(0, g.arma - (SAI[n] || 0)); return g.iw + (g.im - g.iw) * lim((g.u - c) / (1 - c)) ** (ESTALA[n] || 1.5); }
  return g.im + (g.fi - g.im) * (g.segura ? suave(lim((g.v - 0.16) / 0.84)) : g.v ** 1.2);
}
/** quanto passar da pose: negativo na preparação (recolhe mais), positivo no impacto e logo depois (o golpe atravessa) */
export function exagero(n, g) {
  const e = EXAGERA[n]; if (!e || g.inteiro) return 0; const f = e * (g.forte ? 1.35 : 1);
  if (g.u < g.arma) return -0.15 * f * suave(g.u / g.arma); if (g.u < 1) return f * (-0.15 + 0.22 * lim((g.u - g.arma) / (1 - g.arma)) ** 1.5);
  return f * (0.07 + 0.12 * Math.sin(Math.PI * lim(g.v / 0.5))) * (1 - suave(lim((g.v - 0.25) / 0.45)));
}
/** peso do corpo no golpe: recua e abaixa na preparação, entra no rival no impacto. Em metros: { z: para a frente, y: para baixo } */
export function pesoGolpe(g) {
  const f = g.forte ? 1.5 : 1; if (g.u < g.arma) { const k = suave(g.u / g.arma); return { z: -0.05 * f * k, y: 0.045 * f * k }; }
  if (g.u < 1) { const k = lim((g.u - g.arma) / (1 - g.arma)); return { z: f * (-0.05 + 0.2 * k * k), y: f * (0.045 - 0.015 * k) }; } const k = 1 - suave(lim((g.v - 0.12) / 0.75)); return { z: 0.15 * f * k, y: 0.03 * f * k };
}
/** força do ajuste que leva o punho ou o pé até o corpo do rival */
export const alcanca = (g) => g.u < 1 ? lim((g.u - g.arma) / (1 - g.arma)) ** 2 : 1 - suave(lim((g.v - 0.05) / 0.4));

/** resumo do golpe para as funções acima; anim vem de golpes.js, t = tempo do golpe */
export function lerFase(anim, t, bate, dur, forte) {
  const [an, i0, im, fi] = anim, seq = typeof an !== 'string', iw = seq ? Math.max(i0, ...an.map((q) => q[0]).filter((x) => x < im - 0.01)) : i0 + (im - i0) * 0.3;
  return { u: lim(t / bate), v: lim((t - bate) / (dur - bate)), i0, iw, im, fi, arma: forte ? 0.5 : 0.4, forte, segura: seq };
}

/* ---------- baque: o corpo de quem apanha balança conforme o lugar e o lado do golpe ---------- */
// empurrão de cada junta em radianos por segundo: [cabeceio, torção, tombo]. A torção e o tombo seguem o lado do golpe
const BAQUE = {
  cabeca: { head: [-9, 9, 5], spine: [-4.5, 4, 1.5], hips: [-1.2, 1.5, 0], armL: [-2.5, 0, 2], armR: [-2.5, 0, 2] },
  corpo: { spine: [7.5, 3, 2], head: [6, -2, 0], hips: [3, 1.5, 0], armL: [-4, 0, 0], armR: [-4, 0, 0], foreL: [-3, 0, 0], foreR: [-3, 0, 0] },
  perna: { hips: [4, 1, 4], spine: [-2, 2, -3.5], head: [3, 0, -3], legL: [-3, 0, 1], shinL: [5, 0, 0], armL: [0, 0, 3], armR: [0, 0, 3] },
  guarda: { spine: [-3.5, 1, 0], head: [2.5, 0, 0], armL: [3, 0, 0], armR: [3, 0, 0], hips: [-1.5, 0, 0] },
};
export class Baque {
  constructor() { this.x = {}; this.w = {}; this.vivo = 0; }
  /** zona: onde pegou; lado: para onde o corpo de quem apanha torce (1 = para a própria esquerda, -1 = direita); forca: 1 = golpe leve; costas: veio por trás */
  bate(zona, lado, forca, costas = false) {
    const L = BAQUE[zona] || BAQUE.corpo, s = costas ? -1 : 1; this.vivo = 0.9;
    for (const n in L) { const [x, y, z] = L[n]; this.x[n] ||= V(); const w = this.w[n] ||= V(); w.multiplyScalar(0.3); w.x += x * forca * s; w.y += y * forca * lado; w.z += (/^arm/.test(n) ? z * (n === 'armL' ? 1 : -1) : -z * lado) * forca; w.clampLength(0, 20); }
  }
  atualizar(dt) {
    if (this.vivo <= 0) return; this.vivo -= dt; if (this.vivo <= 0) { for (const n in this.x) { this.x[n].set(0, 0, 0); this.w[n].set(0, 0, 0); } return; }
    const n0 = Math.max(1, Math.ceil(dt * 120)), h = dt / n0; for (let i = 0; i < n0; i++) for (const n in this.x) { const x = this.x[n], w = this.w[n]; w.addScaledVector(x, -250 * h).multiplyScalar(Math.exp(-15 * h)); x.addScaledVector(w, h); }
  }
  aplicar(n, q) { if (this.vivo > 0 && this.x[n]) q.premultiply(paraGiro(this.x[n], _a)); }
}

/* ---------- membro de dois ossos ---------- */
const _h = V(), _k = V(), _p = V(), _eixo = V(), _t = V(), _u = V(), _w = V(), _m = Q(), _i = Q(), _f = Q();
const girarMundo = (o, g) => { o.getWorldQuaternion(_m).premultiply(g); o.parent.getWorldQuaternion(_i).invert(); o.quaternion.copy(_i.multiply(_m)); o.updateMatrixWorld(true); };
/** leva a ponta (mão ou tornozelo) até o alvo dobrando cotovelo ou joelho; mantem = a ponta não gira com o membro */
export function dobrar(raiz, meio, ponta, alvo, mantem = true) {
  if (mantem) ponta.getWorldQuaternion(_f); raiz.getWorldPosition(_h); meio.getWorldPosition(_k); ponta.getWorldPosition(_p);
  const a = _h.distanceTo(_k), b = _k.distanceTo(_p), d = lim(_t.subVectors(alvo, _h).length(), Math.abs(a - b) + 0.02, (a + b) * 0.998);
  _u.subVectors(_k, _h).normalize(); _w.subVectors(_p, _k).normalize(); _eixo.crossVectors(_u, _w);
  if (_eixo.lengthSq() < 1e-3) _eixo.set(/^leg/.test(raiz.name) ? 1 : -1, 0, 0).applyQuaternion(raiz.getWorldQuaternion(_m)); _eixo.normalize();
  const dobra = Math.PI - Math.acos(lim((a * a + b * b - d * d) / (2 * a * b), -1, 1)), tem = Math.acos(lim(_u.dot(_w), -1, 1)); girarMundo(meio, _i.setFromAxisAngle(_eixo, dobra - tem).clone());
  ponta.getWorldPosition(_p).sub(_h).normalize(); girarMundo(raiz, _a.setFromUnitVectors(_p, _t.normalize()).clone());
  if (mantem) { ponta.parent.getWorldQuaternion(_i).invert(); ponta.quaternion.copy(_i.multiply(_f)); ponta.updateMatrixWorld(true); }
}

/* ---------- pés ---------- */
const PERNA = 0.82; // coxa + canela, na altura 1.8
export class Pes {
  constructor() { this.p = { L: null, R: null }; this.ant = V(); this.anda = 0; }
  soltar() { this.p.L = this.p.R = null; }
  /** corpo já apoiado no chão; peso = deslocamento do quadril no golpe; corre = animação de corrida */
  atualizar(corpo, dt, noChao, corre, peso) {
    const j = corpo.j, r = corpo.raiz.position, e = corpo.cfg.altura / 1.8, foi = Math.hypot(r.x - this.ant.x, r.z - this.ant.z); if (dt > 0) this.anda += ((foi / dt) - this.anda) * (1 - Math.exp(-dt * 20)); this.ant.copy(r);
    if (!noChao || foi > 1.8 || (this.anda > 20 && !corre)) this.soltar(); const livre = !noChao;
    const F = {}; for (const s of 'LR') F[s] = j['foot' + s].getWorldPosition(V());
    if (peso) { j.hips.position.y -= peso.y; j.hips.position.z += peso.z; j.hips.updateMatrixWorld(true); }
    if (livre) { if (peso) for (const s of 'LR') if ((F[s].y - r.y) / e < 0.25) dobrar(j['leg' + s], j['shin' + s], j['foot' + s], F[s]); return; }
    for (const s of 'LR') {
      const f = F[s], alt = (f.y - r.y) / e, st = this.p[s] ||= { modo: 'solto', p: f.clone(), off: V(), t: 0, alto: false }; const quadril = j['leg' + s].getWorldPosition(_v), sola = Math.min(alt - 0.1, (j['foot' + s].localToWorld(_k.set(0, -0.07, 0.1)).y - r.y) / e); // o quanto a sola ou a ponta do pé está acima do chão
      if (corre) { // corrida: o pé pisa, fica parado no chão enquanto a perna alcança e sai para trás
        if (st.modo === 'passo') { st.off.subVectors(st.ult, f); st.modo = 'solto'; } if (sola > 0.09) st.alto = true;
        if (st.modo === 'solto' && st.alto && sola < 0.05) { st.modo = 'preso'; st.alto = false; st.p.copy(f).add(st.off.multiplyScalar(0.3)); st.off.set(0, 0, 0); }
        if (st.modo === 'preso') { st.p.y = f.y; if (sola > 0.09 || st.p.distanceTo(quadril) > PERNA * e * 1.02) { st.off.subVectors(st.p, f); st.modo = 'solto'; } }
        if (st.modo === 'solto') { st.off.multiplyScalar(Math.exp(-dt * 16)); st.voa = (st.voa || 0) + ((st.alto || sola > 0.12 ? 0 : 0.12) - (st.voa || 0)) * (1 - Math.exp(-dt * 22)); f.add(st.off); f.y += st.voa * e; } else { f.copy(st.p); st.voa = 0; }
      } else { // parado, golpeando ou apanhando: o pé fica onde está e dá um passo quando a pose pede outro lugar
        st.voa = 0; const d = Math.hypot(f.x - st.p.x, f.z - st.p.z);
        if (alt > 0.27) { if (st.modo !== 'solto') { st.off.subVectors(st.ult || st.p, f); st.modo = 'solto'; } } else if (st.modo === 'solto') { st.p.copy(f).add(st.off); st.de = st.p.clone(); st.modo = 'passo'; st.t = 0; st.dur = 0.08; }
        else if (st.modo === 'preso' && d > (this.anda > 2 ? 0.26 : 0.13) * e) { st.modo = 'passo'; st.de = st.p.clone(); st.t = 0; st.dur = lim(0.07 + d * 0.13, 0.09, 0.17); }
        if (st.modo === 'passo') { st.t += dt; const k = lim(st.t / st.dur), sobe = Math.sin(Math.PI * k) * Math.min(0.09, 0.03 + st.de.distanceTo(f) * 0.12) * e, y = f.y; f.lerpVectors(st.de, f, suave(k)); f.y = y + sobe; if (k >= 1) { st.modo = 'preso'; st.p.copy(f); } }
        else if (st.modo === 'preso') { f.x = st.p.x; f.z = st.p.z; } else { st.off.multiplyScalar(Math.exp(-dt * 20)); f.add(st.off); }
      }
      (st.ult ||= V()).copy(f); dobrar(j['leg' + s], j['shin' + s], j['foot' + s], f);
    }
  }
}

/* ---------- coluna, ombros, pescoço e dedos dos pés ---------- */
const UM = Q(), CIMA = V(0, 1, 0), _s = V(), _c = Q();
/** a coluna curva em três partes em vez de dobrar só na cintura: devolve onde a base do tronco fica */
export function curvarColuna(q, alvo) { alvo.copy(CIMA).applyQuaternion(q).multiplyScalar(-0.24); for (const k of [1 / 3, 2 / 3]) alvo.addScaledVector(_s.copy(CIMA).applyQuaternion(_c.slerpQuaternions(UM, q, k)), 0.12); return alvo.add(_s.set(0, 0.1, 0)); }
/** giro da clavícula: sobe com o braço erguido e avança com o braço à frente; soco = 0 a 1, estica o ombro no impacto */
export function clavicula(lado, braco, soco, q) { const d = _s.set(0, -1, 0).applyQuaternion(braco), s = lado === 'L' ? 1 : -1; return q.setFromEuler(new THREE.Euler(0, -s * (d.z * (d.z > 0 ? 16 : 10) + soco * 15) * G, s * lim((d.y + 0.35) / 1.35) * 22 * G)); }
