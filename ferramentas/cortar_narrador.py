"""Corta guardados/narrador.mp3 (a voz do narrador, feita pelo Boris) nas falas do jogo. Uso: python3 ferramentas/cortar_narrador.py  (precisa de ffmpeg e numpy)
Cada fala é uma lista de trechos em segundos; dois trechos são emendados com uma pausa curta."""
import pathlib, shutil, subprocess
import numpy as np
R = pathlib.Path(__file__).resolve().parent.parent; SR = 44100; PAUSA = 0.16
FALAS = {
    'dedos': [(0.21, 1.29)], 'marcao': [(1.89, 2.86)], 'boris': [(3.76, 4.44)], 'prontos': [(5.17, 5.89)], 'lutem': [(6.46, 6.94)], 'ko': [(7.66, 8.73)],
    'vence_dedos': [(9.47, 10.96)], 'vence_marcao': [(11.64, 14.41)], 'vence_boris': [(15.09, 16.43)], 'perfeito': [(17.23, 18.07), (18.63, 20.07)],
    'ultimate': [(20.71, 21.76)], 'ult_dedos': [(22.39, 23.36)], 'ult_marcao': [(24.07, 24.90), (25.48, 26.90)], 'ult_boris': [(27.97, 29.98)],
}
ALVO = {'ultimate': -11.5, 'ult_dedos': -13, 'ult_marcao': -13, 'ult_boris': -13}  # as outras ficam em -15 dB
x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', R / 'guardados/narrador.mp3', '-ar', str(SR), '-ac', '1', '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32)
rms = lambda y: 20 * np.log10(np.sqrt((y ** 2).mean()) + 1e-9)
for nome, partes in FALAS.items():
    y = []
    for i, (a, b) in enumerate(partes):
        p = x[max(0, int((a - 0.04) * SR)):int((b + 0.12) * SR)].copy(); p *= 10 ** ((-24 - rms(p)) / 20)  # iguala os trechos emendados
        n = int(0.02 * SR); p[:n] *= np.linspace(0, 1, n); n = int(0.08 * SR); p[-n:] *= np.linspace(1, 0, n)
        if i: y.append(np.zeros(int(PAUSA * SR), np.float32))
        y.append(p)
    y = np.concatenate(y); g = ALVO.get(nome, -15) - rms(y); d = R / f'vozes/narrador/narrador_{nome}.mp3'
    for _ in range(3):  # o limitador come um pouco do volume: corrige
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', f'volume={g:.2f}dB,alimiter=limit=0.87:attack=2:release=60:level=disabled', '-b:a', '128k', d], input=y.astype(np.float32).tobytes(), check=True)
        z = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', d, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True).stdout, np.float32); g += min(4, ALVO.get(nome, -15) - rms(z))
    if nome in ('dedos', 'marcao', 'boris'): shutil.copy(d, R / f'vozes/{nome}.mp3')  # cópia usada se a pasta não puder ser listada
    print(f'{nome:13} {len(z) / SR:5.2f} s  {rms(z):6.1f} dB  pico {abs(z).max():.2f}')
