import * as THREE from 'three';
import { pedra as matRocha, lasca } from './cenario.js';
import { MISTURA, Filmes, Fagulhas, Onda, luzes, relogio, paleta, FUMACA } from './energia.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ale = (a, b) => a + Math.random() * (b - a);
const MAX = 2600;

const preta = (c) => c.r + c.g + c.b < 0.03, _p = new THREE.Color();
class Particulas {
  constructor(cena, aditiva, sombra) {
    if (aditiva) this.sombra = new Particulas(cena, false, true);
    this.viva = true; this.i = 0; this.p = Array.from({ length: MAX }, () => ({ v: V(), vida: 0, max: 1, tam: 0, g: 0, freio: 0, cresce: 0 }));
    const g = this.g = new THREE.BufferGeometry();
    this.pos = new Float32Array(MAX * 3); this.cor = new Float32Array(MAX * 4); this.tam = new Float32Array(MAX);
    const sem = new Float32Array(MAX).map(() => Math.random()); g.setAttribute('sem', new THREE.BufferAttribute(sem, 1)); const nuvem = !aditiva && !sombra;
    for (const [n, a, k] of [['position', this.pos, 3], ['cor', this.cor, 4], ['tam', this.tam, 1]]) g.setAttribute(n, new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage));
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: aditiva ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { alt: { value: 700 }, ...(nuvem ? { fu: { value: FUMACA() } } : {}) },
      vertexShader: `attribute vec4 cor; attribute float tam, sem; varying vec4 c; varying float vs,gr; varying vec2 ch; uniform float alt; void main(){ c=cor; ch.x=(modelMatrix*vec4(position,1.)).y; vs=sem; vec4 p=modelViewMatrix*vec4(position,1.); gl_PointSize=min(tam*alt/max(.3,-p.z),alt*${nuvem ? '.6' : '.42'}); ch.y=gl_PointSize*max(.3,-p.z)/alt; gr=clamp(gl_PointSize/alt*5.,0.,1.); gl_Position=projectionMatrix*p; }`,
      fragmentShader: sombra
        ? 'varying vec4 c; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(c.rgb,smoothstep(1.,.45,d)*c.a*.9);\n#include <colorspace_fragment>\n\n }'
        : aditiva
        ? 'varying vec4 c; varying float gr; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.0,d),m=exp(-d*d*26.); a*=a*mix(1.,a,gr); vec3 l=c.rgb*a*mix(1.3,.7,gr)+mix(c.rgb,vec3(1.),.6)*m*mix(4.5,2.,gr); float k=clamp(max(l.r,max(l.g,l.b)),0.,1.); if(k<.002) discard; gl_FragColor=vec4(l/k,k*c.a);\n#include <colorspace_fragment>\n\n }'
        // fumaça simulada: cada nuvem começa num ponto do filme e anda devagar
        : `varying vec4 c; varying float vs; varying vec2 ch; uniform sampler2D fu; vec4 qd(float f,vec2 q){ f=mod(floor(f),64.); return texture2D(fu,vec2((mod(f,8.)+q.x)/8.,1.-(floor(f/8.)+q.y)/8.)); }
          void main(){ float a=vs*6.28+(1.-c.a)*(vs-.5)*1.4; vec2 p=mat2(cos(a),-sin(a),sin(a),cos(a))*(gl_PointCoord-.5)*.94; if(max(abs(p.x),abs(p.y))>.49) discard; float k=vs*64.+(1.-c.a)*14.; vec4 f=mix(qd(k,p+.5),qd(k+1.,p+.5),fract(k)); gl_FragColor=vec4(c.rgb*(.72+f.b*.85),min(1.,f.a*1.5)*c.a*smoothstep(0.,ch.y*.22,ch.x+(.5-gl_PointCoord.y)*ch.y)); // some aos poucos ao encostar no chão\n#include <colorspace_fragment>\n }`,
    }));
    this.m.frustumCulled = false; this.m.renderOrder = aditiva ? 5 : 4; cena.add(this.m);
  }
  solta(pos, vel, cor, tam, vida, o = {}) {
    if (this.sombra && preta(cor)) return this.sombra.solta(pos, vel, cor, tam * 0.8, vida, o);
    const i = this.i = (this.i + 1) % MAX, p = this.p[i];
    if (!this.viva) { this.viva = true; this.g.setDrawRange(0, Infinity); } this.#sobe();
    pos.toArray(this.pos, i * 3); cor.toArray(this.cor, i * 4); this.cor[i * 4 + 3] = o.alfa ?? 1;
    p.v.copy(vel); p.vida = p.max = vida; p.tam = tam; p.g = o.g || 0; p.freio = o.freio || 0; p.cresce = o.cresce || 0; p.alfa = o.alfa ?? 1;
  }
  /** ponto que vale só para este quadro; chamar depois de atualizar() */
  agora(pos, cor, tam) { if (this.sombra && preta(cor)) return this.sombra.agora(pos, cor, tam); this.solta(pos, V(), cor, tam, 1e-4); this.tam[this.i] = tam; }
  atualizar(dt) {
    this.sombra?.atualizar(dt); if (!this.viva) return; let n = 0; // nada no ar: não calcula nem envia nada à placa
    for (let i = 0; i < MAX; i++) {
      const p = this.p[i];
      if (p.vida <= 0) { this.tam[i] = 0; continue; } n++;
      p.vida -= dt; p.v.y -= p.g * dt; if (p.freio) p.v.multiplyScalar(Math.exp(-p.freio * dt));
      for (let k = 0; k < 3; k++) this.pos[i * 3 + k] += p.v.getComponent(k) * dt;
      if (p.g && this.pos[i * 3 + 1] < 0.05) this.pos[i * 3 + 1] = 0.05;
      const f = Math.max(0, p.vida / p.max);
      this.tam[i] = p.tam * (1 + p.cresce * (1 - f)) * (p.cresce ? 1 : 0.35 + 0.65 * f); this.cor[i * 4 + 3] = p.alfa * Math.min(1, f * 2);
    }
    this.#sobe(); if (!n) { this.viva = false; this.g.setDrawRange(0, 0); }
  }
  #sobe() { for (const n of ['position', 'cor', 'tam']) this.g.attributes[n].needsUpdate = true; }
}

// energia preta: luz somada não escurece nada, então ela precisa cobrir o fundo
const ehPreta = (cor) => preta(_p.set(cor));

// raio elétrico: o caminho quebra ao meio várias vezes, como um relâmpago de verdade, e solta galhos que morrem no ar
const NR = 33, NG = 5, PG = 9, NT = NR + NG * PG, _x = V(), _y = V(), _z = V();
class Relampago {
  constructor(cena) {
    this.t = 1; this.dur = 0; const ix = [], lado = new Float32Array(NT * 2); for (let i = 0; i < NT; i++) { lado[i * 2] = 1; lado[i * 2 + 1] = -1; if (i < NR - 1 || (i >= NR && (i - NR) % PG < PG - 1)) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    this.pt = Array.from({ length: NT }, () => V()); this.a = V(); this.b = V(); const v = (value) => ({ value }), g = new THREE.BufferGeometry(), at = (n, k) => { const x = new THREE.BufferAttribute(new Float32Array(NT * 2 * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, x); return x; };
    this.P = at('position', 3); this.F = at('forca', 1); g.setAttribute('lado', new THREE.BufferAttribute(lado, 1)); g.setIndex(ix); this.u = { cor: v(null), quente: v(null), preto: v(0), alfa: v(1) };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...MISTURA, side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: 'attribute float lado,forca; varying float l,f; void main(){ l=lado; f=forca; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: `varying float l,f; uniform vec3 cor,quente; uniform float preto,alfa; void main(){ float x=abs(l),fio=smoothstep(.17,.06,x),halo=exp(-x*5.5)*(1.-x); vec3 c; float a;
        if(preto>.5){ c=quente*smoothstep(.12,.2,x)*smoothstep(.36,.2,x)*2.4+cor*halo*1.2; a=smoothstep(.24,.14,x); } else { c=mix(quente,vec3(1.),.6)*fio*9.+cor*halo*2.4; a=fio*.8; }
        gl_FragColor=vec4(c,a)*alfa*f;\n#include <colorspace_fragment>\n }` })); this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 8; cena.add(this.m);
  }
  solta(a, b, cor, larg, dur, torto) { const p = paleta(cor); this.a.copy(a); this.b.copy(b); this.larg = larg; this.dur = dur; this.t = 0; this.torto = torto; this.muda = 0; this.u.cor.value = p.cor; this.u.quente.value = p.quente; this.u.preto.value = p.preto; }
  /** quebra o trecho de i a i+n (n é potência de 2): cada meio sai do lugar, cada vez menos */
  quebra(i, n, amp) { const p = this.pt; for (let k = n; k > 1; k >>= 1, amp *= 0.56) for (let q = i; q < i + n; q += k) { const m = p[q + k / 2].lerpVectors(p[q], p[q + k], 0.5); m.x += ale(-amp, amp); m.y += ale(-amp, amp); m.z += ale(-amp, amp); } }
  atualizar(dt, cam) {
    if (this.t >= this.dur) { this.m.visible = false; return; } const p = this.pt, F = this.F.array, olho = cam ? cam.position : _z.set(0, 9, 0);
    if ((this.muda -= dt) <= 0) {
      this.muda = 0.045; this.pisca = ale(0.6, 1); const L = this.a.distanceTo(this.b), amp = L * this.torto * 1.25; p[0].copy(this.a); p[NR - 1].copy(this.b); this.quebra(0, NR - 1, amp);
      for (let g = 0; g < NG; g++) { const i = NR + g * PG, o = 3 + Math.floor(Math.random() * (NR - 9)); p[i].copy(p[o]); _x.subVectors(p[o + 3], p[o]).normalize(); p[i + PG - 1].copy(p[o]).addScaledVector(_x, L * ale(0.06, 0.2)).add(_y.set(ale(-1, 1), ale(-1, 1), ale(-1, 1)).multiplyScalar(Math.min(L * 0.1, amp * 2.5))); this.quebra(i, PG - 1, amp * 0.3); }
      for (let i = 0; i < NT; i++) F[i * 2] = F[i * 2 + 1] = i < NR ? 1 : this.torto ? 0.6 * (1 - ((i - NR) % PG) / (PG - 1)) : 0; this.F.needsUpdate = true;
    }
    this.u.alfa.value = (1 - (this.t / this.dur) ** 2) * this.pisca; this.t += dt; this.m.visible = true;
    for (let i = 0; i < NT; i++) {
      const g = i >= NR, k = g ? (i - NR) % PG : i, n = g ? PG : NR, q = p[k < n - 1 ? i + 1 : i], o = p[k ? i - 1 : i], w = Math.max(this.larg * 3.2, p[i].distanceTo(olho) * 0.006) * (g ? 0.55 * (1 - 0.7 * k / n) : Math.min(1, 0.3 + Math.min(k, n - 1 - k) * 0.25));
      _x.subVectors(q, o); _y.subVectors(olho, p[i]).cross(_x).normalize().multiplyScalar(w); this.P.setXYZ(i * 2, p[i].x + _y.x, p[i].y + _y.y, p[i].z + _y.z); this.P.setXYZ(i * 2 + 1, p[i].x - _y.x, p[i].y - _y.y, p[i].z - _y.z);
    } this.P.needsUpdate = true;
  }
}

export class Efeitos {
  constructor(cena) {
    this.cena = cena; this.brilho = new Particulas(cena, true); this.poeira = new Particulas(cena, false);
    this.tremor = 0; this.flash = 0; luzes.montar(cena);
    this.filmes = new Filmes(cena); this.fagulhas = new Fagulhas(cena); this.ondas = Array.from({ length: 18 }, () => new Onda(cena)); this.io = 0;
    this.fios = Array.from({ length: 48 }, () => new Relampago(cena)); this.ifio = 0;
    const los = new THREE.BufferGeometry(); los.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 0, 0.045, 0, 1, 0, 0, 0, -0.045, 0], 3)); los.setIndex([0, 2, 1, 0, 3, 2]);
    this.cortes = Array.from({ length: 10 }, () => { const m = [0, 1].map((k) => { const x = new THREE.Mesh(los, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false })); x.visible = false; x.renderOrder = 9 + k; cena.add(x); return x; }); return { m, t: 1, dur: 1 }; }); this.ic = 0;
    const mr = matRocha({ mapa: 'rocha', escala: 0.42, tinta: '#e8d2bd' }); this.ND = 330;
    this.lascas = [1, 2, 3].map((k) => { const m = new THREE.InstancedMesh(lasca(k * 5.3), mr, this.ND / 3); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; cena.add(m); return m; }); this.il = 0;
    this.dl = Array.from({ length: this.ND }, () => ({ p: V(0, -99, 0), v: V(), e: 0, r: V(), a: V(ale(0, 6), ale(0, 6), 0), f: V(1, 1, 1), vida: 0, max: 1 })); this.o = new THREE.Object3D();
  }
  /** raio elétrico de a até b; torto = quanto ele quebra */
  relampago(a, b, cor, larg = 0.05, dur = 0.12, torto = 0.07) { this.fios[this.ifio = (this.ifio + 1) % this.fios.length].solta(a, b, cor, larg, dur, torto); }
  /** faíscas elétricas em volta de um ponto */
  faiscas(p, cor, raio = 0.6, n = 1, larg = 0.02) { for (let i = 0; i < n; i++) this.relampago(V(p.x + ale(-raio, raio) * 0.4, p.y + ale(-raio, raio) * 0.4, p.z + ale(-raio, raio) * 0.4), V(p.x + ale(-raio, raio), p.y + ale(-raio, raio), p.z + ale(-raio, raio)), cor, larg, 0.1, 0.16); }
  /** risco de luz de um corte; ang em radianos */
  corte(pos, cor, ang = 0, tam = 2, dur = 0.2) { const c = this.cortes[this.ic = (this.ic + 1) % this.cortes.length]; c.t = 0; c.dur = dur; c.ang = ang; c.tam = tam; c.m[0].material.color.set(cor).multiplyScalar(3); c.m[1].material.color.set('#ffffff').multiplyScalar(ehPreta(cor) ? 1 : 6); c.m.forEach((m) => m.position.copy(pos)); }
  cor(c) { return (this.cache ||= {})[c] ||= new THREE.Color(c); }
  impacto(pos, cor, forca = 1) {
    const c = this.cor(cor), P = paleta(cor); this.fagulhas.chuva(pos, cor, 8 + forca * 18, 6 + forca * 12, { vida: 0.45 + forca * 0.15 });
    for (let i = 0; i < 4 + forca * 6; i++) this.brilho.solta(pos, V(ale(-1, 1), ale(-1, 1), ale(-1, 1)).normalize().multiplyScalar(ale(2, 6 + forca * 6)), c, ale(0.08, 0.2 + forca * 0.08), ale(0.12, 0.35), { freio: 4 });
    if (!P.preto) this.brilho.solta(pos, V(), P.quente, 1 + forca * 1.2, 0.08); this.filmes.solta('fogo', pos, cor, { tam: 0.7 + forca * 1.1, vida: 0.16 + forca * 0.06, cresce: 1.7, brilho: 0.8 });
    if (forca > 0.6) this.onda(pos, cor, 0.9 + forca * 1.4, 0.2); luzes.pisca(pos, cor, 10 + forca * 24, 18, 0.18);
    this.tremor = Math.max(this.tremor, 0.08 + forca * 0.2);
  }
  /** onda de choque: um fio de luz e o ar entortando atrás dele */
  onda(pos, cor, r, dur) { this.ondas[this.io = (this.io + 1) % this.ondas.length].solta(pos, cor, r, dur); }
  explosao(pos, cor, r = 3) {
    const b = this.cor(cor); if (Math.min(b.r, b.g, b.b) > 0.45) cor = '#ff9a4a'; // branca ou quase: arde como fogo comum
    const P = paleta(cor), F = this.filmes, vida = 1.25 + r * 0.09, d = V();
    this.onda(pos, cor, r * 2.3, 0.4 + r * 0.035); if (!P.preto) this.brilho.solta(pos, V(), P.quente, r * 1.15, 0.08); luzes.pisca(V(pos.x, pos.y + r * 0.7, pos.z), cor, 40 + r * 26, 14 + r * 8, 0.7 + r * 0.05); // no alto, para não queimar um ponto só do chão
    // a bola de fogo principal e estouros menores em volta, um pouco atrasados
    F.solta('explosao', pos, cor, { tam: r * 3, cresce: 1.25, vida, vel: V(0, r * 0.12, 0), gira: ale(-0.15, 0.15), brilho: 1.15 });
    for (let i = 0; i < Math.min(5, 2 + r * 0.35); i++) { d.set(ale(-1, 1), ale(-0.15, 0.9), ale(-1, 1)).normalize(); F.solta('estouro', V().copy(pos).addScaledVector(d, r * ale(0.45, 0.8)), cor, { tam: r * ale(1.1, 1.9), cresce: 1.3, vida: vida * ale(0.65, 0.95), espera: ale(0.02, 0.05 + r * 0.02), vel: d.clone().multiplyScalar(r * 0.55), freio: 1.6, gira: ale(-0.3, 0.3) }); }
    this.fagulhas.chuva(pos, cor, 24 + r * 9, 9 + r * 3.2, { vida: 0.9 + r * 0.06, larg: 0.014 + r * 0.004, brilho: 12 });
    for (let i = 0; i < 6 + r * 3; i++) this.brilho.solta(V(pos.x + ale(-r, r) * 0.6, pos.y + ale(0, r), pos.z + ale(-r, r) * 0.6), V(ale(-1, 1), ale(0.6, 2.6), ale(-1, 1)), P.preto ? this.cor(cor) : P.cor, ale(0.05, 0.13), ale(0.7, 1.8), { freio: 0.6 }); // brasas que sobem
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
  /** tela dividida: vira para a outra câmera o que é plano (raios, cortes e ondas), sem andar no tempo */
  virar(cam) {
    for (const f of this.fios) if (f.t < f.dur) f.atualizar(0, cam);
    for (const c of this.cortes) if (c.t < 1) for (const m of c.m) { m.quaternion.copy(cam.quaternion); m.rotateZ(c.ang); }
    for (const o of this.ondas) if (o.t < 1) for (const m of [o.m, o.ar]) m.quaternion.copy(cam.quaternion);
  }
  atualizar(dt) {
    this.brilho.atualizar(dt); this.poeira.atualizar(dt); this.tremor *= Math.exp(-dt * 6);
    for (const f of this.fios) f.atualizar(dt, this.camera);
    for (const c of this.cortes) { if (c.t >= 1) { c.m[0].visible = c.m[1].visible = false; continue; } c.t = Math.min(1, c.t + dt / c.dur); const e = 1 - (1 - c.t) ** 4, f = 1 - c.t; c.m.forEach((m, k) => { m.visible = true; if (this.camera) m.quaternion.copy(this.camera.quaternion); m.rotateZ(c.ang); m.scale.set(c.tam * (0.35 + 0.65 * e) * (k ? 0.92 : 1), c.tam * (k ? 0.55 : 1.5) * f, 1); m.material.opacity = Math.min(1, f * 1.6) * (k ? 1 : 0.8); }); }
    relogio.value += dt; this.filmes.atualizar(dt, this.camera); this.fagulhas.atualizar(dt); for (const o of this.ondas) o.atualizar(dt, this.camera); luzes.quadro(dt, this.camera);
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
