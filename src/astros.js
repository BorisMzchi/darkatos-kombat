// A lua (cena final do Boris) e o sol (cena final do Marcão), no mesmo lugar distante da Terra.
import * as THREE from 'three';
import { CENTRO, RUIDO, estrelas } from './terra.js';
import { textura, TELA } from './cenario.js';
export const RL = 8.5, RS = 55; // raios da lua e do sol
export class Astros {
  constructor(cena) {
    this.g = new THREE.Group(); this.g.visible = false; cena.add(this.g);
    const u = this.u = { t: { value: 0 }, brilho: { value: 1 }, foto: { value: textura('lua') }, furo: { value: 0 }, apaga: { value: 0 }, alvo: { value: new THREE.Vector3(0, 0, 1) } };
    const poe = (geo, mat, ordem) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = ordem; this.g.add(m); return m; }, sh = (op) => new THREE.ShaderMaterial({ uniforms: u, fog: false, ...op });
    const vEsf = 'varying vec3 q,n; void main(){ q=normalize(position); n=normalize(mat3(modelMatrix)*position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', vPl = 'varying vec2 q; void main(){ q=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
    this.ceu = poe(new THREE.SphereGeometry(1000, 24, 16), estrelas(u), -5);
    this.lua = poe(new THREE.SphereGeometry(RL, 64, 40), sh({ vertexShader: vEsf, fragmentShader: `varying vec3 q,n; uniform sampler2D foto; ${RUIDO}
      void main(){ vec3 p=normalize(q); vec2 uv=vec2(atan(p.x,p.z)/6.28318+.5,asin(clamp(p.y,-1.,1.))/3.14159+.5); vec3 c=textureLod(foto,uv,0.).rgb; c=pow(c,vec3(1.15))*1.9*(.86+.28*fb(p*38.));
        float luz=dot(normalize(n),normalize(vec3(-.6,.45,.66))); c*=.03+1.1*smoothstep(-.06,.75,luz); gl_FragColor=vec4(c,1.); ${TELA} }` }), 0);
    // clarão em volta da lua
    this.fundo = poe(new THREE.PlaneGeometry(RL * 8, RL * 8), sh({ transparent: true, depthWrite: false, vertexShader: vPl, fragmentShader: 'varying vec2 q; void main(){ float r=length(q)*4.; gl_FragColor=vec4(.72,.78,1.,.4*pow(clamp(1.-(r-.9)/3.,0.,1.),3.)); ' + TELA + ' }' }), -2); this.fundo.position.z = -RL;
    this.sol = poe(new THREE.SphereGeometry(RS, 72, 48), sh({ vertexShader: vEsf, fragmentShader: `varying vec3 q,n; uniform float t,furo,apaga; uniform vec3 alvo; ${RUIDO}
      void main(){ float f=fb(q*5.+vec3(t*.12,-t*.08,t*.1)),g=fb(q*13.-t*.2),b=max(0.,dot(normalize(n),vec3(0.,0.,1.))); vec3 c=mix(vec3(.93,.3,.03),vec3(1.,.72,.14),smoothstep(.36,.58,f)); c=mix(c,vec3(1.,.95,.62),smoothstep(.56,.72,f*.6+g*.4)); c=mix(vec3(1.,.42,.05),c,smoothstep(0.,.5,b));
        float d=acos(clamp(dot(q,alvo),-1.,1.)),r=furo*.34,rug=(fb(q*22.)-.5)*.1; float fio=smoothstep(.93,.985,1.-abs(2.*n3(q*5.5)-1.))*smoothstep(furo*2.6,furo*2.6-.5,d); c=mix(c,vec3(.32,.04,.02),fio*.85*step(.001,furo));
        c=mix(c,vec3(1.,.98,.9),smoothstep(r+.16,r+.02,d+rug)*step(.001,furo)); c=mix(c,vec3(.12,.01,.02),smoothstep(r,r-.05,d+rug)*step(.02,furo));
        vec3 brasa=mix(vec3(.035,.02,.03),vec3(.1,.04,.035),smoothstep(.4,.6,f))+vec3(.75,.14,.02)*smoothstep(.95,.995,1.-abs(2.*n3(q*5.5)-1.))*(.5+.3*sin(t*2.+f*20.)); float ap=smoothstep(f*.55,f*.55+.45,apaga); gl_FragColor=vec4(mix(c,brasa,ap),1.); ${TELA} gl_FragColor.rgb*=1.+1.1*(1.-ap); }` }), 0);
    this.coroa = poe(new THREE.PlaneGeometry(RS * 6, RS * 6), sh({ transparent: true, depthWrite: false, vertexShader: vPl, fragmentShader: `varying vec2 q; uniform float t,apaga; ${RUIDO} void main(){ float r=length(q)*3.; vec2 d=normalize(q+1e-4); float k=clamp(1.-(r-1.)/(1.1+.9*fb(vec3(d*2.4,t*.25))),0.,1.); gl_FragColor=vec4(mix(vec3(1.,.3,.04),vec3(1.,.8,.35),k*k),k*k*(.95-apaga*.9)); ${TELA} gl_FragColor.a=pow(gl_FragColor.a,1.7); }` }), -2); this.coroa.position.z = -4;
  }
  /** lua, sol ou noite (só as estrelas, em volta de um ponto da arena) */
  mostrar(qual, onde = CENTRO) { const u = this.u; this.g.visible = true; this.g.position.copy(onde); u.brilho.value = 1; u.furo.value = u.apaga.value = 0; this.lua.visible = this.fundo.visible = qual === 'lua'; this.sol.visible = this.coroa.visible = qual === 'sol'; }
  passo(dt) { this.u.t.value += dt; this.lua.rotation.y += dt * 0.03; }
}
