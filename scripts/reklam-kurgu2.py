# Köpük Usta reklamı v2 (1080x1920, 30 fps): haritadan Karaköy'e dalış → dükkân → yıkama → Köpükgram → hurda → kapanış.
# Kasmasızlık: oyun kareleri yalnızca tam sayı adımlarla (1x/2x) kullanılır; kare tekrarı ya da düzensiz atlama yok.
# Kullanım: python3 scripts/reklam-kurgu2.py <hd2> <hd(menu/harita)> <ses> <efekt> <müzik.wav> <çıktı.mp4>
import cv2, numpy as np, subprocess, sys, os
from PIL import Image, ImageDraw, ImageFont
HD, HD1, SES, SFX, MUZ, OUT = sys.argv[1:7]
FF = '/usr/local/bin/ffmpeg'; W, H, FPS = 1080, 1920, 30
F = lambda n: ImageFont.truetype('/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf', int(n))
def ease(u): u = min(1, max(0, u)); return u * u * (3 - 2 * u)
def lin(t, a, b, x, y): return x + (y - x) * ease((t - a) / (b - a))
_c = {}
def kare(d, n):
    p = f'{HD}/{d}/{int(n):05d}.jpg'
    if p not in _c:
        if len(_c) > 20: _c.clear()
        _c[p] = cv2.imread(p)
    return _c[p]
def kirp(img, cx, cy, gen, z=1.0):
    s = 4; g = gen / z; h = g * 16 / 9; k = W / (g * s)
    return cv2.warpAffine(img, np.float32([[k, 0, -(cx - g / 2) * s * k], [0, k, -(cy - h / 2) * s * k]]), (W, H), flags=cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE)
def kapla(img, z, cx, cy):
    h, w = img.shape[:2]; s = max(W / w, H / h) * z
    x0 = min(max(cx * w - W / s / 2, 0), w - W / s); y0 = min(max(cy * h - H / s / 2, 0), h - H / s)
    return cv2.warpAffine(img, np.float32([[s, 0, -x0 * s], [0, s, -y0 * s]]), (W, H), flags=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC), (s, x0, y0)
def flas(fr, t, a, g=0.6, d=0.25):
    if a <= t < a + d: k = g * (1 - (t - a) / d); return cv2.addWeighted(fr, 1 - k, np.full_like(fr, 255), k, 0)
    return fr
def pop(t, a, b, boy):
    if t < a or t > b: return boy, 0
    u = (t - a) / 0.18; sc = 1.0 if u >= 1 else 0.6 + 0.5 * np.sin(u * np.pi / 2)
    return boy * sc, min(1, (b - t) / 0.15)
def yazi(fr, ogeler):
    im = Image.fromarray(cv2.cvtColor(fr, cv2.COLOR_BGR2RGB)).convert('RGBA')
    for (m, x, y, boy, renk, kon, op) in ogeler:
        if op <= 0.01: continue
        lay = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(lay).text((x, y), m, font=F(boy), fill=renk + (255,), anchor='mm', stroke_width=kon, stroke_fill=(0, 0, 0, 255))
        if op < 1: lay.putalpha(lay.getchannel('A').point(lambda a: int(a * op)))
        im = Image.alpha_composite(im, lay)
    return cv2.cvtColor(np.array(im.convert('RGB')), cv2.COLOR_RGB2BGR)
def kalp(fr, x, y, r, renk=(80, 60, 255), op=1.0):
    ov = fr.copy(); r = int(r)
    cv2.circle(ov, (int(x - r * 0.5), int(y)), int(r * 0.55), renk, -1, cv2.LINE_AA); cv2.circle(ov, (int(x + r * 0.5), int(y)), int(r * 0.55), renk, -1, cv2.LINE_AA)
    pts = np.array([[x - r * 1.02, y + r * 0.15], [x + r * 1.02, y + r * 0.15], [x, y + r * 1.25]], np.int32); cv2.fillPoly(ov, [pts], renk, cv2.LINE_AA)
    return cv2.addWeighted(ov, op, fr, 1 - op, 0)
HARITA = cv2.imread(f'{HD1}/harita.jpg'); MENU = cv2.imread(f'{HD1}/menu.jpg'); DUK = cv2.imread(f'{HD}/dukkan.jpg')
PIN = (0.467, 0.478)
B = {'A': (0, 4.4), 'B': (4.4, 6.0), 'C': (6.0, 7.2), 'D': (7.2, 9.27), 'E': (9.27, 12.87), 'F': (12.87, 16.2), 'G': (16.2, 20.4)}
TOPLAM = 20.4
rng = np.random.default_rng(3); KALPLER = [(rng.uniform(150, 930), rng.uniform(0, 3.4), rng.uniform(40, 80), rng.uniform(-60, 60)) for _ in range(26)]
def cerceve(T):
    if T < B['A'][1]:
        t = T
        # 0–0,9: karanlık harita, kilitli semtler kırmızı nabız; 0,9: ışık Karaköy'e döner; 3,5+: dalış
        z = lin(t, 0, 3.4, 1.55, 2.6) * (1 + 1.6 * ease((t - 3.5) / 0.9) if t > 3.5 else 1)
        cx = lin(t, 0.9, 3.4, 0.45, PIN[0]); cy = lin(t, 0.9, 3.4, 0.46, PIN[1])
        fr, (s, x0, y0) = kapla(HARITA, z, cx, cy)
        ek = lambda u, v: ((u * HARITA.shape[1] - x0) * s, (v * HARITA.shape[0] - y0) * s)
        px, py = ek(*PIN)
        # spot ışığı: önce geniş ve loş, 0,9'da Karaköy'e daralır
        yy, xx = np.mgrid[0:H:4, 0:W:4]
        r = lin(t, 0.85, 1.15, 1400, 330) if t < 3.3 else lin(t, 3.3, 4.0, 330, 1600)
        karan = lin(t, 0, 0.3, 0.88, 0.62) if t < 0.85 else 0.72
        if t > 3.6: karan = lin(t, 3.6, 4.1, 0.72, 0)
        d = np.sqrt((xx - px) ** 2 + (yy - py) ** 2)
        m = np.clip((d - r * 0.6) / (r * 0.6), 0, 1) * karan
        m = cv2.resize(m.astype(np.float32), (W, H))[..., None]
        if t < 0.85: m = np.full_like(m, lin(t, 0, 0.3, 0.88, 0.55))
        fr = (fr * (1 - m)).astype(np.uint8)
        KILIT = [(0.180, 0.4176), (0.407, 0.4069), (0.513, 0.3924), (0.678, 0.4364), (0.706, 0.548)]
        for k, (u, v) in enumerate(KILIT):
            a = 0.12 + k * 0.13
            if a < t < 2.4:
                qx, qy = ek(u, v); w = ((t - a) * 1.6) % 1
                cv2.circle(fr, (int(qx), int(qy)), int(40 + w * 70), (60, 60, 255), max(2, int(9 * (1 - w))), cv2.LINE_AA)
        if t > 0.9:
            for k in range(2):
                u = ((t * 1.1 + k * 0.5) % 1)
                cv2.circle(fr, (int(px), int(py)), int(30 + u * 170), (60, 200, 255), max(2, int(11 * (1 - u))), cv2.LINE_AA)
        fr = flas(fr, t, 0.9, 0.35, 0.2); fr = flas(fr, t, 4.2, 0.9, 0.35)
        b0, o0 = pop(t, 0.05, 0.9, 96); b1, o1 = pop(t, 0.95, 2.6, 100); b2, o2 = pop(t, 2.65, 4.3, 120)
        return yazi(fr, [('5 SEMT KİLİTLİ...', 540, 330, b0, (255, 90, 90), 10, o0), ('AMA HER ŞEY', 540, 270, b1 * 0.85, (255, 255, 255), 9, o1), ('BURADA BAŞLADI', 540, 390, b1, (255, 214, 10), 10, o1), ('KARAKÖY', 540, 330, b2, (255, 214, 10), 11, o2)])
    if T < B['B'][1]:
        t = T - B['B'][0]
        fr = kirp(DUK, 215, 470, 430, lin(t, 0, 1.6, 1.0, 1.1)); fr = flas(fr, t, 0, 0.7, 0.3)
        b1, o1 = pop(t, 0.15, 1.6, 70)
        return yazi(fr, [('BABANDAN KALAN', 540, 300, b1, (255, 255, 255), 8, o1), ('KÜÇÜK BİR DÜKKÂN', 540, 395, b1, (255, 214, 10), 8, o1)])
    if T < B['C'][1]:
        t = T - B['C'][0]
        fr = kirp(kare('yika1', 4 + 2 * round(t * 30)), 215, 545, 362, 1.03); fr = flas(fr, t, 1.08, 0.45)
        b1, o1 = pop(t, 0.0, 1.2, 130)
        return yazi(fr, [('ÇAMURU SİL!', 540, 380, b1, (255, 255, 255), 10, o1)])
    if T < B['D'][1]:
        t = T - B['D'][0]
        fr = kirp(kare('taksi', 70 + 2 * round(t * 30)), 215, 545, 362, 1.03); fr = flas(fr, t, 1.82, 0.45)
        og = []
        for (m, a, b, r) in [('KÖPÜKLE', 0.0, 0.95, (120, 220, 255)), ('DURULA', 0.97, 1.78, (255, 255, 255)), ('PARLAT!', 1.8, 2.1, (255, 214, 10))]:
            bb, oo = pop(t, a, b, 130); og.append((m, 540, 380, bb, r, 10, oo))
        return yazi(fr, og)
    if T < B['E'][1]:
        t = T - B['E'][0]
        if t < 1.5: fr = kirp(kare('paylas', 10 + 2 * round(t * 30)), 215, 470, 430, lin(t, 0, 1.5, 1.0, 1.1))
        else: fr = kirp(kare('profil', 45 + round((t - 1.5) * 30)), 215, 500, 430, lin(t, 1.5, 3.6, 1.04, 1.16))
        fr = flas(fr, t, 1.5, 0.5, 0.2)
        if t > 1.5:
            for (x, a, r, dx) in KALPLER:
                u = (t - 1.5 - a * 0.5) / 1.3
                if 0 < u < 1: fr = kalp(fr, x + dx * u, 1500 - u * 900, r * (0.6 + 0.4 * min(1, u * 4)), (90, 50, 255), (1 - u) * 0.9)
        b1, o1 = pop(t, 0.1, 3.6, 76)
        return yazi(fr, [("KÖPÜKGRAM'DA", 540, 150, b1, (255, 255, 255), 8, o1), ('PAYLAŞ ❤'.replace(' ❤', '!'), 540, 245, b1, (255, 120, 170), 8, o1)])
    if T < B['F'][1]:
        t = T - B['F'][0]
        fr = kirp(kare('hurda', 1 + 2 * round(t * 30)), 215, 545, 362, 1.03); fr = flas(fr, t, 2.6, 0.5)
        b1, o1 = pop(t, 0.05, 1.2, 130); b2, o2 = pop(t, 2.6, 3.4, 135)
        og = [('HURDA', 540, 380, b1, (230, 70, 60), 10, o1), ('EFSANE!', 540, 380, b2, (255, 214, 10), 10, o2)]
        if 1.2 < t < 2.6: og.append(('PAS · BOYA · CİLA', 540, 380, 86, (255, 255, 255), 8, min(1, (t - 1.2) / 0.15, (2.6 - t) / 0.15)))
        return yazi(fr, og)
    t = T - B['G'][0]
    fr, _ = kapla(MENU, lin(t, 0, 4.2, 1.5, 1.4), 0.5, 0.25)
    fr[1150:] = (fr[1150:] * 0.3).astype(np.uint8); fr = flas(fr, t, 0, 0.6, 0.3)
    p = 1 + 0.04 * np.sin(t * 7) if t > 1.3 else 1; op = min(1, max(0, (t - 1.0) / 0.25))
    if op > 0:
        ov = fr.copy(); w2, h2 = int(410 * p), int(75 * p)
        cv2.rectangle(ov, (540 - w2 + h2, 1420 - h2), (540 + w2 - h2, 1420 + h2), (10, 214, 255), -1)
        for cx in (540 - w2 + h2, 540 + w2 - h2): cv2.circle(ov, (cx, 1420), h2, (10, 214, 255), -1, cv2.LINE_AA)
        fr = cv2.addWeighted(ov, op, fr, 1 - op, 0)
    return yazi(fr, [('ŞİMDİ ÜCRETSİZ İNDİR', 540, 1420, 70 * p, (20, 20, 25), 0, op), ('App Store', 540, 1590, 64, (255, 255, 255), 6, min(1, max(0, (t - 1.4) / 0.25))), ('Köpük Usta: Oto Yıkama', 540, 1700, 46, (220, 220, 220), 4, min(1, max(0, (t - 1.6) / 0.25)))])
tmpv = OUT.replace('.mp4', '-v.mp4')
pr = subprocess.Popen([FF, '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-pix_fmt', 'yuv420p', tmpv], stdin=subprocess.PIPE)
n = int(round(TOPLAM * FPS))
for i in range(n): pr.stdin.write(cerceve(i / FPS).tobytes())
pr.stdin.close(); pr.wait(); print('görüntü', n)
ins, fc, lab = [], [], []
def ekle(src, o, v, f=''):
    i = 1 + sum(1 for x in ins if x == '-i'); ins.extend(src)
    fc.append(f'[{i}:a]{f}{"," if f else ""}adelay={int(o*1000)}|{int(o*1000)},volume={v}[s{i}]'); lab.append(f'[s{i}]')
for k, o in [('m1', 1.0), ('m2', 3.05), ('m3', 6.0), ('m4', 9.4), ('m5', 13.0), ('k5', 16.5)]: ekle(['-i', f'{SES}/anlatici-{k}.mp3'], o, 1.9)
ekle(['-i', MUZ], 0, 0.42, 'afade=t=out:st=19.4:d=1')
def gur(renk, a, b, v, f): ekle(['-f', 'lavfi', '-t', str(b - a), '-i', f'anoisesrc=color={renk}:sample_rate=44100:amplitude=0.6'], a, v, f + f',afade=t=in:d=0.08,afade=t=out:st={max(0, b - a - 0.15)}:d=0.15')
gur('pink', 6.0, 7.1, 0.5, 'highpass=f=900,lowpass=f=7000,tremolo=f=5:d=0.25')
gur('brown', 7.2, 8.15, 0.9, 'bandpass=f=700:width_type=h:w=900,tremolo=f=14:d=0.8')
gur('pink', 8.15, 9.0, 0.5, 'highpass=f=700,lowpass=f=8000')
gur('white', 13.0, 14.3, 0.3, 'highpass=f=2500,tremolo=f=30:d=0.6')
gur('pink', 14.4, 15.0, 0.3, 'highpass=f=3000')
for (f, o, v) in [('lock', 0.12, 0.6), ('lock', 0.25, 0.55), ('lock', 0.38, 0.55), ('lock', 0.51, 0.55), ('lock', 0.64, 0.6), ('chime', 0.9, 0.7), ('whoosh', 0.85, 0.5), ('swell', 3.0, 0.35), ('whoosh', 4.3, 0.7), ('whoosh', 5.95, 0.5), ('chime', 7.1, 0.6), ('whoosh', 7.2, 0.4), ('chime', 9.0, 0.7), ('cash', 9.1, 0.45), ('whoosh', 9.27, 0.5), ('click', 10.1, 0.5), ('click', 10.75, 0.5), ('chime', 10.8, 0.5), ('whoosh', 12.87, 0.5), ('chime', 15.5, 0.8), ('cash', 15.7, 0.45), ('whoosh', 16.15, 0.6), ('win', 16.3, 0.45)]:
    ekle(['-i', f'{SFX}/{f}.wav'], o, v)
fcs = ';'.join(fc) + ';' + ''.join(lab) + f'amix=inputs={len(lab)}:normalize=0,alimiter=limit=0.95,atrim=0:{TOPLAM}[a]'
subprocess.run([FF, '-y', '-v', 'error', '-i', tmpv, *ins, '-filter_complex', fcs, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', OUT], check=True)
os.remove(tmpv); print('✅', OUT)
