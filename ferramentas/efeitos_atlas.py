"""Transforma as animações CC0 da Unity Labs (EXR em HDR) nos atlas de efeitos do jogo.

Baixe os "flipbooks" de https://unity.com/blog/engine-platform/free-vfx-image-sequences-flipbooks, extraia e rode:
    uv run --no-project --with numpy --with pillow python ferramentas/efeitos_atlas.py PASTA_BAIXADA texturas
Saída: vermelho e verde = calor em escala log (0 a 32), azul = luz da fumaça, alfa = transparência.
A cor do fogo é feita no shader (src/energia.js), por isso um atlas serve para fogo, ki roxo ou energia preta.
"""
import glob, os, struct, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image


def exr(f):
    """EXR de linhas, sem compressão. Os da Unity com alfa trazem errado o tamanho da lista de canais, e os leitores comuns recusam."""
    d = open(f, 'rb').read(); p = 8; canais = []; at = {}
    def texto(p):
        q = d.index(b'\0', p); return d[p:q].decode('latin1'), q + 1
    while d[p]:
        nome, p = texto(p); _, p = texto(p); k = struct.unpack_from('<i', d, p)[0]; p += 4
        if nome == 'channels':
            q = p
            while d[q]:
                e = d.index(b'\0', q); canais.append((d[q:e].decode(), struct.unpack_from('<i', d, e + 1)[0])); q = e + 17
            k = q + 1 - p
        at[nome] = d[p:p + k]; p += k
    if at['compression'][0]: raise ValueError(f'{f}: EXR comprimido')
    x0, y0, x1, y1 = struct.unpack('<4i', at['dataWindow']); L, A = x1 - x0 + 1, y1 - y0 + 1
    tam = {1: 2, 2: 4, 0: 4}; tipo = {1: '<f2', 2: '<f4', 0: '<u4'}; linha = sum(tam[t] for _, t in canais) * L; base = len(d) - A * (linha + 8)
    o = {n: np.zeros((A, L), np.float32) for n, _ in canais}
    for i in range(A):
        a = base + i * (linha + 8); y = struct.unpack_from('<i', d, a)[0] - y0; a += 8
        for n, t in canais: o[n][y] = np.frombuffer(d, tipo[t], L, a); a += tam[t] * L
    return o


calor = lambda x: np.log2(1 + 4 * np.clip(x, 0, 32)) / np.log2(1 + 4 * 32)


def grava(saida, h, s, a, q=86):
    im = np.stack([h, h, s, a], -1); im = (np.clip(im, 0, 1) * 255 + 0.5).astype(np.uint8)
    Image.fromarray(im, 'RGBA').save(saida, quality=q, method=5, exact=True); return f'{os.path.basename(saida)} {im.shape[1]}x{im.shape[0]} {os.path.getsize(saida) // 1024} KB'


def explosao(ent, sai):  # fogo e fumaça juntos: a fumaça é cinza e escura, o resto é calor
    c = exr(ent); m = np.clip(np.minimum(np.minimum(c['R'], c['G']), c['B']), 0, 0.12)
    return grava(sai, calor((c['R'] - m) * (c['A'] > 0.004)), m / 0.12, c['A'])


def fogo(ent, sai, ganho):  # só calor: a transparência vem dele mesmo
    h = exr(ent)['R'] * ganho; return grava(sai, calor(h), h * 0, np.clip(h * 1.5, 0, 1))


def fumaca(ent, sai):
    c = exr(ent); return grava(sai, c['R'] * 0, c['R'] / 0.5, c['A'], 80)


if __name__ == '__main__':
    de, para = sys.argv[1:3]; acha = lambda n: glob.glob(os.path.join(de, '**', n), recursive=True)[0]; em = lambda n: os.path.join(para, n + '.webp')
    T = [(explosao, 'Explosion02HD_5x5.exr', 'fx_explosao'), (explosao, 'Explosion00_5x5.exr', 'fx_estouro'), (fogo, 'FireBall01-temperature_8x8.exr', 'fx_fogo', 0.5), (fogo, 'Flame03-hollow-temperature_16x4.exr', 'fx_chama', 3), (fumaca, 'WispySmoke01_8x8.exr', 'fx_fumaca')]
    with ThreadPoolExecutor(5) as ex: print('\n'.join(ex.map(lambda t: t[0](acha(t[1]), em(t[2]), *t[3:]), T)))
