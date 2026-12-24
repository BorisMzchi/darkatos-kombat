// Bolas de fogo: a pequena das rajadas e a gigante do ki segurado usam o mesmo material.
import * as THREE from 'three';
const RUIDO = `float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0,1);return mix(mix(mix(h(i),h(i+e.yxx),f.x),mix(h(i+e.xyx),h(i+e.yyx),f.x),f.y),mix(mix(h(i+e.xxy),h(i+e.yxy),f.x),mix(h(i+e.xyy),h(i+e.yyy),f.x),f.y),f.z);}`;
export const FOGO = { cor: '#ff7a1a', claro: '#ffc23d', escuro: '#e2380c' };
const tempo = { value: 0 };
const mat = new THREE.ShaderMaterial({ uniforms: { t: tempo }, fog: false,
  vertexShader: `uniform float t; varying vec3 q,vn,vv; ${RUIDO}
    void main(){ q=position; float l=n(position*3.2+vec3(0.,-t*5.,t*1.5)); vec3 p=position*(.86+l*.3)+vec3(0.,max(0.,position.y)*l*.35,0.); vec4 w=modelViewMatrix*vec4(p,1.); vn=normalize(normalMatrix*normal); vv=normalize(-w.xyz); gl_Position=projectionMatrix*w; }`,
  // três faixas chapadas de cor, para combinar com o desenho do jogo
  fragmentShader: `uniform float t; varying vec3 q,vn,vv; ${RUIDO}
    void main(){ float f=abs(dot(normalize(vn),normalize(vv))); float k=f*.75+n(q*3.5+vec3(0.,-t*6.,0.))*.35+n(q*8.+vec3(t*2.,-t*9.,0.))*.2;
      vec3 c=vec3(.76,.05,.01); c=mix(c,vec3(1.,.22,.02),step(.42,k)); c=mix(c,vec3(1.,.56,.07),step(.66,k)); c=mix(c,vec3(1.,.92,.55),step(.9,k)); gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n }` });
const geo = new THREE.SphereGeometry(1, 28, 20), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ale = (a, b) => a + Math.random() * (b - a);
export const novaBola = () => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; return m; };
export const andarFogo = (dt) => { tempo.value += dt; };
/** labaredas soltas em volta de um ponto; vel é o movimento da bola, e o rastro fica para trás */
export function labareda(fx, p, r, vel = null, n = 2) {
  for (let i = 0; i < n; i++) {
    const c = fx.cor([FOGO.escuro, FOGO.cor, FOGO.claro][Math.floor(Math.random() * 3)]), d = V(ale(-1, 1), ale(-1, 1), ale(-1, 1)).normalize().multiplyScalar(r * ale(0.4, 0.95)), v = V(ale(-1, 1), ale(1, 4), ale(-1, 1)); if (vel) v.addScaledVector(vel, 0.12);
    fx.poeira.solta(d.add(p), v, c, r * ale(0.7, 1.2), ale(0.16, 0.34), { alfa: 0.9 });
  }
}
