// Espada, bainha e óculos: peças separadas do modelo, presas aos ossos do lutador.
import * as THREE from 'three';
import { toon, contorno } from './modelo.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), G = Math.PI / 180;
export const LAMINA = 0.74, CABO = 0.23;

/** lâmina reta apontando para +Z, com o meio do cabo na origem */
export function geoLamina(larg = 0.034, esp = 0.009, comp = LAMINA) {
  const s = new THREE.Shape(); s.moveTo(-larg / 2, 0); s.lineTo(-larg / 2, comp - larg * 1.4); s.lineTo(larg / 2, comp); s.lineTo(larg / 2, 0); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: esp, bevelEnabled: true, bevelSize: 0.002, bevelThickness: esp * 0.4, bevelSegments: 1 }).translate(0, 0, -esp / 2).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).translate(0, 0, CABO / 2);
}
function peca(pai, geo, mat, borda, p = [0, 0, 0], r = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.rotation.set(...r.map((x) => x * G)); m.castShadow = true; m.frustumCulled = false; if (borda) { const b = new THREE.Mesh(geo, borda); b.frustumCulled = false; m.add(b); } pai.add(m); return m;
}

export class Espada {
  constructor(corpo, cfg = {}) {
    this.corpo = corpo; this.fora = false; this.fio = 50; this.fioAtual = 50;
    const preto = toon({ color: '#17161c' }), branco = toon({ color: '#eceaf2' }), aco = toon({ color: '#dfe6f5', emissive: '#4a4a66', emissiveIntensity: 0.5 }), borda = contorno(0.006), cil = (r, h, k = 10) => new THREE.CylinderGeometry(r, r, h, k).rotateX(Math.PI / 2);
    this.mat = aco; this.cor = new THREE.Color(cfg.cor || '#7a2bff');
    // espada: cabo preto com friso, lâmina reta
    this.g = new THREE.Group(); peca(this.g, cil(0.0165, CABO).scale(0.85, 1.15, 1), preto, borda); peca(this.g, cil(0.0195, 0.014).scale(0.85, 1.15, 1), branco, null, [0, 0, CABO / 2]); peca(this.g, cil(0.0185, 0.012).scale(0.85, 1.15, 1), branco, null, [0, 0, -CABO / 2]);
    this.lam = peca(this.g, geoLamina(), aco, borda);
    // bainha branca com faixa preta, no lado esquerdo do quadril: boca para a frente e ponta para trás e para baixo
    this.b = new THREE.Group(); const cb = LAMINA + 0.03; peca(this.b, cil(0.024, cb, 12).scale(0.6, 1.05, 1), branco, borda, [0, 0, CABO / 2 + cb / 2]);
    peca(this.b, cil(0.0252, 0.1, 12).scale(0.62, 1.06, 1), preto, null, [0, 0, CABO / 2 + 0.05]); peca(this.b, cil(0.0252, 0.05, 12).scale(0.62, 1.06, 1), preto, null, [0, 0, CABO / 2 + cb - 0.025]); peca(this.b, cil(0.0252, 0.03, 12).scale(0.62, 1.06, 1), preto, null, [0, 0, CABO / 2 + 0.2]);
    this.b.position.set(0.205, 0.12, 0.2); this.b.rotation.set(24 * G, (180 - 9) * G, 0, 'YXZ');
    corpo.ancora('hips').add(this.b); this.mao = corpo.ancora('handR'); this.b.add(this.g);
  }
  // chamado a cada quadro, depois do corpo se mexer
  atualizar(dt) {
    const pai = this.fora ? this.mao : this.b; if (this.g.parent !== pai) { pai.add(this.g); this.fioAtual = this.fio; }
    // a bainha acompanha o corpo deitado ou voando, para não furar o chão
    const up = V(0, 1, 0).applyQuaternion(this.corpo.j.hips.getWorldQuaternion(new THREE.Quaternion())).y; this.giro = (this.giro ?? 24) + (24 + 62 * Math.min(1, Math.max(0, 0.93 - up)) - (this.giro ?? 24)) * (1 - Math.exp(-dt * 14)); this.b.rotation.x = this.giro * G;
    this.fioAtual += (this.fio - this.fioAtual) * (1 - Math.exp(-dt * 40));
    if (this.fora) { this.g.position.set(0, -0.055, 0.012); this.g.rotation.set(this.fioAtual * G, 0, 0); } else { this.g.position.set(0, 0, 0); this.g.rotation.set(0, 0, 0); }
    this.energia = (this.energia || 0) + ((this.carga || 0) - (this.energia || 0)) * (1 - Math.exp(-dt * 10)); this.mat.emissive.set('#4a4a66').lerp(this.cor, Math.min(1, this.energia)); this.mat.emissiveIntensity = 0.5 + this.energia * 1.6;
  }
  ponta(alvo) { return this.g.localToWorld(alvo.set(0, 0, CABO / 2 + LAMINA)); }
  base(alvo) { return this.g.localToWorld(alvo.set(0, 0, CABO / 2 + 0.12)); }
}

/** óculos de armação fina, presos ao osso da cabeça */
export function oculos(corpo, o = {}) {
  const g = new THREE.Group(), mat = toon({ color: o.cor || '#17161c' }), lente = new THREE.MeshBasicMaterial({ color: '#dfeaff', transparent: true, opacity: 0.16, depthWrite: false }), y = o.y ?? 0.097, z = o.z ?? 0.112, dx = o.dx ?? 0.0365;
  const aro = (rx, ry, r) => { const s = new THREE.Shape(), x = rx, h = ry; s.moveTo(-x + r, -h); s.lineTo(x - r, -h); s.quadraticCurveTo(x, -h, x, -h + r); s.lineTo(x, h - r); s.quadraticCurveTo(x, h, x - r, h); s.lineTo(-x + r, h); s.quadraticCurveTo(-x, h, -x, h - r); s.lineTo(-x, -h + r); s.quadraticCurveTo(-x, -h, -x + r, -h); return s; };
  const fora = aro(0.0305, 0.0225, 0.014); fora.holes.push(new THREE.Path(aro(0.0268, 0.0188, 0.0115).getPoints(6).reverse()));
  const geoA = new THREE.ExtrudeGeometry(fora, { depth: 0.004, bevelEnabled: false, curveSegments: 6 }), geoL = new THREE.ShapeGeometry(aro(0.027, 0.019, 0.0115), 6);
  for (const s of [1, -1]) {
    const a = new THREE.Group(); a.position.set(s * dx, y, z); a.rotation.y = s * 7 * G; a.add(new THREE.Mesh(geoA, mat), new THREE.Mesh(geoL, lente)); g.add(a);
    const p0 = V(s * (dx + 0.0295), y + 0.007, z - 0.001), p1 = V(s * 0.097, y + 0.004, 0.022), d = V().subVectors(p1, p0), h = new THREE.Mesh(new THREE.BoxGeometry(0.0032, 0.005, d.length()), mat); h.position.copy(p0).addScaledVector(d, 0.5); h.lookAt(p1); h.quaternion.setFromUnitVectors(V(0, 0, 1), d.normalize()); g.add(h);
  }
  const ponte = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.0034, 0.004), mat); ponte.position.set(0, y + 0.006, z + 0.004); g.add(ponte);
  g.traverse((m) => { m.frustumCulled = false; }); corpo.ancora('head').add(g); corpo.lentes = lente; return g;
}

/** rastro roxo que a lâmina deixa no ar */
const NP = 40;
export class Rastro {
  constructor(cena, cor) {
    this.h = []; const g = this.geo = new THREE.BufferGeometry(); this.p = new Float32Array(NP * 6); this.a = new Float32Array(NP * 4); const ix = []; for (let i = 0; i < NP - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('q', new THREE.BufferAttribute(this.a, 2).setUsage(THREE.DynamicDrawUsage)); g.setIndex(ix);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { cor: { value: new THREE.Color(cor) } }, vertexShader: 'attribute vec2 q; varying vec2 u; void main(){ u=q; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform vec3 cor; varying vec2 u; void main(){ float f=u.x*u.x*smoothstep(0.,.35,u.y); gl_FragColor=vec4(mix(cor,vec3(1.),smoothstep(.72,1.,u.y)*u.x),f*.95);\n#include <colorspace_fragment>\n }' }));
    this.m.frustumCulled = false; this.m.renderOrder = 6; this.m.visible = false; cena.add(this.m);
  }
  passo(base, ponta, ativo, dt) {
    if (dt > 0) { for (const x of this.h) x.v -= dt / 0.17; this.h = this.h.filter((x) => x.v > 0); if (ativo) { if (this.h.length && this.h.at(-1).p.distanceTo(ponta) > 6) this.h = []; this.h.push({ b: base.clone(), p: ponta.clone(), v: 1 }); if (this.h.length > 12) this.h.shift(); } }
    const H = this.h, n = H.length; this.m.visible = n > 1; if (n < 2) return; const c = (k, q, u) => { const a = H[Math.max(0, q - 1)][k], b = H[q][k], d = H[Math.min(n - 1, q + 1)][k], e = H[Math.min(n - 1, q + 2)][k], u2 = u * u, u3 = u2 * u; return ['x', 'y', 'z'].map((i) => 0.5 * (2 * b[i] + (d[i] - a[i]) * u + (2 * a[i] - 5 * b[i] + 4 * d[i] - e[i]) * u2 + (3 * b[i] - a[i] - 3 * d[i] + e[i]) * u3)); };
    for (let i = 0; i < NP; i++) { const t = i / (NP - 1) * (n - 1), q = Math.min(n - 2, Math.floor(t)), u = t - q, v = H[q].v + (H[q + 1].v - H[q].v) * u; this.p.set(c('b', q, u), i * 6); this.p.set(c('p', q, u), i * 6 + 3); this.a.set([v, 0, v, 1], i * 4); }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.q.needsUpdate = true;
  }
  descartar() { this.m.removeFromParent(); this.geo.dispose(); this.m.material.dispose(); }
}
