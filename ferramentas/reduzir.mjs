// Deixa um .glb de IA leve para o jogo: menos triângulos e só a textura de cor.
// Uso: node reduzir.mjs entrada.glb saida.glb [triangulos=40000] [textura=2048] [rosto=0]
// rosto: altura do queixo dividida pela altura total (por exemplo 0.845). Guarda mais triângulos na cabeça e usa nela o relevo do modelo original.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, dedup, prune, compactPrimitive } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';
const [, , entrada, saida, alvo = '40000', tex = '2048', rosto = '0'] = process.argv, queixo = +rosto;
await MeshoptSimplifier.ready; MeshoptSimplifier.useExperimentalFeatures = true;
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(entrada), raiz = doc.getRoot();
const tris = () => raiz.listMeshes().flatMap((m) => m.listPrimitives()).reduce((n, p) => n + (p.getIndices() ?? p.getAttribute('POSITION')).getCount() / 3, 0);
const antes = tris();
for (const m of raiz.listMaterials()) m.setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null).setMetallicFactor(0).setRoughnessFactor(1);
for (const e of raiz.listExtensionsUsed()) e.dispose();
for (const m of raiz.listMeshes()) for (const p of m.listPrimitives()) { p.setAttribute('TANGENT', null); p.setAttribute('NORMAL', null); } // sem normais a malha solda melhor; elas são refeitas no fim
await doc.transform(prune(), dedup(), weld());
const suave = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, chave = (P, i) => Math.round(P[i * 3] * 1e5) + ',' + Math.round(P[i * 3 + 1] * 1e5) + ',' + Math.round(P[i * 3 + 2] * 1e5);
function normais(P, I) { // suaves, somadas por posição
  const soma = new Map(), k = (i) => chave(P, i);
  for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], f = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; for (const x of [a, b, c]) { const q = k(x / 3); let s = soma.get(q); if (!s) soma.set(q, s = [0, 0, 0]); s[0] += f[0]; s[1] += f[1]; s[2] += f[2]; } }
  return (i) => { const s = soma.get(k(i)) || [0, 1, 0], l = Math.hypot(...s) || 1; return s.map((x) => x / l); };
}
let relevo = null, y0 = 0, alt = 1;
if (queixo) for (const m of raiz.listMeshes()) for (const p of m.listPrimitives()) {
  const P = new Float32Array(p.getAttribute('POSITION').getArray()), U = new Float32Array(p.getAttribute('TEXCOORD_0').getArray()), I = new Uint32Array(p.getIndices().getArray()), n = P.length / 3; let a = 9e9, b = -9e9; for (let i = 0; i < n; i++) { a = Math.min(a, P[i * 3 + 1]); b = Math.max(b, P[i * 3 + 1]); } y0 = a; alt = b - a;
  const yc = y0 + alt * (queixo - 0.02), cab = []; for (let t = 0; t < I.length; t += 3) if (Math.max(P[I[t] * 3 + 1], P[I[t + 1] * 3 + 1], P[I[t + 2] * 3 + 1]) > yc) cab.push(I[t], I[t + 1], I[t + 2]);
  const nm = normais(P, cab); relevo = new Map(); for (const i of new Set(cab)) relevo.set(chave(P, i), nm(i));
  // o simplificador enxerga a cabeça maior do que ela é, e por isso preserva mais detalhe nela
  const Q = new Float32Array(P); for (let i = 0; i < n; i++) { const y = P[i * 3 + 1], frente = suave((P[i * 3 + 2] / alt + 0.01) / 0.04), s = 1 + suave((y - yc) / (alt * 0.02)) * (1.2 + 3.2 * frente * (1 - suave((y - y0 - alt * (queixo + 0.1)) / (alt * 0.02)))); Q[i * 3] *= s; Q[i * 3 + 1] = yc + (y - yc) * s; Q[i * 3 + 2] *= s; }
  const [novo, erro] = MeshoptSimplifier.simplifyWithAttributes(I, Q, 3, U, 2, [0.3, 0.3], null, Math.floor(+alvo) * 3, 0.05, []); p.getIndices().setArray(novo); compactPrimitive(p); console.log('com rosto detalhado ->', novo.length / 3, 'erro', erro.toFixed(5));
}
// em etapas, com tolerância crescente, até chegar perto do alvo
for (const erro of [0.0005, 0.002, 0.006, 0.02]) { if (tris() <= alvo * 1.1) break; await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: alvo / tris(), error: erro })); console.log('tolerância', erro, '->', Math.round(tris())); }
// ainda pesado: simplifica também por cima das emendas da textura
if (tris() > alvo * 1.3) for (const m of raiz.listMeshes()) for (const p of m.listPrimitives()) {
  const P = p.getAttribute('POSITION'), U = p.getAttribute('TEXCOORD_0'), I = new Uint32Array(p.getIndices().getArray());
  const [novo, erro] = MeshoptSimplifier.simplifyWithAttributes(I, new Float32Array(P.getArray()), 3, new Float32Array(U.getArray()), 2, [0.6, 0.6], null, Math.floor(alvo) * 3, 0.02, ['Permissive']);
  p.getIndices().setArray(novo); console.log('por cima das emendas ->', novo.length / 3, 'erro', erro.toFixed(4));
}
await doc.transform(prune());
for (const m of raiz.listMeshes()) for (const p of m.listPrimitives()) {
  const P = p.getAttribute('POSITION').getArray(), n = P.length / 3, nm = normais(P, p.getIndices().getArray()), N = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    let v = nm(i); const h = (P[i * 3 + 1] - y0) / alt, o = queixo && relevo.get(chave(P, i));
    if (o) { // na cabeça vale o relevo original; no rosto ele é arredondado, para a sombra de desenho cair limpa
      const c = suave((h - queixo + 0.02) / 0.02), f = 0.6 * suave((P[i * 3 + 2] / alt - 0.012) / 0.02) * suave((h - queixo + 0.004) / 0.012) * (1 - suave((h - queixo - 0.095) / 0.012)), e = [P[i * 3] / alt, (h - queixo - 0.06) * 0.6, P[i * 3 + 2] / alt + 0.02], l = Math.hypot(...e) || 1; v = v.map((x, q) => (x + (o[q] - x) * c) * (1 - f) + e[q] / l * f);
    }
    const l = Math.hypot(...v) || 1; N.set(v.map((x) => x / l), i * 3);
  }
  p.setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(N).setBuffer(raiz.listBuffers()[0]));
}
for (const t of raiz.listTextures()) t.setImage(new Uint8Array(await sharp(t.getImage()).resize(+tex, +tex, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 90 }).toBuffer())).setMimeType('image/jpeg');
await doc.transform(prune());
await new NodeIO().write(saida, doc);
console.log(Math.round(antes), '->', Math.round(tris()), 'triângulos;', (fs.statSync(saida).size / 1e6).toFixed(1), 'MB');
