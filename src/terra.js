// O planeta Terra que se parte em pedaços, usado na cena final do Dedos. Fica bem longe da arena (y = 3000).
import * as THREE from 'three';
import { textura, TELA } from './cenario.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ale = (a, b) => a + Math.random() * (b - a);
export const RT = 60, CENTRO = V(0, 3000, 0);
// contornos simplificados dos continentes, em [longitude, latitude]
const MAPA = [
  [-80,8,-72,12,-60,9,-50,1,-35,-6,-39,-16,-48,-27,-58,-38,-66,-46,-68,-54,-74,-50,-71,-30,-70,-18,-81,-5],
  [-168,66,-156,71,-125,70,-95,72,-82,68,-94,59,-80,52,-78,62,-65,59,-55,52,-66,44,-75,38,-81,31,-80,25,-84,30,-97,27,-96,19,-88,21,-87,15,-83,9,-79,8,-86,11,-95,15,-105,20,-113,30,-122,36,-124,48,-135,58,-152,59,-165,55],
  [-55,82,-25,83,-20,72,-42,60,-53,68], [-6,35,10,37,22,32,33,31,43,12,51,12,40,-4,40,-16,33,-27,26,-34,18,-34,12,-17,13,-5,9,4,-8,4,-17,14,-13,27],
  [-9,37,-9,43,-1,44,-4,48,5,52,10,56,6,60,14,67,26,71,45,67,70,73,105,77,140,73,178,68,163,60,156,52,142,58,136,54,140,46,129,40,126,34,121,38,121,30,110,21,107,11,100,13,103,2,97,17,88,22,80,9,73,19,66,25,57,26,50,30,59,22,44,13,35,29,36,36,27,37,22,38,13,45,17,40,12,38,3,43],
  [114,-22,130,-12,142,-11,153,-26,149,-38,138,-34,116,-35], [-5,50,1,52,-3,58,-6,56], [44,-25,50,-16,47,-25], [131,31,141,36,142,44,138,37], [109,1,117,6,116,-4], [96,5,105,-5,102,-3], [132,-2,150,-9,141,-8], [167,-46,174,-41,178,-38,173,-44],
];
function mapa() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 512); g.fillStyle = g.strokeStyle = '#fff'; g.lineJoin = 'round'; g.lineWidth = 2; g.filter = 'blur(1.5px)';
  for (const p of MAPA) { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo((p[i] + 180) / 360 * 1024, (90 - p[i + 1]) / 180 * 512); g.closePath(); g.fill(); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; return t;
}
export const RUIDO = `float h3(vec3 p){return fract(sin(dot(p,vec3(41.3,289.1,97.7)))*43758.5);}
  float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
  float fb(vec3 p){return n3(p)*.55+n3(p*2.1)*.3+n3(p*4.3)*.15;}`;
// divide a casca em pedaços; cada um leva junto as paredes de lava até perto do centro
function pedacos(n) {
  const g = new THREE.IcosahedronGeometry(1, 24), p = g.attributes.position, sem = Array.from({ length: n }, () => V(ale(-1, 1), ale(-1, 1), ale(-1, 1)).normalize()), sorte = sem.map(() => Math.random());
  const tris = [], arestas = new Map(), chave = (v) => v.toArray().map((x) => Math.round(x * 2000)).join(), a = V();
  for (let i = 0; i < p.count; i += 3) {
    const v = [0, 1, 2].map((k) => V().fromBufferAttribute(p, i + k).normalize()); a.copy(v[0]).add(v[1]).add(v[2]).normalize(); a.x += Math.sin(a.y * 17) * 0.05; a.y += Math.sin(a.z * 15) * 0.05; a.z += Math.sin(a.x * 19) * 0.05;
    let s = 0, m = 9; sem.forEach((q, k) => { const d = q.distanceToSquared(a); if (d < m) { m = d; s = k; } }); const c = v.map(chave); tris.push({ v, c, s }); for (let k = 0; k < 3; k++) { const e = [c[k], c[(k + 1) % 3]].sort().join('|'); (arestas.get(e) || arestas.set(e, new Set()).get(e)).add(s); }
  }
  const naBorda = new Set(); for (const [e, s] of arestas) if (s.size > 1) e.split('|').forEach((x) => naBorda.add(x));
  const P = [], C = [], D = [], B = [], poe = (v, s, d, b) => { P.push(v.x, v.y, v.z); C.push(sem[s].x, sem[s].y, sem[s].z, sorte[s]); D.push(d); B.push(b); };
  for (const { v, c, s } of tris) {
    v.forEach((q, k) => poe(q, s, 0, naBorda.has(c[k]) ? 1 : 0)); const dentro = sem[s].clone().multiplyScalar(0.5);
    for (let k = 0; k < 3; k++) { const l = (k + 1) % 3; if (arestas.get([c[k], c[l]].sort().join('|')).size > 1) { poe(v[l], s, 1, 1); poe(v[k], s, 1, 1); poe(dentro, s, 1, 0); } }
  }
  const r = new THREE.BufferGeometry(), at = (nome, L, k) => r.setAttribute(nome, new THREE.Float32BufferAttribute(L, k)); at('position', P, 3); at('sem', C, 4); at('dentro', D, 1); at('borda', B, 1); g.dispose(); return r;
}

/** céu de estrelas para uma esfera de raio 1000 vista por dentro; usa os uniforms t e brilho */
export const estrelas = (u) => new THREE.ShaderMaterial({ uniforms: u, fog: false, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 d; void main(){ d=position/1000.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 d; uniform float t,brilho; ${RUIDO} void main(){ vec3 q=normalize(d)*95.,i=floor(q),f=fract(q)-.5; float s=h3(i); vec3 o=(vec3(h3(i+3.),h3(i+7.),h3(i+11.))-.5)*.5; float e=step(.955,s)*smoothstep(.16*(.4+h3(i+5.)),0.,length(f-o))*(.7+.3*sin(t*2.+s*900.));
        float nb=smoothstep(.5,.85,fb(normalize(d)*3.+4.)); vec3 c=mix(vec3(.012,.012,.04),vec3(.13,.05,.2),nb*.8)+e*mix(vec3(1.,.85,.7),vec3(.75,.87,1.),h3(i+1.)); gl_FragColor=vec4(c*brilho,1.); ${TELA}}` });

export class Terra {
  constructor(cena) {
    this.g = new THREE.Group(); this.g.position.copy(CENTRO); this.g.visible = false; cena.add(this.g);
    const u = this.u = { t: { value: 0 }, brilho: { value: 1 }, racha: { value: 0 }, ex: { value: 0 }, fogo: { value: 0 }, raioF: { value: 0 }, onda: { value: 0 }, mapa: { value: mapa() }, foto: { value: textura('planeta') }, alvo: { value: V() } };
    const lon = -48, lat = -8, g = Math.PI / 180; u.alvo.value.set(Math.cos(lat * g) * Math.sin(lon * g), Math.sin(lat * g), Math.cos(lat * g) * Math.cos(lon * g)); // racha a partir do Brasil
    const poe = (geo, mat, ordem) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = ordem; this.g.add(m); return m; }, sh = (op) => new THREE.ShaderMaterial({ uniforms: u, fog: false, ...op });
    poe(new THREE.SphereGeometry(1000, 24, 16), estrelas(u), -5);
    // planeta em pedaços; inteiro enquanto ex = 0
    this.bola = poe(pedacos(34), sh({ side: THREE.DoubleSide,
      vertexShader: `attribute vec4 sem; attribute float dentro,borda; uniform float ex; varying vec3 p0,vn; varying float vd,vb;
        vec3 gira(vec3 v,vec3 k,float a){ return v*cos(a)+cross(k,v)*sin(a)+k*dot(k,v)*(1.-cos(a)); }
        void main(){ p0=position; vd=dentro; vb=borda; vec3 k=normalize(cross(sem.xyz,vec3(.3,.9,.2)+sem.w)),c=sem.xyz*.75; float a=ex*(1.+sem.w*2.6); vec3 p=gira(position-c,k,a)+c+sem.xyz*ex*(.75+sem.w*1.05);
          vn=mat3(modelMatrix)*gira(normalize(position),k,a); gl_Position=projectionMatrix*modelViewMatrix*vec4(p*${RT}.,1.); }`,
      fragmentShader: `varying vec3 p0,vn; varying float vd,vb; uniform float t,racha,ex; uniform vec3 alvo; uniform sampler2D mapa,foto; ${RUIDO}
        void main(){ vec3 q=normalize(p0),n=normalize(vn),L=normalize(vec3(-.55,.5,.67)); vec3 quente=mix(vec3(1.,.16,.02),vec3(1.,.86,.4),fb(p0*9.+t*.6)); vec3 c;
          float luz=dot(n,L),faixa=.05+1.15*smoothstep(-.12,.9,luz);
          if(vd>.5){ float r=length(p0); c=mix(quente*1.15,vec3(.2,.1,.08)+.1*fb(p0*12.),smoothstep(.72,.97,r+(fb(p0*8.)-.5)*.25)); c=mix(c,c*.55,smoothstep(.6,2.2,ex)); }
          else { vec2 uv=vec2(atan(q.x,q.z)/6.28318+.5,asin(clamp(q.y,-1.,1.))/3.14159+.5); float m=texture2D(mapa,uv).r+(fb(q*14.)-.5)*.35,terra=smoothstep(.46,.52,m),f=fb(q*6.+2.);
            vec3 mar=mix(vec3(.03,.2,.6),vec3(.1,.45,.85),smoothstep(.12,.5,m)),chao=mix(vec3(.16,.5,.15),vec3(.74,.62,.33),smoothstep(.5,.62,f+(.25-abs(abs(q.y)-.38))*.35)); c=mix(mar,chao,terra); float gelo=smoothstep(.9,.93,abs(q.y)+(f-.5)*.12); c=mix(c,vec3(.95,.98,1.),gelo); c=textureLod(foto,uv,0.).rgb; c=c*1.5+vec3(0.,.012,.035); c*=.9+.25*fb(q*40.);
            vec3 qn=q*vec3(3.4,6.,3.4)+vec3(t*.05,0.,9.); qn+=.9*vec3(fb(qn*1.3),fb(qn*1.3+5.),fb(qn*1.3+9.)); float nv=smoothstep(.5,.78,fb(qn)*.75+fb(qn*5.)*.3); c=mix(c,vec3(1.),nv*.88*(1.-racha*.6)); c*=faixa;
            float d=acos(clamp(dot(q,alvo),-1.,1.)),foi=smoothstep(0.,.35,racha*3.6-d); c=mix(c,vec3(.16,.07,.05)*(.6+f),foi*.75*smoothstep(1.7,.2,d-racha*.8));
            float fio=smoothstep(.62,.95,vb+(fb(q*16.)-.5)*.7)+smoothstep(.9,.98,1.-abs(2.*n3(q*7.)-1.))*.8; c=mix(c,quente*1.2,clamp(fio,0.,1.)*foi); c=mix(c,vec3(1.,.93,.7),smoothstep(.3*racha+.02,0.,d)*step(.001,racha)); c+=vec3(.9,.25,.05)*foi*smoothstep(.55,1.,racha)*.35;
            c+=vec3(.25,.6,1.)*pow(1.-abs(dot(n,normalize(vec3(0.,0.,1.)))),3.)*.8*(1.-racha); }
          gl_FragColor=vec4(c,1.); ${TELA} gl_FragColor.rgb*=1.+2.2*smoothstep(.55,1.,c.r-c.b);}` }), 0); // a lava brilha
    // halo da atmosfera, atrás do planeta
    this.halo = poe(new THREE.PlaneGeometry(RT * 3, RT * 3), sh({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 q; void main(){ q=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 q; uniform float racha,ex; void main(){ float r=length(q)*1.5; gl_FragColor=vec4(mix(vec3(.3,.65,1.),vec3(1.,.35,.1),racha),smoothstep(1.17,.98,r)*.6*step(ex,.001)); ' + TELA + ' }' }), -2); this.halo.position.z = -8;
    // bola de fogo e onda de choque
    this.fogo = poe(new THREE.PlaneGeometry(RT * 8, RT * 8), sh({ transparent: true, depthWrite: false, depthTest: false, vertexShader: 'varying vec2 q; void main(){ q=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 q; uniform float t,fogo,raioF; ${RUIDO} void main(){ float r=length(q)*4./max(raioF,.01),n=fb(vec3(normalize(q+1e-4)*2.6,r*2.-t*1.5)); float k=1.-r+(n-.5)*.75; vec3 c=mix(vec3(.85,.1,.02),vec3(1.,.55,.1),smoothstep(.08,.35,k*mix(.2,1.,fogo))); c=mix(c,vec3(1.,.96,.8),smoothstep(.35,.7,k*mix(.2,1.,fogo))); gl_FragColor=vec4(c,smoothstep(0.,.3,k)*fogo); ${TELA} gl_FragColor.a=pow(gl_FragColor.a,1.7); gl_FragColor.rgb*=1.+2.*fogo;}` }), 3);
    const anel = this.anel = poe(new THREE.PlaneGeometry(RT * 14, RT * 14), sh({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 q; void main(){ q=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 q; uniform float onda; ${RUIDO} void main(){ float r=length(q),w=.03+onda*.07,k=smoothstep(w,0.,abs(r-onda))*(.6+.6*n3(vec3(normalize(q+1e-4)*9.,1.))); gl_FragColor=vec4(mix(vec3(1.,.45,.12),vec3(1.,.95,.8),k),k*smoothstep(1.,.45,onda)*step(.001,onda)); ${TELA} gl_FragColor.rgb*=2.4;}` }), 4); anel.rotation.set(-1.25, 0.22, 0);
    // cascalho
    const N = 1500, P = new Float32Array(N * 3), Q = new Float32Array(N); for (let i = 0; i < N; i++) { V(ale(-1, 1), ale(-1, 1), ale(-1, 1)).normalize().multiplyScalar(ale(0.4, 1)).toArray(P, i * 3); Q[i] = Math.random(); } const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(P, 3)); pg.setAttribute('q', new THREE.BufferAttribute(Q, 1));
    this.po = new THREE.Points(pg, sh({ vertexShader: `attribute float q; uniform float ex; varying float vq; void main(){ vq=q; vec4 w=modelViewMatrix*vec4(position*${RT}.*(1.+ex*(.6+q*2.4)),1.); gl_Position=projectionMatrix*w; gl_PointSize=step(.001,ex)*(.5+fract(q*37.)*1.6)*900./max(20.,-w.z); }`, fragmentShader: 'varying float vq; uniform float ex; void main(){ vec2 p=gl_PointCoord-.5; if(abs(p.x)+abs(p.y)*(.7+vq*.6)>.45) discard; float k=step(.6,fract(vq*13.)); gl_FragColor=vec4(mix(vec3(.17,.1,.09),mix(vec3(1.,.8,.35),vec3(.9,.22,.05),clamp(ex*.6,0.,1.)),k),1.); ' + TELA + ' }' })); this.po.frustumCulled = false; this.g.add(this.po);
  }
  comecar() { const u = this.u; this.g.visible = true; u.t.value = u.racha.value = u.ex.value = u.fogo.value = u.raioF.value = u.onda.value = 0; this.bola.rotation.y = 0.96; }
  /** racha: 0 a 1 enquanto se parte; ex: segundos desde a explosão, ou menos que 0 */
  passo(dt, racha, ex) {
    const u = this.u; u.t.value += dt; u.racha.value = racha; if (ex < 0) this.bola.rotation.y -= dt * 0.02;
    const e = Math.max(0, ex); u.ex.value = e ? 1.05 * (1 - Math.exp(-e * 1.5)) + e * 0.012 : 0; u.raioF.value = e ? 0.5 + 2.3 * (1 - Math.exp(-e * 2.6)) : 0; u.fogo.value = e ? Math.min(1, e * 9) * Math.exp(-Math.max(0, e - 0.5) * 1.5) : 0; u.onda.value = e ? 1 - Math.exp(-e * 1.1) : 0;
  }
}
