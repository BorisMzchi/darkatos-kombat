// Redesenha a boca de um .glb já com esqueleto: limpa o borrão da textura e põe por cima um desenho nítido.
// Uso: node boca.mjs entrada.glb saida.glb   (medidas em frações da altura, feitas para o Boris)
import { NodeIO } from '@gltf-transform/core';
import sharp from 'sharp';
const [, , ent, sai] = process.argv, io = new NodeIO(), doc = await io.read(ent), raiz = doc.getRoot(), malha = raiz.listMeshes()[0], p = malha.listPrimitives()[0];
const at = (n) => p.getAttribute(n), P = at('POSITION').getArray(), N = at('NORMAL').getArray(), U = at('TEXCOORD_0').getArray(), I = p.getIndices().getArray(), n = P.length / 3;
let y0 = 9e9, y1 = -9e9; for (let i = 0; i < n; i++) { y0 = Math.min(y0, P[i * 3 + 1]); y1 = Math.max(y1, P[i * 3 + 1]); } const H = y1 - y0, X = (i) => P[i * 3] / H, Y = (i) => (P[i * 3 + 1] - y0) / H;
const LX = 0.028, Y0 = 0.864, Y1 = 0.889, tris = []; for (let t = 0; t < I.length; t += 3) { const v = [I[t], I[t + 1], I[t + 2]]; if (v.some((i) => Math.abs(X(i)) < LX && Y(i) > Y0 && Y(i) < Y1) && v.every((i) => N[i * 3 + 2] > 0.15 && P[i * 3 + 2] / H > 0)) tris.push(v); }
// limpa a textura: cada ponto da região da boca recebe a cor da pele em volta
const tx = p.getMaterial().getBaseColorTexture(), { data, info } = await sharp(tx.getImage()).removeAlpha().raw().toBuffer({ resolveWithObject: true }), W = info.width, A = info.height, pontos = new Map();
for (const v of tris) { const q = v.map((i) => [U[i * 2] * W, U[i * 2 + 1] * A]), [a, b, c] = q, det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(det) < 1e-9) continue;
  for (let y = Math.floor(Math.min(...q.map((k) => k[1]))) - 1; y <= Math.max(...q.map((k) => k[1])) + 1; y++) for (let x = Math.floor(Math.min(...q.map((k) => k[0]))) - 1; x <= Math.max(...q.map((k) => k[0])) + 1; x++) { const l = ((b[1] - c[1]) * (x + 0.5 - c[0]) + (c[0] - b[0]) * (y + 0.5 - c[1])) / det, m = ((c[1] - a[1]) * (x + 0.5 - c[0]) + (a[0] - c[0]) * (y + 0.5 - c[1])) / det, o = 1 - l - m; if (Math.min(l, m, o) < -0.6 || x < 0 || y < 0 || x >= W || y >= A) continue; const k = y * W + x; if (!pontos.has(k) || Math.min(l, m, o) >= 0) pontos.set(k, [l * X(v[0]) + m * X(v[1]) + o * X(v[2]), l * Y(v[0]) + m * Y(v[1]) + o * Y(v[2])]); } }
const anel = [[], [], []]; for (const [k, [x, y]] of pontos) if (Math.abs(x) > 0.0235 || y < 0.8685) for (let c = 0; c < 3; c++) anel[c].push(data[k * 3 + c]); const pele = anel.map((l) => l.sort((a, b) => a - b)[l.length >> 1]), s = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
for (const [k, [x, y]] of pontos) { const f = s((0.0262 - Math.abs(x)) / 0.003) * s((y - 0.8655) / 0.003) * s((0.8845 - y) / 0.0025); for (let c = 0; c < 3; c++) data[k * 3 + c] = data[k * 3 + c] * (1 - f) + pele[c] * f; }
tx.setImage(new Uint8Array(await sharp(data, { raw: { width: W, height: A, channels: 3 } }).jpeg({ quality: 93, chromaSubsampling: '4:4:4' }).toBuffer())).setMimeType('image/jpeg');
// desenho por cima: x e y em milésimos da altura, a partir do centro da boca
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="458" viewBox="-28 -12.5 56 25">
<path d="M-1.4 -4.2C-5 -5.4 -10.5 -4.4 -14.6 -1.9C-10.5 -3 -5 -3.2 -1.4 -2.7ZM1.4 -4.2C5 -5.4 10.5 -4.4 14.6 -1.9C10.5 -3 5 -3.2 1.4 -2.7Z" fill="#7a4f3d" fill-opacity=".38"/>
<path d="M-14.4 -.7C-9 1.5 -4 1.3 0 1C4 1.3 9 1.5 14.4 -.7C9.5 2.5 4 2.3 0 2C-4 2.3 -9.5 2.5 -14.4 -.7Z" fill="#4a241c"/>
<path d="M-4.6 5.9C-2 6.9 2 6.9 4.6 5.9C2 7.7 -2 7.7 -4.6 5.9Z" fill="#c98f74"/></svg>`;
const png = await sharp(Buffer.from(svg)).png().toBuffer(), usados = [...new Set(tris.flat())], novo = new Map(usados.map((v, i) => [v, i])), buf = raiz.listBuffers()[0], b = doc.createPrimitive();
for (const nome of p.listSemantics()) { const a = p.getAttribute(nome), k = a.getElementSize(), o = a.getArray(), arr = new o.constructor(usados.length * k); usados.forEach((v, i) => { for (let c = 0; c < k; c++) arr[i * k + c] = o[v * k + c]; if (nome === 'POSITION') for (let c = 0; c < 3; c++) arr[i * 3 + c] += N[v * 3 + c] * H * 0.0005; if (nome === 'TEXCOORD_0') { arr[i * 2] = (X(v) + 0.028) / 0.056; arr[i * 2 + 1] = (0.8765 + 0.0125 - Y(v)) / 0.025; } }); b.setAttribute(nome, doc.createAccessor().setType(a.getType()).setArray(arr).setNormalized(a.getNormalized()).setBuffer(buf)); }
const T = doc.createTexture('boca').setImage(new Uint8Array(png)).setMimeType('image/png'), M = doc.createMaterial('boca').setBaseColorTexture(T).setAlphaMode('BLEND').setMetallicFactor(0).setRoughnessFactor(1); M.getBaseColorTextureInfo().setWrapS(33071).setWrapT(33071);
b.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(tris.flat().map((v) => novo.get(v)))).setBuffer(buf)).setMaterial(M); malha.addPrimitive(b);
await io.write(sai, doc); console.log('boca:', tris.length, 'triângulos, pele', pele);
