// Fera da tempestade: o cervo gigante de raios do especial do Boris. Olha para +Z; 1 unidade = altura da cernelha / 1.5.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ale = (a, b) => a + Math.random() * (b - a);
// tubo de grossura variável por uma curva
function membro(pts, raios, voltas = 24, lados = 10) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), g = new THREE.TubeGeometry(c, voltas, 1, lados), P = g.attributes.position, m = V(), p = V();
  for (let i = 0; i <= voltas; i++) { const u = i / voltas, x = u * (raios.length - 1), k = Math.min(raios.length - 2, Math.floor(x)), f = x - k, s = f * f * (3 - 2 * f), r = raios[k] + (raios[k + 1] - raios[k]) * s; c.getPointAt(u, m); for (let j = 0; j <= lados; j++) { const q = i * (lados + 1) + j; p.fromBufferAttribute(P, q).sub(m).multiplyScalar(r).add(m); P.setXYZ(q, p.x, p.y, p.z); } }
  g.computeVertexNormals(); return g;
}
export class Fera {
  constructor(cena, cor) {
    this.g = new THREE.Group(); this.g.visible = false; cena.add(this.g); this.pontas = [];
    this.u = { t: { value: 0 }, a: { value: 1 }, nasce: { value: 1 }, cor: { value: new THREE.Color(cor) } };
    const mat = (chifre) => new THREE.ShaderMaterial({ transparent: true, fog: false, uniforms: this.u,
      vertexShader: 'varying vec3 q,vn,vv; void main(){ q=position; vec4 w=modelViewMatrix*vec4(position,1.); vn=normalize(normalMatrix*normal); vv=normalize(-w.xyz); gl_Position=projectionMatrix*w; }',
      fragmentShader: `uniform float t,a,nasce; uniform vec3 cor; varying vec3 q,vn,vv; float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);} float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0,1);return mix(mix(mix(h(i),h(i+e.yxx),f.x),mix(h(i+e.xyx),h(i+e.yyx),f.x),f.y),mix(mix(h(i+e.xxy),h(i+e.yxy),f.x),mix(h(i+e.xyy),h(i+e.yyy),f.x),f.y),f.z);}
        void main(){ if(n(q*4.+3.)>nasce*1.1) discard; float b=1.-abs(dot(normalize(vn),normalize(vv))); float veio=abs(n(q*3.+vec3(0.,t*2.,-t*5.))-.5); float e=smoothstep(.09,.0,veio)+smoothstep(.45,.85,b);
        vec3 c=mix(cor*.55,vec3(.93,.86,1.),clamp(e${chifre ? '+.7' : ''},0.,1.)); gl_FragColor=vec4(c,a*clamp(.86+e,0.,1.));\n#include <colorspace_fragment>\n }` });
    const corpo = mat(false), chifre = mat(true), poe = (pai, g, m = corpo) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = 5; pai.add(x); return x; };
    poe(this.g, membro([[0, 1.42, -1.02], [0, 1.48, -0.75], [0, 1.38, -0.2], [0, 1.4, 0.35], [0, 1.62, 0.78]], [0.12, 0.34, 0.27, 0.4, 0.27], 32, 14));
    const cab = this.cab = new THREE.Group(); cab.position.set(0, 1.55, 0.6); this.g.add(cab);
    poe(cab, membro([[0, -0.05, 0], [0, 0.4, 0.28], [0, 0.78, 0.42], [0, 0.88, 0.62], [0, 0.74, 0.92], [0, 0.66, 1.06]], [0.34, 0.22, 0.17, 0.18, 0.09, 0.05], 32, 12));
    for (const s of [1, -1]) {
      poe(cab, membro([[s * 0.1, 0.92, 0.45], [s * 0.26, 1, 0.36], [s * 0.4, 1.02, 0.28]], [0.05, 0.08, 0.01], 8, 6)); // orelha
      const olho = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false })); olho.position.set(s * 0.13, 0.88, 0.7); olho.renderOrder = 6; cab.add(olho);
      const G = [[[s * 0.07, 1, 0.5], [s * 0.38, 1.3, 0.25], [s * 0.78, 1.75, 0.22], [s * 0.72, 2.35, 0.5]], [[s * 0.3, 1.22, 0.3], [s * 0.32, 1.5, 0.62], [s * 0.26, 1.72, 0.8]], [[s * 0.62, 1.55, 0.22], [s * 0.95, 1.85, 0.05], [s * 1.18, 2.2, 0.08]], [[s * 0.78, 1.85, 0.25], [s * 0.6, 2.05, 0.2], [s * 0.46, 2.35, 0.3]]];
      G.forEach((l, i) => { poe(cab, membro(l, i ? [0.045, 0.035, 0.004] : [0.07, 0.055, 0.045, 0.004], 14, 6), chifre); const p = new THREE.Object3D(); p.position.set(...l.at(-1)); cab.add(p); this.pontas.push(p); });
    }
    this.pernas = [[1, 0.52], [-1, 0.52], [1, -0.74], [-1, -0.74]].map(([s, z], i) => { const tras = i > 1, c = new THREE.Group(), j = new THREE.Group(), pe = new THREE.Object3D(); c.position.set(s * 0.17, 1.3, z); j.position.set(0, -0.62, tras ? -0.14 : 0.03); c.add(j); this.g.add(c);
      poe(c, membro([[0, 0.12, 0], [0, -0.25, tras ? 0.06 : 0], [0, -0.64, tras ? -0.14 : 0.03]], [tras ? 0.23 : 0.17, 0.14, 0.065], 14, 8)); poe(j, membro([[0, 0.03, 0], [0, -0.35, 0.02], [0, -0.6, 0.02], [0, -0.7, 0.07]], [0.065, 0.042, 0.05, 0.075], 14, 8)); pe.position.y = -0.68; j.add(pe); return { c, j, pe, tras, i }; });
  }
  /** galope; passo em ciclos. empina = 0 a 1 levanta a frente do corpo */
  andar(passo, empina = 0) {
    for (const p of this.pernas) { const f = passo * 6.283 + (p.tras ? 2.6 : 0) + (p.i % 2) * 0.55, s = Math.sin(f), sobe = Math.max(0, Math.cos(f)); p.c.rotation.x = p.tras ? -s * 0.85 + empina * 0.5 : -s * 0.95 * (1 - empina) - empina * (1.25 + p.i * 0.25); p.j.rotation.x = p.tras ? 0.1 + sobe * 0.9 : (0.05 + sobe * 1.25) * (1 - empina) + empina * 1.5; }
    this.cab.rotation.x = 0.12 + Math.sin(passo * 6.283 + 1) * 0.1 * (1 - empina) - empina * 0.15;
  }
  ponta(i, v) { return this.pontas[i % this.pontas.length].getWorldPosition(v); }
  casco(i, v) { return this.pernas[i % 4].pe.getWorldPosition(v); }
  /** raios soltos na galhada, na crina, na cauda e nos cascos */
  faiscar(fx, cor, esc, n = 2) {
    this.g.updateMatrixWorld(true); const a = V(), b = V();
    for (let i = 0; i < n; i++) { const q = Math.random(), w = () => ale(-1, 1) * esc * 0.35;
      if (q < 0.45) { this.ponta(Math.floor(ale(0, 8)), a); this.ponta(Math.floor(ale(0, 8)), b); if (Math.random() < 0.5) b.copy(a).add(V(w(), Math.abs(w()) + esc * 0.3, w())); }
      else if (q < 0.65) { a.set(0, ale(1.7, 2.3), ale(0.55, 0.95)).applyMatrix4(this.g.matrixWorld); b.set(ale(-0.3, 0.3), ale(1.9, 2.4), ale(-0.5, 0.2)).applyMatrix4(this.g.matrixWorld); }
      else if (q < 0.82) { a.set(0, 1.5, -1).applyMatrix4(this.g.matrixWorld); b.set(ale(-0.3, 0.3), ale(1.2, 1.9), ale(-2.1, -1.6)).applyMatrix4(this.g.matrixWorld); }
      else { this.casco(Math.floor(ale(0, 4)), a); b.copy(a).add(V(w(), w() * 0.5, w())); }
      fx.relampago(a, b, cor, esc * 0.028, 0.12, 0.13); }
  }
}
