# Reklam için telifsiz, neşeli arka plan müziği sentezi (C–G–Am–F, 104 BPM): pluck arpej, pad, bas, davul, shaker.
import numpy as np, wave, sys
SR = 44100; BPM = 104; OUT = sys.argv[1]; SURE = float(sys.argv[2]) if len(sys.argv) > 2 else 32
beat = 60 / BPM; N = int(SURE * SR); mix = np.zeros(N)
rng = np.random.default_rng(7)
def nota(m): return 440 * 2 ** ((m - 69) / 12)
def ekle(sig, t):
    i = int(t * SR); j = min(N, i + len(sig))
    if i < N: mix[i:j] += sig[: j - i]
def pluck(f, d=0.6, v=0.18):
    t = np.arange(int(d * SR)) / SR
    s = sum((0.6 ** k) * np.sin(2 * np.pi * f * (k + 1) * t) for k in range(5))
    return v * s * np.exp(-t * 6) * np.minimum(1, t * 400)
def pad(fs, d, v=0.05):
    t = np.arange(int(d * SR)) / SR
    s = sum(np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 2.003 * t) for f in fs)
    env = np.minimum(1, t / 0.4) * np.minimum(1, (d - t) / 0.4)
    return v * s * env
def bas(f, d, v=0.22):
    t = np.arange(int(d * SR)) / SR
    return v * np.sin(2 * np.pi * f * t) * np.exp(-t * 2.5) * np.minimum(1, t * 200)
def kick(v=0.55):
    t = np.arange(int(0.35 * SR)) / SR
    return v * np.sin(2 * np.pi * (50 + 90 * np.exp(-t * 30)) * t) * np.exp(-t * 9)
def clap(v=0.22):
    t = np.arange(int(0.2 * SR)) / SR
    n = rng.standard_normal(len(t)); n = np.convolve(n, np.ones(3) / 3, 'same')
    return v * n * np.exp(-t * 25)
def shaker(v=0.05):
    t = np.arange(int(0.06 * SR)) / SR
    n = rng.standard_normal(len(t)); n = n - np.convolve(n, np.ones(8) / 8, 'same')
    return v * n * np.exp(-t * 60)
AK = [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]]   # C G Am F
BASN = [36, 43, 45, 41]
bar = 4 * beat
nbar = int(SURE / bar) + 1
for b in range(nbar):
    ak = AK[b % 4]; t0 = b * bar
    ekle(pad([nota(m) for m in ak], bar + 0.3), t0)
    ekle(bas(nota(BASN[b % 4]), beat * 1.5), t0); ekle(bas(nota(BASN[b % 4]), beat * 1.5), t0 + 2 * beat)
    desen = [0, 1, 2, 1, 0, 2, 1, 2]
    for k in range(8):
        m = ak[desen[k]] + 12 + (12 if k in (3, 7) else 0)
        ekle(pluck(nota(m), 0.5, 0.11 if k % 2 else 0.15), t0 + k * beat / 2)
    for k in range(4):
        if k in (0, 2): ekle(kick(), t0 + k * beat)
        if k in (1, 3): ekle(clap(), t0 + k * beat)
    for k in range(16): ekle(shaker(0.06 if k % 2 else 0.035), t0 + k * beat / 4)
mix = np.tanh(mix * 1.2) * 0.8
fade = int(1.0 * SR); mix[-fade:] *= np.linspace(1, 0, fade)
pcm = (np.clip(mix, -1, 1) * 32767).astype(np.int16)
with wave.open(OUT, 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('müzik', OUT, SURE)
