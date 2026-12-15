# Köpük Usta reklamı (1080x1920, 30 fps): HD oyun kayıtları + metin + seslendirme + sentez ASMR sesleri.
# Kullanım: python3 scripts/reklam-kurgu.py <hd-klasörü> <ses-klasörü> <efekt-klasörü> <çıktı.mp4>
import cv2, numpy as np, subprocess, sys, os
from PIL import Image, ImageDraw, ImageFont
HD, SES, SFX, OUT = sys.argv[1:5]
FF = '/usr/local/bin/ffmpeg'
W, H, FPS = 1080, 1920, 30
POP = '/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf'
F = lambda n: ImageFont.truetype(POP, n)
def ease(u): u = min(1, max(0, u)); return u * u * (3 - 2 * u)
def lin(t, a, b, x, y): return x + (y - x) * ease((t - a) / (b - a)) if b > a else y
_c = {}
def kare(d, n):
    n = int(max(1, n)); p = f'{HD}/{d}/{n:05d}.jpg'
    while not os.path.exists(p) and n > 1: n -= 1; p = f'{HD}/{d}/{n:05d}.jpg'
    if p not in _c:
        if len(_c) > 30: _c.clear()
        _c[p] = cv2.imread(p)
    return _c[p]
def kirp(img, cx, cy, gen, z=1.0):
    # css koordinatlarında merkez ve genişlik (kaynak 4x); 9:16 pencere
    s = 4; g = gen / z; h = g * 16 / 9
    x0, y0 = (cx - g / 2) * s, (cy - h / 2) * s
    M = np.float32([[W / (g * s), 0, -x0 * W / (g * s)], [0, W / (g * s), -y0 * W / (g * s)]])
    return cv2.warpAffine(img, M, (W, H), flags=cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE)
def tamkapla(img, z=1.0, cx=0.5, cy=0.5):
    h, w = img.shape[:2]; s = max(W / w, H / h) * z
    x0 = min(max(cx * w - W / s / 2, 0), w - W / s); y0 = min(max(cy * h - H / s / 2, 0), h - H / s)
    return cv2.warpAffine(img, np.float32([[s, 0, -x0 * s], [0, s, -y0 * s]]), (W, H), flags=cv2.INTER_AREA)
def yazi(fr, ogeler):
    im = Image.fromarray(cv2.cvtColor(fr, cv2.COLOR_BGR2RGB)); d = ImageDraw.Draw(im)
    for (metin, x, y, boy, renk, kontur, op) in ogeler:
        if op <= 0.01: continue
        f = F(int(boy))
        lay = Image.new('RGBA', im.size, (0, 0, 0, 0)); dl = ImageDraw.Draw(lay)
        dl.text((x, y), metin, font=f, fill=renk + (255,), anchor='mm', stroke_width=kontur, stroke_fill=(0, 0, 0, 255))
        if op < 1: lay.putalpha(lay.getchannel('A').point(lambda a: int(a * op)))
        im.paste(lay, (0, 0), lay)
    return cv2.cvtColor(np.array(im), cv2.COLOR_RGB2BGR)
def pop(t, a, b, boy):
    # zıplayarak gelen yazı: (boyut, opaklık)
    if t < a or t > b: return boy, 0
    u = (t - a) / 0.18
    sc = 1.0 if u >= 1 else 0.6 + 0.55 * np.sin(min(1, u) * np.pi / 2) - (0.15 * (u - 0.7) / 0.3 if u > 0.7 else 0)
    return boy * min(1.15, sc), min(1, (b - t) / 0.15)
def pill(fr, x, y, w, h, renk, op=1.0):
    ov = fr.copy(); cv2.rectangle(ov, (int(x - w / 2 + h / 2), int(y - h / 2)), (int(x + w / 2 - h / 2), int(y + h / 2)), renk, -1)
    cv2.circle(ov, (int(x - w / 2 + h / 2), int(y)), int(h / 2), renk, -1); cv2.circle(ov, (int(x + w / 2 - h / 2), int(y)), int(h / 2), renk, -1)
    return cv2.addWeighted(ov, op, fr, 1 - op, 0)
def flas(fr, t, a, guc=0.6, sure=0.25):
    if a <= t < a + sure:
        k = guc * (1 - (t - a) / sure); return cv2.addWeighted(fr, 1 - k, np.full_like(fr, 255), k, 0)
    return fr
def harita(t, tabla):
    # parça parça zaman → kare eşlemesi
    for (a, b, f0, f1) in tabla:
        if a <= t < b: return f0 + (f1 - f0) * (t - a) / (b - a)
    return tabla[-1][3]
MENU = cv2.imread(f'{HD}/menu.jpg'); HARITA = cv2.imread(f'{HD}/harita.jpg')
S = [3.2, 3.8, 3.8, 4.2, 4.5]
T0 = np.cumsum([0] + S)
TOPLAM = T0[-1]
def cerceve(T):
    if T < T0[1]:  # 1) KANCA: çamurlu araba → parlama
        t = T
        fr = kirp(kare('hook', 5 + t * 28.5), 215, 545, 362, lin(t, 0, 3.2, 1.0, 1.07))
        fr = flas(fr, t, 2.72, 0.55)
        b1, o1 = pop(t, 0.12, 2.3, 92)
        b2, o2 = pop(t, 2.75, 3.2, 120)
        return yazi(fr, [('BU ÇAMURUN', 540, 330, b1, (255, 255, 255), 9, o1), ('ALTINDA NE VAR?', 540, 450, b1, (255, 214, 10), 9, o1), ('PIRIL PIRIL! ✨'.replace(' ✨', ''), 540, 400, b2, (255, 214, 10), 10, o2)])
    if T < T0[2]:  # 2) TAKSİ: sil → köpükle → durula → parlat
        t = T - T0[1]
        f = harita(t, [(0, 0.8, 8, 70), (0.8, 1.6, 73, 130), (1.6, 2.45, 135, 200), (2.45, 3.8, 200, 216)])
        fr = kirp(kare('taksi', f), 215, 545, 362, 1.02)
        fr = flas(fr, t, 2.55, 0.45)
        og = []
        for (m, a, b, r) in [('SİL', 0.1, 0.8, (255, 255, 255)), ('KÖPÜKLE', 0.85, 1.6, (120, 220, 255)), ('DURULA', 1.65, 2.45, (255, 255, 255)), ('PARLAT!', 2.5, 3.8, (255, 214, 10))]:
            bb, oo = pop(t, a, b, 130); og.append((m, 540, 400, bb, r, 10, oo))
        return yazi(fr, og)
    if T < T0[3]:  # 3) HURDA → EFSANE
        t = T - T0[2]
        f = harita(t, [(0, 0.3, 1, 1), (0.3, 1.3, 1, 80), (1.3, 1.6, 80, 112), (1.6, 2.3, 113, 150), (2.3, 3.8, 150, 222)])
        fr = kirp(kare('hurda', f), 215, 545, 362, 1.02)
        fr = flas(fr, t, 2.95, 0.5)
        b1, o1 = pop(t, 0.05, 1.5, 120); b2, o2 = pop(t, 2.9, 3.8, 130)
        og = [('HURDA', 540, 400, b1, (230, 70, 60), 10, o1), ('EFSANE!', 540, 400, b2, (255, 214, 10), 10, o2)]
        if 1.45 < t < 2.9: og.append(('PASINI SÖK · BOYA · CİLALA', 540, 400, 64, (255, 255, 255), 7, min(1, (t - 1.45) / 0.15, (2.9 - t) / 0.15)))
        return yazi(fr, og)
    if T < T0[4]:  # 4) İSTANBUL haritası
        t = T - T0[3]
        fr = tamkapla(HARITA, lin(t, 0, 4.2, 2.1, 1.45), 0.47, lin(t, 0, 4.2, 0.45, 0.42))
        b1, o1 = pop(t, 0.2, 4.2, 96)
        return yazi(fr, [('BABANDAN KALAN DÜKKÂNI', 540, 260, 70, (255, 255, 255), 8, min(1, t / 0.2)), ("İSTANBUL'UN EN İYİSİ YAP", 540, 370, b1 * 0.8, (255, 214, 10), 9, o1)])
    t = T - T0[4]  # 5) KAPANIŞ
    fr = tamkapla(MENU, lin(t, 0, 4.5, 1.55, 1.42), 0.5, 0.25)
    fr = cv2.addWeighted(fr, 1, np.zeros_like(fr), 0, 0)
    fr[1150:] = (fr[1150:] * 0.35).astype(np.uint8)
    fr = flas(fr, t, 0.0, 0.5, 0.3)
    p = 1 + 0.04 * np.sin(t * 7) if t > 1.4 else 1
    op = min(1, max(0, (t - 1.1) / 0.25))
    if op > 0: fr = pill(fr, 540, 1420, 820 * p, 150 * p, (10, 214, 255), op)
    return yazi(fr, [('ŞİMDİ ÜCRETSİZ İNDİR', 540, 1420, 70 * p, (20, 20, 25), 0, op), ('App Store', 540, 1590, 64, (255, 255, 255), 6, min(1, max(0, (t - 1.5) / 0.25))), ('Köpük Usta: Oto Yıkama', 540, 1700, 46, (220, 220, 220), 4, min(1, max(0, (t - 1.7) / 0.25)))])
# görüntü
tmpv = OUT.replace('.mp4', '-v.mp4')
if not os.path.exists(tmpv) or os.environ.get('YENI'):
  pr = subprocess.Popen([FF, '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-pix_fmt', 'yuv420p', tmpv], stdin=subprocess.PIPE)
  n = int(round(TOPLAM * FPS))
  for i in range(n): pr.stdin.write(cerceve(i / FPS).tobytes())
  pr.stdin.close(); pr.wait()
  print('görüntü', n, 'kare', TOPLAM, 'sn')
# ses: seslendirme + müzik + sentez ASMR
V = [('k1', 0.15), ('k2', 3.3), ('k3', 7.1), ('k4', 10.9), ('k5', 15.25)]
ins, fc, lab = [], [], []
def ekle(src, o, v, f=''):
    i = 1 + sum(1 for x in ins if x == '-i'); ins.extend(src); fc.append(f'[{i}:a]{f}{"," if f else ""}adelay={int(o*1000)}|{int(o*1000)},volume={v}[s{i}]'); lab.append(f'[s{i}]')
for k, o in V: ekle(['-i', f'{SES}/anlatici-{k}.mp3'], o, 1.9)
ekle(['-stream_loop', '-1', '-t', str(TOPLAM), '-i', f'{SFX}/giris_trap.wav'], 0, 0.26)
def gurultu(renk, a, b, v, f):
    ekle(['-f', 'lavfi', '-t', str(b - a), '-i', f'anoisesrc=color={renk}:sample_rate=44100:amplitude=0.6'], a, v, f + f',afade=t=in:d=0.08,afade=t=out:st={max(0,b-a-0.15)}:d=0.15')
gurultu('pink', 0.12, 2.7, 0.55, 'highpass=f=900,lowpass=f=7000,tremolo=f=5:d=0.25')        # hortum
gurultu('pink', 3.3, 4.1, 0.5, 'highpass=f=900,lowpass=f=7000')                              # sil
gurultu('brown', 4.1, 4.9, 0.9, 'bandpass=f=700:width_type=h:w=900,tremolo=f=14:d=0.8')     # köpük
gurultu('pink', 4.9, 5.75, 0.55, 'highpass=f=700,lowpass=f=8000')                             # durula
gurultu('white', 7.4, 8.4, 0.35, 'highpass=f=2500,tremolo=f=30:d=0.6')                       # taşlama
gurultu('pink', 8.7, 9.4, 0.35, 'highpass=f=3000')                                            # boya spreyi
for (f, o, v) in [('chime', 2.72, 0.7), ('cash', 2.95, 0.6), ('whoosh', 3.15, 0.6), ('chime', 5.85, 0.7), ('cash', 6.1, 0.5), ('whoosh', 6.95, 0.6), ('chime', 9.95, 0.8), ('cash', 10.2, 0.5), ('whoosh', 10.75, 0.6), ('swell', 13.6, 0.4), ('whoosh', 14.95, 0.6), ('win', 15.05, 0.5)]:
    ekle(['-i', f'{SFX}/{f}.wav'], o, v)
fcs = ';'.join(fc) + ';' + ''.join(lab) + f'amix=inputs={len(lab)}:normalize=0,alimiter=limit=0.95,atrim=0:{TOPLAM}[a]'
subprocess.run([FF, '-y', '-v', 'error', '-i', tmpv, *ins, '-filter_complex', fcs, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', OUT], check=True)
os.remove(tmpv)
print('✅', OUT)
