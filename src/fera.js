import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ale = (a, b) => a + Math.random() * (b - a);
// tubo de grossura variável por uma curva
function membro(pts, raios, voltas = 24, lados = 10) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), g = new THREE.TubeGeometry(c, voltas, 1, lados), P = g.attributes.position, m = V(), p = V();
  for (let i = 0; i <= voltas; i++) { const u = i / voltas, x = u * (raios.length - 1), k = Math.min(raios.length - 2, Math.floor(x)), f = x - k, s = f * f * (3 - 2 * f), r = raios[k] + (raios[k + 1] - raios[k]) * s; c.getPointAt(u, m); for (let j = 0; j <= lados; j++) { const q = i * (lados + 1) + j; p.fromBufferAttribute(P, q).sub(m).multiplyScalar(r).add(m); P.setXYZ(q, p.x, p.y, p.z); } }
  g.computeVertexNormals(); return g;
}
// movimento do corpo: s = distância da nuca para trás; f = fase da onda; m = 0 enrolado, 1 esticado no mergulho
const COMP = 13, ANEIS = 110, GOMOS = 12;
const grossura = (s) => { const k = s / COMP; return 0.36 * Math.min(1, 0.62 + s * 0.35) * (1 - Math.max(0, k - 0.35) / 0.65 * 0.9); };
function espinha(s, f, m, ruge, o) {
  const r = Math.min(1, s / 2.6), solta = r * r * (3 - 2 * r), ax = 1.45 * (1 - m * 0.55), ay = 1.05 * (1 - m * 0.45);
  return o.set(ax * solta * Math.sin(s * 0.92 - f), 1.75 - ruge * solta * 0.9 + ay * solta * Math.sin(s * 0.74 - f * 0.8 + 0.9), 1.05 - s * (0.6 + m * 0.24));
}
export class Fera {
  constructor(cena, cor) {
    this.g = new THREE.Group(); this.g.visible = false; cena.add(this.g); this.pontas = [];
    this.u = { t: { value: 0 }, a: { value: 1 }, nasce: { value: 1 }, cor: { value: new THREE.Color(cor) } };
    const mat = (chifre, pele) => new THREE.ShaderMaterial({ transparent: true, fog: false, side: pele ? THREE.DoubleSide : THREE.FrontSide, uniforms: this.u,
      vertexShader: (pele ? 'attribute vec3 ref; ' : '') + 'varying vec3 q,vn,vv; void main(){ q=' + (pele ? 'ref' : 'position') + '; vec4 w=modelViewMatrix*vec4(position,1.); vn=normalize(normalMatrix*normal); vv=normalize(-w.xyz); gl_Position=projectionMatrix*w; }',
      fragmentShader: `uniform float t,a,nasce; uniform vec3 cor; varying vec3 q,vn,vv; float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);} float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0,1);return mix(mix(mix(h(i),h(i+e.yxx),f.x),mix(h(i+e.xyx),h(i+e.yyx),f.x),f.y),mix(mix(h(i+e.xxy),h(i+e.yxy),f.x),mix(h(i+e.xyy),h(i+e.yyy),f.x),f.y),f.z);}
        void main(){ if(n(q*4.+3.)>nasce*1.1) discard; float b=1.-abs(dot(normalize(vn),normalize(vv))); float veio=abs(n(q*3.+vec3(0.,t*2.,-t*5.))-.5); float e=smoothstep(.09,.0,veio)+smoothstep(.45,.85,b);
        ${pele ? 'if(q.y>-.2){ vec2 w=vec2(atan(q.x,q.y)*3.2,q.z*5.); w.x+=.5*mod(floor(w.y),2.); vec2 f=fract(w)-vec2(.5,0.); e+=.55*smoothstep(.12,.0,abs(length(f)-.62)); } else e+=.45*smoothstep(.3,.12,abs(fract(q.z*3.2)-.5));' : ''}
        vec3 c=mix(cor*.55,vec3(.93,.86,1.),clamp(e${chifre ? '+.7' : ''},0.,1.)); c*=1.+.7*clamp(e,0.,1.); gl_FragColor=vec4(c,a*clamp(.9+e,0.,1.));\n#include <colorspace_fragment>\n }` });
    const corpo = mat(false), osso = mat(true), couro = mat(false, true), poe = (pai, g, m = corpo) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = 5; pai.add(x); return x; };
    const grupo = (pai, x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); pai.add(o); return o; }, marca = (pai, p) => { const o = new THREE.Object3D(); o.position.set(...p); pai.add(o); this.pontas.push(o); return o; };
    // corpo comprido: um tubo refeito a cada quadro, com escamas em cima e placas na barriga
    const n = (ANEIS + 1) * (GOMOS + 1), ref = new Float32Array(n * 3), ind = []; this.P = new Float32Array(n * 3); this.N = new Float32Array(n * 3);
    for (let i = 0; i <= ANEIS; i++) for (let k = 0; k <= GOMOS; k++) { const a = k / GOMOS * 6.2832 + 3.1416; ref.set([Math.sin(a) * 0.35, Math.cos(a) * 0.35, -i / ANEIS * COMP], (i * (GOMOS + 1) + k) * 3); if (i < ANEIS && k < GOMOS) { const p = i * (GOMOS + 1) + k, q = p + GOMOS + 1; ind.push(p, p + 1, q, q, p + 1, q + 1); } }
    this.tubo = new THREE.BufferGeometry(); this.tubo.setAttribute('position', new THREE.BufferAttribute(this.P, 3)); this.tubo.setAttribute('normal', new THREE.BufferAttribute(this.N, 3)); this.tubo.setAttribute('ref', new THREE.BufferAttribute(ref, 3)); this.tubo.setIndex(ind); poe(this.g, this.tubo, couro);
    // peças que acompanham o corpo: { o: grupo, s: lugar }
    this.presos = []; const preso = (s) => { const o = grupo(this.g, 0, 0, 0); this.presos.push({ o, s }); return o; };
    for (let s = 0.5; s < COMP - 0.7; s += 0.36) { const r = grossura(s), h = 0.17 + r * 0.75; poe(preso(s), membro([[0, r * 0.85, 0.08], [0, r + h * 0.55, -0.06], [0, r + h, -0.3]], [0.085, 0.05, 0.004], 5, 5), osso); }
    // cabeça: focinho comprido de nariz redondo, mandíbula que abre, galhada, sobrancelhas, juba e barba
    const cab = this.cab = grupo(this.g, 0, 1.75, 1.05), cr = this.cranio = grupo(cab, 0, 0.12, 0.2);
    poe(cr, membro([[0, -0.08, -0.5], [0, 0.04, -0.1], [0, 0.12, 0.16], [0, 0.04, 0.48], [0, 0.05, 0.84], [0, 0.0, 1.02]], [0.27, 0.35, 0.29, 0.19, 0.19, 0.07], 32, 14));
    const mb = this.boca = grupo(cr, 0, -0.12, 0.06); poe(mb, membro([[0, 0, -0.1], [0, -0.07, 0.3], [0, -0.04, 0.78], [0, 0, 0.88]], [0.17, 0.14, 0.09, 0.03], 16, 9));
    for (const [z, x, h] of [[0.62, 0.03, -0.42], [0.74, 0, -0.5], [0.5, -0.03, -0.32]]) poe(mb, membro([[x, -0.1, z], [x * 1.4, -0.1 + h * 0.5, z - 0.08], [x, -0.1 + h, z - 0.34]], [0.05, 0.035, 0.003], 8, 5), osso);
    this.fios = []; const fio = (pai, x, y, z, s) => { const L = []; let o = grupo(pai, x, y, z); o.rotation.set(0.25, s * 0.95, 0); for (let i = 0; i < 9; i++) { const r = (q) => 0.05 * (1 - q / 9.6); poe(o, membro([[0, 0, -0.02], [0, 0, 0.18], [0, 0, 0.36]], [r(i), r(i + 0.5), r(i + 1)], 4, 6), osso); L.push(o); if (i < 8) o = grupo(o, 0, 0, 0.34); } marca(o, [0, 0, 0.34]); this.fios.push({ L, s }); };
    for (const s of [1, -1]) {
      fio(cr, s * 0.15, 0.03, 0.86, s); const nariz = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 9), corpo); nariz.position.set(s * 0.1, 0.12, 0.92); nariz.renderOrder = 5; cr.add(nariz);
      for (let i = 0; i < 6; i++) { const z = 0.34 + i * 0.105, g = i === 5 ? 1.9 : 1; poe(cr, membro([[s * 0.13, -0.06, z], [s * 0.135, -0.06 - 0.08 * g, z + 0.01], [s * 0.125, -0.06 - 0.15 * g, z]], [0.032, 0.022, 0.002], 4, 5), osso); if (i % 2 === 0) poe(mb, membro([[s * 0.09, 0.04, z], [s * 0.1, 0.11, z], [s * 0.1, 0.18, z - 0.01]], [0.026, 0.018, 0.002], 4, 5), osso); }
      const olho = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false })); olho.scale.set(0.7, 0.8, 1.35); olho.position.set(s * 0.25, 0.2, 0.26); olho.renderOrder = 6; cr.add(olho);
      poe(cr, membro([[s * 0.17, 0.27, 0.42], [s * 0.29, 0.36, 0.24], [s * 0.42, 0.44, -0.08]], [0.05, 0.075, 0.004], 10, 6), osso); // sobrancelha
      // galhada com três pontas
      for (const [l, r] of [[[[s * 0.13, 0.33, -0.02], [s * 0.24, 0.72, -0.3], [s * 0.3, 0.98, -0.72], [s * 0.22, 1.3, -1.05]], [0.085, 0.07, 0.05, 0.004]], [[[s * 0.23, 0.68, -0.27], [s * 0.34, 0.95, -0.16], [s * 0.36, 1.18, -0.2]], [0.055, 0.04, 0.004]], [[[s * 0.29, 0.93, -0.62], [s * 0.46, 1.1, -0.78], [s * 0.5, 1.34, -0.82]], [0.048, 0.035, 0.004]]]) { poe(cr, membro(l, r, 14, 7), osso); marca(cr, l.at(-1)); }
      // orelha e juba, soprada para trás
      for (const [x, y, z, L, a] of [[0.3, 0.16, -0.12, 0.75, 0.5], [0.3, 0.02, -0.18, 0.95, 0.18], [0.27, -0.12, -0.2, 0.85, -0.12], [0.2, 0.28, -0.25, 1.05, 0.6], [0.2, -0.22, -0.12, 0.7, -0.42], [0.08, 0.32, -0.35, 1.15, 0.42]]) poe(cr, membro([[s * x, y, z], [s * (x + 0.2), y + a * 0.35, z - L * 0.4], [s * (x + 0.12), y + a * 0.45, z - L * 0.75], [s * (x + 0.24), y + a * 0.85, z - L]], [0.1, 0.085, 0.05, 0.003], 12, 6), osso);
    }
    // quatro patas curtas, com garras abertas
    this.pernas = [[1, 2.5], [-1, 2.5], [1, 7], [-1, 7]].map(([s, em], i) => { const b = preso(em), c = grupo(b, s * 0.24, -0.1, 0), j = grupo(c, s * 0.34, -0.36, -0.12); poe(c, membro([[-s * 0.05, 0.1, 0], [s * 0.2, -0.1, -0.04], [s * 0.36, -0.38, -0.12]], [0.2, 0.17, 0.1], 10, 8)); poe(j, membro([[0, 0.02, 0], [s * 0.03, -0.22, 0.12], [0, -0.42, 0.28]], [0.1, 0.075, 0.09], 10, 8)); poe(j, membro([[0, 0, -0.03], [s * 0.05, 0.1, -0.25], [s * 0.02, 0.24, -0.5]], [0.06, 0.05, 0.003], 7, 5), osso);
      for (const [x, z] of [[-0.17, 0.24], [-0.06, 0.34], [0.06, 0.34], [0.17, 0.24], [0, -0.2]]) poe(j, membro([[x * 0.4, -0.42, 0.28], [x, -0.4, 0.28 + z * 0.6], [x * 1.25, -0.56, 0.28 + z]], [0.05, 0.04, 0.003], 6, 5), osso); const pe = new THREE.Object3D(); pe.position.set(0, -0.5, 0.35); j.add(pe); return { c, j, pe, i, tras: i > 1 }; });
    // ponta da cauda em labareda
    const fim = preso(COMP - 0.15); for (const [x, y, L] of [[0, 0, 1.5], [0.2, 0.22, 1.1], [-0.2, 0.22, 1.1], [0.22, -0.18, 0.95], [-0.22, -0.18, 0.95], [0, 0.42, 0.9]]) poe(fim, membro([[0, 0, 0.1], [x * 0.8, y * 0.8, -L * 0.35], [x * 1.5, y * 1.4, -L * 0.7], [x * 0.9, y * 1.9, -L]], [0.06, 0.1, 0.06, 0.003], 12, 6), osso); marca(fim, [0, 0, -1.5]); this.voar(0);
  }
  /** nado pelo ar; passo em ondulações. ruge = 0 a 1 abre a boca e ergue a cabeça; mergulho = 0 a 1 estica o corpo */
  voar(passo, ruge = 0, mergulho = 0) {
    const f = passo * 3.6, a = this._a ||= V(), b = this._b ||= V(), t = this._t ||= V(), l = this._l ||= V(), c = this._c ||= V(), CIMA = this._u ||= V(0, 1, 0), { P, N } = this, W = GOMOS + 1;
    const quadro = (s) => { espinha(s, f, mergulho, ruge, a); espinha(s + 0.05, f, mergulho, ruge, b); t.copy(a).sub(b).normalize(); l.crossVectors(CIMA, t).normalize(); c.crossVectors(t, l); };
    for (let i = 0; i <= ANEIS; i++) { const s = i / ANEIS * COMP, r = grossura(s); quadro(s); for (let k = 0; k <= GOMOS; k++) { const w = k / GOMOS * 6.2832 + 3.1416, x = Math.sin(w), y = Math.cos(w), q = (i * W + k) * 3; for (const [e, d] of [[0, 'x'], [1, 'y'], [2, 'z']]) { N[q + e] = l[d] * x + c[d] * y; P[q + e] = a[d] + N[q + e] * r; } } }
    this.tubo.attributes.position.needsUpdate = this.tubo.attributes.normal.needsUpdate = true; const m = this._m ||= new THREE.Matrix4(); for (const { o, s } of this.presos) { quadro(s); o.position.copy(a); o.quaternion.setFromRotationMatrix(m.makeBasis(l, c, t)); }
    const abre = Math.max(ruge, mergulho * 0.8); this.cab.rotation.set(0.06 + Math.sin(f * 0.8) * 0.06 - ruge * 0.22 + mergulho * 0.12, Math.sin(f) * 0.12 * (1 - mergulho), Math.sin(f * 0.7) * 0.06); this.cranio.rotation.x = -ruge * 0.12; this.boca.rotation.x = 0.1 + abre * 0.6;
    for (const { L, s } of this.fios) L.forEach((o, i) => { if (!i) o.rotation.set(0.15 + Math.sin(f) * 0.15, s * (0.95 + mergulho * 0.5), 0); else o.rotation.set(Math.sin(f * 1.3 - i * 0.7) * 0.2 - 0.03, s * (i < 5 ? 0.26 : 0.05) + Math.sin(f - i * 0.6) * 0.1, 0); });
    for (const p of this.pernas) { const w = Math.sin(f * 0.9 + p.i * 1.7); p.c.rotation.x = 0.15 + w * 0.3 - ruge * (p.tras ? 0 : 0.7) + mergulho * (p.tras ? 0.8 : -0.8); p.j.rotation.x = w * 0.2 - ruge * 0.3 - mergulho * (p.tras ? 0 : 0.3); }
  }
  ponta(i, v) { return this.pontas[i % this.pontas.length].getWorldPosition(v); }
  garra(i, v) { return this.pernas[i % 4].pe.getWorldPosition(v); }
  /** boca, para o rugido */
  goela(v) { return v.set(0, -0.12, 0.62).applyMatrix4(this.cranio.matrixWorld); }
  /** raios soltos na galhada, nos bigodes, nas costas e na cauda */
  faiscar(fx, cor, esc, n = 2) {
    this.g.updateMatrixWorld(true); const a = V(), b = V(), w = () => ale(-1, 1) * esc * 0.35, N = this.pontas.length;
    for (let i = 0; i < n; i++) { if (Math.random() < 0.45) this.ponta(Math.floor(ale(0, N)), a); else this.presos[Math.floor(ale(0, this.presos.length))].o.localToWorld(a.set(0, 0.45, 0)); b.copy(a).add(V(w(), w() + esc * 0.1, w())); fx.relampago(a, b, cor, esc * 0.028, 0.12, 0.13); }
  }
}
