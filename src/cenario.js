// Materiais realistas do cenário: texturas de foto (texturas/) aplicadas sem costura em pedras, chão, mar, marcas e destroços.
import * as THREE from 'three';
export const tempo = { value: 0 }; // relógio do vento e das ondas
const carregador = new THREE.TextureLoader(), guardadas = {};
export function textura(nome, cor = true) {
  if (guardadas[nome]) return guardadas[nome];
  const t = guardadas[nome] = carregador.load(new URL(`../texturas/${nome}.webp`, import.meta.url).href, undefined, undefined, () => console.warn('Sem a textura', nome));
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (cor) t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** manda as texturas para a placa de vídeo já no carregamento, para não engasgar na primeira explosão */
export const aquecer = (render) => { for (const n in guardadas) { const t = guardadas[n]; if (t.image) render.initTexture(t); } };
export const RUIDO2 = `float hh(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
  float rn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
  uniform sampler2D tR; float rf(vec2 p){return texture2D(tR,p*.03125).r;}\n`;
// o ruído grande é gravado uma vez numa textura que se repete a cada 32 unidades: calcular por pixel custava caro
let ruidoT; function texRuido() {
  if (ruidoT) return ruidoT; const T = 256, D = new Uint8Array(T * T * 4), h = (x, y, n, s) => { const v = Math.sin((x % n) * 127.1 + (y % n) * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
  const r = (x, y, n, s) => { const X = x * n, Y = y * n, i = Math.floor(X), j = Math.floor(Y); let u = X - i, v = Y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (h(i, j, n, s) * (1 - u) + h(i + 1, j, n, s) * u) * (1 - v) + (h(i, j + 1, n, s) * (1 - u) + h(i + 1, j + 1, n, s) * u) * v; };
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const u = x / T, v = y / T, k = (y * T + x) * 4; D[k] = D[k + 1] = D[k + 2] = 255 * (r(u, v, 32, 1) * 0.55 + r(u, v, 64, 2) * 0.3 + r(u, v, 128, 3) * 0.15); D[k + 3] = 255; }
  ruidoT = new THREE.DataTexture(D, T, T); ruidoT.wrapS = ruidoT.wrapT = THREE.RepeatWrapping; ruidoT.magFilter = THREE.LinearFilter; ruidoT.minFilter = THREE.LinearMipmapLinearFilter; ruidoT.generateMipmaps = true; ruidoT.needsUpdate = true; return ruidoT;
}
const V_PARS = 'varying vec3 vTP; varying vec3 vTN; varying mat3 vTM;\n';
const V_POS = `
  #ifdef USE_INSTANCING
    mat3 mI = mat3(instanceMatrix); vTP = position * vec3(length(mI[0]), length(mI[1]), length(mI[2])) + float(gl_InstanceID) * .37; vTM = normalMatrix * mI;
  #else
    vTP = (modelMatrix * vec4(position, 1.)).xyz; vTM = normalMatrix;
  #endif
  vTN = normal;`;
function lambert(op, uniforms, chave, { pars = '', vpars = '', pos = '', cor, normal = '' }) {
  const m = new THREE.MeshLambertMaterial(op);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = V_PARS + vpars + 'uniform float tempo;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + V_POS + pos);
    s.fragmentShader = V_PARS + (pars.includes('tempo;') ? '' : 'uniform float tempo;\n') + pars + RUIDO2 + s.fragmentShader.replace('#include <map_fragment>', cor).replace('#include <normal_fragment_maps>', normal);
  };
  uniforms.tempo = tempo; uniforms.tR = { value: texRuido() }; m.customProgramCacheKey = () => chave; return m;
}
// a textura entra pelos três lados e se mistura onde eles se encontram
const TRI = `uniform sampler2D tA, tAn, tG; uniform float esc, topo; uniform vec3 tinta;
  vec3 pesos(vec3 n){ vec3 w = pow(abs(n), vec3(5.)); return w / (w.x + w.y + w.z); }
  vec4 tri(sampler2D m, vec3 p, vec3 w){ return texture2D(m, p.zy) * w.x + texture2D(m, p.xz) * w.y + texture2D(m, p.xy) * w.z; }
  vec3 triN(sampler2D m, vec3 p, vec3 w, vec3 N){ vec3 x = texture2D(m, p.zy).xyz*2.-1., y = texture2D(m, p.xz).xyz*2.-1., z = texture2D(m, p.xy).xyz*2.-1.;
    x = vec3(x.xy*1.3 + N.zy, abs(x.z) * N.x); y = vec3(y.xy*1.3 + N.xz, abs(y.z) * N.y); z = vec3(z.xy*1.3 + N.xy, abs(z.z) * N.z); return normalize(x.zyx * w.x + y.xzy * w.y + z.xyz * w.z); }\n`;
/** pedra: paredão com grama em cima (topo = 1) ou rocha solta */
export function pedra({ mapa = 'paredao', escala = 0.16, topo = 0, tinta = '#ffffff', simples = false } = {}) { // simples: para o que está longe, sem relevo fino
  return lambert({}, { tA: { value: textura(mapa) }, tAn: { value: textura(mapa + '_n', false) }, tG: { value: textura('grama') }, esc: { value: escala }, topo: { value: topo }, tinta: { value: new THREE.Color(tinta) } }, simples ? 'pedraS' : 'pedra', {
    pars: TRI,
    cor: `vec3 tN = normalize(vTN), tP = vTP * esc, tW = pesos(tN); vec3 cA = tri(tA, tP, tW).rgb;
      ${simples ? 'cA *= (' : 'vec3 cB = tri(tA, tP * .31 + .37, tW).rgb; cA = mix(cA, cB, .35) * ('}.72 + .6 * rf(vec2(vTP.x + vTP.z, vTP.y * 1.7) * .22)) * tinta; // some com a repetição
      float gr = topo * smoothstep(.55, .8, tN.y + (rf(vTP.xz * .9) - .5) * .5); vec3 cG = texture2D(tG, vTP.xz * .17).rgb * vec3(1.25, 1.45, 1.1); cA = mix(cA, cG, gr);
      diffuseColor.rgb *= cA * 1.45;`,
    normal: simples ? '' : 'normal = normalize(vTM * triN(tAn, tP, tW, tN)); if (gl_FrontFacing == false) normal = -normal;',
  });
}
/** onde o chão tem terra (alto) ou grama (baixo); a mesma conta existe no shader */
export const onda = (x, z) => Math.sin(x * 0.07 + 1) * Math.cos(z * 0.06) + Math.sin(x * 0.17 + z * 0.13) * 0.5 + Math.sin(z * 0.31 - x * 0.05) * 0.25;
export function chao() {
  return lambert({}, { tG: { value: textura('grama') }, tGn: { value: textura('grama_n', false) }, tT: { value: textura('terra') }, tTn: { value: textura('terra_n', false) } }, 'chao', {
    pars: 'uniform sampler2D tG, tGn, tT, tTn;\n',
    cor: `vec2 q = vTP.xz; float rr = length(q), nz = rf(q * .33), gd = rf(q * .06 + 9.);
      float od = sin(q.x*.07+1.)*cos(q.y*.06)+sin(q.x*.17+q.y*.13)*.5+sin(q.y*.31-q.x*.05)*.25;
      vec3 g1 = texture2D(tG, q * .19).rgb, g2 = texture2D(tG, q.yx * .051 + .3).rgb, t1 = texture2D(tT, q * .21).rgb, t2 = texture2D(tT, q.yx * .057 + .6).rgb;
      float praia = smoothstep(93., 100., rr + (nz - .5) * 9.), mt = max(smoothstep(.5, .78, od + (nz - .5) * 1.1 + (dot(g1, vec3(.33)) - .25) * -.7), praia);
      vec3 cg = mix(g1, g2, .42) * mix(vec3(1.15, 1.5, 1.0), vec3(1.5, 1.6, 1.15), gd) * 1.25, ct = mix(t1, t2, .4) * (.85 + .45 * gd); ct = mix(ct, ct * vec3(1.28, 1.22, 1.08) + .05, praia); ct *= 1. - .35 * smoothstep(101., 106., rr);
      diffuseColor.rgb *= mix(cg, ct, mt) * 1.3;`,
    normal: 'vec3 nq = mix(texture2D(tGn, vTP.xz * .19).xyz, texture2D(tTn, vTP.xz * .21).xyz, mt) * 2. - 1.; nq.xy *= 1.2; normal = normalize(vTM * vec3(nq.x, nq.z, nq.y));',
  });
}
export function mar() {
  return lambert({}, {}, 'mar', {
    cor: `vec2 q = vTP.xz; float rr = length(q), w1 = rf(q * .11 + tempo * vec2(.16, .09)), w2 = rf(q.yx * .3 - tempo * vec2(.13, .2)), on = w1 * .6 + w2 * .4;
      vec3 vista = normalize(vTP - cameraPosition); float fr = pow(1. - abs(vista.y), 4.);
      vec3 cm = mix(vec3(.012, .10, .17), vec3(.04, .27, .33), smoothstep(150., 100., rr) * .9 + on * .2); cm = mix(cm, vec3(.33, .47, .60), clamp(fr * .75 + (on - .5) * .5, 0., .85));
      vec3 rf1 = reflect(vista, normalize(vec3((w1 - .5) * .5, 1., (w2 - .5) * .5))); cm += vec3(1., .92, .75) * pow(max(dot(rf1, normalize(vec3(.45, .6, .35))), 0.), 160.) * .9;
      float es = smoothstep(.0, 1., 1. - abs(rr - 103.5 - sin(tempo * .7) * .8 - (w2 - .5) * 6.) / 2.4) * smoothstep(.3, .62, rf(q * .9 + tempo * .12)); cm = mix(cm, vec3(.85, .9, .92), es * .85);
      diffuseColor.rgb = cm;`,
  });
}
/** folhas de grama: balançam com o vento e recebem a luz como o chão */
export function capim() {
  return lambert({ side: THREE.DoubleSide, vertexColors: true }, {}, 'capim', {
    pos: ' { vec3 b = instanceMatrix[3].xyz; float v = sin(tempo * 1.7 + b.x * .35 + b.z * .22) * .5 + sin(tempo * 3.9 + b.x * 1.3) * .2; transformed.x += v * position.y * position.y * .55; transformed.z += v * position.y * position.y * .3; }',
    cor: '', normal: 'normal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);',
  });
}
/** marca de destruição no chão: borda irregular, terra revirada e rachaduras */
export function marca() {
  return lambert({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }, { tQ: { value: textura('queimado') }, tT: { value: textura('terra') } }, 'marca', {
    pars: 'uniform sampler2D tQ, tT; varying float vId; varying vec2 vL;\n',
    vpars: 'varying float vId; varying vec2 vL;\n', pos: ' vId = float(gl_InstanceID); vL = position.xz;',
    cor: `vec2 q = vL; float r = length(q), an = atan(q.y, q.x), nn = rf(q * 2.6 + vId * 3.7), bo = r + (nn - .5) * .55;
      float ra = abs(fract(an * 1.114 + (rn(q * 3. + vId) - .5) * .5) - .5) * r, fe = smoothstep(.045, .008, ra) * smoothstep(1.12, .55, r) * smoothstep(.1, .3, r);
      vec3 cq = texture2D(tQ, q * .45 + vId * .13).rgb, cr = texture2D(tT, q * .5 + vId * .21).rgb * .62; vec3 cm = mix(cq * (.25 + diffuseColor.rgb * 2.2), cr, smoothstep(.35, .85, bo)); cm *= 1. - fe * .8;
      cm *= .6 + .55 * smoothstep(.0, .7, bo); diffuseColor.rgb = cm * 1.3; diffuseColor.a = max(smoothstep(1., .62, bo) * .93, fe * .75);`,
  });
}
// ruído em JS, para o formato das pedras
const hs = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }, sv = (t) => t * t * (3 - 2 * t), li = (a, b, t) => a + (b - a) * t;
export function ruido3(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = sv(x - i), v = sv(y - j), w = sv(z - k); const c = (a, b, d) => hs(i + a, j + b, k + d); return li(li(li(c(0, 0, 0), c(1, 0, 0), u), li(c(0, 1, 0), c(1, 1, 0), u), v), li(li(c(0, 0, 1), c(1, 0, 1), u), li(c(0, 1, 1), c(1, 1, 1), u), v), w); }
/** paredão: coluna com degraus de camadas, reentrâncias e topo irregular */
export function paredao(alt, raio, afina, sem, lados = 44, andares = 26) {
  const g = new THREE.CylinderGeometry(raio, raio, alt, lados, andares), p = g.attributes.position, e = 1 / Math.max(1.4, raio);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = Math.min(1, Math.max(0, y / alt + 0.5)), h = Math.hypot(x, z) / raio; if (h < 0.001) { p.setY(i, y + (ruido3(sem, 3, 1) - 0.4) * raio * 0.25); continue; }
    const gr = ruido3(x * e * 1.6 + sem, y * 0.16, z * e * 1.6), md = ruido3(x * e * 4 + sem, y * 0.5, z * e * 4), cam = y * 0.85 + gr * 2, deg = (cam - Math.floor(cam)) ** 3;
    const f = li(1, afina, t ** 1.4) * (0.74 + gr * 0.5 + (md - 0.5) * 0.2 - deg * 0.1) * (t > 0.93 ? 0.93 : 1) + Math.max(0, 0.12 - t) * 1.6;
    p.setXYZ(i, x * f, y + (t > 0.93 ? (ruido3(x * e * 2 + sem, 9, z * e * 2) - 0.6) * raio * 0.35 : (md - 0.5) * 0.4), z * f);
  }
  return g;
}
/** lasca de rocha quebrada */
export function lasca(sem) {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; const cortes = Array.from({ length: 7 }, (_, i) => new THREE.Vector3(hs(i, sem, 1) - 0.5, hs(i, sem, 2) - 0.5, hs(i, sem, 3) - 0.5).normalize()), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); cortes.forEach((n, k) => { const d = v.dot(n), l = 0.5 + hs(k, sem, 5) * 0.3; if (d > l) v.addScaledVector(n, l - d); }); v.multiplyScalar(0.94 + ruido3(v.x * 3 + sem, v.y * 3, v.z * 3) * 0.16); p.setXYZ(i, v.x * 1.15, v.y * 0.85, v.z); }
  g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
}

/** quatro nuvens de poeira (alfa) com luz de cima (vermelho), geradas uma vez */
export function fumaca() {
  const T = 128, D = new Uint8Array(T * 2 * T * 2 * 4);
  for (let q = 0; q < 4; q++) {
    const alt = (x, y) => { const X = (x / T - 0.5) * 2, Y = (y / T - 0.5) * 2, r = Math.hypot(X, Y); let n = 0, a = 0.5, f = 2.2; for (let o = 0; o < 4; o++) { n += ruido3(X * f + q * 13, Y * f + 7, o * 5 + q) * a; a *= 0.5; f *= 2.1; } return Math.max(0, 1 - r * 1.08 + (n - 0.47) * 1.5 * (1 - r * r * 0.5)) * (r < 1 ? 1 : 0); };
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const h = alt(x, y), l = 0.62 + (h - alt(x - 3, y + 5)) * 1.5 + (y / T - 0.5) * 0.3, i = (((q >> 1) * T + y) * T * 2 + (q & 1) * T + x) * 4; D[i] = D[i + 1] = D[i + 2] = Math.max(0, Math.min(255, l * 255)); const b = Math.min(x, y, T - 1 - x, T - 1 - y) / 6; D[i + 3] = 255 * Math.min(1, b, h * 1.9); }
  }
  const t = new THREE.DataTexture(D, T * 2, T * 2); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
