// Fundo do menu principal: noite de lua cheia na arena, um lutador de corpo inteiro no meio e o rosto gigante de outro
// na direita. A dupla troca sozinha, na hora de um relâmpago.
import * as THREE from 'three';
import { RUIDO } from './terra.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lim = (x) => Math.min(1, Math.max(0, x)), suave = (x) => x * x * (3 - 2 * x);
const DURA = 9, SAI = 0.55; // segundos com cada dupla e segundos da saída
const PE = 0.13, CENTRO = 0.47, ROSTO = 0.9; // altura dos pés e lugar dos dois na tela (0 a 1)
export class Vitrine {
  constructor(cena, sol, hemi, contra, calmo) {
    Object.assign(this, { cena, sol, hemi, contra, calmo, atores: [], dupla: null, t: 0, tempo: 0, raio: 0 });
    this.cam = new THREE.PerspectiveCamera(22, 1, 0.1, 50); this.camF = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.fundo = new THREE.Scene();
    const u = this.u = { t: { value: 0 }, asp: { value: 1 }, raio: { value: 0 }, pe: { value: new THREE.Vector3(CENTRO, PE, 0) }, cor: { value: new THREE.Color('#6f8cff') } };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, fog: false, vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `varying vec2 q; uniform float t,asp,raio; uniform vec3 pe,cor; ${RUIDO}
      // serra de topo chato, como as pedras da arena
      float serra(float x,float s,float a,float b){ float i=floor(x*s),f=fract(x*s),h=h3(vec3(i,s,3.)),g=h3(vec3(i,s,9.)); float w=.3+.18*g,c=.5+(h-.5)*.2; float e=smoothstep(w+.05,w-.07,abs(f-c)); return a+b*(.35+.65*h)*e+.012*n3(vec3(x*30.,s,0.)); }
      void main(){ vec2 p=vec2((q.x-.5)*asp,q.y); float hor=.3; vec3 c=mix(vec3(.10,.15,.36),vec3(.012,.02,.075),smoothstep(hor,1.,q.y)); c+=cor*.10*smoothstep(.75,.25,q.y);
        // lua
        vec2 l=p-vec2(-.23*min(asp,1.78),.79); float r=length(l),R=.125; float man=fb(vec3(l*13.,2.)); vec3 lua=mix(vec3(.55,.68,.86),vec3(.93,.97,1.),smoothstep(.38,.6,man)); c+=vec3(.32,.45,.8)*exp(-max(0.,r-R)*7.)*.75; c=mix(c,lua,smoothstep(R,R-.004,r));
        float est=step(.9965,h3(vec3(floor(p*170.),1.)))*step(.45,q.y); c+=est*.5*step(R*1.3,r);
        // nuvens em faixas, andando devagar
        float n=fb(vec3(p.x*1.7+t*.02,p.y*7.5+.5*fb(vec3(p*2.4,t*.02)),t*.012)); float nu=smoothstep(.47,.66,n)*smoothstep(.32,.5,q.y); float bri=exp(-r*3.2); c=mix(c,mix(vec3(.04,.06,.17),vec3(.42,.52,.8),bri*.8+.16*smoothstep(.6,.72,n))+cor*raio*.45,nu*.86); c+=raio*(vec3(.16,.18,.32)+cor*.2)*(.4+n);
        // duas serras ao fundo e a névoa entre elas
        float s1=serra(p.x+3.,2.3,hor+.02,.24),s2=serra(p.x+7.3,1.45,hor-.01,.17); float g=fb(vec3(p.x*9.,p.y*3.,5.));
        c=mix(c,mix(vec3(.17,.24,.46),vec3(.07,.11,.27),smoothstep(hor,s1,q.y))+(g-.5)*.07+raio*.1,smoothstep(s1+.003,s1-.003,q.y)); c=mix(c,mix(vec3(.12,.17,.34),vec3(.035,.05,.13),smoothstep(hor,s2,q.y))+(g-.5)*.05+raio*.05,smoothstep(s2+.003,s2-.003,q.y));
        // piso de lajes em perspectiva
        if(q.y<hor){ float d=.34/(hor+.035-q.y); vec2 f=vec2(p.x*d*1.5,d*1.9); f.x+=.5*mod(floor(f.y),2.); vec2 k=abs(fract(f)-.5); float j=max(smoothstep(.462,.49,k.x),smoothstep(.44,.49,k.y)); float laje=h3(vec3(floor(f),4.)),gr=fb(vec3(f*3.5,1.)); vec3 pi=mix(vec3(.10,.125,.2),vec3(.21,.245,.35),gr*.8+laje*.25); pi*=mix(1.,.4,j*smoothstep(6.,1.5,d)); pi*=.65+.75*exp(-pow((p.x-(pe.x-.5)*asp)*1.6,2.)); pi=mix(pi,vec3(.13,.18,.35),smoothstep(1.6,8.,d)); pi+=cor*raio*.07;
          vec2 o=(p-vec2((pe.x-.5)*asp+.03,pe.y-.004))/vec2(.23,.034); pi*=1.-pe.z*.72*smoothstep(1.,.25,length(o)); c=pi; }
        c+=vec3(.12,.17,.34)*exp(-abs(q.y-hor)*26.)*.55*(.6+.6*fb(vec3(p.x*3.-t*.05,q.y*9.,7.)));
        // cantos escuros; mais na esquerda, atrás das opções
        c*=1.-.55*smoothstep(.36,-.02,q.x); c*=1.-.45*pow(abs(q.x-.5)*2.,3.); gl_FragColor=vec4(c,1.); }` })); m.frustumCulled = false; this.fundo.add(m);
  }
  /** recebe um lutador já montado (Lutador) */
  entra(l) { l.reset(V()); l.corpo.raiz.visible = false; this.atores.push(l); if (!this.dupla || this.dupla[0] === this.dupla[1]) this.sorteia(); }
  /** escolhe outra dupla: ninguém fica no mesmo lugar em que estava */
  sorteia() {
    const n = this.atores.length, [a, b] = this.dupla || [-1, -1], L = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j && i !== a && j !== b) L.push([i, j]);
    if (!L.length) { if (n) this.dupla = n > 1 ? [b, a] : [0, 0]; } else this.dupla = L[Math.floor(Math.random() * L.length)]; this.t = 0; if (!this.dupla) return;
    this.atores.forEach((l, i) => { const meio = i === this.dupla[0]; l.reset(V()); l.dir.set(meio ? 0.12 : -0.42, 0, 1).normalize(); l.estado = meio ? 'espera' : 'menu'; for (let k = 0; k < 20; k++) l.desenhar(0.05, this.tempo); });
    this.u.cor.value.set(this.atores[this.dupla[0]].cfg.corUI || this.atores[this.dupla[0]].corR).lerp(new THREE.Color('#5f7dff'), 0.45);
  }
  desenhar(render, dt, W, H) {
    this.tempo += dt; this.t += dt; const { u, cam, sol, hemi, contra } = this, n = this.atores.length; if (n > 1 && this.t > DURA) { this.sorteia(); this.raio = this.calmo ? 0 : 1; }
    this.raio *= Math.exp(-dt * 3.2); u.t.value = this.calmo ? 0 : this.tempo; u.raio.value = this.raio; u.asp.value = W / H; const alta = W / H < 1.15, cx = alta ? 0.62 : CENTRO; u.pe.value.set(cx, PE, n ? 1 : 0);
    render.setViewport(0, 0, W, H); render.setScissor(0, 0, W, H); render.render(this.fundo, this.camF); if (!this.dupla) return;
    // entra em silhueta e acende; na saída, apaga de novo
    const luz = suave(lim((this.t - 0.12) / 0.7)) * (n > 1 ? suave(lim((DURA - this.t) / SAI)) : 1), vem = (1 - lim(this.t / 0.75)) ** 3, vai = n > 1 ? lim((this.t - DURA + SAI) / SAI) ** 3 : 0;
    const [m, r] = this.dupla, pinta = (i, k) => { const l = this.atores[i]; l.desenhar(dt, this.tempo); this.atores.forEach((o) => { o.corpo.raiz.visible = o === l; }); contra.color.set(l.corR).lerp(new THREE.Color('#a9c4ff'), 0.35); return l; };
    const tela = (x) => { cam.aspect = W / H; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); render.clearDepth(); render.setViewport(Math.round((x - 0.5) * W), 0, W, H); render.setScissor(0, 0, W, H); render.render(this.cena, cam); };
    { const l = pinta(m), e = 1.8, z = e / 0.67 / (2 * Math.tan(cam.fov * Math.PI / 360)), alto = 2 * z * Math.tan(cam.fov * Math.PI / 360), y = (0.5 - PE) * alto; cam.position.set(0, y, z); cam.lookAt(0, y, 0); sol.target.position.set(0, 1, 0); sol.position.set(-9, 13, 12); sol.target.updateMatrixWorld(); sol.intensity = 2.5 * luz; hemi.intensity = 0.04 + 0.5 * luz + this.raio * 0.2; contra.position.set(0.7, l.cfg.altura + 0.1, -0.8); contra.intensity = 4 * luz + this.raio * 5; tela(cx); }
    if (r !== m && !alta) { const l = pinta(r), cab = l.corpo.j.head.getWorldPosition(V()), e = l.cfg.altura / 1.8, d = 0.93 * e; cam.position.set(cab.x, cab.y + 0.045 * e, cab.z + d); cam.lookAt(cab.x, cab.y + 0.045 * e, cab.z); sol.target.position.copy(cab); sol.position.set(cab.x - 13, cab.y + 9, cab.z + 12); sol.target.updateMatrixWorld(); sol.intensity = 2.7 * luz; hemi.intensity = 0.05 + 0.42 * luz; contra.position.set(cab.x - 0.6, cab.y + 0.35, cab.z - 0.5); contra.intensity = 3.5 * luz; tela(ROSTO + (vem + vai) * 0.5); }
    this.esconde();
  }
  esconde() { for (const l of this.atores) l.corpo.raiz.visible = false; }
}
