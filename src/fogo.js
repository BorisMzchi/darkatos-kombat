// Bolas de fogo: a pequena das rajadas e a gigante do ki segurado usam o mesmo material, feito com o filme de fogo simulado (texturas/fx_fogo.webp).
import * as THREE from 'three';
import { CALOR, MISTURA, paleta, relogio, ruido } from './energia.js';
import { textura } from './cenario.js';
export const FOGO = { cor: '#ff7a1a', claro: '#ffc23d', escuro: '#e2380c' };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ale = (a, b) => a + Math.random() * (b - a), P = paleta(FOGO.cor);
let mat; const geo = new THREE.PlaneGeometry(1, 1);
// placa virada para a câmera; a escala do objeto é o raio da bola
const material = () => mat ||= new THREE.ShaderMaterial({ ...MISTURA, uniforms: { t: relogio, tF: { value: textura('fx_fogo', false) }, tN: { value: ruido() }, cor: { value: P.cor }, quente: { value: P.quente } },
  vertexShader: 'varying vec2 q; varying float s; void main(){ q=position.xy*2.; s=fract(modelMatrix[0].x*7.); float r=length(modelMatrix[1].xyz); vec4 p=viewMatrix*vec4(modelMatrix[3].xyz,1.); p.xy+=position.xy*r*4.6; p.z+=r*.5; gl_Position=projectionMatrix*p; }',
  fragmentShader: `varying vec2 q; uniform float t; uniform sampler2D tF,tN; uniform vec3 cor,quente; ${CALOR}
    vec2 gira(vec2 p,float a){ return mat2(cos(a),-sin(a),sin(a),cos(a))*p; }
    void main(){ float d=length(q)*2.3,ang=atan(q.y,q.x)*.15915; vec2 w=(vec2(texture2D(tN,q*.35+vec2(0.,-t*.9)).r,texture2D(tN,q*.35+vec2(.4,-t*1.2)).g)-.5)*.16;
      // duas camadas do filme girando em sentidos contrários, e um miolo que ferve
      float a=filme(tF,vec2(8.),t*34.,64.,1.,gira(q+w,t*.7)*.5+.5).g,b=filme(tF,vec2(8.),t*27.+31.,64.,1.,gira(q-w,-t*.5+2.)*.5+.5).g;
      vec4 n=texture2D(tN,q*.55+w*2.+vec2(t*.25,-t*.6)); float veia=pow(n.b,2.),lin=texture2D(tN,vec2(ang*3.,d*.22-t*1.1)).r;
      float bola=smoothstep(1.12,.55,d+(n.r-.5)*.5),h=max(a,b)*.5+bola*(.1+.34*veia)+exp(-d*d*2.2)*.1; h*=smoothstep(2.3,1.1,d+(lin-.5)*1.3);
      vec3 c=brasa(min(h,.72),cor,quente)+cor*exp(-d*1.5)*.5*smoothstep(2.3,1.4,d); gl_FragColor=vec4(c,max(smoothstep(.12,.5,h)*.8,bola*.9));
      #include <colorspace_fragment>
    }` });
export const novaBola = () => { const m = new THREE.Mesh(geo, material()); m.frustumCulled = false; m.renderOrder = 6; return m; };
/** labaredas soltas em volta de um ponto; vel é o movimento da bola, e o rastro fica para trás */
export function labareda(fx, p, r, vel = null, n = 2) {
  for (let i = 0; i < n; i++) {
    const d = V(ale(-1, 1), ale(-1, 1), ale(-1, 1)).normalize().multiplyScalar(r * ale(0.2, 0.8)), v = V(ale(-1, 1), ale(0.6, 2.6), ale(-1, 1)); if (vel) v.addScaledVector(vel, 0.1);
    fx.filmes.solta('fogo', d.add(p), FOGO.cor, { vel: v, tam: r * ale(1.5, 2.5), cresce: 1.5, vida: ale(0.2, 0.42), sobe: 5, gira: ale(-2, 2), brilho: ale(0.3, 0.6) });
    if (Math.random() < 0.3) fx.fagulhas.solta(d, v.clone().multiplyScalar(1.6).add(V(ale(-3, 3), ale(0, 4), ale(-3, 3))), FOGO.cor, { vida: ale(0.3, 0.8), g: 4 });
  }
  if (Math.random() < 0.12 * n) fx.filmes.solta('fumaca', V(p.x, p.y + r * 0.6, p.z), '#2a2522', { tam: r * 1.8, cresce: 2.4, vida: ale(0.6, 1.1), sobe: 2, alfa: 0.4 });
}
