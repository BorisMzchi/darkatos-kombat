"""Leva para o .glb leve do jogo o detalhe do modelo original da IA: relevo dos músculos, dobras e cabelo, sombra nas dobras e tipo de material.
Uso: python3 detalhe.py original.glb modelos/fulano.glb saida.glb   (precisa de numpy e opencv-python; é o último passo, depois do esqueleto)
Os dois precisam ter o mesmo UV (o reduzir.mjs mantém). Grava no .glb:
  normalTexture             R e G = relevo, no referencial que o three.js calcula na tela; B = sombra nas dobras (1 = aberto)
  metallicRoughnessTexture  R = aspereza; G = 0 tecido, 0.5 cabelo, 1 pele; B = metal
  baseColorTexture          a cor, com variação leve de tom
e extras.detalhe = metros por unidade de UV, usado para o tamanho da trama e dos poros."""
import json, struct, sys
import cv2
import numpy as np

T = 2048
TIPOS = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
N_COMP = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def abrir(f):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]
    return json.loads(b[20:20 + n]), memoryview(b)[20 + n + 8:]


def acessor(j, bn, i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = np.dtype(TIPOS[a['componentType']]); c = N_COMP[a['type']]
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); passo = v.get('byteStride') or t.itemsize * c
    if passo == t.itemsize * c: return np.frombuffer(bn, t, a['count'] * c, o).reshape(-1, c)
    cru = np.frombuffer(bn, np.uint8, passo * (a['count'] - 1) + t.itemsize * c, o)
    return np.lib.stride_tricks.as_strided(cru, (a['count'], t.itemsize * c), (passo, 1)).copy().view(t).reshape(-1, c)


def imagem(j, bn, tex):
    im = j['images'][j['textures'][tex]['source']]; v = j['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0)
    return cv2.imdecode(np.frombuffer(bn, np.uint8, v['byteLength'], o), cv2.IMREAD_COLOR)[..., ::-1].astype(np.float32) / 255


norm = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
suave = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
borrar = lambda m, s: cv2.GaussianBlur(m, (0, 0), s)


def tampar(m, peso, passos=9):
    """preenche o que ficou sem amostra com a média dos vizinhos, cada vez mais longe"""
    ok = peso > 0; s = 0.8
    m = np.where(ok[..., None], m, 0).astype(np.float32); w = ok.astype(np.float32)
    for _ in range(passos):
        if (w > 0).all(): break
        bm, bw = np.dstack([borrar(m[..., c] * w, s) for c in range(m.shape[2])]), borrar(w, s); novo = (w == 0) & (bw > 1e-4)
        m[novo] = bm[novo] / bw[novo][:, None]; w[novo] = 1; s *= 1.6
    return m


def espalhar(j, bn, p):
    """posição e normal da malha original em cada ponto da textura"""
    A = p['attributes']; P = acessor(j, bn, A['POSITION']); N = acessor(j, bn, A['NORMAL']); U = acessor(j, bn, A['TEXCOORD_0']); I = acessor(j, bn, p['indices']).reshape(-1, 3)
    soma = np.zeros((7, T * T))
    amostras = [(1/3, 1/3, 1/3), (.7, .15, .15), (.15, .7, .15), (.15, .15, .7), (.45, .45, .1), (.1, .45, .45), (.45, .1, .45)]
    for i0 in range(0, len(I), 500000):
        t = I[i0:i0 + 500000]; pt, nt, ut = P[t], N[t], U[t]
        for w in amostras:
            w = np.array(w, np.float32)[None, :, None]; u = (ut * w).sum(1); q = (np.clip((u % 1) * T, 0, T - 1)).astype(np.int64); k = q[:, 1] * T + q[:, 0]
            for c, v in enumerate((*(pt * w).sum(1).T, *(nt * w).sum(1).T)): soma[c] += np.bincount(k, v, T * T)
            soma[6] += np.bincount(k, minlength=T * T)
    peso = soma[6].reshape(T, T); m = (soma[:6] / np.maximum(soma[6], 1)).T.reshape(T, T, 6).astype(np.float32)
    print(f'  original: {len(I)} triângulos cobrem {(peso > 0).mean():.0%} da textura')
    return m[..., :3], norm(m[..., 3:]), peso, P


def rasterizar(P, N, U, I):
    """qual triângulo da malha leve cai em cada ponto da textura, com a posição, a normal e os eixos do relevo"""
    pos, nor = np.zeros((T, T, 3), np.float32), np.zeros((T, T, 3), np.float32); tx, ty = np.zeros_like(pos), np.zeros_like(pos); tem = np.zeros((T, T), np.uint8)
    for folga in (0.75, 0):  # primeiro com uma margem, para a emenda não vazar; depois o triângulo exato por cima
        for t in I:
            uv = U[t] * T - 0.5; a, b, c = uv; det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
            if abs(det) < 1e-9: continue
            x0, y0 = np.maximum(np.floor(uv.min(0) - folga), 0).astype(int); x1, y1 = np.minimum(np.ceil(uv.max(0) + folga), T - 1).astype(int)
            if x1 < x0 or y1 < y0: continue
            X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
            w1 = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / det; w2 = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / det; w0 = 1 - w1 - w2
            lados = np.array([np.linalg.norm(c - b), np.linalg.norm(c - a), np.linalg.norm(b - a)]); lim = -folga * lados / abs(det) - 1e-6
            m = (w0 >= lim[0]) & (w1 >= lim[1]) & (w2 >= lim[2])
            if not m.any(): continue
            W = np.stack([w0[m], w1[m], w2[m]], 1).astype(np.float32); y, x = Y[m], X[m]
            n = norm(W @ N[t]); q0, q1 = P[t[1]] - P[t[0]], P[t[2]] - P[t[0]]; s0, s1 = U[t[1]] - U[t[0]], U[t[2]] - U[t[0]]
            g1, g0 = np.cross(q1, n), np.cross(n, q0); A, B = g1 * s0[0] + g0 * s1[0], g1 * s0[1] + g0 * s1[1]
            e = 1 / np.sqrt(np.maximum(np.maximum((A * A).sum(1), (B * B).sum(1)), 1e-30))[:, None]
            pos[y, x] = W @ P[t]; nor[y, x] = n; tx[y, x] = A * e; ty[y, x] = B * e; tem[y, x] = 2 if folga == 0 else 1
    return pos, nor, tx, ty, tem


def sombra(pos, nor, onde, pontos, alt, n=112):
    """quanto do céu cada ponto enxerga, olhando o corpo de muitas direções; só conta o que tapa de perto"""
    R = 900; yx = np.nonzero(onde); p, q = pos[yx], nor[yx]; soma = np.zeros(len(p), np.float32); peso = np.zeros(len(p), np.float32); rng = np.random.default_rng(3)
    pontos = pontos[::max(1, len(pontos) // 2500000)]
    for i in range(n):
        y = 1 - 2 * (i + .5) / n; r = np.sqrt(1 - y * y); f = i * 2.39996; d = np.array([np.cos(f) * r, y, np.sin(f) * r], np.float32)
        a = norm(np.cross(d, [0.3, 0.9, 0.2])).astype(np.float32); b = np.cross(d, a).astype(np.float32); m = R / (alt * 1.25); des = rng.random(2)
        cel = lambda v: (np.clip((v @ a) * m + R / 2 + des[0], 0, R - 1).astype(np.int64) * R + np.clip((v @ b) * m + R / 2 + des[1], 0, R - 1).astype(np.int64))
        prof = np.full(R * R, -1e9, np.float32); np.maximum.at(prof, cel(pontos), pontos @ d)
        cs = q @ d; vai = cs > 0.05; h = prof[cel(p[vai] + q[vai] * alt * .002)] - p[vai] @ d - alt * .004 / np.maximum(cs[vai], .3)
        tapa = np.where(h > 0, np.exp(-np.maximum(h, 0) / (alt * .06)), 0); soma[vai] += cs[vai] * (1 - tapa); peso[vai] += cs[vai]
    m = np.ones(onde.shape, np.float32); m[yx] = soma / np.maximum(peso, 1e-6); return m


def ruido(p, esc, sem):
    """ruído suave no espaço, para não aparecer a emenda da textura"""
    q = p * esc + sem * 17.3; i = np.floor(q).astype(np.int64); f = q - i; f = f * f * (3 - 2 * f); r = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                h = ((i[..., 0] + dx) * 73856093 ^ (i[..., 1] + dy) * 19349663 ^ (i[..., 2] + dz) * 83492791) & 0xffff; h = (h * 40503 + 12345 & 0xffff) / 65535
                r = r + h * (f[..., 0] if dx else 1 - f[..., 0]) * (f[..., 1] if dy else 1 - f[..., 1]) * (f[..., 2] if dz else 1 - f[..., 2])
    return r.astype(np.float32)


def main(orig, leve, saida, espia=None):
    jo, bo = abrir(orig); jl, bl = abrir(leve); po = jo['meshes'][0]['primitives'][0]; pl = jl['meshes'][0]['primitives'][0]; mo = jo['materials'][po['material']]; ml = jl['materials'][pl['material']]
    Ph, Nh, peso, pontos = espalhar(jo, bo, po); Ph, Nh = tampar(Ph, peso), norm(tampar(Nh, peso))
    A = pl['attributes']; P, N, U = (acessor(jl, bl, A[k]).astype(np.float64) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0')); I = acessor(jl, bl, pl['indices']).reshape(-1, 3).astype(np.int64)
    pos, nor, tx, ty, tem = rasterizar(P, norm(N), U, I); dentro = tem > 0
    # o esqueleto automático pode ter mudado escala e lugar: acha o encaixe
    certo = (tem == 2) & (peso > 0); a, b = Ph[certo][::7], pos[certo][::7]; k = np.ones(len(a), bool)
    for _ in range(6):
        ca, cb = a[k].mean(0), b[k].mean(0); u, s, vt = np.linalg.svd((b[k] - cb).T @ (a[k] - ca)); R = (u * [1, 1, np.sign(np.linalg.det(u @ vt))]) @ vt; e = s.sum() / ((a[k] - ca) ** 2).sum(); err = np.linalg.norm((a - ca) @ R.T * e + cb - b, axis=1); k = err < max(np.median(err) * 3, 1e-5)
    alt = P[:, 1].max() - P[:, 1].min(); Ph2 = ((Ph - ca) @ R.T * e + cb).astype(np.float32); Nh = (Nh @ R.T).astype(np.float32); pontos = ((pontos - ca) @ R.T * e + cb).astype(np.float32); longe = np.linalg.norm(Ph2 - pos, axis=2) / alt
    print(f'  encaixe: escala {e:.4f}, diferença mediana {np.median(err) / alt:.5f} da altura; {(longe[certo] > .01).mean():.1%} foi movido depois (mãos fechadas)')
    # relevo no referencial de cada ponto da malha leve
    M = np.stack([tx, ty, nor], -1); M[~dentro] = np.eye(3); rel = np.linalg.solve(M.astype(np.float64) + np.eye(3) * 1e-6, Nh[..., None].astype(np.float64))[..., 0]; rel = rel / np.maximum(np.linalg.norm(rel, axis=2, keepdims=True), 1e-9)
    # onde a malha foi movida, ou a normal não bate, fica só o relevo fino pintado pela IA
    bom = (1 - suave(.006, .014, borrar(longe.astype(np.float32), 1.5))) * suave(.25, .6, rel[..., 2]) * dentro; xy = rel[..., :2] * bom[..., None]
    nt = cv2.resize(imagem(jo, bo, mo['normalTexture']['index']), (T, T), interpolation=cv2.INTER_AREA) * 2 - 1; xy = xy + np.stack([nt[..., 0], -nt[..., 1]], -1)  # o y do glTF aponta ao contrário
    c = np.linalg.norm(xy, axis=2, keepdims=True); xy = xy / np.maximum(c, 1e-6) * np.minimum(c, .93); print(f'  relevo médio {np.degrees(np.arcsin(c[dentro].mean())):.1f} graus; usado em {(bom[dentro] > .5).mean():.0%}')
    ao = tampar(sombra(Ph2, Nh, dentro, pontos, alt)[..., None], dentro)[..., 0]; ao = borrar(ao, .8); print(f'  sombra: média {ao[dentro].mean():.2f}, 5% mais fundos {np.quantile(ao[dentro], .05):.2f}')
    # tipo de material, pela cor e pelo lugar
    cor = imagem(jl, bl, ml['pbrMetallicRoughness']['baseColorTexture']['index']); grande = imagem(jo, bo, mo['pbrMetallicRoughness']['baseColorTexture']['index'])
    if grande.shape[0] > cor.shape[0] and np.abs(cv2.resize(grande, cor.shape[1::-1], interpolation=cv2.INTER_AREA) - cor).mean() < .02: cor = grande; print('  cor: usando a textura original, de', grande.shape[0])
    c2 = cv2.resize(cor, (T, T), interpolation=cv2.INTER_AREA); hsv = cv2.cvtColor(c2, cv2.COLOR_RGB2HSV); H, Sa, Va = hsv[..., 0], hsv[..., 1], hsv[..., 2]; y = (pos[..., 1] - P[:, 1].min()) / alt
    pele = ((H > 4) & (H < 31) & (Sa > .16) & (Sa < .62) & (Va > .5)).astype(np.uint8); rosto = (y > .8) & dentro
    fecha = cv2.morphologyEx(pele, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)); pele = np.where(rosto, pele, fecha).astype(np.float32); pele = cv2.medianBlur(pele, 5)
    cabelo = (rosto & (y > .845) & (pele < .5) & (Va < .42)).astype(np.float32); cinza = (Sa < .16) & (Va > .42) & (Va < .86) & (y < .84); metal = borrar(cinza.astype(np.float32), 1.2) if (c2[dentro].mean() < .35) else np.zeros((T, T), np.float32)
    rm = cv2.resize(imagem(jo, bo, mo['pbrMetallicRoughness']['metallicRoughnessTexture']['index']), (T, T), interpolation=cv2.INTER_AREA); aspIA = rm[..., 1]
    claro = suave(.75, .9, Va) * (Sa < .15); dourado = ((H > 32) & (H < 55) & (Sa > .35)).astype(np.float32); couro = ((H < 31) & (Va < .5) & (Sa > .35) & (cabelo < .5)).astype(np.float32)
    n1, n2, n3 = ruido(pos / alt, 9, 1), ruido(pos / alt, 38, 2), ruido(pos / alt, 150, 3)
    asp = .84 - .2 * claro - .3 * dourado - .28 * couro; asp = asp * (1 - pele) + (.5 + .1 * (n2 - .5)) * pele; asp = asp * (1 - cabelo) + .66 * cabelo; asp = asp * (1 - metal) + (.34 + .2 * (n2 - .5)) * metal; olho = rosto & (aspIA < np.median(aspIA[rosto & (pele > .5)]) - .22) & (pele < .5) & (cabelo < .5) & (borrar(pele, 14) > .45) & (y > .87); asp = np.where(olho, .15, asp) + .08 * (n3 - .5)
    print('  pele {:.0%}, cabelo {:.0%}, metal {:.0%}, tecido e couro: resto'.format(*(m[dentro].mean() for m in (pele, cabelo, metal))))
    # cor: manchas leves de sangue na pele, tecido e couro com uso, fios de cabelo mais claros por fora
    p3, cb3 = pele[..., None], cabelo[..., None]; f = np.ones((T, T, 3), np.float32); v = (n1 - .5) * .10 + (n2 - .5) * .09 + (n3 - .5) * .06
    f += p3 * (np.stack([v * .35, -v * .9, -v * .9], -1) - .035 * (n3 - .5)[..., None]); f += (1 - p3) * (1 - cb3) * (v * (1.1 - .75 * claro))[..., None]
    fio = (ruido(pos / alt * np.array([1, .14, 1]), 760, 5) - .5) * .65 + (ruido(pos / alt * np.array([1, .2, 1]), 330, 6) - .5) * .5; f += cb3 * (fio * .9 + (ao - ao[cabelo > .5].mean() if (cabelo > .5).any() else 0) * .9)[..., None]
    fundo = np.clip((1 - ao) * 1.1, 0, 1)[..., None]; f *= 1 - fundo * (p3 * np.array([.07, .18, .20]) + (1 - p3) * .25)  # a sombra da pele puxa para o vermelho
    gy, gx = np.gradient(borrar(fio.astype(np.float32), .7)); xy = xy + cb3 * np.clip(np.stack([-gx, -gy], -1) * 2.6, -.5, .5); c = np.linalg.norm(xy, axis=2, keepdims=True); xy = xy / np.maximum(c, 1e-6) * np.minimum(c, .93)  # fios no relevo
    for q in jl['meshes'][0]['primitives'][1:]:  # em volta da boca desenhada à parte, a pele fica como era, para não aparecer o remendo
        if jl['materials'][q['material']].get('name') != 'boca': continue
        B = acessor(jl, bl, q['attributes']['POSITION']); perto = np.nonzero(dentro & ((pos > B.min(0) - .02 * alt) & (pos < B.max(0) + .02 * alt)).all(2)); d = np.full((T, T), 1.0, np.float32)
        d[perto] = np.concatenate([np.linalg.norm(k[:, None] - B[None], axis=2).min(1) for k in np.array_split(pos[perto], 40)]) / alt; k = (1 - suave(.002, .012, d))[..., None]; f = 1 + (f - 1) * (1 - k); xy = xy * (1 - k * .9); ao = ao + (1 - ao) * k[..., 0]; asp = asp + (.5 - asp) * k[..., 0]
    # continua tudo para fora da borda de cada pedaço da textura, senão a emenda aparece como um risco
    borda = tampar(np.dstack([xy, ao, asp, pele, cabelo, metal, f]).astype(np.float32), dentro, 14); xy, ao, asp, pele, cabelo, metal, f = borda[..., :2], borda[..., 2], borda[..., 3], borda[..., 4], borda[..., 5], borda[..., 6], borda[..., 7:]
    cor = np.clip(cor * cv2.resize(f.astype(np.float32), cor.shape[1::-1], interpolation=cv2.INTER_LINEAR), 0, 1)
    dens = np.sqrt(np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1).sum() / np.abs(np.linalg.det(np.stack([U[I[:, 1]] - U[I[:, 0]], U[I[:, 2]] - U[I[:, 0]]], 1))).sum()) * 1.8 / alt
    jpg = lambda m, q: cv2.imencode('.jpg', (np.clip(m, 0, 1) * 255 + .5).astype(np.uint8)[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, q, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444])[1].tobytes()
    novas = {'cor': jpg(cor, 90), 'relevo': jpg(np.dstack([xy * .5 + .5, ao]), 92), 'mat': jpg(np.dstack([asp, np.maximum(pele, cabelo * .5), metal]), 88)}
    if espia:
        for n, d in novas.items(): open(f'{espia}_{n}.jpg', 'wb').write(d)
    # troca as imagens no .glb e guarda o resto como estava
    img = jl['textures'][ml['pbrMetallicRoughness']['baseColorTexture']['index']]['source']; partes = [bytes(bl[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]) for v in jl['bufferViews']]
    partes[jl['images'][img]['bufferView']] = novas['cor']; jl['images'][img]['mimeType'] = 'image/jpeg'
    def tex(d):
        partes.append(d); jl['bufferViews'].append({'buffer': 0}); jl['images'].append({'mimeType': 'image/jpeg', 'bufferView': len(partes) - 1}); s = jl['textures'][ml['pbrMetallicRoughness']['baseColorTexture']['index']].get('sampler')
        jl['textures'].append({'source': len(jl['images']) - 1, **({'sampler': s} if s is not None else {})}); return {'index': len(jl['textures']) - 1}
    ml['normalTexture'] = tex(novas['relevo']); ml['pbrMetallicRoughness']['metallicRoughnessTexture'] = tex(novas['mat']); ml['extras'] = {'detalhe': round(float(dens), 4)}
    bn = bytearray()
    for v, d in zip(jl['bufferViews'], partes): v['byteOffset'] = len(bn); v['byteLength'] = len(d); bn += d + b'\0' * (-len(d) % 4)
    jl['buffers'] = [{'byteLength': len(bn)}]; js = json.dumps(jl, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    open(saida, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(bn)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bn), 0x004E4942) + bn)
    print(f'  pronto: {(28 + len(js) + len(bn)) / 1e6:.1f} MB, {dens:.2f} m por UV')


if __name__ == '__main__': main(*sys.argv[1:])
