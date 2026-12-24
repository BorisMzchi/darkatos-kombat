import * as THREE from 'three';
import { pedra as matRocha, lasca, fumaca } from './cenario.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ale = (a, b) => a + Math.random() * (b - a);
const MAX = 2600;

const preta = (c) => c.r + c.g + c.b < 0.03, _p = new THREE.Color(); // energia preta: luz somada não escurece nada, então ela cobre o fundo
class Particulas {
  constructor(cena, aditiva, sombra) {
    if (aditiva) this.sombra = new Particulas(cena, false, true);
    this.i = 0; this.p = Array.from({ length: MAX }, () => ({ v: V(), vida: 0, max: 1, tam: 0, g: 0, freio: 0, cresce: 0 }));
    const g = this.g = new THREE.BufferGeometry();
    this.pos = new Float32Array(MAX * 3); this.cor = new Float32Array(MAX * 4); this.tam = new Float32Array(MAX);
    const sem = new Float32Array(MAX).map(() => Math.random()); g.setAttribute('sem', new THREE.BufferAttribute(sem, 1)); const nuvem = !aditiva && !sombra;
    for (const [n, a, k] of [['position', this.pos, 3], ['cor', this.cor, 4], ['tam', this.tam, 1]]) g.setAttribute(n, new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage));
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: aditiva ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { alt: { value: 700 }, ...(nuvem ? { fu: { value: fumaca() } } : {}) },
      vertexShader: `attribute vec4 cor; attribute float tam, sem; varying vec4 c; varying float vs; uniform float alt; void main(){ c=cor; vs=sem; vec4 p=modelViewMatrix*vec4(position,1.); gl_PointSize=min(tam*alt/max(.3,-p.z),alt*${nuvem ? '.6' : '.22'}); gl_Position=projectionMatrix*p; }`,
      fragmentShader: sombra
        ? 'varying vec4 c; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(c.rgb,smoothstep(1.,.45,d)*c.a*.9);\n#include <colorspace_fragment>\n\n }'
        : aditiva
        ? 'varying vec4 c; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.0,d); gl_FragColor=vec4(mix(c.rgb,vec3(1.),smoothstep(.5,.0,d)*.8),a*c.a);\n#include <colorspace_fragment>\n\n }'
        : `varying vec4 c; varying float vs; uniform sampler2D fu; void main(){ float a=vs*6.28+(1.-c.a)*(vs-.5)*1.4; vec2 p=mat2(cos(a),-sin(a),sin(a),cos(a))*(gl_PointCoord-.5); if(max(abs(p.x),abs(p.y))>.49) discard; vec4 f=texture2D(fu,(p+.5+vec2(step(.5,fract(vs*7.)),step(.5,fract(vs*13.))))*.5); gl_FragColor=vec4(c.rgb*(.45+f.r*.8),f.a*c.a);\n#include <colorspace_fragment>\n }`,
    }));
    this.m.frustumCulled = false; this.m.renderOrder = aditiva ? 5 : 4; cena.add(this.m);
  }
  solta(pos, vel, cor, tam, vida, o = {}) {
    if (this.sombra && preta(cor)) return this.sombra.solta(pos, vel, cor, tam * 0.8, vida, o);
    const i = this.i = (this.i + 1) % MAX, p = this.p[i];
    pos.toArray(this.pos, i * 3); cor.toArray(this.cor, i * 4); this.cor[i * 4 + 3] = o.alfa ?? 1;
    p.v.copy(vel); p.vida = p.max = vida; p.tam = tam; p.g = o.g || 0; p.freio = o.freio || 0; p.cresce = o.cresce || 0; p.alfa = o.alfa ?? 1;
  }
  /** ponto que vale só para este quadro; chamar depois de atualizar() */
  agora(pos, cor, tam) { if (this.sombra && preta(cor)) return this.sombra.agora(pos, cor, tam); this.solta(pos, V(), cor, tam, 1e-4); this.tam[this.i] = tam; }
  atualizar(dt) {
    this.sombra?.atualizar(dt);
    for (let i = 0; i < MAX; i++) {
      const p = this.p[i];
      if (p.vida <= 0) { this.tam[i] = 0; continue; }
      p.vida -= dt; p.v.y -= p.g * dt; if (p.freio) p.v.multiplyScalar(Math.exp(-p.freio * dt));
      for (let k = 0; k < 3; k++) this.pos[i * 3 + k] += p.v.getComponent(k) * dt;
      if (p.g && this.pos[i * 3 + 1] < 0.05) this.pos[i * 3 + 1] = 0.05;
      const f = Math.max(0, p.vida / p.max);
      this.tam[i] = p.tam * (1 + p.cresce * (1 - f)) * (p.cresce ? 1 : 0.35 + 0.65 * f); this.cor[i * 4 + 3] = p.alfa * Math.min(1, f * 2);
    }
    for (const n of ['position', 'cor', 'tam']) this.g.attributes[n].needsUpdate = true;
  }
}

const RUIDO = `float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}`;

// vermelho somado à grama verde vira amarelo; cores assim cobrem o fundo em vez de somar
const _c = new THREE.Color(), cobre = (cor) => { _c.set(cor); return preta(_c) || _c.g < 0.2 && ((_c.r > 0.7 && _c.b < 0.2) || (_c.b > 0.7 && _c.r > 0.1)); }; // vermelho ou roxo
const ehPreta = (cor) => preta(_p.set(cor));
const mistura = (cor) => (cobre(cor) ? THREE.NormalBlending : THREE.AdditiveBlending);
export class Aura {
  constructor(cor) {
    const g = new THREE.SphereGeometry(1, 28, 28);
    this.u = { t: { value: 0 }, f: { value: 0 }, cor: { value: new THREE.Color(cor) } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: mistura(cor), uniforms: this.u,
      vertexShader: `uniform float t; varying vec3 vn,vv; varying vec2 q; ${RUIDO}
        void main(){ vec3 p=position; float a=atan(p.z,p.x); float y=p.y*.5+.5; q=vec2(a*3.,y);
          float l=n(vec2(a*2.5+sin(a)*2.,y*3.-t*7.)); float r=mix(.62,1.,sin(min(y*1.7,1.)*1.57))*(1.-y*y*.55);
          p.xz=normalize(p.xz+1e-4)*length(position.xz)*(.72*r+.2+l*.22); p.y=y*2.5-.2+pow(y,3.)*l*1.3;
          vec4 w=modelViewMatrix*vec4(p,1.); vn=normalize(normalMatrix*vec3(position.x,position.y*.3,position.z)); vv=normalize(-w.xyz); gl_Position=projectionMatrix*w; }`,
      fragmentShader: `uniform float t,f; uniform vec3 cor; varying vec3 vn,vv; varying vec2 q; ${RUIDO}
        void main(){ float b=1.-abs(dot(normalize(vn),normalize(vv))); float k=n(vec2(q.x*2.,q.y*4.-t*9.));
          float a=smoothstep(.25,.95,b+k*.28)*(1.-smoothstep(.65,1.,q.y)); ${ehPreta(cor) ? 'a=max(a,smoothstep(.0,.75,b+k*.45-.12)*.8*(1.-smoothstep(.75,1.,q.y)));' : ''} a+=step(.74,k)*.22*(1.-q.y);
          gl_FragColor=vec4(mix(cor,vec3(1.),smoothstep(.75,1.15,b+k*.2)*${ehPreta(cor) ? '.3' : cobre(cor) ? '.25' : '.7'}),a*f*${ehPreta(cor) ? '.95' : cobre(cor) ? '.8' : '.5'});\n#include <colorspace_fragment>\n
        }`,
    }));
    this.m.frustumCulled = false; this.m.renderOrder = 3; this.alvo = 0;
  }
  atualizar(dt) { this.u.t.value += dt; this.u.f.value += (this.alvo - this.u.f.value) * (1 - Math.exp(-dt * 12)); this.m.visible = this.u.f.value > 0.02; }
}

export class RaioVisual {
  constructor(cena, cor, semLuz) {
    this.u = { t: { value: 0 }, cor: { value: new THREE.Color(cor) }, a: { value: 1 }, comp: { value: 1 } };
    const mat = (nucleo) => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: nucleo ? THREE.NormalBlending : mistura(cor), uniforms: this.u,
      vertexShader: 'varying vec2 q; varying vec3 vn,vv; void main(){ q=uv; vec4 w=modelViewMatrix*vec4(position,1.); vn=normalize(normalMatrix*normal); vv=normalize(-w.xyz); gl_Position=projectionMatrix*w; }',
      fragmentShader: `uniform float t,a,comp; uniform vec3 cor; varying vec2 q; varying vec3 vn,vv; ${RUIDO}
        void main(){ float f=abs(dot(normalize(vn),normalize(vv))); float k=n(vec2(q.x*12.,q.y*comp*.5-t*26.));
          ${nucleo ? (ehPreta(cor) ? 'gl_FragColor=vec4(mix(vec3(.93,.92,1.),cor,smoothstep(.2,.42,f+k*.22)),a);' : 'gl_FragColor=vec4(mix(cor,vec3(1.),smoothstep(.45,.85,f+k*.3)),a);') : 'gl_FragColor=vec4(cor,smoothstep(0.,.9,f)*(.35+k*.5)*a*' + (ehPreta(cor) ? '.75' : cobre(cor) ? '.5' : '1.') + ');'}\n#include <colorspace_fragment>\n
        }`,
    });
    this.g = new THREE.Group();
    const cil = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2), bola = new THREE.SphereGeometry(1, 20, 14);
    this.tubo = new THREE.Mesh(cil, mat(true)); this.halo = new THREE.Mesh(cil, mat(false));
    this.ponta = new THREE.Mesh(bola, mat(true)); this.pontaH = new THREE.Mesh(bola, mat(false)); this.boca = new THREE.Mesh(bola, mat(true)); this.bocaH = new THREE.Mesh(bola, mat(false));
    for (const m of [this.tubo, this.halo, this.ponta, this.pontaH, this.boca, this.bocaH]) { m.frustumCulled = false; m.renderOrder = m === this.halo || m === this.pontaH || m === this.bocaH ? 7 : 6; this.g.add(m); }
    this.luz = new THREE.PointLight(cor, 0, 40, 1.4); if (!semLuz) this.g.add(this.luz);
    this.g.visible = false; cena.add(this.g); this.cena = cena;
  }
  // comp 0 = só a esfera de energia na mão
  mostrar(origem, dir, comp, larg, t, alfa = 1) {
    this.g.visible = true; this.g.position.copy(origem); this.g.lookAt(V().copy(origem).add(dir));
    this.u.t.value = t; this.u.a.value = alfa; this.u.comp.value = comp;
    const l = larg * (1 + Math.sin(t * 60) * 0.06), tem = comp > 0.1;
    for (const m of [this.tubo, this.halo, this.ponta, this.pontaH]) m.visible = tem;
    this.tubo.scale.set(l, l, comp); this.halo.scale.set(l * 1.9, l * 1.9, comp);
    this.ponta.position.z = this.pontaH.position.z = comp; this.ponta.scale.setScalar(l * 1.45); this.pontaH.scale.setScalar(l * 2.7);
    this.boca.scale.setScalar(l * (tem ? 0.6 : 1.15)); this.bocaH.scale.setScalar(l * (tem ? 1.1 : 2));
    this.luz.intensity = 26 * larg * alfa; this.luz.position.z = Math.min(comp, 6);
  }
  esconder() { this.g.visible = false; this.luz.intensity = 0; }
  descartar() { this.g.removeFromParent(); this.g.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); }
}

// raio elétrico: fita quebrada, sempre virada para a câmera
const NR = 14, _x = V(), _y = V(), _z = V();
class Relampago {
  constructor(cena) {
    this.t = 1; this.dur = 0; const ix = []; for (let i = 0; i < NR - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); this.pt = Array.from({ length: NR }, () => V()); this.a = V(); this.b = V();
    this.m = [0, 1].map((k) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NR * 6), 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(ix); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.frustumCulled = false; m.visible = false; m.renderOrder = 8 + k; cena.add(m); return m; });
  }
  solta(a, b, cor, larg, dur, torto) { this.a.copy(a); this.b.copy(b); this.larg = larg; this.dur = dur; this.t = 0; this.torto = torto; this.muda = 0; this.m[0].material.color.set(cor); this.m[1].material.color.set(cor).lerp(new THREE.Color('#ffffff'), 0.85); this.fino = 0.35; if (ehPreta(cor)) { this.m[0].material.color.set('#e6e3f2'); this.m[1].material.color.set(cor); this.fino = 0.7; } }
  atualizar(dt, cam) {
    if (this.t >= this.dur) { if (this.m[0].visible) this.m[0].visible = this.m[1].visible = false; return; }
    if ((this.muda -= dt) <= 0) { this.muda = 0.045; const l = this.a.distanceTo(this.b) * this.torto; _x.subVectors(this.b, this.a).normalize(); this.pt.forEach((p, i) => { const u = i / (NR - 1), f = Math.min(1, u * 5, (1 - u) * 5) * l; p.lerpVectors(this.a, this.b, u); p.x += ale(-f, f); p.y += ale(-f, f); p.z += ale(-f, f); }); }
    const alfa = 1 - (this.t / this.dur) ** 2; this.t += dt;
    this.m.forEach((m, k) => { const P = m.geometry.attributes.position, l = this.larg * (k ? this.fino : 1); for (let i = 0; i < NR; i++) { const p = this.pt[i], q = this.pt[Math.min(NR - 1, i + 1)], o = this.pt[Math.max(0, i - 1)], w = l * Math.min(1, 0.25 + Math.min(i, NR - 1 - i) * 0.4); _x.subVectors(q, o); _y.subVectors(cam ? cam.position : _z.set(0, 9, 0), p).cross(_x).normalize().multiplyScalar(w); P.setXYZ(i * 2, p.x + _y.x, p.y + _y.y, p.z + _y.z); P.setXYZ(i * 2 + 1, p.x - _y.x, p.y - _y.y, p.z - _y.z); } P.needsUpdate = true; m.visible = true; m.material.opacity = alfa * (k ? 1 : 0.75); });
  }
}

export class Efeitos {
  constructor(cena) {
    this.cena = cena; this.brilho = new Particulas(cena, true); this.poeira = new Particulas(cena, false);
    this.bolas = []; this.tremor = 0; this.flash = 0;
    const g = new THREE.SphereGeometry(1, 20, 14), anel = new THREE.RingGeometry(0.7, 1, 64, 1);
    for (let i = 0; i < 18; i++) {
      const mk = (geo, tipo) => { const u = { cor: { value: new THREE.Color() }, quente: { value: new THREE.Color() }, a: { value: 1 }, e: { value: 0 }, s: { value: i * 3.7 } }, m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: tipo === 'anel' ? THREE.DoubleSide : THREE.FrontSide, blending: tipo === 'nucleo' ? THREE.NormalBlending : THREE.AdditiveBlending,
        vertexShader: `varying vec3 vp,vn,vv; uniform float e,s; ${RUIDO} void main(){ vp=position; vec3 p=position; ${tipo === 'nucleo' ? 'p*=.86+.3*n(p.xy*2.6+p.z*2.+s)+.12*n(p.zx*6.+s);' : ''} vec4 w=modelViewMatrix*vec4(p,1.); vn=normalize(normalMatrix*position); vv=normalize(-w.xyz); gl_Position=projectionMatrix*w; }`,
        fragmentShader: `varying vec3 vp,vn,vv; uniform vec3 cor,quente; uniform float a,e,s; ${RUIDO} void main(){ ${tipo === 'anel' ? 'float r=length(vp.xy); float k=smoothstep(.72,.965,r)*smoothstep(1.,.975,r); k*=.55+.6*n(vec2(atan(vp.y,vp.x)*5.,s)); gl_FragColor=vec4(cor,k*a*.75);' : tipo === 'halo' ? 'float f=abs(dot(normalize(vn),normalize(vv))); gl_FragColor=vec4(cor,f*f*a*.55);' : 'float f=abs(dot(normalize(vn),normalize(vv))); vec3 q=vp*2.3; float k=n(q.xy+q.z+s-e)*.5+n(q.yz*2.3+q.x-s-e*2.)*.32+n(q.zx*5.1+s)*.18; float d=f*1.15+(k-.5)*1.3-e*.95; vec3 c=mix(cor*.45,cor,smoothstep(.1,.38,d)); c=mix(c,quente,smoothstep(.38,.85,d)); gl_FragColor=vec4(c,smoothstep(.02,.3,d)*a);'}\n#include <colorspace_fragment>\n }` })); m.visible = false; m.renderOrder = 8; m.u = u; cena.add(m); return m; };
      this.bolas.push({ nucleo: mk(new THREE.IcosahedronGeometry(1, 12), 'nucleo'), halo: mk(g, 'halo'), anel: mk(anel, 'anel'), t: 1, dur: 1, r: 1 });
    }
    this.ib = 0;
    this.fios = Array.from({ length: 48 }, () => new Relampago(cena)); this.ifio = 0;
    const los = new THREE.BufferGeometry(); los.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 0, 0.045, 0, 1, 0, 0, 0, -0.045, 0], 3)); los.setIndex([0, 2, 1, 0, 3, 2]);
    this.cortes = Array.from({ length: 10 }, () => { const m = [0, 1].map((k) => { const x = new THREE.Mesh(los, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false })); x.visible = false; x.renderOrder = 9 + k; cena.add(x); return x; }); return { m, t: 1, dur: 1 }; }); this.ic = 0;
    const mr = matRocha({ mapa: 'rocha', escala: 0.42, tinta: '#e8d2bd' }); this.ND = 330;
    this.lascas = [1, 2, 3].map((k) => { const m = new THREE.InstancedMesh(lasca(k * 5.3), mr, this.ND / 3); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; cena.add(m); return m; }); this.il = 0;
    this.dl = Array.from({ length: this.ND }, () => ({ p: V(0, -99, 0), v: V(), e: 0, r: V(), a: V(ale(0, 6), ale(0, 6), 0), f: V(1, 1, 1), vida: 0, max: 1 })); this.o = new THREE.Object3D();
    this.projG = new THREE.SphereGeometry(1, 14, 10);
  }
  /** raio elétrico de a até b; torto = quanto ele quebra */
  relampago(a, b, cor, larg = 0.05, dur = 0.12, torto = 0.07) { this.fios[this.ifio = (this.ifio + 1) % this.fios.length].solta(a, b, cor, larg, dur, torto); }
  /** faíscas elétricas em volta de um ponto */
  faiscas(p, cor, raio = 0.6, n = 1, larg = 0.02) { for (let i = 0; i < n; i++) this.relampago(V(p.x + ale(-raio, raio) * 0.4, p.y + ale(-raio, raio) * 0.4, p.z + ale(-raio, raio) * 0.4), V(p.x + ale(-raio, raio), p.y + ale(-raio, raio), p.z + ale(-raio, raio)), cor, larg, 0.1, 0.16); }
  /** risco de luz de um corte; ang em radianos */
  corte(pos, cor, ang = 0, tam = 2, dur = 0.2) { const c = this.cortes[this.ic = (this.ic + 1) % this.cortes.length]; c.t = 0; c.dur = dur; c.ang = ang; c.tam = tam; c.m[0].material.color.set(cor); c.m[1].material.color.set('#ffffff'); c.m.forEach((m) => m.position.copy(pos)); }
  cor(c) { return (this.cache ||= {})[c] ||= new THREE.Color(c); }
  impacto(pos, cor, forca = 1) {
    const c = this.cor(cor), b = this.cor('#fff3c4');
    for (let i = 0; i < 12 + forca * 16; i++) this.brilho.solta(pos, V(ale(-1, 1), ale(-1, 1), ale(-1, 1)).normalize().multiplyScalar(ale(3, 10 + forca * 10)), i % 2 ? c : b, ale(0.1, 0.26 + forca * 0.1), ale(0.15, 0.4), { freio: 4 });
    this.brilho.solta(pos, V(), b, 1.6 + forca * 1.8, 0.12);
    this.onda(pos, cor, 1.2 + forca * 1.6, 0.22);
    this.tremor = Math.max(this.tremor, 0.08 + forca * 0.2);
  }
  onda(pos, cor, r, dur) { this.#bola(pos, cor, r, dur, true); }
  #bola(pos, cor, r, dur, soAnel) {
    const b = this.bolas[this.ib = (this.ib + 1) % this.bolas.length];
    b.t = 0; b.dur = dur; b.r = r; b.soAnel = soAnel;
    for (const m of [b.nucleo, b.halo, b.anel]) { m.position.copy(pos); m.u.cor.value.set(cor); m.u.quente.value.set('#fff6da'); m.rotation.set(0, Math.random() * 6, 0); } b.halo.material.blending = b.anel.material.blending = mistura(cor);
    if (ehPreta(cor)) { b.nucleo.u.cor.value.set('#050408'); b.nucleo.u.quente.value.set('#17121f'); if (!soAnel) b.halo.u.cor.value.set('#cfc8e6'); }
  }
  explosao(pos, cor, r = 3) {
    this.#bola(pos, cor, r, 0.45 + r * 0.05); const c = this.cor(cor);
    for (let i = 0; i < 26 + r * 8; i++) this.brilho.solta(pos, V(ale(-1, 1), ale(-0.4, 1), ale(-1, 1)).normalize().multiplyScalar(ale(4, r * 6)), c, ale(0.2, 0.6), ale(0.3, 0.9), { freio: 2.5 });
    for (let i = 0; i < 4 + r * 2; i++) { const d = V(ale(-1, 1), ale(-0.2, 1), ale(-1, 1)).normalize(); this.poeira.solta(V().copy(pos).addScaledVector(d, r * 0.35), d.multiplyScalar(r * ale(0.8, 2)).setY(ale(0.8, 2.4)), this.cor(i % 3 ? '#4a423c' : '#6b5c4e'), r * ale(0.45, 0.8), ale(0.9, 1.7) + r * 0.05, { freio: 2.2, cresce: 1.2, alfa: 0.6 }); }
    if (pos.y < r) this.po(pos, r * 0.9);
    this.tremor = Math.max(this.tremor, Math.min(1, r * 0.14));
  }
  po(pos, f = 1, cor = '#b0906b') {
    const c = this.cor(cor), n = 5 + f * 5;
    for (let i = 0; i < n; i++) { const a = ale(0, 6.283), v = ale(1.5, 4 + f * 2.6); this.poeira.solta(V(pos.x + Math.cos(a) * 0.3, 0.25, pos.z + Math.sin(a) * 0.3), V(Math.cos(a) * v, ale(0.3, 1.1 + f * 0.6), Math.sin(a) * v), c, ale(0.45, 0.75 + f * 0.28), ale(0.6, 1.1 + f * 0.12), { freio: 3, cresce: 1.4, alfa: 0.55 }); }
  }
  pedra(pos, n, esp = 1.5, forca = 10) { // muitas pequenas, poucas grandes
    for (let i = 0; i < n * 1.5; i++) { const d = this.dl[this.il = (this.il + 1) % this.ND]; d.p.set(pos.x + ale(-esp, esp), Math.max(0.3, pos.y + ale(-esp, esp)), pos.z + ale(-esp, esp)); d.v.set(ale(-1, 1), ale(0.3, 1.3), ale(-1, 1)).multiplyScalar(forca); d.e = 0.07 + (0.2 + esp * 0.24) * Math.random() ** 2.6; d.v.multiplyScalar(1.15 - Math.min(0.5, d.e * 0.5)); d.r.set(ale(-9, 9), ale(-9, 9), ale(-5, 5)); d.f.set(ale(0.8, 1.35), ale(0.6, 1), ale(0.75, 1.15)); d.vida = d.max = ale(2.6, 5.5); d.rastro = d.e > 0.35 && Math.random() < 0.5; }
  }
  quebrar(p) {
    p.viva = false; p.malha.visible = false;
    for (let y = 0.8; y < p.h; y += 1.7) { this.pedra(V(p.x, y, p.z), 8, p.r * 0.8, 5 + y * 0.45); for (let i = 0; i < 3; i++) this.poeira.solta(V(p.x + ale(-p.r, p.r), y, p.z + ale(-p.r, p.r)), V(ale(-3, 3), ale(-1, 2), ale(-3, 3)), this.cor(i ? '#a98663' : '#8d6b4d'), p.r * ale(1.3, 2.2), ale(1.4, 2.6), { cresce: 1.3, alfa: 0.75, freio: 1.6 }); }
    this.po(p, 5); this.aoQuebrar?.(p); this.tremor = Math.max(this.tremor, 0.6);
  }
  sumico(pos, cor) {
    const c = this.cor(cor);
    for (let i = 0; i < 26; i++) { const y = ale(0, 1.9); this.brilho.solta(V(pos.x + ale(-0.5, 0.5), pos.y + y, pos.z + ale(-0.5, 0.5)), V(0, ale(-5, 9), 0), c, ale(0.08, 0.2), ale(0.12, 0.3)); }
  }
  /** tela dividida: vira para a outra câmera o que é plano (raios, cortes e anéis), sem andar no tempo */
  virar(cam) {
    for (const f of this.fios) if (f.t < f.dur) f.atualizar(0, cam);
    for (const c of this.cortes) if (c.t < 1) for (const m of c.m) { m.quaternion.copy(cam.quaternion); m.rotateZ(c.ang); }
    for (const b of this.bolas) if (b.t < 1) b.anel.quaternion.copy(cam.quaternion);
  }
  atualizar(dt) {
    this.brilho.atualizar(dt); this.poeira.atualizar(dt); this.tremor *= Math.exp(-dt * 6);
    for (const f of this.fios) f.atualizar(dt, this.camera);
    for (const c of this.cortes) { if (c.t >= 1) { c.m[0].visible = c.m[1].visible = false; continue; } c.t = Math.min(1, c.t + dt / c.dur); const e = 1 - (1 - c.t) ** 4, f = 1 - c.t; c.m.forEach((m, k) => { m.visible = true; if (this.camera) m.quaternion.copy(this.camera.quaternion); m.rotateZ(c.ang); m.scale.set(c.tam * (0.35 + 0.65 * e) * (k ? 0.92 : 1), c.tam * (k ? 0.55 : 1.5) * f, 1); m.material.opacity = Math.min(1, f * 1.6) * (k ? 1 : 0.8); }); }
    for (const b of this.bolas) {
      if (b.t >= 1) { b.nucleo.visible = b.halo.visible = b.anel.visible = false; continue; }
      b.t = Math.min(1, b.t + dt / b.dur); const e = 1 - (1 - b.t) ** 3, f = 1 - b.t;
      b.nucleo.visible = b.halo.visible = !b.soAnel; b.anel.visible = true;
      b.nucleo.scale.setScalar(b.r * e * 0.95); b.nucleo.u.a.value = Math.min(1, f * 2.2); b.nucleo.u.e.value = b.t ** 1.5 * 1.15;
      b.halo.scale.setScalar(b.r * e); b.halo.u.a.value = f * 0.8;
      b.anel.scale.setScalar(b.r * e * (b.soAnel ? 1 : 2)); b.anel.u.a.value = f; if (this.camera) b.anel.quaternion.copy(this.camera.quaternion);
    }
    this.dl.forEach((d, i) => {
      if (d.vida > 0) {
        d.vida -= dt; const chao = d.e * d.f.y * 0.55; d.v.y -= 26 * dt; d.p.addScaledVector(d.v, dt); d.a.addScaledVector(d.r, dt);
        if (d.p.y < chao && d.v.y < 0) { if (d.v.y < -7 && d.e > 0.3) this.poeira.solta(V(d.p.x, 0.2, d.p.z), V(ale(-1, 1), 1, ale(-1, 1)), this.cor('#a98663'), d.e * 2.4, 0.9, { cresce: 1, alfa: 0.55, freio: 2 }); d.p.y = chao; d.v.y *= -0.3; if (d.v.y < 0.8) d.v.y = 0; const k = Math.exp(-dt * 60 * 0.35); d.v.x *= k; d.v.z *= k; d.r.multiplyScalar(k); }
        if (d.rastro && d.v.lengthSq() > 40 && Math.random() < 0.35) this.poeira.solta(d.p, V(), this.cor('#b39372'), d.e * 1.5, 0.6, { cresce: 1, alfa: 0.4 });
      }
      this.o.position.copy(d.p); if (d.vida < 0.5) this.o.position.y -= (0.5 - Math.max(0, d.vida)) * d.e * 2.4; // some afundando, sem encolher no ar
      this.o.rotation.set(d.a.x, d.a.y, d.a.z); this.o.scale.copy(d.f).multiplyScalar(d.vida > 0 ? d.e : 0.0001); this.o.updateMatrix(); this.lascas[i % 3].setMatrixAt((i / 3) | 0, this.o.matrix);
    });
    const ha = this.dl.some((d) => d.vida > 0); for (const m of this.lascas) { m.visible = ha; m.instanceMatrix.needsUpdate = ha; }
  }
}
