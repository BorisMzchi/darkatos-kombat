// Fecha as mãos de um .glb já com esqueleto, dobrando os dedos para dentro da palma.
// Uso: node punhos.mjs entrada.glb saida.glb [inicioDosDedos=0.062] [raio=0.022] [voltaGraus=260]   (metros, altura 1.8)
import { NodeIO } from '@gltf-transform/core';
const [, , ent, sai, ini = '0.062', raio = '0.021', volta = '260'] = process.argv;
const io = new NodeIO(), doc = await io.read(ent), nos = doc.getRoot().listNodes();
const acha = (n) => nos.find((x) => x.getName().endsWith(n)).getWorldTranslation();
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const u0 = +ini, R = +raio, max = volta * Math.PI / 180;
for (const L of ['Left', 'Right']) {
  const pulso = acha(L + 'Hand'), cot = acha(L + 'ForeArm'), d = norm(sub(pulso, cot)), s = L === 'Left' ? 1 : -1;
  const eixo = [0, 0, 1]; let p = norm(cross(d, eixo)); if (p[0] * s > 0) p = p.map((v) => -v); // p aponta para a palma (para o corpo)
  for (const m of doc.getRoot().listMeshes()) for (const pr of m.listPrimitives()) {
    const P = pr.getAttribute('POSITION'), N = pr.getAttribute('NORMAL'), v = [], n = []; let fim = 0; let dentro = [];
    for (let i = 0; i < P.getCount(); i++) { P.getElement(i, v); const r = sub(v, pulso), u = dot(r, d); if (u > u0 && u < 0.3 && Math.hypot(...r) < 0.3 && v[0] * s > 0.3) { dentro.push(i); fim = Math.max(fim, u); } }
    // separa os dedos do polegar: são ilhas diferentes da malha, e o polegar é a que fica mais para dentro
    const chave = new Map(), pai = {}, raizDe = (x) => { while (pai[x] !== x) x = pai[x] = pai[pai[x]]; return x; };
    for (const i of dentro) { P.getElement(i, v); chave.set(i, v.map((x) => Math.round(x * 2e4)).join()); pai[chave.get(i)] = chave.get(i); }
    const I = pr.getIndices().getArray();
    for (let k = 0; k < I.length; k += 3) { const c = [I[k], I[k + 1], I[k + 2]].map((x) => chave.get(x)).filter(Boolean); for (let q = 1; q < c.length; q++) pai[raizDe(c[q])] = raizDe(c[0]); }
    const ilhas = {}; for (const i of dentro) { P.getElement(i, v); const g = (ilhas[raizDe(chave.get(i))] ||= { v: [], h: 0 }); g.v.push(i); g.h += dot(sub(v, pulso), p); }
    const lista = Object.values(ilhas).sort((a, b) => b.v.length - a.v.length), hm = lista[0].h / lista[0].v.length;
    console.log(L, 'ilhas', lista.map((g) => g.v.length + ':' + (g.h / g.v.length).toFixed(3)).join(' '));
    dentro = lista.filter((g) => g.h / g.v.length < hm + 0.025).flatMap((g) => g.v);
    let hs = 0; for (const i of dentro) { P.getElement(i, v); hs += dot(sub(v, pulso), p); } const h0 = hs / dentro.length; // centro da espessura
    console.log(L, 'pontos nos dedos:', dentro.length, 'comprimento', (fim - u0).toFixed(3));
    for (const i of dentro) {
      P.getElement(i, v); N.getElement(i, n); const r = sub(v, pulso), u = dot(r, d), h = Math.max(-0.05, Math.min(R * 0.92, (dot(r, p) - h0) * 0.8)), z = r[2];
      const t = (u - u0) / (fim - u0) * max, c = Math.cos(t), q = Math.sin(t), uu = u0 + (R - h) * q, hh = h0 + R - (R - h) * c;
      P.setElement(i, pulso.map((o, k) => o + d[k] * uu + p[k] * hh + eixo[k] * z));
      const nu = dot(n, d), nh = dot(n, p); const a = nu * c - nh * q, b = nu * q + nh * c; N.setElement(i, norm([0, 1, 2].map((k) => d[k] * a + p[k] * b + eixo[k] * n[2])));
    }
  }
}
await io.write(sai, doc);
