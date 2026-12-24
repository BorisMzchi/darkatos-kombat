// Conserta pontas esticadas: pontos presos ao osso errado copiam os pesos do vizinho certo mais próximo.
// Uso: node pesos.mjs entrada.glb saida.glb
import { NodeIO } from '@gltf-transform/core';
const [, , ent, sai] = process.argv, io = new NodeIO(), doc = await io.read(ent), r = doc.getRoot(), js = r.listSkins()[0].listJoints();
const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0), wp = (n) => js.find((x) => x.getName() === n).getWorldTranslation();
const seg = {}; for (const L of ['Left', 'Right']) for (const [a, b] of [['UpLeg', 'Leg'], ['Leg', 'Foot'], ['Arm', 'ForeArm'], ['ForeArm', 'Hand']]) seg[L + a] = [wp(L + a), sub(wp(L + b), wp(L + a))];
for (const m of r.listMeshes()) for (const p of m.listPrimitives()) {
  const P = p.getAttribute('POSITION'), J = p.getAttribute('JOINTS_0'), W = p.getAttribute('WEIGHTS_0'), ruim = [], bom = [];
  for (let i = 0; i < P.getCount(); i++) {
    const v = P.getElement(i, []), j = J.getElement(i, []), w = W.getElement(i, []); let mau = false;
    j.forEach((q, k) => { const s = seg[js[q].getName()]; if (s && w[k] > 0.04) { const t = dot(sub(v, s[0]), s[1]) / dot(s[1], s[1]); if (t > 1.3 || (t < -0.45 && !/Arm$/.test(js[q].getName()))) mau = true; } });
    (mau ? ruim : bom).push([i, v, j, w]);
  }
  for (const [i, v] of ruim) { let b, d = 1e9; for (const x of bom) { const e = (x[1][0] - v[0]) ** 2 + (x[1][1] - v[1]) ** 2 + (x[1][2] - v[2]) ** 2; if (e < d) { d = e; b = x; } } J.setElement(i, b[2]); W.setElement(i, b[3]); }
  console.log('consertados', ruim.length, 'de', P.getCount());
}
await io.write(sai, doc);
