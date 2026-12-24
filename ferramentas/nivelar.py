"""Nivela o volume das falas dubladas. Uso: python3 nivelar.py pasta_original pasta_do_jogo
Aproxima cada fala do alvo sem igualar tudo: grito continua mais forte que fala calma."""
import subprocess, sys, re, pathlib
ALVO, FORCA, TETO = -17.5, 0.75, 9.0
ent, sai = map(pathlib.Path, sys.argv[1:3]); sai.mkdir(parents=True, exist_ok=True)
def media(f):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-i', f, '-af', 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.search(r'mean_volume: (\S+)', r)[1])
for f in sorted(ent.glob('*.wav')):
    m = media(f); g = max(-4.0, min(TETO, (ALVO - m) * FORCA)); d = sai / f.name
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f, '-af', f'highpass=f=70,volume={g:.2f}dB,alimiter=limit=0.89:attack=3:release=60:level=disabled', '-c:a', 'pcm_s16le', d], check=True)
    print(f'{f.name:34} {m:6.1f} -> {media(d):6.1f} dB')
