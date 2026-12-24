// Capa de pano: grade de pontos presa nos ombros, puxada pelo movimento do lutador.
import * as THREE from 'three';
const COL = 9, LIN = 12, V = () => new THREE.Vector3();
const a = V(), b = V(), c = V(), d = V();
// corpo aproximado por cápsulas, para o pano não entrar nele: [junta, junta, raio]
const CORPO = [['hips', 'spine', 0.15], ['spine', 'head', 0.15], ['legL', 'shinL', 0.115], ['shinL', 'footL', 0.13], ['legR', 'shinR', 0.115], ['shinR', 'footR', 0.13]];

export class Capa {
  constructor(corpo, o, material) {
    this.corpo = corpo; this.e = corpo.cfg.altura / 1.8; this.comp = (o.comprimento ?? 1.18) * this.e; this.topo = o.largura ?? 0.19; this.barra = this.topo * 2.1;
    this.p = []; this.ant = []; this.pino = Array.from({ length: COL }, V); this.t = 0; this.pronta = false;
    for (let i = 0; i < COL * LIN; i++) { this.p.push(V()); this.ant.push(V()); }
    const g = this.g = new THREE.BufferGeometry(), ind = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COL * LIN * 3), 3).setUsage(THREE.DynamicDrawUsage));
    for (let l = 0; l < LIN - 1; l++) for (let k = 0; k < COL - 1; k++) { const i = l * COL + k; ind.push(i, i + 1, i + COL, i + 1, i + COL + 1, i + COL); }
    g.setIndex(ind); this.malha = new THREE.Mesh(g, material); this.malha.castShadow = true; this.malha.frustumCulled = false; corpo.raiz.add(this.malha);
    this.dl = this.comp / (LIN - 1); // distância entre linhas
  }
  larg(l) { return (this.topo + (this.barra - this.topo) * (l / (LIN - 1))) * 2 * this.e / (COL - 1); }
  prender() {
    const s = this.corpo.j.spine;
    for (let k = 0; k < COL; k++) { const u = k / (COL - 1) * 2 - 1; s.localToWorld(this.pino[k].set(u * this.topo, 0.43 - u * u * 0.025, -0.135 + u * u * 0.075)); }
  }
  soltar() { // posição inicial: caída nas costas
    const r = this.corpo.raiz; a.set(0, 0, -1).applyQuaternion(r.quaternion);
    for (let l = 0; l < LIN; l++) for (let k = 0; k < COL; k++) { const p = this.p[l * COL + k], f = l / (LIN - 1); p.copy(this.pino[k]); p.y -= l * this.dl * 0.985; p.addScaledVector(a, f * 0.12); b.subVectors(this.pino[k], this.pino[(COL - 1) / 2]); p.addScaledVector(b, f * (this.barra / this.topo - 1)); this.ant[l * COL + k].copy(p); }
    this.pronta = true;
  }
  atualizar(dt) {
    a.copy(this.pino[4]); this.prender();
    if (!this.pronta) this.soltar();
    else { b.subVectors(this.pino[4], a); if (b.length() > 2) for (let i = 0; i < this.p.length; i++) { this.p[i].add(b); this.ant[i].add(b); } } // teleporte leva a capa junto
    const n = dt > 0 ? Math.min(3, Math.max(1, Math.round(dt * 90))) : 0; for (let i = 0; i < n; i++) this.passo(dt / n);
    this.#desenhar();
  }
  passo(h) {
    this.t += h; const P = this.p, A = this.ant, j = this.corpo.j, atrito = Math.exp(-h * 2.6) * Math.min(2, h / (this.hAntes || h)), y0 = 0.03; this.hAntes = h; // o pano anda igual mesmo com quadros de durações diferentes
    const costas = c.set(0, 0, -1).applyQuaternion(this.corpo.raiz.quaternion);
    for (let i = COL; i < P.length; i++) {
      const p = P[i], q = A[i], l = Math.floor(i / COL), k = i % COL; a.subVectors(p, q).multiplyScalar(atrito); q.copy(p); p.add(a);
      p.y -= 13 * h * h; const v = Math.sin(this.t * 3.1 + k * 0.9 - l * 0.55) * 1.6 + 1; p.addScaledVector(costas, v * h * h * (0.4 + l * 0.12));
    }
    const caps = CORPO.map(([m, o, r]) => [j[m].getWorldPosition(V()), j[o].getWorldPosition(V()), r * this.e]);
    for (let it = 0; it < 5; it++) {
      for (let k = 0; k < COL; k++) P[k].copy(this.pino[k]);
      for (let l = 0; l < LIN; l++) for (let k = 0; k < COL; k++) { const i = l * COL + k; if (l) this.#mola(P[i - COL], P[i], this.dl, l === 1); if (l && k) this.#mola(P[i - 1], P[i], this.larg(l), false); if (l && k > 1) this.#mola(P[i - 2], P[i], this.larg(l) * 1.9, false, 0.25); }
    }
    for (let i = COL; i < P.length; i++) {
      const p = P[i], l = Math.floor(i / COL), pn = this.pino[i % COL];
      for (const [m, o, r] of caps) { a.subVectors(o, m); const t = Math.min(1, Math.max(0, b.subVectors(p, m).dot(a) / (a.lengthSq() || 1))); b.copy(m).addScaledVector(a, t); d.subVectors(p, b); const s = d.length(); if (s < r) { if (d.dot(costas) < 0) d.addScaledVector(costas, -2 * d.dot(costas)); p.copy(b).addScaledVector(d.normalize(), r); } }
      a.subVectors(p, pn); const m = l * this.dl * 1.12; if (a.length() > m) p.copy(pn).addScaledVector(a.normalize(), m); // o pano não estica
      if (p.y < y0) { p.y = y0; A[i].lerp(p, 0.4); }
    }
  }
  #mola(p, q, r, fixo, f = 1) { a.subVectors(q, p); const s = a.length() || 1e-6; a.multiplyScalar((s - r) / s * f); if (fixo) q.sub(a); else { a.multiplyScalar(0.5); p.add(a); q.sub(a); } }
  #desenhar() {
    const r = this.corpo.raiz, at = this.g.attributes.position; r.updateMatrixWorld(); d.set(0, 0, 0);
    for (let i = 0; i < this.p.length; i++) { a.copy(this.p[i]); r.worldToLocal(a); at.setXYZ(i, a.x, a.y, a.z); }
    at.needsUpdate = true; this.g.computeVertexNormals();
  }
}
