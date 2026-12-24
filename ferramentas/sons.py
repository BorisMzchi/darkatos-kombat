"""Monta os efeitos sonoros em sons/ a partir dos pacotes CC0 listados em sons/CREDITOS.md.
Uso: python3 sons.py pasta_com_os_pacotes_extraidos ../sons      (precisa de numpy e ffmpeg)
Cada versão é uma soma de camadas: (arquivo, volume, {ini: corta o começo, dur, vel: <1 mais grave e lento, em: atraso, ha/lp: filtros, sai: fade final})"""
import subprocess, sys, glob, os
import numpy as np
D, OUT = sys.argv[1], sys.argv[2]; R = 44100; os.makedirs(OUT, exist_ok=True); usados = set(); rng = np.random.default_rng(7)
def acha(n):
    L = [f for f in glob.glob(f'{D}/**/{n}*', recursive=True) if 'MACOSX' not in f and f.lower().endswith(('.ogg', '.wav', '.flac'))]
    if not L: raise SystemExit('não achei ' + n)
    f = sorted(L, key=len)[0]; usados.add(os.path.relpath(f, D)); return f
def le(n, ini=None, dur=None, vel=1, ha=0, lp=0, sai=None):
    fl = [f'asetrate={int(R * vel)}', f'aresample={R}'] + ([f'highpass=f={ha}'] if ha else []) + ([f'lowpass=f={lp}'] if lp else [])
    a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', acha(n), '-ac', '1', '-af', f'aresample={R},' + ','.join(fl), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
    if ini is None: ini = max(0, np.argmax(abs(a) > abs(a).max() * 0.06) / R - 0.004)   # começa no ataque: nada de atraso
    a = a[int(ini * R):]; a = a[:int(dur * R)] if dur else a; a = a.copy(); a /= abs(a).max() + 1e-9
    k = min(len(a), int(0.002 * R)); a[:k] *= np.linspace(0, 1, k); k = min(len(a), int((sai if sai is not None else 0.03) * R)); a[len(a) - k:] *= np.linspace(1, 0, k) ** 1.5; return a
def soma(cam):
    P = [];
    for n, v, *o in cam: o = dict(o[0]) if o else {}; e = o.pop('em', 0); P.append((int(e * R), v * le(n, **o)))
    s = np.zeros(max(i + len(a) for i, a in P))
    for i, a in P: s[i:i + len(a)] += a
    return s
def corta(a, piso=0.0015):
    f = len(a) - np.argmax(abs(a[::-1]) > abs(a).max() * piso * 3); a = a[:f].copy(); k = min(len(a), 900); a[len(a) - k:] *= np.linspace(1, 0, k); return a
def forca(a): # volume percebido: trecho mais forte de 60 ms, sem os graves que caixa pequena não toca
    F = np.fft.rfft(a); f = np.fft.rfftfreq(len(a), 1 / R); b = np.fft.irfft(F * (f**2 / (f**2 + 220**2)), len(a)); h = int(0.06 * R); c = np.convolve(b**2, np.ones(h) / h, 'same'); return 10 * np.log10(c.max() + 1e-12)
def grava(nome, a, alvo):
    a = a * 10 ** ((alvo - forca(a)) / 20); a = np.where(abs(a) > 0.6, np.sign(a) * (0.6 + 0.35 * np.tanh((abs(a) - 0.6) / 0.35)), a)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-c:a', 'libvorbis', '-q:a', '5', f'{OUT}/{nome}.ogg'], input=a.astype(np.float32).tobytes(), check=True)
    print(f'{nome:14} {len(a) / R:5.2f}s  força {forca(a):6.1f}  pico {abs(a).max():.2f}')
def laco(cam, dur, junta=0.35): # som contínuo: o fim se mistura com o começo, sem emenda
    s = soma(cam); n, j = int(dur * R), int(junta * R); s = s[:n + j]; assert len(s) == n + j, 'curto demais para o laço'; w = np.sqrt(np.linspace(0, 1, j)); c = s[:n].copy(); c[:j] = s[:j] * w + s[n:] * w[::-1]; return c
def eco(a, seg=1.2, v=0.25): # cauda de ambiente aberto
    n = int(seg * R); ir = rng.standard_normal(n) * np.exp(-np.arange(n) / R * 5 / seg); ir = np.convolve(ir, np.ones(10) / 10, 'same'); L = len(a) + n; M = 1 << (L - 1).bit_length(); w = np.fft.irfft(np.fft.rfft(a, M) * np.fft.rfft(ir, M), M)[:L]; w *= abs(a).max() / abs(w).max() * v; w[:len(a)] += a; return w

med, pes = [f'impact_punch_medium_00{i}' for i in range(5)], [f'impact_punch_heavy_00{i}' for i in range(5)]
est = ['thwack-06', 'qubodupPunch05', 'thwack-07', 'qubodupPunch01', 'qubodupImpactMeat02']; W = 'swish-%d'
SONS = { # nome: (força, [versões])
  'soco': (-17, [[(med[i], 1), (est[i], .75, dict(dur=.3)), ('thwack-01', .16, dict(vel=.8 + i * .06, dur=.14))] for i in range(5)]),
  'chute': (-16, [[(pes[i], 1, dict(vel=1.1)), (est[(i + 2) % 5], .85, dict(vel=.82, dur=.36)), (W % (3 + i), .35, dict(vel=.7, em=0))] for i in range(4)]),
  'forte': (-12.5, [[(pes[i], 1), (est[i], .9, dict(vel=.78)), ('BlastImpact_0%d' % (i + 1), .6), ('lowFrequency_explosion_001', .75, dict(vel=1.1, em=.01)), ('explosionCrunch_000', .35, dict(vel=1.1, sai=.3))] for i in range(3)]),
  'vento': (-27, [[(W % i, 1, dict(vel=.55 + .04 * k)), ('sfx100v2_air_03', .12, dict(vel=1.1))] for k, i in enumerate((3, 4, 7, 8, 9))]),
  'defesa': (-19, [[('impactMetal_00%d' % i, .7, dict(vel=1.15)), (med[i], .8), ('bfh1_metal_hit_0%d' % (i + 2), .3, dict(vel=.8, dur=.2))] for i in (0, 2, 4)]),
  'rajada': (-21, [[('Shoot_0%d_' % i, 1, dict(vel=1.12, dur=.4, sai=.2)), ('laserSmall_00%d' % i, .25, dict(vel=.7, lp=3500))] for i in (1, 2, 3, 4)]),
  'dash': (-21, [[(W % a, 1, dict(vel=.32)), ('sfx100v2_air_02', .4, dict(dur=.5, sai=.4, vel=.8)), ('Wind Spell Impact 5', .5, dict(dur=.6, sai=.45))] for a in (7, 9, 5)]),
  'sumir': (-21, [[('teleport_01', 1, dict(vel=v)), (W % a, .8, dict(vel=.5))] for v, a in ((1.25, 11), (1.4, 10), (1.1, 3))]),
  'zap': (-20, [[('laserSmall_00%d' % i, .8, dict(vel=.75)), ('ElectroZap', .7, dict(vel=1.2, ha=300))] for i in (0, 2, 4)]),
  'falhou': (-23, [[('error_006', 1, dict(vel=.85)), ('error_005', .6, dict(vel=.9, em=.09))]]),
  'pronto': (-25, [[('confirmation_001', 1, dict(vel=1.1)), ('confirmation_002', .25, dict(vel=.8, em=.05))]]),
  'carga': (-19, [[('Retro Charge Magic 11', .55, dict(vel=.8)), ('Retro Charge StereoUP 12', .8), ('spaceEngineLow_000', .4, dict(dur=1.1, sai=.5))]]),
  'raio': (-13, [[('laserLarge_00%d' % i, .7, dict(vel=.6)), ('Laser Beam %d' % b, 1, dict(ini=t, dur=1.7, sai=.7)), ('lowFrequency_explosion_000', .7), ('Laser Beam 1', .5, dict(ini=.2, dur=1.6, sai=.8))] for i, b, t in ((0, 3, 1.2), (3, 5, .3))]),
  'tremor': (-18, [[('Earth Spell Impact %d' % i, 1, dict(vel=.85, dur=1.3, sai=.6)), ('lowFrequency_explosion_000', .7, dict(vel=.8))] for i in (2, 4)] + [[('bfh1_rock_falling_01', .4, dict(vel=.7)), ('Earth Spell Impact 3', 1, dict(vel=.8, dur=1.3, sai=.6))]]),
  'planeta': (-10, [[('Retro Explosion Long 02', 1, dict(vel=.8)), ('Earth Spell Impact 5', .9, dict(vel=.6)), ('explosionCrunch_004', .9, dict(vel=.6)), ('Fire Spell Impact 2', .7, dict(vel=.6, em=.3)), ('sfx100v2_thunder_01', .5, dict(vel=.7, em=.5))]]),
  'explosao': (-13.5, [[('explosionCrunch_00%d' % c, .8), ('Fire Spell Impact %d' % f, .8, dict(ini=t, dur=1.5, sai=.8)), ('lowFrequency_explosion_000', .7), ('cannon_0%d' % k, .4)] for c, f, t, k in ((1, 1, .47, 1), (3, 4, .16, 2), (2, 3, .45, 4), (4, 5, .42, 1))]),
  'gelo': (-18, [[('Ice Spell Impact %d' % i, 1, dict(ini=t, dur=1.1, sai=.6)), ('bfh1_glass_breaking_0%d' % g, .45, dict(vel=1.1))] for i, t, g in ((1, .5, 1), (2, .45, 3), (4, .4, 6))]),
  'contra': (-14, [[('sword_clash.%d.' % i, .35, dict(vel=.55, sai=.2)), (pes[i], 1), ('impactMetal_003', .7, dict(vel=1.3)), ('forceField_00%d' % i, .45, dict(vel=1.4))] for i in (1, 2, 4)]),
  'lamina': (-22, [[('knife_slice' + s, .5, dict(vel=v, lp=7000)), (W % a, .9, dict(vel=.6))] for s, v, a in (('_', .95, 4), ('2_', .9, 7), ('_', .85, 9))]),
  'cortou': (-15, [[('knife_slice2', .55, dict(ini=.24, vel=.9, lp=9000)), ('qubodupImpactMeat0%d' % m, .9, dict(vel=v)), (med[i], .8), ('sword.%d.' % s, .22, dict(vel=.7, lp=8000))] for m, v, i, s in ((2, 1, 0, 4), (2, .85, 2, 6), (2, 1.12, 4, 3))]),
  'saca': (-22, [[('sword.%d.' % i, .8, dict(vel=.72, lp=9000)), (W % 7, .4, dict(vel=.6))] for i in (1, 4)]),
  'clique': (-23, [[('lock_02', 1, dict(vel=.9)), ('sword.6.', .25, dict(vel=.75, em=.02, lp=8000))]]),
  'eletrico': (-20, [[('Retro Electric Sparks %s' % n, 1, dict(ini=t, dur=.5, sai=.25, vel=.85)), ('ElectroZap', .6, dict(vel=v))] for n, t, v in (('01', .05, .9), ('22', .04, 1), ('22', .25, .8))]),
  'fogo': (-19, [[('Fire Spell Impact %d' % i, 1, dict(ini=t, dur=.55, sai=.35, vel=1.15)), (W % 5, .3, dict(vel=.45))] for i, t in ((3, .42), (5, .38), (2, .75))]),
  'fogao': (-14, [[('Fire Spell Impact 1', .9, dict(ini=.47, dur=1.5, sai=.8)), ('Fire Spell Impact 2', .9, dict(ini=.7, dur=1.5, sai=.8)), ('cannon_02', .35)]]),
  'asa': (-20, [[(W % a, 1, dict(vel=.2)), ('Wind Spell Impact 2', .6, dict(ini=t, dur=.6, sai=.4)), ('paper_02', .1, dict(vel=.6))] for a, t in ((7, .75), (3, .9))]),
  'trovao': (-13, [[('Lightning Spell Impact %d' % i, 1, dict(ini=t, dur=2.4, sai=1.2)), ('explosionCrunch_00%d' % i, .5, dict(vel=.8)), ('sfx100v2_thunder_01', .55, dict(ini=.95, dur=3, sai=1.6))] for i, t in ((1, .45), (2, .95), (3, .55))]),
  'menu': (-28, [[('drop_002', 1, dict(vel=1.15)), ('select_002', .7)]]),
}
if __name__ == '__main__':
    for f in glob.glob(OUT + '/*.ogg'):
        if not os.path.basename(f).startswith(('flash_', 'tempestade_', 'olhos_', 'pouso_', 'astro_', 'blast_', 'katana_', 'esp_', 'punho_', 'barreira_', 'voo_', 'decola_', 'escolhe_', 'relampago_', 'sopro_')): os.remove(f)  # áudios mandados pelo Boris (originais em guardados/)
    for n, (alvo, vs) in SONS.items():
        for i, v in enumerate(vs): grava(f'{n}_{i + 1}', corta(soma(v)), alvo)
    g = soma([('gong_02', 1, dict(vel=.5)), ('gong_01', .5, dict(vel=.55)), ('bell_01', .08, dict(vel=.35))]); grava('gongo_1', corta(eco(g, 1.6, .3)), -17)
    for i, c in enumerate(([('creature_roar_03', 1, dict(vel=.5)), ('roar_05', .9, dict(vel=.55, em=.1)), ('monster_20', .5, dict(vel=.6)), ('monster_19', .3, dict(vel=.55, em=.05))], [('monster_07', .8, dict(vel=.6)), ('roar_02', 1, dict(vel=.45)), ('monster_20', .6, dict(vel=.5, em=.1)), ('monster_01', .3, dict(vel=.5))])): grava(f'fera_{i + 1}', corta(eco(soma(c), 1.8, .35)), -13)
    grava('ki_laco', laco([('spaceEngineLow_000', 1, dict(ini=.3, sai=0)), ('thrusterFire_002', .8, dict(ini=.3, sai=0, vel=1.0)), ('Laser Beam 5', .3, dict(ini=1.5, dur=4.5, sai=0))], 3.2), -24)
    grava('laser_laco', laco([('Laser Beam 1', .8, dict(ini=.35, dur=2.0, sai=0)), ('Laser Beam 3', .9, dict(ini=1.6, dur=2.0, sai=0, vel=1.2))], 1.6, .3), -20)
    open(OUT + '/usados.txt', 'w').write('\n'.join(sorted(usados)) + '\n')
