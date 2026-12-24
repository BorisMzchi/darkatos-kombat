// Prende o rosto inteiro ao osso da cabeça, para a boca e o queixo não ficarem para trás quando ela vira (cara torta).
// Uso: node rosto.mjs entrada.glb saida.glb queixo [nuca=queixo+0.022] [boca.png]
// queixo e nuca: altura dividida pela altura total. boca.png troca o desenho da boca feito por boca.mjs.
import { NodeIO } from '@gltf-transform/core';
import sharp from 'sharp'; import fs from 'node:fs';
const [, , ent, sai, qx, nc, png] = process.argv, io = new NodeIO(), doc = await io.read(ent), r = doc.getRoot(), js = r.listSkins()[0].listJoints(), cab = js.findIndex((j) => j.getName() === 'Head'), Q = +qx, NU = +(nc || Q + 0.022), L = r.listMeshes()[0].listPrimitives();
const base = L[0].getAttribute('POSITION').getArray(); let y0 = 9e9, y1 = -9e9; for (let i = 1; i < base.length; i += 3) { y0 = Math.min(y0, base[i]); y1 = Math.max(y1, base[i]); } const H = y1 - y0;
// frente do queixo e fundo da nuca
let zf = -9, zt = 9; for (let i = 0; i < base.length; i += 3) { const y = (base[i + 1] - y0) / H, z = base[i + 2] / H; if (Math.abs(base[i] / H) < 0.012 && y > Q && y < Q + 0.04) { zf = Math.max(zf, z); zt = Math.min(zt, z); } }
const suave = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
for (const p of L) {
  const P = p.getAttribute('POSITION'), J = p.getAttribute('JOINTS_0'), W = p.getAttribute('WEIGHTS_0'), U = p.getAttribute('TEXCOORD_0'), boca = p.getMaterial()?.getName() === 'boca', T = p.getMaterial()?.getBaseColorTexture(), im = boca ? null : await sharp(T.getImage()).removeAlpha().raw().toBuffer({ resolveWithObject: true }); let n = 0, gola = 0;
  const NW = new Float32Array(W.getCount() * 4), NJ = new Uint16Array(W.getCount() * 4);
  for (let i = 0; i < P.getCount(); i++) {
    const v = P.getElement(i, []), y = (v[1] - y0) / H, z = v[2] / H, k = Math.min(1, Math.max(0, (zf - z) / (zf - zt))), plano = Q + (NU - Q) * k, j = J.getElement(i, []), w = W.getElement(i, []); let t = boca ? 1 : suave((y - plano + 0.024) / 0.024);
    // gola branca em pé fica com o tronco
    if (t && !boca && y < 0.9) { const u = U.getElement(i, []), x = Math.min(im.info.width - 1, Math.max(0, Math.floor(u[0] * im.info.width))), yy = Math.min(im.info.height - 1, Math.max(0, Math.floor(u[1] * im.info.height))), c = [0, 1, 2].map((q) => im.data[(yy * im.info.width + x) * 3 + q]); if (Math.min(...c) > 120 && Math.max(...c) - Math.min(...c) < 34) { t = 0; gola++; } }
    const s = w.reduce((a, b) => a + b, 0) || 1, m = new Map(); j.forEach((q, a) => m.set(q, (m.get(q) || 0) + w[a] / s)); if (t) { n++; for (const [q, a] of m) m.set(q, a * (1 - t)); m.set(cab, (m.get(cab) || 0) + t); }
    const O = [...m].filter((e) => e[1] > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4), so = O.reduce((a, e) => a + e[1], 0); O.forEach(([q, a], c) => { NJ[i * 4 + c] = q; NW[i * 4 + c] = a / so; });
  }
  J.setArray(NJ).setNormalized(false); W.setArray(NW).setNormalized(false); if (boca && png) T.setImage(new Uint8Array(fs.readFileSync(png))).setMimeType('image/png'); console.log(p.getMaterial()?.getName(), 'pontos na cabeça', n, 'gola', gola, 'z', zf.toFixed(3), zt.toFixed(3));
}
await io.write(sai, doc);
