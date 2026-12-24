// Corpo dos lutadores: esqueleto de controle + poses, boneco por código e adaptação de .glb.
// Convenção: o boneco olha para +Z, o lado esquerdo dele é +X e os braços em repouso apontam para baixo.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { Capa } from './capa.js';
import { mola, assenta, diferenca, paraGiro, tempoJunta, exagero, pesoGolpe, alcanca, Baque, dobrar, Pes, curvarColuna, clavicula } from './movimento.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

const G = Math.PI / 180;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- material realista ---------- */
// trama de tecido (R, G) e poros da pele (B, A), repetidos bem miúdos por cima do relevo do modelo
let miudoT; function miudo() {
  if (miudoT) return miudoT; const T = 256, D = new Uint8Array(T * T * 4), tec = new Float32Array(T * T), por = new Float32Array(T * T).fill(1); let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const u = x / T * 24, v = y / T * 24, i = Math.floor(u), j = Math.floor(v), a = Math.sin((u - i) * Math.PI), b = Math.sin((v - j) * Math.PI); tec[y * T + x] = (i + j) % 2 ? a * (0.55 + 0.45 * b) : b * (0.55 + 0.45 * a); } // fio por cima, fio por baixo
  for (let n = 0; n < 900; n++) { const cx = r() * T, cy = r() * T, R = 2 + r() * 3.4, f = 0.35 + r() * 0.65; for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) { const d = Math.hypot(x, y) / R; if (d < 1) { const k = ((Math.floor(cy + y) + T) % T) * T + (Math.floor(cx + x) + T) % T; por[k] = Math.min(por[k], 1 - f * (1 - d * d)); } } }
  const g = (m, x, y) => m[((y + T) % T) * T + (x + T) % T], b = (v, f) => Math.max(0, Math.min(255, 127.5 + v * f));
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const k = (y * T + x) * 4; D[k] = b(g(tec, x - 1, y) - g(tec, x + 1, y), 190); D[k + 1] = b(g(tec, x, y - 1) - g(tec, x, y + 1), 190); D[k + 2] = b(g(por, x - 1, y) - g(por, x + 1, y), 150); D[k + 3] = b(g(por, x, y - 1) - g(por, x, y + 1), 150); }
  miudoT = new THREE.DataTexture(D, T, T); miudoT.wrapS = miudoT.wrapT = THREE.RepeatWrapping; miudoT.magFilter = THREE.LinearFilter; miudoT.minFilter = THREE.LinearMipmapLinearFilter; miudoT.generateMipmaps = true; miudoT.anisotropy = 4; miudoT.needsUpdate = true; return miudoT;
}
// a luz entra um pouco na pele: a passagem para a sombra fica macia e avermelhada
const LUZ_PELE = THREE.ShaderChunk.lights_physical_pars_fragment.replace('void RE_Direct_Physical', 'float gPele = 0., gSombra = 1.;\nvoid RE_Direct_Physical').replace(/reflectedLight\.directDiffuse \+= irradiance \* BRDF_Lambert\( material\.diffuseColor \);/, `
  float cru = dot(geometryNormal, directLight.direction); vec3 macio = clamp((vec3(cru) + vec3(.27, .14, .10)) / vec3(1.27, 1.14, 1.10), 0., 1.);
  reflectedLight.directDiffuse += mix(irradiance, macio * directLight.color, gPele) * mix(1., gSombra, .45) * BRDF_Lambert(material.diffuseColor);`);
/** material de pele, tecido, cabelo e metal. mapas: { relevo, tipo, detalhe } feitos por ferramentas/detalhe.py; sem eles vale a aspereza dada */
export function real(p = {}, mapas = null) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0, ...p });
  if (mapas === 'pele') { m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', LUZ_PELE.replace('gPele = 0.', 'gPele = 1.')); }; m.customProgramCacheKey = () => 'pele'; }
  if (!mapas || mapas === 'pele') return m;
  m.normalMap = mapas.relevo; const u = { tTipo: { value: mapas.tipo }, tMiudo: { value: miudo() }, vezes: { value: mapas.detalhe / 0.045 } }; // um azulejo de trama a cada 4,5 cm
  m.userData.soltar = [mapas.relevo, mapas.tipo];
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tTipo, tMiudo; uniform float vezes;')
      .replace('#include <lights_physical_pars_fragment>', LUZ_PELE)
      .replace('#include <roughnessmap_fragment>', `vec3 tipo = texture2D(tTipo, vNormalMapUv).rgb, rel = texture2D(normalMap, vNormalMapUv).rgb; float pele = smoothstep(.65, .95, tipo.g), pano = 1. - smoothstep(.05, .35, tipo.g); gPele = pele; gSombra = rel.b; float roughnessFactor = tipo.r;`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = tipo.b * .85; pano *= 1. - tipo.b;')
      .replace('#include <normal_fragment_maps>', `vec4 mi = texture2D(tMiudo, vNormalMapUv * vezes) * 2. - 1.; vec2 nx = rel.rg * 2. - 1. + mi.rg * pano * .30 + mi.ba * pele * .16; nx *= min(1., .95 / max(length(nx), 1e-4)); vec3 nf = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), nr = normalize(tbn * vec3(nx, sqrt(1. - dot(nx, nx)))); float bate = dot(nr, nr);
        normal = bate > .5 && bate < 2. ? nr : nf; // triângulo com UV esmagado ou sem normal: usa a direção da própria face, senão sai um ponto preto`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= gSombra; reflectedLight.indirectSpecular *= gSombra * gSombra; reflectedLight.directSpecular *= gSombra;`);
  };
  m.customProgramCacheKey = () => 'lutador'; return m;
}
/** chefão da torre: escurece o material pronto e acende a beirada do corpo, como brasa */
export function ensombrar(m, cor) {
  const antes = m.onBeforeCompile, chave = m.customProgramCacheKey(), c = new THREE.Color(cor); m.color.multiplyScalar(0.07); m.roughness = 0.55;
  m.onBeforeCompile = (s, r) => { antes.call(m, s, r); s.uniforms.brasa = { value: c }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 brasa;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    totalEmissiveRadiance += brasa * (1.25 * pow(1. - clamp(abs(dot(normalize(vViewPosition), normal)), 0., 1.), 3.4) + .006);`); };
  m.customProgramCacheKey = () => chave + 'sombra'; m.needsUpdate = true;
}
/** céu e chão que aparecem refletidos nos lutadores; a força acompanha a luz do ambiente */
export function reflexo(render) {
  const c = new THREE.Scene(), g = new THREE.PMREMGenerator(render); c.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; void main(){ vec3 n=normalize(d); vec3 c=mix(vec3(.72,.80,.92),vec3(.20,.38,.75),smoothstep(0.,.8,n.y)); c=mix(c,vec3(1.),.5*smoothstep(.45,.7,sin(n.x*7.+n.y*9.)*sin(n.z*6.))*smoothstep(.05,.3,n.y));
      c=mix(vec3(.24,.19,.12),c,smoothstep(-.06,.04,n.y)); c+=vec3(1.,.9,.7)*5.*smoothstep(.93,.985,dot(n,normalize(vec3(.45,.6,.35)))); gl_FragColor=vec4(c,1.); }` })));
  const t = g.fromScene(c, 0.02).texture; g.dispose(); return t;
}

/* ---------- poses (graus) ---------- */
// "y" abaixa o quadril (só vale no ar; no chão os pés são encostados automaticamente)
const P = {
  parado: { hips: [4, -28, 0], spine: [8, -6, 0], head: [-6, 32, 0], armL: [-48, 0, 14], foreL: [-88, 0, 0], armR: [-18, 0, -22], foreR: [-108, 0, 0], legL: [-34, 0, 9], shinL: [38, 0, 0], footL: [-6, 0, 0], legR: [16, 0, -14], shinR: [30, 0, 0], footR: [-46, 0, 0] },
  voando: { hips: [6, -18, 0], spine: [4, 0, 0], head: [-6, 18, 0], armL: [-35, 0, 24], foreL: [-70, 0, 0], armR: [-8, 0, -30], foreR: [-80, 0, 0], legL: [-42, 0, 6], shinL: [72, 0, 0], footL: [35, 0, 0], legR: [6, 0, -8], shinR: [28, 0, 0], footR: [45, 0, 0] },
  dash: { hips: [68, 0, 0], spine: [6, 0, 0], head: [-58, 0, 0], armL: [38, 0, 18], foreL: [-18, 0, 0], armR: [38, 0, -18], foreR: [-18, 0, 0], legL: [-18, 0, 4], shinL: [44, 0, 0], footL: [50, 0, 0], legR: [8, 0, -4], shinR: [10, 0, 0], footR: [55, 0, 0] },
  defesa: { hips: [10, 0, 0], spine: [18, 0, 0], head: [6, 0, 0], armL: [-62, 0, -14], foreL: [-104, 0, -18], armR: [-66, 0, 14], foreR: [-104, 0, 18], legL: [-44, 0, 12], shinL: [58, 0, 0], footL: [-20, 0, 0], legR: [-12, 0, -14], shinR: [50, 0, 0], footR: [-44, 0, 0] },
  ki: { hips: [0, 0, 0], spine: [-10, 0, 0], head: [-14, 0, 0], armL: [14, 0, 44], foreL: [-84, 0, 0], armR: [14, 0, -44], foreR: [-84, 0, 0], legL: [-34, 0, 26], shinL: [56, 0, 0], footL: [-20, 0, -14], legR: [-34, 0, -26], shinR: [56, 0, 0], footR: [-20, 0, 14] },
  raioCarga: { hips: [0, -62, 0], spine: [4, -18, 0], head: [-4, 74, 0], armL: [-82, 0, 62], foreL: [-12, 0, 0], armR: [48, 0, -34], foreR: [-76, 0, 0], legL: [-36, 0, 24], shinL: [44, 0, 0], footL: [-6, 0, 0], legR: [-4, 0, -30], shinR: [42, 0, 0], footR: [-30, 0, 0] },
  raioFogo: { hips: [8, 36, 0], spine: [8, 20, 0], head: [-10, -52, 0], armL: [-66, 0, -42], foreL: [-34, 0, 0], armR: [-104, 0, 40], foreR: [-4, 0, 0], legL: [18, 0, 16], shinL: [18, 0, 0], footL: [-30, 0, 0], legR: [-52, 0, -10], shinR: [58, 0, 0], footR: [-6, 0, 0] },
  rajadaD: { hips: [4, 24, 0], spine: [4, 14, 0], head: [-4, -34, 0], armL: [10, 0, 28], foreL: [-92, 0, 0], armR: [-92, 0, -36], foreR: [-4, 0, 0], legL: [8, 0, 10], shinL: [34, 0, 0], footL: [-20, 0, 0], legR: [-30, 0, -10], shinR: [40, 0, 0], footR: [0, 0, 0] },
  rajadaE: { hips: [4, -24, 0], spine: [4, -14, 0], head: [-4, 34, 0], armL: [-92, 0, 36], foreL: [-4, 0, 0], armR: [10, 0, -28], foreR: [-92, 0, 0], legL: [-30, 0, 10], shinL: [40, 0, 0], footL: [0, 0, 0], legR: [8, 0, -10], shinR: [34, 0, 0], footR: [-20, 0, 0] },
  armaD: { hips: [2, -44, 0], spine: [0, -22, 0], head: [0, 60, 0], armL: [-60, 0, 26], foreL: [-60, 0, 0], armR: [52, 0, -26], foreR: [-112, 0, 0], legL: [-38, 0, 12], shinL: [42, 0, 0], footL: [0, 0, 0], legR: [14, 0, -16], shinR: [38, 0, 0], footR: [-44, 0, 0] },
  armaE: { hips: [2, 40, 0], spine: [0, 20, 0], head: [0, -56, 0], armL: [52, 0, 26], foreL: [-112, 0, 0], armR: [-60, 0, -26], foreR: [-60, 0, 0], legL: [14, 0, 14], shinL: [38, 0, 0], footL: [-44, 0, 0], legR: [-38, 0, -12], shinR: [42, 0, 0], footR: [0, 0, 0] },
  socoD: { hips: [12, 44, 0], spine: [10, 28, 0], head: [-14, -64, 0], armL: [22, 0, 22], foreL: [-110, 0, 0], armR: [-94, 0, 54], foreR: [0, 0, 0], legL: [18, 0, 12], shinL: [16, 0, 0], footL: [-34, 0, 0], legR: [-50, 0, -8], shinR: [54, 0, 0], footR: [-4, 0, 0] },
  socoE: { hips: [12, -44, 0], spine: [10, -28, 0], head: [-14, 64, 0], armL: [-94, 0, -54], foreL: [0, 0, 0], armR: [22, 0, -22], foreR: [-110, 0, 0], legL: [-50, 0, 8], shinL: [54, 0, 0], footL: [-4, 0, 0], legR: [18, 0, -12], shinR: [16, 0, 0], footR: [-34, 0, 0] },
  joelhada: { hips: [-6, 10, 0], spine: [22, 0, 0], head: [-10, -8, 0], armL: [-70, 0, -10], foreL: [-60, 0, 0], armR: [-70, 0, 10], foreR: [-60, 0, 0], legL: [18, 0, 6], shinL: [18, 0, 0], footL: [30, 0, 0], legR: [-108, 0, -2], shinR: [118, 0, 0], footR: [40, 0, 0] },
  chute: { hips: [-26, 62, 0], spine: [4, -10, 0], head: [18, -46, 0], armL: [20, 0, 50], foreL: [-50, 0, 0], armR: [10, 0, -60], foreR: [-40, 0, 0], legL: [22, 0, 6], shinL: [10, 0, 0], footL: [0, 0, 0], legR: [-62, 0, -78], shinR: [4, 0, 0], footR: [40, 0, 0] },
  preChute: { hips: [-10, 40, 0], spine: [6, -6, 0], head: [6, -34, 0], armL: [-30, 0, 40], foreL: [-80, 0, 0], armR: [16, 0, -40], foreR: [-80, 0, 0], legL: [8, 0, 6], shinL: [22, 0, 0], footL: [-10, 0, 0], legR: [-84, 0, -34], shinR: [104, 0, 0], footR: [30, 0, 0] },
  preCruzado: { hips: [6, -42, 0], spine: [8, -24, 4], head: [-4, 58, 0], armL: [-62, 0, 6], foreL: [-104, 0, -10], armR: [-14, 40, -58], foreR: [-92, 0, 0], legL: [-42, 0, 12], shinL: [50, 0, 0], footL: [-6, 0, 0], legR: [6, 0, -16], shinR: [48, 0, 0], footR: [-46, 0, 0] },
  cruzado: { hips: [8, 38, 0], spine: [6, 34, -4], head: [-6, -58, 0], armL: [-40, 0, 16], foreL: [-118, 0, 0], armR: [-84, 62, -30], foreR: [-76, 0, 0], legL: [-46, 0, 14], shinL: [56, 0, 0], footL: [-10, 0, 0], legR: [14, 0, -14], shinR: [34, 0, 0], footR: [-52, 0, 0] },
  gancho: { hips: [-8, 34, 0], spine: [-14, 20, 0], head: [-8, -34, 0], armL: [20, 0, 30], foreL: [-90, 0, 0], armR: [-158, 0, 12], foreR: [-22, 0, 0], legL: [10, 0, 10], shinL: [8, 0, 0], footL: [30, 0, 0], legR: [-44, 0, -8], shinR: [80, 0, 0], footR: [30, 0, 0] },
  atingido: { hips: [-14, 14, 0], spine: [-22, 10, 6], head: [-26, -10, 8], armL: [-40, 0, 46], foreL: [-34, 0, 0], armR: [-26, 0, -56], foreR: [-28, 0, 0], legL: [-30, 0, 12], shinL: [40, 0, 0], footL: [6, 0, 0], legR: [4, 0, -14], shinR: [34, 0, 0], footR: [0, 0, 0] },
  atingido2: { hips: [16, -14, 0], spine: [34, -10, -6], head: [24, 10, -8], armL: [-46, 0, 20], foreL: [-60, 0, 0], armR: [-52, 0, -20], foreR: [-54, 0, 0], legL: [-30, 0, 12], shinL: [50, 0, 0], footL: [6, 0, 0], legR: [-8, 0, -14], shinR: [44, 0, 0], footR: [0, 0, 0] },
  atingidoLado: { hips: [-4, 28, 0], spine: [-6, 24, -10], head: [-8, 40, -14], armL: [-50, 0, 40], foreL: [-60, 0, 0], armR: [-20, 0, -44], foreR: [-50, 0, 0], legL: [-24, 0, 12], shinL: [40, 0, 0], footL: [-4, 0, 0], legR: [2, 0, -16], shinR: [40, 0, 0], footR: [-14, 0, 0] },
  atingidoPerna: { hips: [20, 12, 7], spine: [12, 6, 6], head: [-6, 6, -4], armL: [-34, 0, 44], foreL: [-46, 0, 0], armR: [-30, 0, -50], foreR: [-40, 0, 0], legL: [-66, 0, 10], shinL: [88, 0, 0], footL: [-24, 0, 0], legR: [-22, 0, -14], shinR: [66, 0, 0], footR: [-30, 0, 0] },
  arremessado: { hips: [-72, 0, 0], spine: [18, 0, 0], head: [22, 0, 0], armL: [-82, 0, 34], foreL: [-22, 0, 0], armR: [-92, 0, -28], foreR: [-16, 0, 0], legL: [-46, 0, 12], shinL: [34, 0, 0], footL: [30, 0, 0], legR: [-30, 0, -10], shinR: [16, 0, 0], footR: [30, 0, 0] },
  caido: { hips: [-88, 0, 0], spine: [0, 0, 0], head: [6, 12, 0], armL: [-8, 0, 62], foreL: [-14, 0, 0], armR: [-6, 0, -48], foreR: [-24, 0, 0], legL: [-4, 0, 14], shinL: [6, 0, 0], footL: [30, 0, 0], legR: [-26, 0, -8], shinR: [48, 0, 0], footR: [20, 0, 0] },
  vitoria: { hips: [0, -10, 0], spine: [-6, 0, 0], head: [-8, 10, 0], armL: [16, 0, 40], foreL: [-96, 0, -20], armR: [-172, 0, -10], foreR: [-10, 0, 0], legL: [-4, 0, 12], shinL: [4, 0, 0], footL: [0, 0, -8], legR: [-4, 0, -12], shinR: [4, 0, 0], footR: [0, 0, 8] },
  percepcao: { hips: [0, -34, 0], spine: [2, -6, 0], head: [6, 36, 0], armL: [-34, 0, 10], foreL: [-62, 0, 0], armR: [10, 0, -14], foreR: [-34, 0, 0], legL: [-16, 0, 12], shinL: [20, 0, 0], footL: [-4, 0, -6], legR: [8, 0, -14], shinR: [18, 0, 0], footR: [-26, 0, 8] },
  heroi: { hips: [0, -8, 0], spine: [-4, 0, 0], head: [2, 8, 0], armL: [8, 0, 22], foreL: [-22, 0, 0], armR: [8, 0, -22], foreR: [-22, 0, 0], legL: [-6, 0, 13], shinL: [6, 0, 0], footL: [0, 0, -8], legR: [2, 0, -13], shinR: [6, 0, 0], footR: [-6, 0, 8] },
  pairar: { hips: [0, -6, 0], spine: [-5, 0, 0], head: [4, 6, 0], armL: [10, 0, 20], foreL: [-24, 0, 0], armR: [10, 0, -20], foreR: [-24, 0, 0], legL: [2, 0, 4], shinL: [10, 0, 0], footL: [48, 0, 0], legR: [-24, 0, -4], shinR: [52, 0, 0], footR: [48, 0, 0] },
  vooHeroi: { hips: [76, 0, 0], spine: [-6, 0, 0], head: [-58, 0, 0], armL: [14, 0, 10], foreL: [-12, 0, 0], armR: [-174, 0, 4], foreR: [-4, 0, 0], legL: [6, 0, 3], shinL: [5, 0, 0], footL: [62, 0, 0], legR: [-8, 0, -3], shinR: [30, 0, 0], footR: [62, 0, 0] },
  visaoCarga: { hips: [8, 0, 0], spine: [12, 0, 0], head: [10, 0, 0], armL: [20, 0, 34], foreL: [-62, 0, 0], armR: [20, 0, -34], foreR: [-62, 0, 0], legL: [-30, 0, 20], shinL: [40, 0, 0], footL: [-10, 0, -10], legR: [-6, 0, -22], shinR: [34, 0, 0], footR: [-24, 0, 10] },
  visaoFogo: { hips: [6, 0, 0], spine: [6, 0, 0], head: [-12, 0, 0], armL: [38, 0, 30], foreL: [-34, 0, 0], armR: [38, 0, -30], foreR: [-34, 0, 0], legL: [-34, 0, 16], shinL: [42, 0, 0], footL: [-10, 0, -8], legR: [8, 0, -20], shinR: [24, 0, 0], footR: [-28, 0, 8] },
  inspira: { hips: [-8, 0, 0], spine: [-20, 0, 0], head: [-14, 0, 0], armL: [30, 0, 40], foreL: [-60, 0, 0], armR: [30, 0, -40], foreR: [-60, 0, 0], legL: [-18, 0, 16], shinL: [26, 0, 0], footL: [0, 0, -8], legR: [6, 0, -16], shinR: [24, 0, 0], footR: [-22, 0, 8] },
  sopra: { hips: [14, 0, 0], spine: [24, 0, 0], head: [-34, 0, 0], armL: [44, 0, 22], foreL: [-40, 0, 0], armR: [44, 0, -22], foreR: [-40, 0, 0], legL: [-40, 0, 14], shinL: [46, 0, 0], footL: [-10, 0, 0], legR: [6, 0, -16], shinR: [28, 0, 0], footR: [-34, 0, 0] },
  esfrega: { hips: [62, 0, 0], spine: [10, 0, 0], head: [-34, 0, 0], armL: [-40, 0, 26], foreL: [-60, 0, 0], armR: [-78, 0, 8], foreR: [-6, 0, 0], legL: [-70, 0, 8], shinL: [70, 0, 0], footL: [20, 0, 0], legR: [14, 0, -6], shinR: [24, 0, 0], footR: [50, 0, 0] },
  joelho: { hips: [14, 0, 0], spine: [26, 0, 0], head: [-20, 0, 0], armL: [-24, 0, 16], foreL: [-30, 0, 0], armR: [-34, 0, -10], foreR: [-46, 0, 0], legL: [-92, 0, 10], shinL: [92, 0, 0], footL: [-10, 0, 0], legR: [-6, 0, -10], shinR: [98, 0, 0], footR: [50, 0, 0] },
  cortaCima: { hips: [-16, 0, 0], spine: [-24, 0, 0], head: [10, 0, 0], armL: [-172, 0, -14], foreL: [-34, 0, 0], armR: [-172, 0, 14], foreR: [-34, 0, 0], legL: [16, 0, 8], shinL: [54, 0, 0], footL: [40, 0, 0], legR: [24, 0, -8], shinR: [70, 0, 0], footR: [40, 0, 0] },
  cortaBaixo: { hips: [40, 0, 0], spine: [34, 0, 0], head: [-20, 0, 0], armL: [-46, 0, -16], foreL: [-8, 0, 0], armR: [-46, 0, 16], foreR: [-8, 0, 0], legL: [-20, 0, 8], shinL: [50, 0, 0], footL: [40, 0, 0], legR: [6, 0, -8], shinR: [40, 0, 0], footR: [40, 0, 0] },
  canhao: { hips: [10, 26, 0], spine: [8, 16, 0], head: [8, -34, 0], armL: [30, 0, 34], foreL: [-70, 0, 0], armR: [-62, 0, 30], foreR: [-2, 0, 0], legL: [-14, 0, 10], shinL: [40, 0, 0], footL: [30, 0, 0], legR: [16, 0, -12], shinR: [20, 0, 0], footR: [40, 0, 0] },
  prepara: { hips: [22, 0, 0], spine: [22, 0, 0], head: [-30, 0, 0], armL: [36, 0, 26], foreL: [-54, 0, 0], armR: [36, 0, -26], foreR: [-54, 0, 0], legL: [-78, 0, 12], shinL: [92, 0, 0], footL: [-14, 0, 0], legR: [-30, 0, -12], shinR: [86, 0, 0], footR: [-26, 0, 0] },
  corpo: { hips: [24, 40, 0], spine: [14, 26, 0], head: [-26, -58, 0], armL: [-46, 0, 12], foreL: [-118, 0, 0], armR: [-66, 0, 40], foreR: [-30, 0, 0], legL: [-56, 0, 14], shinL: [70, 0, 0], footL: [-18, 0, 0], legR: [-8, 0, -14], shinR: [58, 0, 0], footR: [-46, 0, 0] },
  ombrada: { hips: [30, -58, 0], spine: [14, -10, 0], head: [-22, 60, 0], armL: [-24, 0, -6], foreL: [-108, 0, 0], armR: [16, 0, -14], foreR: [-84, 0, 0], legL: [-52, 0, 10], shinL: [56, 0, 0], footL: [-10, 0, 0], legR: [30, 0, -8], shinR: [18, 0, 0], footR: [-30, 0, 0] },
  preCabecada: { hips: [-8, 0, 0], spine: [-26, 0, 0], head: [-24, 0, 0], armL: [-66, 0, 30], foreL: [-46, 0, 0], armR: [-66, 0, -30], foreR: [-46, 0, 0], legL: [-20, 0, 10], shinL: [30, 0, 0], footL: [0, 0, 0], legR: [14, 0, -10], shinR: [30, 0, 0], footR: [-30, 0, 0] },
  cabecada: { hips: [30, 0, 0], spine: [38, 0, 0], head: [12, 0, 0], armL: [-20, 0, 34], foreL: [-80, 0, 0], armR: [-20, 0, -34], foreR: [-80, 0, 0], legL: [-56, 0, 10], shinL: [52, 0, 0], footL: [-10, 0, 0], legR: [18, 0, -10], shinR: [16, 0, 0], footR: [-40, 0, 0] },
  abre: { hips: [-4, 0, 0], spine: [-16, 0, 0], head: [6, 0, 0], armL: [-66, 0, 78], foreL: [-16, 0, 0], armR: [-66, 0, -78], foreR: [-16, 0, 0], legL: [-28, 0, 16], shinL: [40, 0, 0], footL: [-10, 0, 0], legR: [8, 0, -16], shinR: [34, 0, 0], footR: [-34, 0, 0] },
  palmas: { hips: [12, 0, 0], spine: [14, 0, 0], head: [-18, 0, 0], armL: [-86, 0, -18], foreL: [-8, 0, 0], armR: [-86, 0, 18], foreR: [-8, 0, 0], legL: [-46, 0, 14], shinL: [50, 0, 0], footL: [-8, 0, 0], legR: [16, 0, -14], shinR: [20, 0, 0], footR: [-36, 0, 0] },
  cotovelo: { hips: [12, 52, 0], spine: [8, 32, 0], head: [-12, -74, 0], armL: [-20, 0, 18], foreL: [-116, 0, 0], armR: [-92, 0, 52], foreR: [-142, 0, 0], legL: [14, 0, 12], shinL: [20, 0, 0], footL: [-34, 0, 0], legR: [-50, 0, -8], shinR: [54, 0, 0], footR: [-4, 0, 0] },
  rasteira: { hips: [6, 40, 0], spine: [26, 0, 0], head: [-24, -36, 0], armL: [-30, 0, 50], foreL: [-60, 0, 0], armR: [30, 0, -50], foreR: [-40, 0, 0], legL: [-92, 0, 14], shinL: [122, 0, 0], footL: [-34, 0, 0], legR: [-74, 0, -30], shinR: [6, 0, 0], footR: [20, 0, 0] },
  chuteAlto: { hips: [-34, 48, 0], spine: [8, -10, 0], head: [22, -36, 0], armL: [-34, 0, 40], foreL: [-80, 0, 0], armR: [24, 0, -58], foreR: [-30, 0, 0], legL: [30, 0, 6], shinL: [8, 0, 0], footL: [0, 0, 0], legR: [-104, 0, -46], shinR: [4, 0, 0], footR: [36, 0, 0] },
  voadora: { hips: [-38, 66, 0], spine: [12, -10, 0], head: [22, -52, 0], armL: [-20, 0, 40], foreL: [-90, 0, 0], armR: [30, 0, -46], foreR: [-50, 0, 0], legL: [-64, 0, 10], shinL: [124, 0, 0], footL: [30, 0, 0], legR: [-56, 0, -72], shinR: [0, 0, 0], footR: [0, 0, 0] },
  preCostas: { hips: [6, 60, 0], spine: [8, 34, 0], head: [-10, -80, 0], armL: [-30, 0, 20], foreL: [-100, 0, 0], armR: [-84, 0, 66], foreR: [-116, 0, 0], legL: [10, 0, 12], shinL: [24, 0, 0], footL: [-30, 0, 0], legR: [-34, 0, -10], shinR: [44, 0, 0], footR: [-6, 0, 0] },
  costas: { hips: [4, -12, 0], spine: [2, -14, 0], head: [-4, 26, 0], armL: [14, 0, 30], foreL: [-100, 0, 0], armR: [-92, 0, 4], foreR: [-6, 0, 0], legL: [-20, 0, 12], shinL: [34, 0, 0], footL: [-10, 0, 0], legR: [-30, 0, -12], shinR: [36, 0, 0], footR: [-6, 0, 0] },
  machadoCima: { hips: [-26, 10, 0], spine: [8, 0, 0], head: [14, -8, 0], armL: [-30, 0, 44], foreL: [-60, 0, 0], armR: [20, 0, -50], foreR: [-50, 0, 0], legL: [26, 0, 6], shinL: [8, 0, 0], footL: [0, 0, 0], legR: [-142, 0, -4], shinR: [6, 0, 0], footR: [10, 0, 0] },
  machadoBaixo: { hips: [18, 12, 0], spine: [22, 0, 0], head: [-20, -10, 0], armL: [16, 0, 40], foreL: [-60, 0, 0], armR: [26, 0, -40], foreR: [-50, 0, 0], legL: [10, 0, 8], shinL: [50, 0, 0], footL: [-30, 0, 0], legR: [-72, 0, -4], shinR: [8, 0, 0], footR: [-10, 0, 0] },
  galickCarga: { hips: [8, -56, 0], spine: [6, -24, 0], head: [-6, 76, 0], armL: [-62, 0, -44], foreL: [-104, 0, 0], armR: [-24, 0, -28], foreR: [-122, 0, 0], legL: [-40, 0, 24], shinL: [50, 0, 0], footL: [-8, 0, 0], legR: [-4, 0, -28], shinR: [46, 0, 0], footR: [-32, 0, 0] },
  galickFogo: { hips: [12, 14, 0], spine: [10, 6, 0], head: [-16, -18, 0], armL: [-88, 0, -14], foreL: [-6, 0, 0], armR: [-88, 0, 16], foreR: [-6, 0, 0], legL: [20, 0, 16], shinL: [18, 0, 0], footL: [-34, 0, 0], legR: [-54, 0, -12], shinR: [58, 0, 0], footR: [-6, 0, 0] },
  flashAbre: { hips: [-4, 0, 0], spine: [-14, 0, 0], head: [-2, 0, 0], armL: [-14, 0, 88], foreL: [-6, 0, 0], armR: [-14, 0, -88], foreR: [-6, 0, 0], legL: [-26, 0, 28], shinL: [42, 0, 0], footL: [-14, 0, -14], legR: [-26, 0, -28], shinR: [42, 0, 0], footR: [-14, 0, 14] },
  flashFogo: { hips: [10, 0, 0], spine: [10, 0, 0], head: [-20, 0, 0], armL: [-86, 0, -13], foreL: [-4, 0, 0], armR: [-86, 0, 13], foreR: [-4, 0, 0], legL: [-44, 0, 24], shinL: [52, 0, 0], footL: [-10, 0, -10], legR: [6, 0, -26], shinR: [38, 0, 0], footR: [-34, 0, 10] },
  agarra: { hips: [6, 26, 0], spine: [2, 16, 0], head: [-14, -40, 0], armL: [30, 0, 26], foreL: [-108, 0, 0], armR: [-112, 0, 24], foreR: [-8, 0, 0], legL: [10, 0, 14], shinL: [26, 0, 0], footL: [-30, 0, 0], legR: [-38, 0, -12], shinR: [42, 0, 0], footR: [-4, 0, 0] },
  agarraBate: { hips: [12, -18, 0], spine: [12, -8, 0], head: [-18, 22, 0], armL: [-70, 0, -24], foreL: [-22, 0, 0], armR: [-104, 0, 6], foreR: [-34, 0, 0], legL: [-24, 0, 14], shinL: [40, 0, 0], footL: [-8, 0, 0], legR: [-10, 0, -14], shinR: [38, 0, 0], footR: [-20, 0, 0] },
  preso: { hips: [-4, 0, 0], spine: [-8, 0, 0], head: [-28, 0, 0], armL: [-64, 0, -22], foreL: [-124, 0, 0], armR: [-64, 0, 22], foreR: [-124, 0, 0], legL: [-22, 0, 6], shinL: [40, 0, 0], footL: [44, 0, 0], legR: [8, 0, -6], shinR: [24, 0, 0], footR: [50, 0, 0] },
  saque: { hips: [18, 34, 0], spine: [16, 20, 0], head: [-16, -50, 0], armL: [4, 0, 16], foreL: [-62, 0, -10], armR: [-46, 0, 44], foreR: [-72, 0, 0], legL: [-14, 0, 12], shinL: [50, 0, 0], footL: [-34, 0, 0], legR: [-56, 0, -10], shinR: [66, 0, 0], footR: [-12, 0, 0] },
  corteLado: { hips: [12, -12, 0], spine: [10, -10, 0], head: [-14, 20, 0], armL: [16, 0, 30], foreL: [-64, 0, 0], armR: [-88, 0, -4], foreR: [-6, 0, 0], legL: [6, 0, 12], shinL: [28, 0, 0], footL: [-30, 0, 0], legR: [-50, 0, -12], shinR: [54, 0, 0], footR: [-6, 0, 0] },
  corteLadoFim: { hips: [10, -46, 0], spine: [8, -30, 0], head: [-10, 66, 0], armL: [22, 0, 30], foreL: [-70, 0, 0], armR: [-78, 0, -58], foreR: [-8, 0, 0], legL: [-10, 0, 14], shinL: [38, 0, 0], footL: [-26, 0, 0], legR: [-40, 0, -16], shinR: [52, 0, 0], footR: [-12, 0, 0] },
  ergueLado: { hips: [14, -40, 0], spine: [12, -28, 0], head: [-14, 62, 0], armL: [-40, 0, 20], foreL: [-60, 0, 0], armR: [34, 0, -40], foreR: [-30, 0, 0], legL: [-44, 0, 12], shinL: [56, 0, 0], footL: [-12, 0, 0], legR: [12, 0, -14], shinR: [46, 0, 0], footR: [-44, 0, 0] },
  corteSobe: { hips: [-6, 20, 0], spine: [-10, 14, 0], head: [-2, -28, 0], armL: [18, 0, 32], foreL: [-70, 0, 0], armR: [-116, 0, 10], foreR: [-6, 0, 0], legL: [12, 0, 10], shinL: [14, 0, 0], footL: [-16, 0, 0], legR: [-36, 0, -10], shinR: [50, 0, 0], footR: [-4, 0, 0] },
  corteSobeFim: { hips: [-10, 34, 0], spine: [-16, 24, 0], head: [2, -50, 0], armL: [26, 0, 36], foreL: [-70, 0, 0], armR: [-172, 0, 10], foreR: [-10, 0, 0], legL: [16, 0, 10], shinL: [8, 0, 0], footL: [10, 0, 0], legR: [-40, 0, -10], shinR: [64, 0, 0], footR: [10, 0, 0] },
  alto: { hips: [-10, -16, 0], spine: [-14, -10, 0], head: [4, 24, 0], armL: [-150, 0, -30], foreL: [-60, 0, 0], armR: [-168, 0, 4], foreR: [-56, 0, 0], legL: [-40, 0, 10], shinL: [44, 0, 0], footL: [0, 0, 0], legR: [16, 0, -12], shinR: [30, 0, 0], footR: [-30, 0, 0] },
  corteDesce: { hips: [18, 8, 0], spine: [18, 6, 0], head: [-26, -12, 0], armL: [-70, 0, -22], foreL: [-34, 0, 0], armR: [-84, 0, 12], foreR: [-4, 0, 0], legL: [16, 0, 10], shinL: [26, 0, 0], footL: [-40, 0, 0], legR: [-58, 0, -10], shinR: [62, 0, 0], footR: [-6, 0, 0] },
  corteDesceFim: { hips: [34, 12, 0], spine: [30, 8, 0], head: [-40, -16, 0], armL: [-34, 0, -10], foreL: [-30, 0, 0], armR: [-30, 0, 14], foreR: [-4, 0, 0], legL: [2, 0, 12], shinL: [56, 0, 0], footL: [-46, 0, 0], legR: [-84, 0, -12], shinR: [80, 0, 0], footR: [-14, 0, 0] },
  estocada: { hips: [14, 48, 0], spine: [8, 26, 0], head: [-14, -66, 0], armL: [30, 0, 40], foreL: [-30, 0, 0], armR: [-92, 0, -66], foreR: [0, 0, 0], legL: [30, 0, 14], shinL: [10, 0, 0], footL: [-40, 0, 0], legR: [-66, 0, -8], shinR: [72, 0, 0], footR: [-8, 0, 0] },
  preEstocada: { hips: [10, -44, 0], spine: [6, -24, 0], head: [-8, 64, 0], armL: [-84, 0, 16], foreL: [-16, 0, 0], armR: [16, 0, -40], foreR: [-104, 0, 0], legL: [-48, 0, 12], shinL: [56, 0, 0], footL: [-8, 0, 0], legR: [6, 0, -16], shinR: [50, 0, 0], footR: [-42, 0, 0] },
  palma: { hips: [16, -30, 0], spine: [10, -20, 0], head: [-18, 46, 0], armL: [-86, 0, 46], foreL: [-4, 0, 0], armR: [10, 0, -20], foreR: [-120, 0, 0], legL: [-66, 0, 10], shinL: [74, 0, 0], footL: [-8, 0, 0], legR: [22, 0, -14], shinR: [30, 0, 0], footR: [-46, 0, 0] },
  chuteFrente: { hips: [-22, 12, 0], spine: [16, 0, 0], head: [6, -10, 0], armL: [-40, 0, 26], foreL: [-90, 0, 0], armR: [22, 0, -34], foreR: [-60, 0, 0], legL: [26, 0, 6], shinL: [10, 0, 0], footL: [-8, 0, 0], legR: [-76, 0, -2], shinR: [4, 0, 0], footR: [-14, 0, 0] },
  preChuteLado: { hips: [4, 74, 0], spine: [6, 0, -10], head: [-4, -66, 0], armL: [-30, 0, 30], foreL: [-90, 0, 0], armR: [-30, 0, -20], foreR: [-100, 0, 0], legL: [2, 0, 8], shinL: [18, 0, 0], footL: [-14, 0, 0], legR: [-80, 0, -36], shinR: [122, 0, 0], footR: [0, 0, 0] },
  chuteLado: { hips: [0, 84, -10], spine: [0, 0, -30], head: [0, -70, 12], armL: [-10, 0, 50], foreL: [-60, 0, 0], armR: [-10, 0, -24], foreR: [-30, 0, 0], legL: [0, 0, 14], shinL: [8, 0, 0], footL: [-4, 0, 0], legR: [-4, 0, -92], shinR: [2, 0, 0], footR: [-16, 0, 0] },
  maoNaEspada: { hips: [0, 22, 0], spine: [2, 6, 0], head: [2, -26, 0], armL: [14, 0, 20], foreL: [-46, 0, -18], armR: [6, 0, -12], foreR: [-16, 0, 0], legL: [6, 0, 12], shinL: [8, 0, 0], footL: [-12, 0, -8], legR: [-10, 0, -12], shinR: [10, 0, 0], footR: [0, 0, 8] },
  espadaCarga: { hips: [6, -38, 0], spine: [2, -16, 0], head: [-4, 52, 0], armL: [-70, 0, 10], foreL: [-30, 0, 0], armR: [-30, 0, -46], foreR: [-116, 0, 0], legL: [-46, 0, 18], shinL: [54, 0, 0], footL: [-8, 0, 0], legR: [4, 0, -24], shinR: [46, 0, 0], footR: [-40, 0, 0] },
  espadaCeu: { hips: [-4, 10, 0], spine: [-10, 8, 0], head: [-22, -12, 0], armL: [16, 0, 34], foreL: [-40, 0, 0], armR: [-176, 0, 2], foreR: [-4, 0, 0], legL: [-8, 0, 16], shinL: [14, 0, 0], footL: [-6, 0, -8], legR: [-6, 0, -16], shinR: [14, 0, 0], footR: [-8, 0, 8] },
  embainha: { hips: [4, 14, 0], spine: [8, 10, 0], head: [14, 6, 0], armL: [6, 0, 18], foreL: [-60, 0, -14], armR: [-8, 0, 16], foreR: [-70, 0, 58], legL: [-6, 0, 12], shinL: [12, 0, 0], footL: [-6, 0, -8], legR: [2, 0, -12], shinR: [12, 0, 0], footR: [-14, 0, 8] },
  juntaFogo: { hips: [-4, 0, 0], spine: [-10, 0, 0], head: [-26, 0, 0], armL: [-164, 0, -14], foreL: [-18, 0, 0], armR: [-164, 0, 14], foreR: [-18, 0, 0], legL: [-14, 0, 20], shinL: [26, 0, 0], footL: [-10, 0, -10], legR: [-10, 0, -20], shinR: [26, 0, 0], footR: [-12, 0, 10] },
  lancaFogo: { hips: [22, 0, 0], spine: [16, 0, 0], head: [-24, 0, 0], armL: [-104, 0, -6], foreL: [-6, 0, 0], armR: [-104, 0, 6], foreR: [-6, 0, 0], legL: [-58, 0, 8], shinL: [54, 0, 0], footL: [0, 0, 0], legR: [16, 0, -8], shinR: [26, 0, 0], footR: [-36, 0, 0] },
  preSola: { hips: [-8, 6, 0], spine: [14, 0, 0], head: [-4, -4, 0], armL: [-20, 0, 44], foreL: [-70, 0, 0], armR: [-20, 0, -44], foreR: [-70, 0, 0], legL: [8, 0, 8], shinL: [20, 0, 0], footL: [-14, 0, 0], legR: [-122, 0, -10], shinR: [112, 0, 0], footR: [-10, 0, 0] },
  sola: { hips: [-30, 8, 0], spine: [2, 0, 0], head: [22, -6, 0], armL: [34, 0, 56], foreL: [-50, 0, 0], armR: [34, 0, -56], foreR: [-50, 0, 0], legL: [36, 0, 8], shinL: [14, 0, 0], footL: [-16, 0, 0], legR: [-66, 0, -4], shinR: [2, 0, 0], footR: [-24, 0, 0] },
  pisao: { hips: [28, 10, 0], spine: [24, 0, 0], head: [-26, -8, 0], armL: [20, 0, 48], foreL: [-80, 0, 0], armR: [20, 0, -48], foreR: [-80, 0, 0], legL: [14, 0, 10], shinL: [40, 0, 0], footL: [-40, 0, 0], legR: [-88, 0, -6], shinR: [50, 0, 0], footR: [6, 0, 0] },
  joelhao: { hips: [-18, 6, 0], spine: [34, 0, 0], head: [-6, -4, 0], armL: [-34, 0, -16], foreL: [-96, 0, 0], armR: [-34, 0, 16], foreR: [-96, 0, 0], legL: [24, 0, 6], shinL: [6, 0, 0], footL: [34, 0, 0], legR: [-124, 0, -2], shinR: [128, 0, 0], footR: [44, 0, 0] },
  preBicuda: { hips: [12, -30, 0], spine: [6, -14, 0], head: [-12, 40, 0], armL: [-50, 0, 40], foreL: [-30, 0, 0], armR: [40, 0, -40], foreR: [-40, 0, 0], legL: [-30, 0, 8], shinL: [34, 0, 0], footL: [-4, 0, 0], legR: [48, 0, -10], shinR: [78, 0, 0], footR: [30, 0, 0] },
  bicuda: { hips: [-20, 30, 0], spine: [10, 14, 0], head: [8, -40, 0], armL: [30, 0, 60], foreL: [-20, 0, 0], armR: [-60, 0, -50], foreR: [-20, 0, 0], legL: [24, 0, 8], shinL: [12, 0, 0], footL: [-6, 0, 0], legR: [-84, 0, -14], shinR: [10, 0, 0], footR: [44, 0, 0] },
  ladoAlto: { hips: [0, 80, -26], spine: [0, 0, -26], head: [0, -64, 26], armL: [-10, 0, 60], foreL: [-60, 0, 0], armR: [-10, 0, -20], foreR: [-30, 0, 0], legL: [0, 0, 28], shinL: [4, 0, 0], footL: [0, 0, 0], legR: [-4, 0, -128], shinR: [4, 0, 0], footR: [0, 0, 0] },
  ladoBaixo: { hips: [6, 70, 8], spine: [10, 0, 8], head: [-8, -60, 0], armL: [-20, 0, 50], foreL: [-80, 0, 0], armR: [10, 0, -50], foreR: [-50, 0, 0], legL: [-16, 0, 12], shinL: [50, 0, 0], footL: [-28, 0, 0], legR: [-10, 0, -56], shinR: [4, 0, 0], footR: [-10, 0, 0] },
  agacha: { hips: [30, -20, 0], spine: [28, 0, 0], head: [-40, 16, 0], armL: [-40, 0, 20], foreL: [-30, 0, 0], armR: [-30, 0, -20], foreR: [-40, 0, 0], legL: [-96, 0, 14], shinL: [118, 0, 0], footL: [-28, 0, 0], legR: [-60, 0, -14], shinR: [116, 0, 0], footR: [-30, 0, 0] },
  chuteCeu: { hips: [-52, 16, 0], spine: [-14, 0, 0], head: [30, -10, 0], armL: [58, 0, 34], foreL: [-6, 0, 0], armR: [58, 0, -34], foreR: [-6, 0, 0], legL: [30, 0, 8], shinL: [36, 0, 0], footL: [-10, 0, 0], legR: [-116, 0, -4], shinR: [2, 0, 0], footR: [30, 0, 0] },
  cotoveloCima: { hips: [-8, 40, 0], spine: [-12, 24, 0], head: [-4, -44, 0], armL: [16, 0, 28], foreL: [-100, 0, 0], armR: [-150, 0, 20], foreR: [-138, 0, 0], legL: [8, 0, 10], shinL: [10, 0, 0], footL: [20, 0, 0], legR: [-44, 0, -8], shinR: [70, 0, 0], footR: [20, 0, 0] },
  cotoveloBaixo: { hips: [36, 24, 0], spine: [30, 14, 0], head: [-36, -30, 0], armL: [-20, 0, 26], foreL: [-100, 0, 0], armR: [-60, 0, 24], foreR: [-140, 0, 0], legL: [-8, 0, 12], shinL: [54, 0, 0], footL: [-40, 0, 0], legR: [-70, 0, -10], shinR: [76, 0, 0], footR: [-10, 0, 0] },
  heroi: { hips: [0, 0, 0], spine: [-5, 0, 0], head: [2, 0, 0], armL: [17, -4, 42], foreL: [-97, -2, -54], armR: [17, 4, -42], foreR: [-97, 2, 54], legL: [-2, 0, 11], shinL: [4, 0, 0], footL: [0, 0, -8], legR: [-2, 0, -11], shinR: [4, 0, 0], footR: [0, 0, 8] }, // mãos na cintura
  menu: { hips: [0, -14, 0], spine: [-3, 0, 0], head: [2, 14, 0], armL: [-26, 0, -6], foreL: [-104, 0, -46], armR: [-30, 0, 6], foreR: [-94, 0, 46], legL: [-4, 0, 12], shinL: [4, 0, 0], footL: [0, 0, -8], legR: [-2, 0, -10], shinR: [4, 0, 0], footR: [0, 0, 8] },
};
const JUNTAS = ['hips', 'spine', 'head', 'armL', 'foreL', 'armR', 'foreR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'];

// animações prontas (Universal Animation Library, Quaternius, CC0, e Tripo Studio), já convertidas por ferramentas/animacoes.mjs
const CLIPES = {};
try { const d = await (await fetch(new URL('./animacoes.json', import.meta.url))).json(); for (const n in d.clipes) CLIPES[n] = { ...d.clipes[n], q: Float32Array.from(d.clipes[n].q) }; } catch (e) { console.error('Sem as animações prontas', e); }
export const duracao = (n) => CLIPES[n]?.dur || 1;
// tronco puxa o movimento, mãos e cabeça chegam depois: tira o ar de boneco duro
const PESO = { hips: 1.35, spine: 1.15, head: 0.8, armL: 1, armR: 1, foreL: 0.82, foreR: 0.82, legL: 1.2, legR: 1.2, shinL: 1, shinR: 1, footL: 0.85, footR: 0.85 };

// versões espelhadas: troca esquerda e direita ("chute_m" chuta com a outra perna)
const TROCA = JUNTAS.map((n) => JUNTAS.indexOf(/L$/.test(n) ? n.slice(0, -1) + 'R' : /R$/.test(n) ? n.slice(0, -1) + 'L' : n));
for (const k of Object.keys(P)) P[k + '_m'] = Object.fromEntries(JUNTAS.map((n, i) => { const a = P[k][JUNTAS[TROCA[i]]]; return [n, [a[0], -a[1], -a[2]]]; }));

/** olha a pose do impacto e diz com que parte do corpo o golpe acerta (membro), em que altura (zona) e para que lado o golpe vai (lado) */
const vistos = new Map();
export function lerGolpe(anim) {
  if (vistos.has(anim)) return vistos.get(anim); const [an, i0, im] = anim, c = new Corpo({ altura: 1.8 }), ver = (t) => { c.animar(typeof an === 'string' ? { clipe: an, t } : { quadros: an, t }, 1, 30); c.raiz.updateMatrixWorld(true); const o = {}; for (const n of ['handL', 'handR', 'foreL', 'foreR', 'footL', 'footR', 'shinL', 'shinR', 'head']) o[n] = c.j[n].getWorldPosition(V()); return o; };
  const a = ver(im * 0.6 + i0 * 0.4), b = ver(im), reto = (n) => b[n].distanceTo(b[{ hand: 'fore', foot: 'shin' }[n.slice(0, 4)] + n.slice(-1)]) ; let m = 'head', nota = -9;
  const nome = typeof an === 'string' ? '' : an.find((q) => Math.abs(q[0] - im) < 0.01)?.[1] || '', so = /^cotovelo/.test(nome) ? /^fore/ : /^joelh/.test(nome) ? /^shin/ : /^(ombrada|cabecada)/.test(nome) ? /^head/ : /^Chute/.test(an) ? /^foot/ : /^(chute|bicuda|sola|pisao|rasteira|machado|voadora|lado)/.test(nome) ? /^foot/ : nome ? /^(hand|head)/ : /^hand/; // cotovelada, joelhada e cabeçada não esticam o braço nem a perna
  for (const n in b) { const p = b[n], pe = /^(foot|shin)/.test(n); if (!so.test(n)) continue; const v = p.distanceTo(a[n]), s = p.z + v * 0.35 + (pe ? 0.25 : 0) - (n === 'head' ? 0.12 : 0) + (/^(fore|shin)/.test(n) ? -0.05 : 0); if (s > nota) { nota = s; m = n; } }
  const y = b[m].y, dx = b[m].x - a[m].x, r = { membro: m, y, zona: /^cabecada/.test(nome) || /^Jab/.test(an) || (y > 1.28 && !/^(joelh|ombrada)/.test(nome)) ? 'cabeca' : y > 0.62 || m[0] !== 'f' || m.startsWith('fore') ? 'corpo' : 'perna', lado: Math.abs(dx) > 0.05 ? Math.sign(dx) : /R$/.test(m) ? 1 : -1, varre: Math.abs(dx) > 0.28, reto: /^(hand|foot)/.test(m) && reto(m) > 0 };
  vistos.set(anim, r); return r;
}

/* ---------- esqueleto de controle (altura 1.8) ---------- */
function criarEsqueleto(porte) {
  const j = {}, larg = 0.19 * (0.55 + porte * 0.45);
  const no = (n, pai, x, y, z) => { const o = new THREE.Object3D(); o.name = n; o.position.set(x, y, z); if (pai) j[pai].add(o); j[n] = o; };
  no('hips', null, 0, 0.96, 0);
  no('spine', 'hips', 0, 0.1, 0);
  no('head', 'spine', 0, 0.5, 0.01);
  no('armL', 'spine', larg, 0.41, 0); no('foreL', 'armL', 0, -0.29, 0); no('handL', 'foreL', 0, -0.28, 0);
  no('armR', 'spine', -larg, 0.41, 0); no('foreR', 'armR', 0, -0.29, 0); no('handR', 'foreR', 0, -0.28, 0);
  no('legL', 'hips', 0.095 * porte, -0.03, 0); no('shinL', 'legL', 0, -0.42, 0); no('footL', 'shinL', 0, -0.43, 0);
  no('legR', 'hips', -0.095 * porte, -0.03, 0); no('shinR', 'legR', 0, -0.42, 0); no('footR', 'shinR', 0, -0.43, 0);
  return j;
}

/* ---------- boneco montado por código ---------- */
function vestir(j, v) {
  const mat = real({ vertexColors: true });
  const pecas = {};
  const add = (junta, geo, cor, pos = [0, 0, 0], rot = [0, 0, 0], esc = [1, 1, 1]) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(new THREE.Matrix4().compose(V(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot.map((a) => a * G))), V(...esc)));
    const c = new THREE.Color(cor), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    g.deleteAttribute('uv');
    (pecas[junta] ||= []).push(g);
  };
  const bola = (r, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b);
  const tubo = (r1, r2, h) => new THREE.CylinderGeometry(r1, r2, h, 14, 1);
  const p = v.porte, m = 0.6 + p * 0.4;
  // quadril, cintura e tronco
  add('hips', bola(0.155), v.calca, [0, 0, 0], [0, 0, 0], [p, 0.8, 0.82 * p]);
  add('hips', tubo(0.142, 0.15, 0.07), v.detalhe, [0, 0.085, 0], [0, 0, 0], [p, 1, 0.8 * p]);
  add('spine', tubo(0.19, 0.135, 0.34), v.camisa, [0, 0.18, 0], [0, 0, 0], [p, 1, 0.66 * p]);
  add('spine', bola(0.19), v.camisa, [0, 0.35, 0], [0, 0, 0], [p, 0.55, 0.68 * p]);
  for (const s of [1, -1]) add('spine', bola(0.1), v.camisa, [s * 0.082 * p, 0.31, 0.068 * p], [0, 0, 0], [p, 0.78, 0.62]);
  add('spine', new THREE.BoxGeometry(0.03, 0.31, 0.02), v.detalhe, [0, 0.19, 0.118 * p], [-9, 0, 0]);
  add('spine', new THREE.TorusGeometry(0.088, 0.03, 8, 18), v.detalhe, [0, 0.445, 0], [80, 0, 0]);
  add('spine', tubo(0.056, 0.066, 0.12), v.pele, [0, 0.47, 0], [0, 0, 0], [m, 1, m]);
  // braços e pernas
  for (const [L, s] of [['L', 1], ['R', -1]]) {
    add('arm' + L, bola(0.088), v.camisa, [0, 0, 0], [0, 0, 0], [p, 1, p]);
    add('arm' + L, tubo(0.08, 0.066, 0.17), v.camisa, [0, -0.075, 0], [0, 0, 0], [p, 1, p]);
    add('arm' + L, tubo(0.056, 0.048, 0.18), v.pele, [0, -0.2, 0], [0, 0, 0], [p, 1, p]);
    add('fore' + L, bola(0.05), v.pele, [0, 0, 0], [0, 0, 0], [p, 1, p]);
    add('fore' + L, tubo(0.054, 0.042, 0.24), v.pele, [0, -0.12, 0], [0, 0, 0], [p, 1, p]);
    add('fore' + L, tubo(0.056, 0.054, 0.09), v.detalhe, [0, -0.215, 0], [0, 0, 0], [p, 1, p]);
    add('fore' + L, bola(0.062), v.pele, [0, -0.3, 0.005], [0, 0, 0], [0.86 * m, 1, m]);
    add('fore' + L, bola(0.026), v.pele, [-s * 0.045, -0.285, 0.03], [0, 0, 0], [1, 1.4, 1]);
    add('leg' + L, bola(0.104), v.calca, [0, 0, 0], [0, 0, 0], [p, 1, p]);
    add('leg' + L, tubo(0.104, 0.074, 0.42), v.calca, [0, -0.21, 0], [0, 0, 0], [p, 1, p]);
    add('shin' + L, bola(0.076), v.calca, [0, 0, 0], [0, 0, 0], [p, 1, p]);
    add('shin' + L, tubo(0.082, 0.092, 0.3), v.calca, [0, -0.15, 0], [0, 0, 0], [p, 1, p]);
    add('shin' + L, tubo(0.062, 0.058, 0.16), v.sapato, [0, -0.345, 0], [0, 0, 0], [p, 1, p]);
    add('foot' + L, bola(0.07), v.sapato, [0, -0.025, 0.05], [0, 0, 0], [0.86 * m, 0.72, 1.85]);
    add('foot' + L, new THREE.BoxGeometry(0.11, 0.028, 0.25), v.detalhe, [0, -0.066, 0.05], [0, 0, 0], [m, 1, 1]);
  }
  // cabeça e rosto
  add('head', bola(0.118, 20, 16), v.pele, [0, 0.13, 0], [0, 0, 0], [0.92, 1.08, 1]);
  add('head', bola(0.078), v.pele, [0, 0.062, 0.03], [0, 0, 0], [0.92, 0.75, 1]);
  add('head', new THREE.ConeGeometry(0.014, 0.04, 6), v.pele, [0, 0.108, 0.12], [35, 0, 0]);
  add('head', new THREE.BoxGeometry(0.042, 0.007, 0.01), '#6b2f2a', [0.004, 0.062, 0.106]);
  for (const s of [1, -1]) {
    add('head', bola(0.026, 10, 8), '#ffffff', [s * 0.042, 0.135, 0.099], [0, s * 18, s * 8], [1.15, 0.72, 0.45]);
    add('head', bola(0.013, 8, 6), v.detalhe === '#ffffff' ? '#223' : '#1b1b26', [s * 0.038, 0.134, 0.11], [0, 0, 0], [0.9, 1.25, 0.5]);
    add('head', new THREE.BoxGeometry(0.05, 0.012, 0.016), v.cabelo === '#f4f0e6' ? '#8b8474' : v.cabelo, [s * 0.044, 0.166, 0.106], [0, s * 16, s * 16]);
    add('head', bola(0.026, 8, 6), v.pele, [s * 0.11, 0.115, 0], [0, 0, 0], [0.5, 1.2, 0.9]);
  }
  if (v.barba) { add('head', bola(0.085), v.cabelo, [0, 0.03, 0.035], [0, 0, 0], [1.02, 0.72, 0.98]); add('head', new THREE.BoxGeometry(0.075, 0.014, 0.02), v.cabelo, [0, 0.081, 0.108]); }
  const cone = (r, h, x, y, z, rx, rz) => add('head', new THREE.ConeGeometry(r, h, 7).translate(0, h / 2, 0), v.cabelo, [x, y, z], [rx, 0, rz]);
  if (v.penteado !== 'moicano') add('head', new THREE.SphereGeometry(0.129, 18, 10, 0, 6.2832, 0, 1.5), v.cabelo, [0, 0.142, -0.014], [-20, 0, 0], [0.95, 1.05, 1.02]);
  if (v.penteado === 'espetado') {
    [[0.05, 0.2, 0, 0.23, 0.03, 10, 6], [0.05, 0.2, 0.05, 0.22, 0, -8, -30], [0.05, 0.2, -0.05, 0.22, 0, -8, 30], [0.05, 0.22, 0.02, 0.21, -0.05, -45, -10], [0.05, 0.2, -0.05, 0.18, -0.06, -60, 28], [0.05, 0.2, 0.06, 0.17, -0.06, -60, -30], [0.045, 0.17, 0, 0.12, -0.09, -95, 0], [0.04, 0.17, 0.085, 0.17, 0, -20, -68], [0.04, 0.17, -0.085, 0.17, 0, -20, 68],
      [0.03, 0.11, 0.045, 0.235, 0.08, 125, -14], [0.03, 0.12, -0.01, 0.24, 0.085, 120, 12], [0.028, 0.1, -0.06, 0.23, 0.07, 128, 24]].forEach((a) => cone(...a));
  } else if (v.penteado === 'moicano') {
    for (let i = 0; i < 7; i++) { const a = (-35 + i * 26) * G; cone(0.036, 0.17 - Math.abs(i - 2) * 0.014, 0, 0.14 + Math.cos(a) * 0.108, -Math.sin(a) * 0.1, -a / G - 8, 0); }
  } else if (v.penteado === 'longo') {
    add('head', new THREE.TorusGeometry(0.036, 0.017, 6, 12), v.detalhe, [0, 0.215, -0.115], [-35, 0, 0]);
    add('head', bola(0.062), v.cabelo, [0, 0.21, -0.15], [0, 0, 0], [0.9, 1, 1]);
    cone(0.062, 0.5, 0, 0.225, -0.17, -168, 0); cone(0.045, 0.4, 0.035, 0.2, -0.16, -160, -8);
    [[0.034, 0.14, 0.05, 0.24, 0.075, 140, -22], [0.034, 0.13, -0.01, 0.245, 0.085, 132, 10], [0.03, 0.2, 0.096, 0.2, 0.05, 172, -6], [0.03, 0.2, -0.096, 0.2, 0.05, 172, 6]].forEach((a) => cone(...a));
  } else {
    [[0.05, 0.08, 0, 0.235, 0.05, 40, 0], [0.05, 0.07, 0.05, 0.23, 0.03, 30, -30], [0.05, 0.07, -0.05, 0.23, 0.03, 30, 30]].forEach((a) => cone(...a));
  }
  for (const n in pecas) {
    const g = mergeGeometries(pecas[n]);
    const corpo = new THREE.Mesh(g, mat); corpo.castShadow = true;
    j[n].add(corpo);
  }
}

/* ---------- adaptação de .glb ---------- */
// Aceita os nomes de ossos mais comuns: Mixamo, Meshy, Tripo, Unreal, VRM, Rigify.
function reconhecerOsso(nome) {
  const cru = nome.replace(/^.*[:|]/, '').replace(/^mixamorig\d*/i, '').replace(/^(def|org|bip\d*|j_bip|cc_base|armature)[_\s.-]+/i, '');
  if (/twist|roll|end$|ik|pole|finger|thumb|index|middle|ring|pinky|toe|eye|jaw|share/i.test(cru)) return null;
  let lado = '', s = cru;
  if (/left/i.test(s)) lado = 'L'; else if (/right/i.test(s)) lado = 'R';
  else { const m = s.match(/(?:^|[_\s.-])([lr])(?=$|[_\s.-]|\d)/i); if (m) lado = m[1].toUpperCase(); }
  s = s.replace(/left|right/ig, '').replace(/(^|[_\s.-])[lrc](?=$|[_\s.-]|\d)/ig, '$1').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!lado) {
    if (/^(hips?|pelvis|root?hips)$/.test(s)) return 'hips';
    if (/^(spine|waist|abdomen|chest|upperchest|torso)\d*$/.test(s)) return 'spine';
    if (/^head$/.test(s)) return 'head';
    return null;
  }
  if (/^(forearm|lowerarm|elbow)\d*$/.test(s)) return 'fore' + lado;
  if (/^(upperarm|arm)\d*$/.test(s)) return 'arm' + lado;
  if (/^(hand|wrist)$/.test(s)) return 'hand' + lado;
  if (/^(upleg|upperleg|thigh)\d*$/.test(s)) return 'leg' + lado;
  if (/^(leg|lowerleg|calf|shin|knee)\d*$/.test(s)) return 'shin' + lado;
  if (/^(foot|ankle)$/.test(s)) return 'foot' + lado;
  return null;
}
const FILHO = { armL: 'foreL', foreL: 'handL', armR: 'foreR', foreR: 'handR', legL: 'shinL', shinL: 'footL', legR: 'shinR', shinR: 'footR' };

async function carregarGLB(url, giro, clarear = 1, olhos = null) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const cena = gltf.scene, base = new THREE.Group();
  base.add(cena); cena.rotation.y += (giro || 0) * G;
  base.updateMatrixWorld(true);
  const caixa = new THREE.Box3();
  cena.traverse((o) => { if (o.isMesh) { if (o.isSkinnedMesh) { o.computeBoundingBox(); caixa.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld)); } else caixa.expandByObject(o); } });
  const alt = caixa.max.y - caixa.min.y;
  if (!(alt > 0)) throw new Error('modelo vazio');
  const esc = 1.8 / alt, c = caixa.getCenter(V());
  cena.position.sub(V(c.x, caixa.min.y, c.z));
  base.scale.setScalar(esc);
  const malhas = [];
  cena.traverse((o) => { if (o.isMesh) malhas.push(o); });
  for (const o of malhas) {
    const conv = (m) => { // com os mapas do ferramentas/detalhe.py, material completo; sem eles, só a cor
      const det = m.userData.detalhe, op = { map: m.map || null, color: (m.color || new THREE.Color('#fff')).clone().multiplyScalar(clarear), vertexColors: m.vertexColors, transparent: m.name === 'boca', alphaTest: m.name === 'boca' ? 0 : m.alphaTest || (m.transparent && m.map ? 0.4 : 0), side: m.side, emissive: m.emissive || '#000', emissiveMap: m.emissiveMap || null };
      for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = 4; if (m.name === 'boca') return real({ ...op, roughness: 0.5 }, 'pele');
      return det ? real(op, { relevo: m.normalMap, tipo: m.roughnessMap, detalhe: det }) : real({ ...op, normalMap: m.normalMap || null, normalScale: m.normalScale, roughnessMap: m.roughnessMap || null, metalnessMap: m.metalnessMap || null, metalness: m.metalnessMap ? m.metalness : 0 });
    };
    o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
    o.castShadow = true; o.frustumCulled = false;
    if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
  }
  // ossos e pose original
  const achados = {}, todos = [];
  cena.traverse((o) => { if (!o.isMesh) todos.push(o); });
  for (const o of todos) { const n = reconhecerOsso(o.name); if (n && !achados[n]) achados[n] = o; }
  const precisa = ['hips', 'armL', 'armR', 'legL', 'legR'];
  const temEsqueleto = precisa.every((n) => achados[n]);
  base.updateMatrixWorld(true);
  let rig = null;
  if (temEsqueleto) {
    const pos = (o) => o.getWorldPosition(V()), porOsso = new Map(), alinha = {};
    for (const n in achados) {
      if (!JUNTAS.includes(n)) continue;
      const q = new THREE.Quaternion(), f = FILHO[n], o = achados[n];
      if (f) {
        const alvo = achados[f] || o.children.find((x) => x.isBone);
        if (alvo) q.setFromUnitVectors(pos(alvo).sub(pos(o)).normalize(), V(0, -1, 0));
      }
      alinha[n] = q; porOsso.set(o, n);
    }
    // ossos do meio do caminho: o resto da coluna, o pescoço, as clavículas e a ponta dos pés acompanham o movimento
    const extra = (o, n) => { if (o && o !== cena && !porOsso.has(o)) { porOsso.set(o, n); alinha[n] = new THREE.Quaternion(); } }, sobe = (o, ate) => { const L = []; while (o && o !== ate && o !== cena) { L.unshift(o); o = o.parent; } return o === ate ? L : []; };
    if (achados.spine && achados.head) {
      const L = sobe(achados.head.parent, achados.spine), tronco = [achados.spine, ...L.filter((o) => !/neck/i.test(o.name))], N = tronco.length;
      if (N > 1) { alinha.coluna = new THREE.Quaternion(); tronco.forEach((o, i) => { const n = 'coluna' + (i + 1) / N; porOsso.set(o, n); alinha[n] = new THREE.Quaternion(); }); } L.filter((o) => /neck/i.test(o.name)).forEach((o) => extra(o, 'pescoco'));
      for (const s of 'LR') { const o = achados['arm' + s].parent; if (!tronco.includes(o) && tronco.includes(o.parent)) extra(o, 'ombro' + s); }
    }
    for (const s of 'LR') extra(achados['foot' + s]?.children.find((o) => /toe|ball/i.test(o.name) && !/end/i.test(o.name)), 'dedos' + s);
    // percorre do pai para o filho guardando a rotação original de cada nó
    const lista = [];
    cena.traverse((o) => { if (!o.isMesh || o.children.length) lista.push({ o, junta: porOsso.get(o), mundo: o.getWorldQuaternion(new THREE.Quaternion()), atual: new THREE.Quaternion() }); });
    const idx = new Map(lista.map((x) => [x.o, x]));
    for (const x of lista) { x.pai = idx.get(x.o.parent); x.fixo = x.junta ? alinha[x.junta].clone().multiply(x.mundo) : null; }
    const h = achados.hips;
    rig = { lista, hips: h, hipsPos: base.worldToLocal(pos(h)), paiInv: new THREE.Matrix4().copy(h.parent.matrixWorld).invert().multiply(base.matrixWorld) };
  }
  // pupilas medidas no modelo, guardadas em relação ao osso da cabeça
  const pup = olhos && achados.head ? olhos.map((p) => achados.head.worldToLocal(cena.localToWorld(V(p[0] * alt, caixa.min.y + p[1] * alt, p[2] * alt)))) : null;
  return { base, rig, temEsqueleto, ossos: achados, olhos: pup };
}

/* ---------- corpo completo ---------- */
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qx = new THREE.Quaternion(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _v = V(), _e = new THREE.Euler();

export class Corpo {
  constructor(cfg) {
    this.cfg = cfg;
    this.raiz = new THREE.Group();
    this.j = criarEsqueleto(cfg.visual?.porte ?? 1); this.ombro = { L: this.j.armL.position.clone(), R: this.j.armR.position.clone() };
    this.miolo = new THREE.Group(); this.miolo.add(this.j.hips);
    this.miolo.scale.setScalar(cfg.altura / 1.8);
    this.raiz.add(this.miolo);
    this.nome = 'parado'; this.fase = 0; this.yPe = 0; this.glb = null; this.aviso = '';
    this.q = {}; this.w = {}; this.de = {}; this.dw = {}; for (const n of JUNTAS) { this.q[n] = new THREE.Quaternion(); this.w[n] = V(); this.de[n] = V(); this.dw[n] = V(); } // giro e velocidade de cada junta; de e dw = sobra da pose anterior
    this.baque = new Baque(); this.pes = new Pes(); this.clav = { L: new THREE.Quaternion(), R: new THREE.Quaternion() };
  }
  async montar() {
    await this.#acessorios();
    if (this.cfg.capa) this.capa = new Capa(this, this.cfg.capa, real({ color: this.cfg.capa.cor, side: THREE.DoubleSide, roughness: 0.82 }));
    if (this.cfg.modelo) {
      try {
        this.glb = await carregarGLB(this.cfg.modelo, this.cfg.giro, this.cfg.clarear, this.cfg.olhos);
        this.miolo.add(this.glb.base); if (this.cfg.sombra) this.raiz.traverse((o) => { if (o.isMesh) for (const m of [o.material].flat()) if (m.isMeshStandardMaterial && !m.userData.sombra) { m.userData.sombra = true; ensombrar(m, this.cfg.sombra); } });
        if (!this.glb.temEsqueleto) this.aviso = 'O modelo entrou sem esqueleto: ele se mexe inteiro, como uma estátua. Exporte com rig (auto-rig) para ter golpes animados.';
        return this;
      } catch (e) { console.error('Falha ao abrir o modelo', this.cfg.modelo, e); this.aviso = 'Não consegui abrir o modelo de ' + this.cfg.nome + '. Usei o boneco padrão.'; }
    }
    vestir(this.j, this.cfg.visual);
    return this;
  }
  // peças soltas (espada, óculos); espada.js usa este arquivo, por isso é carregado aqui
  async #acessorios() {
    if (!this.cfg.espada && !this.cfg.oculos) return; const m = await import('./espada.js');
    if (this.cfg.espada) this.espada = new m.Espada(this, this.cfg.espada); if (this.cfg.oculos) m.oculos(this, this.cfg.oculos);
  }
  /** grupo que acompanha um osso: posição do osso do modelo e rotação da junta de controle */
  ancora(junta) { const A = this.ancoras ||= {}; if (!A[junta]) { A[junta] = new THREE.Group(); this.miolo.add(A[junta]); } return A[junta]; }
  #moverAncoras() {
    this.miolo.updateWorldMatrix(true, false); this.glb?.base.updateMatrixWorld(true); const inv = this.miolo.getWorldQuaternion(new THREE.Quaternion()).invert();
    for (const n in this.ancoras) { const g = this.ancoras[n]; this.miolo.worldToLocal((this.glb?.ossos[n] || this.j[n]).getWorldPosition(g.position)); this.j[n].getWorldQuaternion(g.quaternion).premultiply(inv); }
  }
  // rotação de uma junta numa pose parada, num clipe { clipe, t, laco } ou numa sequência { quadros: [[tempo, pose], ...], t }
  #alvo(pose, i, n, q, t = pose.t) {
    const nc = pose.clipe?.replace(/_m$/, '');
    if (nc && CLIPES[nc]) {
      const m = nc !== pose.clipe; if (m) i = TROCA[i]; const c = CLIPES[nc], tc = /_Loop$/.test(pose.clipe) ? ((t % c.dur) + c.dur) % c.dur : Math.min(c.dur, Math.max(0, t)), f = tc / c.dur * (c.n - 1), a = Math.min(c.n - 1, Math.floor(f)), b = Math.min(c.n - 1, a + 1);
      this.yClipe = c.y[a] + (c.y[b] - c.y[a]) * (f - a); q.fromArray(c.q, (a * 13 + i) * 4).slerp(_q3.fromArray(c.q, (b * 13 + i) * 4), f - a); if (m) { q.y = -q.y; q.z = -q.z; } return q;
    }
    if (pose.quadros) {
      const k = pose.quadros; let a = 0; while (a < k.length - 2 && t >= k[a + 1][0]) a++; const [t0, p0] = k[a], [t1, p1] = k[a + 1], u = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
      this.#alvo(p0, i, n, q); return q.slerp(this.#alvo(p1, i, n, new THREE.Quaternion()), pose.golpe ? u : u * u * (3 - 2 * u));
    }
    const a = (P[pose] || P.parado)[n]; return q.setFromEuler(_e.set(a[0] * G, a[1] * G, a[2] * G));
  }
  /** pose: nome em P, clipe ou sequência; rapidez: quanto maior, mais seco; extra: ajustes somados em graus */
  animar(pose, dt, rapidez = 14, noChao = true, extra = null) {
    const solto = typeof pose === 'string', chave = solto ? pose : pose.clipe || pose.quadros.map((x) => x[1].clipe || x[1]).join();
    const nova = chave !== this.chave || pose.golpe?.novo, g = pose.golpe, yMix = 4 / Math.min(0.24, Math.max(0.045, 2.4 / rapidez)); this.chave = this.nome = chave; this.fase += dt; this.yClipe = null; this.baque.atualizar(dt);
    JUNTAS.forEach((n, i) => {
      const x = extra?.[n]; this.#alvo(pose, i, n, _q, g ? tempoJunta(n, g) : pose.t);
      if (g) { const s = exagero(n, g); if (s) { diferenca(this.#alvo(pose, i, n, _q2, g.iw), this.#alvo(pose, i, n, _qx, g.im), _v).multiplyScalar(s).clampLength(0, 0.28); _q.premultiply(paraGiro(_v, _q2)); } }
      if (x) { if (solto) { const a = (P[pose] || P.parado)[n]; _q.setFromEuler(_e.set((a[0] + x[0]) * G, (a[1] + x[1]) * G, (a[2] + x[2]) * G)); } else _q.premultiply(_q2.setFromEuler(_e.set(x[0] * G, x[1] * G, x[2] * G))); }
      const q = this.q[n], w = this.w[n];
      if (solto) { if (!rapidez) w.set(0, 0, 0); else mola(q, w, _q, 2 * rapidez * PESO[n], dt); this.de[n].set(0, 0, 0); this.dw[n].set(0, 0, 0); }
      else { // o embalo da pose anterior continua e vai sumindo, em vez de um corte
        const de = this.de[n], dw = this.dw[n]; if (nova) { diferenca(_q, q, de); dw.copy(w).clampLength(0, 14); } assenta(de, dw, yMix, dt); _q.premultiply(paraGiro(de, _q2)); if (dt > 0) diferenca(q, _q, w).divideScalar(dt).clampLength(0, 40); q.copy(_q);
      }
      this.j[n].quaternion.copy(q); this.baque.aplicar(n, this.j[n].quaternion);
    });
    const soco = g ? alcanca(g) : 0; curvarColuna(this.j.spine.quaternion, this.j.spine.position);
    for (const s of 'LR') { const o = this.j['arm' + s], c = clavicula(s, o.quaternion, g?.membro === 'hand' + s ? soco : 0, this.clav[s]), b = this.ombro[s]; o.position.copy(b).sub(_v.set(b.x - Math.sign(b.x) * 0.04, 0, 0)).add(_v.applyQuaternion(c)); }
    this.j.hips.position.set(0, 0.96, 0);
    this.miolo.updateMatrixWorld(true);
    // encosta no chão o ponto mais baixo do corpo
    let alvoY = 0;
    if (noChao) {
      const y0 = this.raiz.position.y, s = this.cfg.altura / 1.8; let min = 9;
      for (const [n, r] of [['footL', 0.08], ['footR', 0.08], ['hips', 0.14], ['head', 0.03], ['shinL', 0.08], ['shinR', 0.08]]) min = Math.min(min, (this.j[n].getWorldPosition(_v).y - y0) / s - r);
      for (const L of 'LR') min = Math.min(min, (this.j['foot' + L].localToWorld(_v.set(0, -0.07, 0.1)).y - y0) / s - 0.01); // a ponta do pé também não fura o chão
      alvoY = this.yClipe === null ? -min : Math.max(this.yClipe, -min); // no clipe, os dois pés podem sair do chão
    }
    this.yPe += (alvoY - this.yPe) * (1 - Math.exp(-dt * (this.yClipe === null ? 25 : 45)));
    this.j.hips.position.y = 0.96 + this.yPe;
    this.j.hips.updateMatrixWorld(true);
    this.pes.atualizar(this, dt, noChao, /(Jog|Sprint)_/.test(chave), g ? pesoGolpe(g) : null);
    // no impacto, o punho ou o pé vai até o corpo do rival em vez de parar no ar
    if (g?.mira && soco > 0.01) { const L = g.membro.slice(-1), pe = g.membro[0] === 'f', A = pe ? ['leg', 'shin', 'foot'] : ['arm', 'fore', 'hand'], p = this.j[g.membro].getWorldPosition(V()), d = V().subVectors(g.mira, p).clampLength(0, 0.42).multiplyScalar(soco); dobrar(this.j[A[0] + L], this.j[A[1] + L], this.j[A[2] + L], p.add(d), false); }
    if (this.glb) this.#copiarParaGLB();
    this.capa?.atualizar(dt);
    if (this.ancoras) { this.#moverAncoras(); this.espada?.atualizar(dt); this.miolo.updateMatrixWorld(true); }
  }
  /** giro, no mundo, de um osso que só existe no modelo: parte da coluna, pescoço, clavícula ou dedos do pé */
  #osso(n, q) {
    const j = this.j, m = (o, x) => j[o].getWorldQuaternion(x);
    if (n.startsWith('coluna')) return q.slerpQuaternions(m('hips', _qa), m('spine', _qb), +n.slice(6)); if (n === 'pescoco') return q.slerpQuaternions(m('spine', _qa), m('head', _qb), 0.5);
    const L = n.slice(-1); if (n.startsWith('ombro')) return m('spine', q).multiply(this.clav[L]);
    m('foot' + L, q); const f = _v.set(0, 0, 1).applyQuaternion(q).y, alt = (j['foot' + L].localToWorld(_v.set(0, -0.07, 0.1)).y - this.raiz.position.y) / (this.cfg.altura / 1.8), toca = Math.min(1, Math.max(0, 1 - (alt - 0.03) / 0.09)); // com o calcanhar no ar, os dedos continuam no chão
    return f < 0 ? q.multiply(_qa.setFromEuler(_e.set(-Math.min(0.95, Math.asin(Math.min(1, -f))) * toca, 0, 0))) : q;
  }
  #copiarParaGLB() {
    const { rig, base } = this.glb, raizInv = this.miolo.getWorldQuaternion(new THREE.Quaternion()).invert();
    if (!rig) {
      base.position.set(0, this.yPe * 0.3, 0);
      base.quaternion.copy(this.j.hips.quaternion);
      if (/arremessado|caido|dash/.test(this.nome)) base.position.y = 0.5;
      return;
    }
    for (const x of rig.lista) {
      const pai = x.pai ? x.pai.atual : _q2.identity();
      if (x.fixo) {
        _q.copy(raizInv).multiply(this.j[x.junta] ? this.j[x.junta].getWorldQuaternion(new THREE.Quaternion()) : this.#osso(x.junta, new THREE.Quaternion())).multiply(x.fixo);
        x.o.quaternion.copy(pai).invert().multiply(_q);
        x.atual.copy(_q);
      } else x.atual.copy(pai).multiply(x.o.quaternion);
    }
    _v.copy(rig.hipsPos); _v.y += this.yPe / base.scale.y;
    rig.hips.position.copy(_v.applyMatrix4(rig.paiInv));
  }
  // ponto do rosto: lado -1/1 = olhos, 0 = boca
  rosto(lado, alvo) { const g = this.glb; if (lado && g?.olhos) return g.ossos.head.localToWorld(alvo.copy(g.olhos[lado > 0 ? 1 : 0])); return this.j.head.localToWorld(alvo.set(lado * 0.033, lado ? 0.098 : 0.045, lado ? 0.1 : 0.12)); }
  mao(lado, alvo) { return this.j['hand' + lado].getWorldPosition(alvo); }
  descartar() {
    this.raiz.removeFromParent();
    this.raiz.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); for (const m of [].concat(o.material)) { m.map?.dispose(); m.userData.soltar?.forEach((t) => t.dispose()); m.dispose(); } } });
  }
}
