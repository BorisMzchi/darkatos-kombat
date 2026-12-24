import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from '../vendor/BufferGeometryUtils.js';
import { textura, tempo, pedra, chao as matChao, mar as matMar, capim, marca, onda, paredao, ruido3 } from './cenario.js';

const NEVOA = '#a9bccf';
export const RAIO_ARENA = 85, TETO = 42;

// sorteio fixo: a arena nasce igual em toda luta
function sorteio(s) { return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

export class Arena {
  constructor(cena) {
    this.cena = cena; this.pedras = [];
    const r = sorteio(77);
    // céu
    const ceu = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { tp: { value: 0 }, t: { value: 0 }, foto: { value: textura('ceu') } },
      vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 d; uniform float tp,t; uniform sampler2D foto;
        float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){ vec3 v=normalize(d); float y=max(v.y,0.);
          vec2 p=v.xz/(y+.12)*1.1; // foto do céu, girada para o sol ficar onde a luz do jogo nasce
          float u=fract(.5994+(atan(v.z,v.x)-atan(.35,.45))/6.28318),el=asin(clamp(v.y,-.02,1.))/3.14159; vec3 c=texture2D(foto,vec2(u,1.-(.5-el)*2048./1060.)).rgb; c=mix(c,vec3(.60,.68,.78),smoothstep(.10,-.01,v.y)*.75);
          if(tp>0.){ float g=1.6/(length(v.xz)/(y+.15)+.35)+t*.35; vec2 e=mat2(cos(g),-sin(g),sin(g),cos(g))*p*1.3; float w=n(e+t*.2)*.55+n(e*2.3-t*.3)*.3+n(e*5.)*.15;
            vec3 z=mix(vec3(.02,.012,.05),vec3(.17,.09,.34),smoothstep(.35,.75,w)); z+=vec3(.55,.3,1.)*smoothstep(.93,1.,y)*.7*step(.45,w); z=mix(z,vec3(.32,.14,.55),smoothstep(.12,.0,y)*.6); c=mix(c,z,tp); }
          gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n
        }`,
    }));
    cena.add(ceu); this.ceu = ceu;
    this.fotoCeu = ceu.material.uniforms.foto.value; this.fotoCeu.generateMipmaps = false; this.fotoCeu.minFilter = THREE.LinearFilter; this.fotoCeu.wrapT = THREE.ClampToEdgeWrapping;
    cena.fog = new THREE.Fog(NEVOA, 90, 620);
    // luz
    const hemi = this.hemi = new THREE.HemisphereLight('#dfeaff', '#8a8468', 1.5); cena.add(hemi);
    const sol = this.sol = new THREE.DirectionalLight('#fff1d0', 2.6);
    sol.castShadow = true; sol.shadow.mapSize.set(1536, 1536); sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.12;
    const c = sol.shadow.camera; c.left = c.bottom = -26; c.right = c.top = 26; c.near = 1; c.far = 170;
    cena.add(sol, sol.target);
    // chão: ilha com grama, terra e praia (a mistura é feita no material)
    const chao = new THREE.PlaneGeometry(230, 230, 150, 150).rotateX(-Math.PI / 2), cp = chao.attributes.position;
    for (let i = 0; i < cp.count; i++) { const d = Math.hypot(cp.getX(i), cp.getZ(i)); if (d > 97) cp.setY(i, -Math.min(14, (d - 97) * 0.75)); }
    chao.computeVertexNormals();
    const mc = new THREE.Mesh(chao, matChao()); mc.receiveShadow = true; cena.add(mc);
    const mar = new THREE.Mesh(new THREE.CircleGeometry(900, 48).rotateX(-Math.PI / 2), matMar()); mar.position.y = -4; cena.add(mar);
    // pedra com os lados emendados, para a luz correr lisa por cima do relevo
    const lisa = (g) => { g.deleteAttribute('uv'); g.deleteAttribute('normal'); const m = mergeVertices(g, 0.01); m.computeVertexNormals(); return m; };
    // montanhas ao longe
    const mt = [];
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * 6.283 + r() * 0.2, d = 230 + r() * 190, h = 30 + r() * 80, b = h * (0.45 + r() * 0.4), g = paredao(h, b, 0.4 + r() * 0.25, i * 7.3, 40, 22), p = g.attributes.position;
      for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), f = 0.8 + ruido3(x * 0.05 + i, y * 0.07, z * 0.05) * 0.45; p.setXYZ(k, x * f, y + (ruido3(x * 0.09, i, z * 0.09) - 0.5) * h * 0.12, z * f); }
      mt.push(lisa(g.translate(Math.cos(a) * d, h / 2 - 8, Math.sin(a) * d)));
    }
    const longe = new THREE.Mesh(mergeGeometries(mt), pedra({ escala: 0.022, topo: 1, simples: true })); cena.add(longe);
    mc.renderOrder = 1; longe.renderOrder = 2; mar.renderOrder = 3; ceu.renderOrder = 4; // o fundo por último: não pinta o que está tapado
    // tufos de capim
    const folha = (a, inc, h) => { const g = new THREE.BufferGeometry(), l = 0.024, c = Math.cos(a), s = Math.sin(a), P = [], C = [], N = []; const pt = (u, w) => { const f = inc * u * u; P.push(c * f - s * w, h * u, s * f + c * w); const k = 0.42 + 0.58 * u; C.push(k, k, k); N.push(0, 1, 0); }; pt(0, -l); pt(0, l); pt(0.55, -l * 0.75); pt(0.55, l * 0.75); pt(1, 0); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]); return g; };
    const N = 5200, tufo = new THREE.InstancedMesh(mergeGeometries(Array.from({ length: 8 }, (_, i) => folha(i * 0.785 + (i % 3) * 0.2, 0.1 + (i % 4) * 0.07, 0.3 + (i * 7 % 5) * 0.06))), capim(), N), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), cor = new THREE.Color();
    for (let n = 0; n < N;) { const a = r() * 6.283, d = Math.sqrt(r()) * 94, x = Math.cos(a) * d, z = Math.sin(a) * d; if (onda(x, z) > 0.5 || ruido3(x * 0.16, 4, z * 0.16) < 0.42) continue; const s = 0.6 + r() * 0.8; m.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(up, r() * 6), new THREE.Vector3(s, s, s)); tufo.setMatrixAt(n, m); tufo.setColorAt(n++, cor.set('#5f7a2c').lerp(new THREE.Color(r() > 0.75 ? '#a89a52' : '#86a040'), r())); }
    tufo.receiveShadow = true; tufo.frustumCulled = false; cena.add(tufo);
    // pedras que quebram
    this.matPedra = pedra({ topo: 1 });
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * 6.283 + r() * 0.25, d = i % 3 ? 42 + r() * 38 : 20 + r() * 16, alt = 4 + r() * 13, raio = 1.6 + r() * 2.4 + alt * 0.1;
      const malha = new THREE.Mesh(lisa(paredao(alt, raio, 0.6 + r() * 0.3, i * 3.7 + 50)), this.matPedra); malha.castShadow = malha.receiveShadow = true;
      malha.position.set(Math.cos(a) * d, alt / 2 - 0.6, Math.sin(a) * d);
      cena.add(malha);
      this.pedras.push({ x: malha.position.x, z: malha.position.z, r: raio * 0.95, h: alt - 0.6, malha, viva: true, x0: malha.position.x, z0: malha.position.z });
    }
  }
  // 0 = dia, 1 = tempestade: escurece o céu e as luzes
  tempestade(k, t = 0) {
    if (!k && !this.tp) return; this.tp = k; const u = this.ceu.material.uniforms; u.tp.value = k; u.t.value = t; this.sol.intensity = 2.6 - 1.7 * k; this.hemi.intensity = 1.5 - 0.7 * k; this.sol.color.set('#fff1d0').lerp(new THREE.Color('#b9a0ff'), k); this.cena.fog.color.set(NEVOA).lerp(new THREE.Color('#2a1c46'), k);
  }
  reiniciar() { this.tempestade(0);  for (const p of this.pedras) { p.viva = true; p.malha.visible = true; p.x = p.malha.position.x = p.x0; p.z = p.malha.position.z = p.z0; } if (this.marcas) { this.marcas.count = 0; this.im = 0; } }
  // mancha de terra revirada no chão
  marcar(p, r, cor = '#6e4a2c') {
    if (!this.marcas) { this.marcas = new THREE.InstancedMesh(new THREE.CircleGeometry(1.15, 28).rotateX(-Math.PI / 2), marca(), 220); this.marcas.receiveShadow = true; this.marcas.frustumCulled = false; this.marcas.count = 0; this.im = 0; this.cena.add(this.marcas); }
    const i = this.im++ % 220, m = new THREE.Matrix4().compose(new THREE.Vector3(p.x, 0.02 + (i % 20) * 0.002, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * 6), new THREE.Vector3(r, 1, r * 0.8)); this.marcas.setMatrixAt(i, m); this.marcas.setColorAt(i, new THREE.Color(cor)); this.marcas.count = Math.min(220, this.im); this.marcas.instanceMatrix.needsUpdate = true; this.marcas.instanceColor.needsUpdate = true;
  }
  dentro(p, r = RAIO_ARENA) { const h = Math.hypot(p.x, p.z); if (h > r) { p.x *= r / h; p.z *= r / h; } return p; }
  pedraEm(pos, folga = 0.4) {
    for (const p of this.pedras) if (p.viva && pos.y < p.h && (pos.x - p.x) ** 2 + (pos.z - p.z) ** 2 < (p.r + folga) ** 2) return p;
    return null;
  }
  // some com as pedras que ficam entre a câmera e o lutador
  desobstruir(cam, foco) {
    const dx = foco.x - cam.x, dz = foco.z - cam.z, l2 = dx * dx + dz * dz || 1;
    for (const p of this.pedras) {
      if (!p.viva) continue;
      const t = Math.min(1, Math.max(0, ((p.x - cam.x) * dx + (p.z - cam.z) * dz) / l2));
      const d = Math.hypot(cam.x + dx * t - p.x, cam.z + dz * t - p.z), y = cam.y + (foco.y - cam.y) * t;
      p.malha.visible = !(d < p.r * 1.15 + 0.5 && y < p.h + 0.8);
    }
  }
  atualizar(t, foco) {
    this.sol.target.position.copy(foco); this.sol.position.set(foco.x + 45, foco.y + 60, foco.z + 35);
    this.ceu.position.set(foco.x, 0, foco.z);
    tempo.value = t;
  }
}
