// Converte animações de um .glb humanoide para o esqueleto do jogo e grava tudo em src/animacoes.json.
// Uso: node animacoes.mjs saida.json arquivo.glb:Clipe1,Clipe2 [outro.glb:Clipe3 ...]
// Se saida.json já existe, os clipes novos entram nela e os outros ficam. "Clipe=Nome" grava com outro nome e "Clipe=Nome@graus" vira o corpo, para golpes que saem de lado.
// Lê esqueletos do Quaternius (com o clipe A_TPose) e do Mixamo/Tripo (pose T vem do próprio arquivo).
// Fonte atual: Universal Animation Library 1 e 2 (Quaternius, CC0) e movimentos prontos do Tripo Studio (Jab_Passo@23, Chute_Lado_Alto@-90, Chute_Calcanhar@-90).
import { NodeIO } from '@gltf-transform/core';
import * as T from '../vendor/three.module.js';
import fs from 'node:fs';
const [, , saida, ...fontes] = process.argv, FPS = 30, V = (a) => new T.Vector3(...a), Q = (a) => new T.Quaternion(...a);
const JUNTAS = ['hips', 'spine', 'head', 'armL', 'foreL', 'armR', 'foreR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'];
const PAI = { spine: 'hips', head: 'spine', armL: 'spine', foreL: 'armL', armR: 'spine', foreR: 'armR', legL: 'hips', shinL: 'legL', footL: 'shinL', legR: 'hips', shinR: 'legR', footR: 'shinR' };
const FILHO = { armL: 'foreL', foreL: 'handL', armR: 'foreR', foreR: 'handR', legL: 'shinL', shinL: 'footL', legR: 'shinR', shinR: 'footR' };
const MIXAMO = { Hips: 'hips', Spine2: 'spine', Head: 'head', Arm: 'arm', ForeArm: 'fore', Hand: 'hand', UpLeg: 'leg', Leg: 'shin', Foot: 'foot' };
const osso = (n) => { if (n.startsWith('mixamorig')) { const [, l, r] = n.match(/^mixamorig:?(Left|Right)?(.*)$/); return MIXAMO[r] && MIXAMO[r] + (l ? l[0] : ''); } const m = n.match(/[._]([lr])$/i), L = m ? m[1].toUpperCase() : '', s = n.replace(/^DEF-/, '').replace(/[._][lr]$/i, '').toLowerCase(); return { hips: 'hips', pelvis: 'hips', 'spine.003': 'spine', spine_03: 'spine', head: 'head', upper_arm: 'arm' + L, upperarm: 'arm' + L, forearm: 'fore' + L, lowerarm: 'fore' + L, hand: 'hand' + L, thigh: 'leg' + L, shin: 'shin' + L, calf: 'shin' + L, foot: 'foot' + L }[s]; };
const out = fs.existsSync(saida) ? JSON.parse(fs.readFileSync(saida)) : { juntas: JUNTAS, clipes: {} };
for (const f of fontes) {
  const k = f.lastIndexOf(':'), doc = await new NodeIO().read(f.slice(0, k)), querem = f.slice(k + 1).split(','), raiz = doc.getRoot(), nos = raiz.listNodes(), obj = new Map();
  for (const n of nos) { const o = new T.Object3D(); o.name = n.getName(); o.position.fromArray(n.getTranslation()); o.quaternion.fromArray(n.getRotation()); o.scale.fromArray(n.getScale()); obj.set(n, o); }
  for (const n of nos) for (const c of n.listChildren()) obj.get(n).add(obj.get(c));
  const topo = [...obj.values()].filter((o) => !o.parent), J = {}; for (const [n, o] of obj) { const j = osso(n.getName()); if (j) J[j] = o; }
  const mundo = () => topo.forEach((o) => o.updateMatrixWorld(true)), anim = Object.fromEntries(raiz.listAnimations().map((a) => [a.getName(), a]));
  const aplica = (a, t) => { for (const c of a.listChannels()) { const o = obj.get(c.getTargetNode()), s = c.getSampler(), ti = s.getInput().getArray(), v = s.getOutput(), p = c.getTargetPath(), e0 = [], e1 = []; let i = 0; while (i < ti.length - 2 && ti[i + 1] < t) i++; const q = ti.length > 1 ? Math.min(1, Math.max(0, (t - ti[i]) / (ti[i + 1] - ti[i] || 1))) : 0, cub = s.getInterpolation() === 'CUBICSPLINE'; v.getElement(cub ? i * 3 + 1 : i, e0); v.getElement(cub ? Math.min(i + 1, ti.length - 1) * 3 + 1 : Math.min(i + 1, ti.length - 1), e1); if (p === 'rotation') o.quaternion.copy(Q(e0).slerp(Q(e1), q)); else o[p === 'translation' ? 'position' : 'scale'].fromArray(e0.map((x, z) => x + (e1[z] - x) * q)); } };
  // repouso = pose T; daí sai o alinhamento de cada osso com o esqueleto do jogo
  if (anim.A_TPose) aplica(anim.A_TPose, 0); mundo();
  { const d = J.legL.getWorldPosition(new T.Vector3()).sub(J.legR.getWorldPosition(new T.Vector3())), g = new T.Object3D(); g.rotation.y = Math.atan2(d.z, d.x); if (Math.abs(g.rotation.y) > 0.2) { topo.forEach((o) => g.add(o)); topo.splice(0, topo.length, g); mundo(); } } // o lado esquerdo tem que ser +X
  const pos = (o) => o.getWorldPosition(new T.Vector3()), fixoInv = {}, chao = Math.min(pos(J.footL).y, pos(J.footR).y), perna = pos(J.hips).y - chao;
  for (const j of JUNTAS) { const q = new T.Quaternion(); if (FILHO[j]) q.setFromUnitVectors(pos(J[FILHO[j]]).sub(pos(J[j])).normalize(), V([0, -1, 0])); fixoInv[j] = q.multiply(J[j].getWorldQuaternion(new T.Quaternion())).invert(); }
  const y0 = pos(J.hips);
  for (const pedido of querem) {
    const [de, resto = de] = pedido.split('='), [nome, graus = 0] = resto.split('@'), vira = new T.Quaternion().setFromAxisAngle(V([0, 1, 0]), graus * Math.PI / 180), a = anim[de]; if (!a) { console.log('não achei', de); continue; }
    const dur = Math.max(...a.listSamplers().map((s) => s.getInput().getMax([])[0])), n = Math.max(2, Math.round(dur * FPS) + 1), q = [], y = [], ant = {};
    for (let i = 0; i < n; i++) {
      aplica(a, i / (n - 1) * dur); mundo(); const W = {}; for (const j of JUNTAS) W[j] = J[j].getWorldQuaternion(new T.Quaternion()).multiply(fixoInv[j]).premultiply(vira);
      for (const j of JUNTAS) { const l = PAI[j] ? W[PAI[j]].clone().invert().multiply(W[j]) : W[j].clone(); if (ant[j] && l.dot(ant[j]) < 0) l.set(-l.x, -l.y, -l.z, -l.w); ant[j] = l; q.push(...l.toArray().map((x) => Math.round(x * 1e4) / 1e4)); }
      y.push(+((pos(J.hips).y - y0.y) / perna * 0.88).toFixed(4));
    }
    out.clipes[nome] = { dur: +dur.toFixed(3), n, q, y };
  }
}
fs.writeFileSync(saida, JSON.stringify(out)); console.log(Object.keys(out.clipes).length, 'clipes', (fs.statSync(saida).size / 1e3).toFixed(0), 'KB');
