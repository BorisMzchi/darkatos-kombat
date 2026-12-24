// Energia realista: raios, tiros, aura, fogo e explosões. As cores passam do branco de propósito (HDR); o clarão é feito em src/pos.js.
// Fogo, explosão e fumaça vêm de simulações de fluido (texturas/fx_*.webp): o vermelho do atlas é o calor e a cor é dada aqui.
import * as THREE from 'three';
import { textura } from './cenario.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ale = (a, b) => a + Math.random() * (b - a), lim = (x) => Math.min(1, Math.max(0, x));
/** cena à parte: o que está nela não aparece, só entorta a imagem (ar quente e ondas de choque) */
export const distorcao = new THREE.Scene();
export const relogio = { value: 0 };
/** profundidade da cena já desenhada (preenchida por src/pos.js): quem está na frente do ar quente não entorta */
export const fundura = { tZ: { value: null }, tela: { value: new THREE.Vector2(1, 1) } };
const NA_FRENTE = 'uniform sampler2D tZ; uniform vec2 tela; float livre(float z){ return step(z-.00002,texture2D(tZ,gl_FragCoord.xy/tela).r); }\n';
// cor somada com cobertura: serve para luz pura (alfa 0), fumaça (alfa 1) e energia preta, tudo no mesmo material
export const MISTURA = { transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
const SOMA = { transparent: true, depthWrite: false, depthTest: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };

/* ---------- cores ---------- */
const guardadas = {};
/** cor da borda, cor do miolo quente e se é energia preta */
export function paleta(cor) {
  const k = cor.isColor ? '#' + cor.getHexString() : cor; if (guardadas[k]) return guardadas[k]; const c = new THREE.Color(k), p = { cor: c.clone(), quente: new THREE.Color(), preto: 0 };
  if (c.r + c.g + c.b < 0.03) { p.preto = 1; p.cor.setRGB(0.2, 0.08, 0.62); p.quente.setRGB(0.62, 0.5, 1); } // preta: miolo escuro com contorno lilás
  else if (c.r > 0.6 && c.b < 0.25 && c.g < 0.7) { p.cor.setRGB(1, Math.min(0.2, c.g * 0.8 + 0.012), 0.006); p.quente.setRGB(1, 0.34 + c.g * 0.5, 0.1 + c.b * 0.3); } // vermelho e laranja esquentam como fogo
  else { p.cor.multiplyScalar(1 / Math.max(c.r, c.g, c.b)); p.quente.copy(p.cor).lerp(new THREE.Color(1, 1, 1), 0.55); }
  return guardadas[k] = p;
}

/* ---------- ruído ---------- */
// quatro turbulências que se repetem sem emenda: macia, macia diferente, em veias e fina
let ruidoT; export function ruido() {
  if (ruidoT) return ruidoT; const T = 256, D = new Uint8Array(T * T * 4);
  const camada = (n, s) => { const g = new Float32Array(n * n).map((_, i) => { const v = Math.sin((i + 1) * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); }); return (x, y) => { const X = x * n / T, Y = y * n / T, i = Math.floor(X), j = Math.floor(Y), i1 = (i + 1) % n, j1 = (j + 1) % n; let u = X - i, v = Y - j; u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10); return (g[j * n + i] * (1 - u) + g[j * n + i1] * u) * (1 - v) + (g[j1 * n + i] * (1 - u) + g[j1 * n + i1] * u) * v; }; };
  const O = [0, 1, 2, 3].map((s) => (s === 3 ? [32, 64, 128] : [6, 12, 24, 48, 96]).map((n, o) => camada(n, s * 10 + o + 1)));
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) for (let c = 0; c < 4; c++) { let n = 0, a = 0.5, t = 0; for (const f of O[c]) { const v = f(x, y); n += (c === 2 ? 1 - Math.abs(2 * v - 1) : v) * a; t += a; a *= 0.52; } n /= t; D[(y * T + x) * 4 + c] = 255 * lim(c === 2 ? (n - 0.3) * 1.7 : (n - 0.5) * 1.9 + 0.5); }
  ruidoT = new THREE.DataTexture(D, T, T); ruidoT.wrapS = ruidoT.wrapT = THREE.RepeatWrapping; ruidoT.magFilter = THREE.LinearFilter; ruidoT.minFilter = THREE.LinearMipmapLinearFilter; ruidoT.generateMipmaps = true; ruidoT.needsUpdate = true; return ruidoT;
}
const atlas = (n) => { const t = textura(n, false); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.anisotropy = 1; return t; };
export const FUMACA = () => atlas('fx_fumaca');

// h = calor em escala log (0 a 1). Frio = cor da borda, quente = cor do miolo, e no topo tudo fica branco
export const CALOR = `vec3 brasa(float h, vec3 cor, vec3 quente){ float l=(exp2(h*7.01)-1.)*.25; vec3 c=mix(cor,quente,smoothstep(.34,.72,h)); c=mix(c,vec3(1.),smoothstep(.72,1.,h)*.8); return c*l; }
  // energia preta: o calor forte vira escuridão, e só a borda acende
  vec4 treva(float h, vec3 cor, vec3 quente){ float b=smoothstep(.02,.16,h)*smoothstep(.42,.12,h); return vec4(mix(cor,quente,b*b*.6)*b*1.25,smoothstep(.06,.3,h)); }
  vec4 quadro(sampler2D s, vec2 g, float f, vec2 q){ f=floor(f); vec2 c=vec2(mod(f,g.x),floor(f/g.x)); q=clamp(q,vec2(.004),vec2(.996)); return texture2D(s,vec2((c.x+q.x)/g.x,1.-(c.y+1.-q.y)/g.y)); }
  // entre um quadro e o seguinte, mistura os dois: o movimento fica liso
  vec4 filme(sampler2D s, vec2 g, float f, float n, float volta, vec2 q){ float a=volta>.5?mod(f,n):min(f,n-1.),b=volta>.5?mod(a+1.,n):min(a+1.,n-1.); return mix(quadro(s,g,a,q),quadro(s,g,b,q),fract(a)); }\n`;

/* ---------- luz no cenário ---------- */
// quatro luzes fixas emprestadas a cada quadro para as fontes mais fortes. O número não muda, então nenhum material é refeito no meio da luta
const NL = 4;
export const luzes = {
  fontes: new Set(), rapidas: [], L: null,
  montar(cena) { this.L = Array.from({ length: NL }, () => { const l = new THREE.PointLight('#fff', 0, 40, 1.5); cena.add(l); return l; }); },
  /** clarão que apaga sozinho */
  pisca(pos, cor, forca, alcance = 40, dur = 0.4) { this.rapidas.push({ pos: pos.clone(), cor: paleta(cor).quente, intensity: 0, forca, alcance, dur, t: 0 }); if (this.rapidas.length > 24) this.rapidas.shift(); },
  quadro(dt, cam) {
    if (!this.L) return; for (const r of this.rapidas) { r.t += dt; r.intensity = r.forca * Math.max(0, 1 - r.t / r.dur) ** 2; } this.rapidas = this.rapidas.filter((r) => r.t < r.dur);
    const nota = (f) => f.intensity / (1 + (cam ? cam.position.distanceTo(f.pos) : 0) * 0.05), T = [...this.fontes, ...this.rapidas].filter((f) => f.intensity > 0.05).sort((a, b) => nota(b) - nota(a));
    this.L.forEach((l, i) => { const f = T[i]; l.intensity = f ? f.intensity : 0; if (f) { l.position.copy(f.pos); l.color.copy(f.cor); l.distance = f.alcance; } });
  },
};
const fonte = (cor, alcance = 40) => { const f = { pos: V(), cor, intensity: 0, alcance }; luzes.fontes.add(f); return f; };

/* ---------- raio ---------- */
// O raio é um volume: para cada ponto da tela, calcula o quanto o olhar passa perto do eixo dele. Fica certo de qualquer ângulo, até olhando por dentro.
const caixa = new THREE.BoxGeometry(2, 2, 1);
const V_RAIO = `uniform float casco,a0,a1; varying vec3 vP,vO; void main(){ vec3 p=vec3(position.xy*casco,mix(a0-casco,a1+casco,position.z+.5)); vP=p; vO=transpose(mat3(modelMatrix))*(cameraPosition-modelMatrix[3].xyz); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
const F_RAIO = `uniform float t,r,casco,a0,a1,alfa,preto,cometa,sem; uniform vec3 cor,quente; uniform sampler2D tN; varying vec3 vP,vO;
  uniform mat4 projectionMatrix,modelViewMatrix,modelMatrix;
  float s,d,z,lado,ang,alto,frente; // distância até o ponto mais próximo do eixo, afastamento, lugar no eixo, lado e ângulo; altura desse ponto; raio visto de ponta
  void perto(){ vec3 rd=normalize(vP-vO); float k=dot(rd.xy,rd.xy); s=-dot(vO.xy,rd.xy)/max(k,1e-6); z=vO.z+s*rd.z; if(s<0.||z<a0||z>a1){ z=clamp(s<0.?vO.z:z,a0,a1); s=max(0.,dot(vec3(0.,0.,z)-vO,rd)); }
    vec3 q=vO+rd*s-vec3(0.,0.,z); d=length(q); vec3 e=normalize(cross(rd,vec3(0.,0.,1.))+vec3(1e-5)),c=cross(e,rd); lado=dot(q,e); ang=atan(dot(q,c),lado)*.15915; alto=(modelMatrix*vec4(vO+rd*s,1.)).y; frente=smoothstep(.55,.93,abs(rd.z)); }
  void fundo(vec3 q){ vec4 c=projectionMatrix*modelViewMatrix*vec4(q,1.); gl_FragDepth=clamp(c.z/c.w*.5+.5,0.,1.); }\n`;
const G_RAIO = F_RAIO + `void main(){ perto(); float R=max(r,s*.0011),L=max(a1-a0,1e-3),u=z-a0; if(d>casco) discard;
    float ponta=smoothstep(R*3.,0.,a1-z),boca=smoothstep(R*3.5,0.,u);
    if(cometa>.5) R*=mix(.06,1.,pow(clamp(u/L,0.,1.),.75)); else if(L>.1) R*=mix(1.,.62,smoothstep(R*7.,0.,u))+ponta*.4+boca*.22;
    // turbulência correndo pelo raio; na esfera (sem comprimento) ela sai do centro
    float vel=14.+r*22.,x=(z-t*vel)/(r*13.+1.1)+sem,v=lado/R,bola=step(L,.1);
    vec2 p1=mix(vec2(x,v*.05+.3+sem),vec2(ang*2.,d/R*.11-t*.85+sem),bola),p2=mix(vec2(x*2.7+.4,v*.13-.2),vec2(ang*3.+.5,d/R*.2-t*1.5),bola);
    vec4 n1=texture2D(tN,p1),n2=texture2D(tN,p2); float e=d/(R*(.78+.55*n1.r));
    // borda rasgada, entre laser e lança-chamas
    float g=e+(n2.g-.5)*1.1*smoothstep(.3,1.1,e)+(n1.a-.5)*.3*smoothstep(.4,1.,e);
    float miolo=smoothstep(mix(.72,.6,smoothstep(.08,.45,r)),.12,g),capa=smoothstep(1.3,.3,g),veia=pow(clamp(texture2D(tN,p1*vec2(1.6,2.4)+n2.rg*.16).b,0.,1.),3.);
    float borda=smoothstep(casco,casco*.35,d),halo=(exp(-max(0.,e-.7)*.95)*.95+exp(-max(0.,e-.7)*.28)*.16)*borda*smoothstep(0.,R*1.6+.15,alto)*mix(1.,.16,frente),pulsa=.9+.1*sin(t*57.+sem*9.);
    vec3 c; float a;
    if(preto>.5){ float mi=smoothstep(.95,.5,g),an=smoothstep(.45,.95,g)*smoothstep(1.7,1.,g); c=mix(cor,quente,.25+.75*veia)*(an*(.9+veia*3.2)+veia*veia*mi*.5)+cor*halo*.6; a=max(mi*.985,an*.6); a=max(a,halo*.35); }
    else { c=mix(quente,vec3(1.),.45)*miolo*mix(11.,3.6,smoothstep(.08,.45,r))+mix(cor,quente,.3+.4*veia)*capa*(1.7+veia*5.5)+cor*halo*1.25; a=max(miolo*.95,capa*.62); a=max(a,halo*.2); }
    if(preto>.5) c*=mix(1.,.42,smoothstep(.25,1.,r)); if(cometa>.5){ float f=smoothstep(0.,.35,u/L); c*=f; a*=f; } c*=pulsa*mix(1.,.3,frente); a*=mix(1.,.6,frente); fundo(vO+normalize(vP-vO)*s); gl_FragColor=vec4(c,a)*alfa; // de ponta, a luz do raio inteiro se somaria no olho de quem apanha
    #include <colorspace_fragment>
  }`;
// o ar em volta do raio treme com o calor
const G_TORTO = F_RAIO + NA_FRENTE + `void main(){ perto(); if(d>casco) discard; vec4 pe=projectionMatrix*modelViewMatrix*vec4(0.,0.,z,1.); float vale=livre(pe.z/pe.w*.5+.5); float f=smoothstep(casco,casco*.2,d)*smoothstep(0.,.6,d/r); vec2 p=vec2((z-t*9.)*.21,lado*.33/(r+.2)); vec2 n=vec2(texture2D(tN,p+vec2(0.,t*.6)).r,texture2D(tN,p*1.3-vec2(0.,t*.8)).g)-.5; gl_FragDepth=0.; gl_FragColor=vec4(n*f*vale*alfa*min(.022,.026*casco/max(s,1.)),0.,1.); }`;
const uRaio = (cor) => { const P = paleta(cor), v = (value) => ({ value }); return { t: v(0), r: v(0.1), casco: v(1), a0: v(0), a1: v(0), alfa: v(1), preto: v(P.preto), cometa: v(0), sem: v(Math.random()), cor: v(P.cor), quente: v(P.quente), tN: v(ruido()) }; };
const matRaio = (u) => new THREE.ShaderMaterial({ ...MISTURA, side: THREE.BackSide, uniforms: u, vertexShader: V_RAIO, fragmentShader: G_RAIO });

export class RaioVisual {
  constructor(cena, cor, semLuz) {
    this.u = uRaio(cor); this.g = new THREE.Mesh(caixa, matRaio(this.u)); this.g.frustumCulled = false; this.g.renderOrder = 7; this.g.visible = false; cena.add(this.g);
    this.ar = new THREE.Mesh(caixa, new THREE.ShaderMaterial({ ...SOMA, side: THREE.BackSide, uniforms: { ...this.u, ...fundura }, vertexShader: V_RAIO, fragmentShader: G_TORTO })); this.ar.frustumCulled = false; this.ar.visible = false; distorcao.add(this.ar);
    this.luz = semLuz ? { intensity: 0, pos: V() } : fonte(this.u.quente.value, 45);
  }
  // comp 0 = só a esfera de energia na mão
  mostrar(origem, dir, comp, larg, t, alfa = 1) {
    const u = this.u, tem = comp > 0.1, r = larg * (1 + Math.sin(t * 60) * 0.05) * (tem ? 1 : 1.1); this.g.visible = this.ar.visible = true; this.g.position.copy(origem); this.g.lookAt(V().copy(origem).add(dir)); this.g.updateMatrixWorld();
    this.ar.position.copy(this.g.position); this.ar.quaternion.copy(this.g.quaternion);
    u.t.value = t; u.r.value = r; u.a1.value = tem ? comp : 0; u.casco.value = r * 6 + 0.22; u.alfa.value = alfa;
    this.luz.pos.copy(origem).addScaledVector(dir, Math.min(comp * 0.5, 5)); this.luz.intensity = (u.preto.value ? 14 : 42) * larg * alfa;
  }
  esconder() { this.g.visible = this.ar.visible = false; this.luz.intensity = 0; }
  descartar() { this.g.removeFromParent(); this.ar.removeFromParent(); this.g.material.dispose(); this.ar.material.dispose(); luzes.fontes.delete(this.luz); }
}

/* ---------- tiros ---------- */
/** rajada de ki: esfera quente com cauda; a frente é +Z */
export function novoTiro() { const u = uRaio('#ffffff'), m = new THREE.Mesh(caixa, matRaio(u)); m.frustumCulled = false; m.renderOrder = 7; m.u = u; u.t = relogio; u.cometa.value = 1; return m; }
export function vestirTiro(m, cor, r, cauda) { const P = paleta(cor), u = m.u; u.cor.value = P.cor; u.quente.value = P.quente; u.preto.value = P.preto; u.r.value = r; u.a0.value = -cauda; u.a1.value = 0; u.casco.value = r * 5 + 0.2; }
/** disparo curto de laser: dois riscos paralelos, um de cada olho */
export function novoLaser(cor) { const g = new THREE.Group(); for (const s of [1, -1]) { const m = novoTiro(); vestirTiro(m, cor, 0.036, 2.6); m.u.cometa.value = 0; m.u.a0.value = -1.1; m.u.a1.value = 1.1; m.position.x = s * 0.055; g.add(m); } return g; }

/* ---------- aura ---------- */
// uma cortina de chamas atrás do lutador, labaredas em volta e um contorno que respira
const NC = 9, geoAura = (() => {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = NC;
  //  lado, fundo, largura, altura | fase, inclinação, força, tipo (1 = contorno)
  const A = [[0, -0.5, 3.3, 3.7], [-0.42, -0.42, 1.7, 2.5], [0.42, -0.42, 1.7, 2.6], [0, -0.46, 1.9, 3.1], [-0.72, -0.2, 1.25, 1.9], [0.72, -0.2, 1.25, 1.8], [-0.36, 0.5, 1.0, 1.15], [0.38, 0.5, 1.0, 1.25], [0, 0.55, 1.1, 0.95]], B = [[0, 0, 1, 1], [0.13, -0.3, 0.9, 0], [0.61, 0.3, 0.9, 0], [0.37, 0, 0.75, 0], [0.82, -0.55, 0.8, 0], [0.27, 0.55, 0.8, 0], [0.48, -0.35, 0.5, 0], [0.93, 0.35, 0.5, 0], [0.71, 0, 0.42, 0]];
  g.setAttribute('ca', new THREE.InstancedBufferAttribute(new Float32Array(A.flat()), 4)); g.setAttribute('cb', new THREE.InstancedBufferAttribute(new Float32Array(B.flat()), 4)); return g;
})();
export class Aura {
  constructor(cor) {
    const P = paleta(cor), v = (value) => ({ value }); this.u = { t: v(0), f: v(0), cor: v(P.cor), quente: v(P.quente), preto: v(P.preto), puxa: v(V()), tN: v(ruido()), tF: v(atlas('fx_chama')) };
    this.m = new THREE.Mesh(geoAura, new THREE.ShaderMaterial({ ...MISTURA, side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: `attribute vec4 ca,cb; uniform float f; uniform vec3 puxa; varying vec2 q; varying vec4 vb; varying float esp;
        void main(){ q=vec2(position.x+.5,position.y); vb=cb; esp=mod(cb.x*31.,1.)>.5?-1.:1.; float e=length(modelMatrix[1].xyz); vec3 b=modelMatrix[3].xyz,frente=cameraPosition-b; frente.y=0.; frente=normalize(frente+1e-4); vec3 lado=normalize(cross(vec3(0.,1.,0.),frente));
          float y=position.y*ca.w*(.55+.45*f),x=position.x*ca.z*(.7+.3*f)+cb.y*y*.42; vec3 p=b+e*(lado*(ca.x+x)+frente*ca.y+vec3(0.,y-.1,0.))+puxa*pow(position.y,1.5)*e; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform float t,f,preto; uniform vec3 cor,quente; uniform sampler2D tN,tF; varying vec2 q; varying vec4 vb; varying float esp; ${CALOR}
        void main(){ vec3 c; float a,h;
          if(vb.w>.5){ // contorno em gota: estreito nos pés, largo no peito e aberto em línguas no alto
            float y=q.y,x=(q.x-.5)*2.,l=.5*pow(sin(3.1416*pow(clamp(y*.93+.02,0.,1.),.62)),.75)+.03; vec4 n=texture2D(tN,vec2(x*.32+.5,y*.42-t*.95)),m=texture2D(tN,vec2(x*.8,y*.9-t*1.9)); float e=abs(x)/l+(n.r-.5)*(.5+y*1.5)+(m.a-.5)*.45*y;
            float b=smoothstep(1.35,1.,e)*smoothstep(.25,.98,e),v=pow(n.b,2.5); h=b*(.36+.3*v)*(1.-y*.3); float d=smoothstep(1.2,.2,e)*.05*(1.-y); h+=d; h*=smoothstep(0.,.1,y)*smoothstep(1.,.72,y); }
          else { vec2 w=vec2(texture2D(tN,vec2(q.x*.5+vb.x,q.y*.6-t*1.1)).r,texture2D(tN,vec2(q.x*.5,q.y*.6-t*1.4+vb.x)).g)-.5; vec2 k=vec2(esp>0.?q.x:1.-q.x,q.y)+w*vec2(.14,.1)*q.y; h=filme(tF,vec2(16.,5.),t*38.+vb.x*80.,80.,1.,k).g; h*=.72+.6*texture2D(tN,vec2(q.x*1.3+vb.x,q.y*1.5-t*2.1)).a; h*=vb.z*smoothstep(.02,.3,q.y+w.x*.35-.25*abs(q.x-.5))*smoothstep(1.,.7,q.y)*smoothstep(0.,.12,q.x)*smoothstep(1.,.88,q.x); }
          if(preto>.5){ vec4 k=treva(h*1.05,cor,quente); c=k.rgb*.55; a=k.a*.72; } else { c=brasa(h*.8,cor,quente)*1.1; a=smoothstep(.05,.5,h)*.3; }
          gl_FragColor=vec4(c,a)*f;
          #include <colorspace_fragment>
        }` }));
    this.m.frustumCulled = false; this.m.renderOrder = 6; this.m.visible = false; this.alvo = 0; this.luz = fonte(P.preto ? P.cor : P.quente, 16); this.onde = V(); this.antes = null;
  }
  atualizar(dt) {
    const u = this.u, o = this.onde.setFromMatrixPosition(this.m.matrixWorld); u.t.value += dt; u.f.value += (this.alvo - u.f.value) * (1 - Math.exp(-dt * 12)); const f = u.f.value; this.m.visible = f > 0.02;
    // o movimento puxa as chamas para trás
    if (dt > 0) { const v = V(); if (this.antes && this.antes.distanceTo(o) < 5) v.subVectors(this.antes, o).divideScalar(dt).clampLength(0, 34).multiplyScalar(0.055); (this.antes ||= V()).copy(o); u.puxa.value.lerp(v, 1 - Math.exp(-dt * 10)); }
    this.luz.pos.copy(o); this.luz.pos.y += 1; this.luz.intensity = f > 0.02 && this.m.parent ? f * (u.preto.value ? 4 : 9) * (0.85 + 0.15 * Math.sin(u.t.value * 31)) : 0;
  }
  descartar() { luzes.fontes.delete(this.luz); this.m.material.dispose(); }
}

/* ---------- filmes de fogo, explosão e fumaça ---------- */
export const FILME = { explosao: 0, estouro: 1, fogo: 2, chama: 3, fumaca: 4 }; const FIXO = [1, 1, 0, 0, 0];
const MF = 420, _d = V();
export class Filmes {
  constructor(cena) {
    this.p = Array.from({ length: MF }, () => ({ vida: 0 })); this.i = 0; const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0;
    this.A = ['a', 'b', 'c', 'd'].map((n) => { const x = new THREE.InstancedBufferAttribute(new Float32Array(MF * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('i' + n, x); return x; });
    const s = (value) => ({ value });
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...MISTURA, uniforms: { t0: s(atlas('fx_explosao')), t1: s(atlas('fx_estouro')), t2: s(atlas('fx_fogo')), t3: s(atlas('fx_chama')), t4: s(FUMACA()), tN: s(ruido()) },
      // ia: lugar e tamanho | ib: avanço do filme, giro, alfa, tipo (+ 10 = preta) | ic: cor e brilho | id: miolo e idade
      vertexShader: `attribute vec4 ia,ib,ic,id; varying vec2 q; varying vec4 vb,vc,vd; varying float wy,tam,longe; void main(){ q=position.xy+.5; vb=ib; vc=ic; vd=id; tam=ia.w; float c=cos(ib.y),s=sin(ib.y); vec2 o=mat2(c,s,-s,c)*position.xy*ia.w; vec4 p=viewMatrix*vec4(ia.xyz,1.); p.xy+=o; longe=-p.z; wy=ia.y+(vec4(o,0.,0.)*viewMatrix).y; gl_Position=projectionMatrix*p; }`,
      fragmentShader: `varying vec2 q; varying vec4 vb,vc,vd; varying float wy,tam,longe; uniform sampler2D t0,t1,t2,t3,t4,tN; ${CALOR}
        void main(){ float preta=step(9.5,vb.w),tipo=vb.w-preta*10.; vec4 x; vec3 c; float a,h; vec2 w=(texture2D(tN,q*.7+vb.y).rg-.5)*.035,k=q+w;
          if(tipo<.5) x=filme(t0,vec2(5.),vb.x*25.,25.,0.,k); else if(tipo<1.5) x=filme(t1,vec2(5.),vb.x*25.,25.,0.,k); else if(tipo<2.5) x=filme(t2,vec2(8.),vb.x*64.,64.,1.,k); else if(tipo<3.5) x=filme(t3,vec2(16.,5.),vb.x*80.,80.,1.,k); else x=filme(t4,vec2(8.),vb.x*64.,64.,1.,k);
          h=x.g; vec2 m=abs(q-.5)*2.; float beira=1.-smoothstep(.72,1.,max(m.x,m.y)+(w.x+w.y)*4.); // o filme nunca mostra a borda do quadro
          float perto=smoothstep(.25,.25+min(tam,3.)*.45,longe),chao=smoothstep(-.02,min(tam*.16,.9),wy);
          if(tipo<1.5){ // explosão: o fogo ilumina a própria fumaça
            float luz=1.-smoothstep(0.,.7,vb.x); vec3 fu=vec3(.03,.028,.026)+pow(x.b,1.4)*vec3(.62,.58,.54)*(.55+.6*q.y)+vc.rgb*luz*x.b*.5; a=x.a; if(preta>.5){ c=(fu*.4+brasa(h*.66,vc.rgb,vd.rgb)*.9)*a; } else c=(fu+brasa(min(.8,h*1.1),vc.rgb,vd.rgb)*vc.a)*a; }
          else if(tipo<3.5){ float some=smoothstep(vd.a*.62-.12,vd.a*.62+.1,h+.02); h*=some; if(preta>.5){ vec4 z=treva(h,vc.rgb,vd.rgb); c=z.rgb*1.6; a=z.a; } else { c=brasa(h,vc.rgb,vd.rgb)*vc.a; a=smoothstep(.05,.5,h)*.5; } }
          else { a=x.a*1.25*smoothstep(vd.a*.75-.2,vd.a*.75+.25,x.a+.05); a=min(a,1.); c=vc.rgb*(.4+x.b*.85)*vc.a*a; }
          gl_FragColor=vec4(c,a)*vb.z*perto*chao*beira;
          #include <colorspace_fragment>
        }` })); this.m.frustumCulled = false; this.m.renderOrder = 5; cena.add(this.m);
  }
  /** o.vel, vida, tam, cresce (tamanho no fim, em vezes), sobe, freio, gira, alfa, brilho, espera, ritmo (voltas do filme) */
  solta(tipo, pos, cor, o = {}) {
    const P = paleta(cor), p = this.p[this.i = (this.i + 1) % MF], tipoN = FILME[tipo]; (p.pos ||= V()).copy(pos); (p.vel ||= V()); if (o.vel) p.vel.copy(o.vel); else p.vel.set(0, 0, 0);
    p.tipo = tipoN + (P.preto && tipo !== 'fumaca' ? 10 : 0); p.fixo = FIXO[tipoN]; p.cor = tipo === 'fumaca' ? new THREE.Color(cor) : P.cor; p.quente = P.quente; p.vida = p.max = o.vida ?? 1; p.espera = o.espera || 0; p.tam = o.tam ?? 1; p.cresce = o.cresce ?? 1; p.sobe = o.sobe || 0; p.freio = o.freio || 0; p.giro = o.giro ?? ale(0, 6.283); p.gira = o.gira ?? 0; p.alfa = o.alfa ?? 1; p.brilho = o.brilho ?? 1; p.fase = Math.random(); p.ritmo = o.ritmo ?? 0.5;
  }
  apagar() { for (const p of this.p) p.vida = 0; }
  atualizar(dt, cam) {
    const vivos = this.vivos ||= []; vivos.length = 0;
    for (const p of this.p) { if (p.vida <= 0) continue; if (p.espera > 0) { p.espera -= dt; continue; } p.vida -= dt; if (p.vida <= 0) continue; p.vel.y += p.sobe * dt; if (p.freio) p.vel.multiplyScalar(Math.exp(-p.freio * dt)); p.pos.addScaledVector(p.vel, dt); p.giro += p.gira * dt; p.longe = cam ? _d.subVectors(p.pos, cam.position).lengthSq() : 0; vivos.push(p); }
    vivos.sort((a, b) => b.longe - a.longe); const [A, B, C, D] = this.A.map((x) => x.array);
    vivos.forEach((p, i) => { const k = 1 - p.vida / p.max, j = i * 4, e = 1 - (1 - k) ** 2, some = p.fixo ? 1 : Math.min(1, k * 9) * Math.min(1, (1 - k) * 4); A[j] = p.pos.x; A[j + 1] = p.pos.y; A[j + 2] = p.pos.z; A[j + 3] = p.tam * (1 + (p.cresce - 1) * e); B[j] = p.fixo ? k ** 0.95 : p.fase + k * p.ritmo * p.max; B[j + 1] = p.giro; B[j + 2] = p.alfa * some; B[j + 3] = p.tipo; C[j] = p.cor.r; C[j + 1] = p.cor.g; C[j + 2] = p.cor.b; C[j + 3] = p.brilho; D[j] = p.quente.r; D[j + 1] = p.quente.g; D[j + 2] = p.quente.b; D[j + 3] = k; });
    this.g.instanceCount = vivos.length; this.m.visible = vivos.length > 0; for (const x of this.A) { x.clearUpdateRanges(); x.addUpdateRange(0, vivos.length * 4); x.needsUpdate = vivos.length > 0; }
  }
}

/* ---------- fagulhas ---------- */
// metal derretido: riscos que caem, quicam no chão e esfriam
const MG = 800;
export class Fagulhas {
  constructor(cena) {
    this.p = Array.from({ length: MG }, () => ({ vida: 0, pos: V(), vel: V() })); this.i = 0; const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0;
    this.A = [['fa', 4], ['fb', 4], ['fc', 4]].map(([n, k]) => { const x = new THREE.InstancedBufferAttribute(new Float32Array(MG * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, x); return x; });
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...MISTURA, side: THREE.DoubleSide, uniforms: { asp: { value: 1 } },
      vertexShader: `attribute vec4 fa,fb,fc; varying vec2 q; varying vec4 c; void main(){ q=position.xy; c=fc; vec4 a=viewMatrix*vec4(fa.xyz,1.),b=viewMatrix*vec4(fa.xyz-fb.xyz*.03,1.); vec2 d=a.xy/max(.1,-a.z)-b.xy/max(.1,-b.z); vec2 n=length(d)>1e-5?normalize(vec2(-d.y,d.x)):vec2(1.,0.); vec4 p=mix(b,a,position.y); float l=max(fa.w,-p.z*.0011); p.xy+=n*position.x*l+(position.y-.5)*vec2(n.y,-n.x)*l*2.; gl_Position=projectionMatrix*p; }`,
      fragmentShader: 'varying vec2 q; varying vec4 c; void main(){ float a=(1.-q.x*q.x); a*=a*smoothstep(0.,.75,q.y)*smoothstep(1.,.93,q.y); gl_FragColor=vec4(c.rgb*c.a*a,a*.25);\n#include <colorspace_fragment>\n }' })); this.m.frustumCulled = false; this.m.renderOrder = 8; cena.add(this.m);
  }
  solta(pos, vel, cor, o = {}) { const P = paleta(cor), p = this.p[this.i = (this.i + 1) % MG]; p.pos.copy(pos); p.vel.copy(vel); p.cor = P.cor; p.quente = P.quente; p.vida = p.max = o.vida ?? ale(0.35, 1); p.larg = o.larg ?? ale(0.012, 0.03); p.g = o.g ?? 15; p.brilho = o.brilho ?? 9; }
  /** leque de fagulhas; dir puxa o leque para um lado */
  chuva(pos, cor, n, forca, o = {}) { for (let i = 0; i < n; i++) { const v = V(ale(-1, 1), ale(-0.35, 1), ale(-1, 1)).normalize(); if (o.dir) v.addScaledVector(o.dir, 0.8).normalize(); this.solta(pos, v.multiplyScalar(forca * ale(0.25, 1)), cor, { ...o, vida: o.vida ? o.vida * ale(0.5, 1.2) : undefined }); } }
  atualizar(dt) {
    let n = 0; const [A, B, C] = this.A.map((x) => x.array);
    for (const p of this.p) { if (p.vida <= 0) continue; p.vida -= dt; if (p.vida <= 0) continue; p.vel.y -= p.g * dt; p.vel.multiplyScalar(Math.exp(-0.9 * dt)); p.pos.addScaledVector(p.vel, dt); if (p.g > 0 && p.pos.y < 0.03 && p.vel.y < 0) { p.pos.y = 0.03; p.vel.y *= -0.38; p.vel.x *= 0.6; p.vel.z *= 0.6; }
      const k = p.vida / p.max, j = n++ * 4; A[j] = p.pos.x; A[j + 1] = p.pos.y; A[j + 2] = p.pos.z; A[j + 3] = p.larg; B[j] = p.vel.x; B[j + 1] = p.vel.y; B[j + 2] = p.vel.z; const q = k * k; C[j] = p.cor.r + (p.quente.r - p.cor.r) * q; C[j + 1] = p.cor.g + (p.quente.g - p.cor.g) * q; C[j + 2] = p.cor.b + (p.quente.b - p.cor.b) * q; C[j + 3] = p.brilho * Math.min(1, k * 1.6); }
    this.g.instanceCount = n; this.m.visible = n > 0; for (const x of this.A) { x.clearUpdateRanges(); x.addUpdateRange(0, n * 4); x.needsUpdate = n > 0; }
  }
}

/* ---------- onda de choque ---------- */
const placa = new THREE.PlaneGeometry(2, 2);
export class Onda {
  constructor(cena) {
    const v = (value) => ({ value }), u = this.u = { a: v(0), e: v(0), s: v(0), branca: v(0), cor: v(new THREE.Color()), tN: v(ruido()) }, vert = 'varying vec2 q; void main(){ q=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
    this.m = new THREE.Mesh(placa, new THREE.ShaderMaterial({ ...MISTURA, side: THREE.DoubleSide, uniforms: u, vertexShader: vert, fragmentShader: `varying vec2 q; uniform float a,e,s,branca; uniform vec3 cor; uniform sampler2D tN; void main(){ float r=length(q),g=atan(q.y,q.x)*.15915; float n=texture2D(tN,vec2(g*3.,r*.35+s)).r,m=texture2D(tN,vec2(g*6.,s-e*.3)).a; float k=smoothstep(.62+n*.2,.955,r)*smoothstep(1.,.965,r); float fio=smoothstep(.93,.96,r)*smoothstep(.985,.965,r); float f=(k*.16*(.3+n)+fio*smoothstep(.35,.85,m*.6+n*.55)*.8)*a*a; vec3 c=cor*f*mix(2.2,.5,branca); gl_FragColor=vec4(c,f*mix(.08,.25,branca));\n#include <colorspace_fragment>\n }` })); this.m.renderOrder = 8;
    this.ar = new THREE.Mesh(placa, new THREE.ShaderMaterial({ ...SOMA, side: THREE.DoubleSide, uniforms: { ...u, ...fundura }, vertexShader: vert, fragmentShader: NA_FRENTE + 'varying vec2 q; uniform float a; void main(){ float r=length(q),k=smoothstep(.6,.9,r)*smoothstep(1.,.9,r); gl_FragColor=vec4(-q/max(r,.01)*k*a*.026*livre(gl_FragCoord.z),0.,1.); }' }));
    this.t = this.dur = 1; this.r = 1; this.p = V(); for (const m of [this.m, this.ar]) { m.visible = m.frustumCulled = false; } cena.add(this.m); distorcao.add(this.ar);
  }
  solta(pos, cor, r, dur) { const P = paleta(cor), c = new THREE.Color(cor); this.t = 0; this.dur = dur; this.r = r; this.p.copy(pos); this.u.cor.value.copy(P.cor); this.u.branca.value = Math.min(c.r, c.g, c.b) > 0.55 ? 1 : 0; this.u.s.value = Math.random(); }
  atualizar(dt, cam) {
    if (this.t >= 1) { this.m.visible = this.ar.visible = false; return; }
    this.t = Math.min(1, this.t + dt / this.dur); const e = 1 - (1 - this.t) ** 3, f = 1 - this.t; this.u.a.value = f; this.u.e.value = this.t; for (const m of [this.m, this.ar]) { m.visible = true; m.position.copy(this.p); m.scale.setScalar(this.r * (0.08 + 0.92 * e)); if (cam) m.quaternion.copy(cam.quaternion); }
  }
}
