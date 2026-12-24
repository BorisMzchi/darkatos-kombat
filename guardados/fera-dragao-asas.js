// Fera da tempestade: o dragão gigante de raios do especial do Boris. Olha para +Z; as asas abertas têm uns 6,5 de ponta a ponta.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ale = (a, b) => a + Math.random() * (b - a);
// tubo de grossura variável por uma curva
function membro(pts, raios, voltas = 24, lados = 10) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), g = new THREE.TubeGeometry(c, voltas, 1, lados), P = g.attributes.position, m = V(), p = V();
  for (let i = 0; i <= voltas; i++) { const u = i / voltas, x = u * (raios.length - 1), k = Math.min(raios.length - 2, Math.floor(x)), f = x - k, s = f * f * (3 - 2 * f), r = raios[k] + (raios[k + 1] - raios[k]) * s; c.getPointAt(u, m); for (let j = 0; j <= lados; j++) { const q = i * (lados + 1) + j; p.fromBufferAttribute(P, q).sub(m).multiplyScalar(r).add(m); P.setXYZ(q, p.x, p.y, p.z); } }
  g.computeVertexNormals(); return g;
}
// folha chata: leque de triângulos a partir do primeiro ponto, dividido para a sombra ficar suave
function pele(centro, borda) { const P = []; for (let i = 0; i < borda.length - 1; i++) P.push(...centro, ...borda[i], ...borda[i + 1]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g; }
const entre = (a, b, c, k) => a.map((x, i) => ((x + b[i]) / 2) * k + c[i] * (1 - k)); // meio de a e b puxado para c: o recorte da asa
export class Fera {
  constructor(cena, cor) {
    this.g = new THREE.Group(); this.g.visible = false; cena.add(this.g); this.pontas = [];
    this.u = { t: { value: 0 }, a: { value: 1 }, nasce: { value: 1 }, cor: { value: new THREE.Color(cor) } };
    const mat = (chifre, asa) => new THREE.ShaderMaterial({ transparent: true, fog: false, side: asa ? THREE.DoubleSide : THREE.FrontSide, depthWrite: !asa, uniforms: this.u,
      vertexShader: 'varying vec3 q,vn,vv; void main(){ q=position; vec4 w=modelViewMatrix*vec4(position,1.); vn=normalize(normalMatrix*normal); vv=normalize(-w.xyz); gl_Position=projectionMatrix*w; }',
      fragmentShader: `uniform float t,a,nasce; uniform vec3 cor; varying vec3 q,vn,vv; float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);} float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0,1);return mix(mix(mix(h(i),h(i+e.yxx),f.x),mix(h(i+e.xyx),h(i+e.yyx),f.x),f.y),mix(mix(h(i+e.xxy),h(i+e.yxy),f.x),mix(h(i+e.xyy),h(i+e.yyy),f.x),f.y),f.z);}
        void main(){ if(n(q*4.+3.)>nasce*1.1) discard; float b=1.-abs(dot(normalize(vn),normalize(vv))); float veio=abs(n(q*3.+vec3(0.,t*2.,-t*5.))-.5); float e=smoothstep(.09,.0,veio)+smoothstep(.45,.85,b);
        vec3 c=mix(cor*.55,vec3(.93,.86,1.),clamp(e${chifre ? '+.7' : ''},0.,1.)); gl_FragColor=vec4(c,a*clamp(${asa ? '.5+e*.45' : '.86+e'},0.,1.));\n#include <colorspace_fragment>\n }` });
    const corpo = mat(false), osso = mat(true), couro = mat(false, true), poe = (pai, g, m = corpo) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = m === couro ? 4 : 5; pai.add(x); return x; };
    const grupo = (pai, x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); pai.add(o); return o; }, marca = (pai, p) => { const o = new THREE.Object3D(); o.position.set(...p); pai.add(o); this.pontas.push(o); return o; };
    const espinho = (pai, y, z, h) => poe(pai, membro([[0, y - 0.05, z + 0.06], [0, y + h * 0.6, z - 0.02], [0, y + h, z - h * 0.6]], [0.08, 0.05, 0.004], 6, 5), osso);
    poe(this.g, membro([[0, 1.5, -1.15], [0, 1.52, -0.7], [0, 1.48, -0.1], [0, 1.55, 0.5], [0, 1.68, 0.95]], [0.2, 0.33, 0.4, 0.5, 0.3], 32, 14)); for (const [z, y, h] of [[0.6, 2, 0.3], [0.2, 1.93, 0.34], [-0.2, 1.87, 0.32], [-0.6, 1.83, 0.28]]) espinho(this.g, y, z, h);
    // pescoço em S, cabeça com mandíbula que abre e coroa de chifres
    const cab = this.cab = grupo(this.g, 0, 1.68, 0.85); poe(cab, membro([[0, -0.04, -0.1], [0, 0.32, 0.42], [0, 0.82, 0.66], [0, 1.1, 1.08]], [0.33, 0.25, 0.19, 0.17], 26, 12)); espinho(cab, 0.6, 0.3, 0.26); espinho(cab, 0.98, 0.52, 0.24);
    const cr = this.cranio = grupo(cab, 0, 1.12, 1.06); poe(cr, membro([[0, 0, -0.14], [0, 0.08, 0.14], [0, 0.03, 0.46], [0, 0.02, 0.86], [0, -0.03, 0.98]], [0.14, 0.23, 0.15, 0.11, 0.03], 24, 12)); espinho(cr, 0.07, 0.86, 0.15);
    const mb = this.boca = grupo(cr, 0, -0.1, 0.06); poe(mb, membro([[0, 0.02, -0.06], [0, -0.05, 0.3], [0, -0.02, 0.8]], [0.12, 0.1, 0.035], 14, 8));
    for (const s of [1, -1]) {
      for (let i = 0; i < 4; i++) { const z = 0.42 + i * 0.13; poe(cr, membro([[s * 0.085, -0.03, z], [s * 0.085, -0.1, z], [s * 0.08, -0.17, z + 0.01]], [0.024, 0.017, 0.002], 4, 5), osso); }
      const olho = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false })); olho.scale.set(0.6, 0.6, 1.5); olho.position.set(s * 0.18, 0.12, 0.27); olho.renderOrder = 6; cr.add(olho);
      for (const [l, r] of [[[[s * 0.1, 0.18, 0], [s * 0.24, 0.42, -0.3], [s * 0.3, 0.52, -0.75], [s * 0.2, 0.78, -1.1]], [0.085, 0.07, 0.045, 0.004]], [[[s * 0.17, 0.06, -0.02], [s * 0.38, 0.1, -0.24], [s * 0.5, 0.2, -0.6]], [0.06, 0.045, 0.004]], [[[s * 0.15, -0.06, 0.05], [s * 0.3, -0.16, -0.12], [s * 0.36, -0.2, -0.38]], [0.045, 0.03, 0.003]]]) { poe(cr, membro(l, r, 14, 6), osso); marca(cr, l.at(-1)); }
    }
    // asas: braço, dedos e pele recortada; o lado direito é o esquerdo espelhado
    this.asas = [1, -1].map((s) => {
      const lado = grupo(this.g, s * 0.26, 1.86, 0.5); lado.scale.x = s; const raiz = grupo(lado, 0, 0, 0), W = [1.3, 0.42, 0.42], T = [1, 0.02, -1.15], B = [0, -0.12, -1.35], fora = grupo(raiz, ...W);
      poe(raiz, membro([[-0.1, -0.06, 0], [0.6, 0.12, -0.12], W], [0.16, 0.1, 0.08], 14, 8)); poe(raiz, pele([0, 0, 0], [W, T, entre(T, B, [0, 0, 0], 0.82), B]), couro);
      const D = [[2, 0.12, 0.1], [1.75, 0, -0.95], [0.95, -0.12, -1.65], [T[0] - W[0], T[1] - W[1], T[2] - W[2]]], borda = [];
      D.forEach((d, i) => { poe(fora, membro([[0, 0, 0], [d[0] * 0.5, d[1] * 0.5 + 0.12, d[2] * 0.5 + 0.06], d], [0.065, 0.04, 0.006], 12, 6), osso); borda.push(d); if (i < 3) { borda.push(entre(d, D[i + 1], [0, 0, 0], 0.78)); marca(fora, d); } });
      poe(fora, pele([0, 0, 0], borda), couro); poe(fora, membro([[0, 0, 0], [0.04, 0.16, 0.12], [-0.02, 0.24, 0.3]], [0.06, 0.04, 0.003], 6, 6), osso); return { raiz, fora };
    });
    // patas recolhidas, com garras
    this.pernas = [[1, 0.62], [-1, 0.62], [1, -0.72], [-1, -0.72]].map(([s, z], i) => { const tras = i > 1, c = grupo(this.g, s * 0.3, 1.4, z), j = grupo(c, s * 0.08, -0.48, tras ? 0.2 : -0.14); poe(c, membro([[0, 0.12, 0], [s * 0.08, -0.2, tras ? 0.12 : -0.04], [s * 0.08, -0.5, tras ? 0.2 : -0.14]], [tras ? 0.26 : 0.2, 0.17, 0.09], 12, 8)); poe(j, membro([[0, 0.04, 0], [0, -0.24, -0.04], [0, -0.44, 0.04]], [0.09, 0.06, 0.08], 10, 8));
      for (const x of [-0.09, 0, 0.09]) poe(j, membro([[x * 0.5, -0.42, 0.04], [x, -0.45, 0.17], [x * 1.2, -0.56, 0.27]], [0.05, 0.035, 0.003], 6, 5), osso); const pe = new THREE.Object3D(); pe.position.set(0, -0.5, 0.1); j.add(pe); return { c, j, pe, tras, i }; });
    // cauda em gomos, com uma lâmina na ponta
    this.cauda = []; let pai = this.g, z = -1.1, y = 1.5; const N = 9; for (let i = 0; i < N; i++) { const o = grupo(pai, 0, y, z), r = (q) => 0.21 * (1 - q / (N + 1)) + 0.012; poe(o, membro([[0, 0, 0.05], [0, 0, -0.18], [0, 0, -0.4]], [r(i), r(i + 0.5), r(i + 1)], 6, 9)); if (i % 2 === 0 && i < 8) espinho(o, r(i) * 0.8, -0.1, 0.24 - i * 0.015); this.cauda.push(o); pai = o; y = 0; z = -0.36; }
    poe(pai, pele([0, 0, -0.3], [[0.26, 0, -0.62], [0, 0, -1.25], [-0.26, 0, -0.62]]), osso).material = mat(true, true); marca(pai, [0, 0, -1.2]);
  }
  /** voo; passo em batidas de asa. ruge = 0 a 1 abre a boca e as asas; mergulho = 0 a 1 joga as asas para trás */
  voar(passo, ruge = 0, mergulho = 0) {
    const f = passo * 6.283, q = 1 - mergulho * 0.8, b = Math.max(ruge, mergulho * 0.8);
    for (const a of this.asas) { a.raiz.rotation.set(0, mergulho * 0.75, (Math.sin(f) * 0.55 + 0.12) * q * (1 - ruge * 0.7) + ruge * 0.5 + mergulho * 0.3); a.fora.rotation.set(0, mergulho * 0.65, (Math.sin(f - 1.1) * 0.5 - 0.1) * q * (1 - ruge * 0.6)); }
    this.cab.rotation.x = 0.1 + Math.sin(f + 0.6) * 0.06 - ruge * 0.12 + mergulho * 0.5; this.cranio.rotation.x = 0.12 - ruge * 0.3 - mergulho * 0.35; this.boca.rotation.x = 0.08 + b * 0.62;
    for (const p of this.pernas) { p.c.rotation.x = (p.tras ? 0.85 : 0.5) - ruge * (p.tras ? 0.5 : 1.3) - mergulho * (p.tras ? 0 : 1.4) + Math.sin(f + p.i) * 0.06; p.j.rotation.x = (p.tras ? 0.5 : 0.7) - ruge * 0.4 - mergulho * 0.4; }
    this.cauda.forEach((o, i) => { o.rotation.set(Math.sin(f - i * 0.55) * 0.13 - 0.03, Math.sin(f * 0.5 - i * 0.6) * 0.17 * q, 0); });
  }
  ponta(i, v) { return this.pontas[i % this.pontas.length].getWorldPosition(v); }
  garra(i, v) { return this.pernas[i % 4].pe.getWorldPosition(v); }
  /** boca, para o rugido */
  goela(v) { return v.set(0, -0.05, 0.7).applyMatrix4(this.cranio.matrixWorld); }
  /** raios soltos nos chifres, nas asas, nas costas e na cauda */
  faiscar(fx, cor, esc, n = 2) {
    this.g.updateMatrixWorld(true); const a = V(), b = V(), w = () => ale(-1, 1) * esc * 0.35, N = this.pontas.length;
    for (let i = 0; i < n; i++) { const q = Math.random();
      if (q < 0.55) { this.ponta(Math.floor(ale(0, N)), a); b.copy(a).add(V(w(), w(), w())); }
      else if (q < 0.8) { const s = this.asas[Math.random() < 0.5 ? 0 : 1]; s.fora.getWorldPosition(a); b.set(ale(0.8, 1.9), 0, ale(-1.2, 0.1)).applyMatrix4(s.fora.matrixWorld); }
      else { a.set(0, 2, ale(-0.8, 0.8)).applyMatrix4(this.g.matrixWorld); b.copy(a).add(V(w(), Math.abs(w()) + esc * 0.2, w())); }
      fx.relampago(a, b, cor, esc * 0.028, 0.12, 0.13); }
  }
}
