import { BALANCE } from '../config/balance.js';
import { makeCanvas, shade, mulberry32 } from '../utils/math.js';

// Her katmanın "tamamen uygulanmış" hâlini prosedürel üretir (asset gerekmez).
// v0.3: tamamen kasa-güdümlü — far/stop/kol/kemer çizgisi, süs (taksi damalı şerit, minibüs şeridi)
// ve kir dağılımı (shape.mud.profile) her kasadan okunur.
// Gerçek oyunda bunları el çizimi PNG'lerle değiştirebilirsin: aynı imza, canvas/Image döndür.
const S = BALANCE.surface;

function surface() {
  const c = makeCanvas(S.w * S.res, S.h * S.res);
  const x = c.getContext('2d');
  x.scale(S.res, S.res);
  return { c, x };
}

const rx = (b, rng) => b.x + rng() * b.w;
const ry = (b, t) => b.y + t * b.h;

export const Textures = {
  /** Taban: temiz araç (yıkama) veya astar gri, ezik kasa (hurda). */
  base(shape, color, rng, primer = false) {
    const { c, x } = surface();
    paintBody(x, shape, color, primer, false);
    if (primer) {
      const b = shape.bbox;
      x.save(); x.clip(shape.body);
      for (let i = 0; i < 18; i++) {
        x.fillStyle = `rgba(0,0,0,${0.06 + rng() * 0.1})`;
        x.beginPath();
        x.ellipse(rx(b, rng), ry(b, 0.1 + rng() * 0.85), 6 + rng() * 20, 3 + rng() * 8, rng() * 3, 0, Math.PI * 2);
        x.fill();
      }
      x.restore();
    }
    return c;
  },

  /** Boya katmanı: parlak, yeni boyanmış kasa. */
  paint(shape, color) {
    const { c, x } = surface();
    paintBody(x, shape, color, false, true);
    return c;
  },

  /**
   * Çamur — dağılım kasaya göre:
   *   bottom  : alt gövdede yoğun, yukarı doğru incelir (sedan, hurda)
   *   even    : ince şehir tozu, eşit (taksi)
   *   offroad : çok yoğun alt yarı + teker arkasında sıçrama yayları (SUV)
   *   roof    : alt bant + tavandan akan toz izleri (minibüs)
   * opts.heavy → "Çamur Batkını": her kasada camlara kadar çıkan yoğun kir.
   */
  mud(shape, color, rng, opts = {}) {
    const heavy = !!opts.heavy, b = shape.bbox, prof = shape.mud?.profile || 'bottom';
    const dens = (shape.mud?.density || 1) * (heavy ? 1.8 : 1);
    const { c, x } = surface();
    x.save(); x.clip(shape.body);
    x.fillStyle = heavy ? 'rgba(92,62,34,0.97)' : prof === 'even' ? 'rgba(140,112,80,0.82)' : 'rgba(110,78,46,0.9)';
    x.fill(shape.body);
    const pal = prof === 'even' ? ['#9c8566', '#b39a7a', '#8a7253', '#c4ad8c'] : ['#5a3d22', '#7a5634', '#8d6c47', '#6b4a2b', '#9c7b52', '#3e2a17'];
    const n = Math.round(140 * dens);
    for (let i = 0; i < n; i++) {
      const t = prof === 'offroad' ? 0.35 + Math.pow(rng(), 0.35) * 0.65
        : prof === 'even' || heavy ? rng()
        : Math.pow(rng(), 0.5);
      const s = (prof === 'even' ? 5 : 8) + rng() * (prof === 'even' ? 14 : 24);
      x.globalAlpha = 0.35 + rng() * 0.6;
      x.fillStyle = pal[Math.floor(rng() * pal.length)];
      x.beginPath(); x.ellipse(rx(b, rng), ry(b, t), s, s * (0.5 + rng() * 0.4), rng() * Math.PI, 0, Math.PI * 2); x.fill();
    }
    if (prof === 'offroad') {
      // Teker arkası sıçrama yayları
      for (const w of shape.wheels) {
        for (let k = 0; k < 70; k++) {
          const a = Math.PI * (0.95 + rng() * 0.75), d = w.r + 4 + rng() * 26;
          x.globalAlpha = 0.6 + rng() * 0.4; x.fillStyle = '#3e2a17';
          x.beginPath(); x.arc(w.x + Math.cos(a) * d + 10, w.y + Math.sin(a) * d, 1.5 + rng() * 4, 0, Math.PI * 2); x.fill();
        }
      }
    }
    if (prof === 'roof') {
      // Tavandan aşağı akan toz izleri
      for (let k = 0; k < 26; k++) {
        const px = rx(b, rng), len = 20 + rng() * 50;
        const g = x.createLinearGradient(0, b.y, 0, b.y + len);
        g.addColorStop(0, 'rgba(70,50,30,0.8)'); g.addColorStop(1, 'rgba(70,50,30,0)');
        x.globalAlpha = 1; x.fillStyle = g; x.fillRect(px, b.y, 3 + rng() * 5, len);
      }
    }
    x.globalAlpha = 1;
    for (let i = 0; i < Math.round(140 * dens); i++) {
      x.globalAlpha = 0.5 + rng() * 0.5; x.fillStyle = '#2e1e0f';
      x.beginPath(); x.arc(rx(b, rng), ry(b, rng()), 0.8 + rng() * 2.2, 0, Math.PI * 2); x.fill();
    }
    x.globalAlpha = 1;
    x.restore();
    if (!heavy && prof !== 'even') {
      // Üst kısım daha ince kir → araç hâlâ araç gibi okunur.
      x.globalCompositeOperation = 'destination-out';
      const g = x.createLinearGradient(0, b.y, 0, b.y + b.h * 0.65);
      g.addColorStop(0, 'rgba(0,0,0,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(0, b.y - 4, 400, b.h * 0.7);
      x.globalCompositeOperation = 'source-over';
    }
    return c;
  },

  rust(shape, color, rng) {
    return blotches(shape, rng, 'rgba(139,74,34,0.96)',
      ['#a0522d', '#6b3416', '#c06a2c', '#7d3c1a', '#d08a4a'], 200, 4, 20, { dots: 420, dotColor: '#2e1508' });
  },

  foam(shape, color, rng) {
    const { c, x } = surface(), b = shape.bbox;
    x.save(); x.clip(shape.body);
    x.fillStyle = 'rgba(250,252,255,0.93)';
    x.fill(shape.body);
    const n = Math.round(260 * (b.w * b.h) / (356 * 110));
    for (let i = 0; i < n; i++) {
      const r = 2 + rng() * 9, px = rx(b, rng), py = ry(b, rng());
      x.fillStyle = 'rgba(255,255,255,0.95)';
      x.strokeStyle = 'rgba(140,180,225,0.55)'; x.lineWidth = 0.8;
      x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill(); x.stroke();
      x.fillStyle = '#fff';
      x.beginPath(); x.arc(px - r * 0.35, py - r * 0.35, r * 0.25, 0, Math.PI * 2); x.fill();
    }
    x.restore();
    return c;
  },

  /** Cila: çapraz parlama bantları + küçük yıldızlar (şeffaf zemin). */
  shine(shape, color, rng) {
    const { c, x } = surface(), b = shape.bbox;
    x.save(); x.clip(shape.body);
    const gl = x.createLinearGradient(0, b.y, 0, b.y + b.h * 0.6);
    gl.addColorStop(0, 'rgba(255,255,255,0.28)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gl; x.fillRect(0, b.y, 400, b.h * 0.6);
    for (const [f, w] of [[0.08, 40], [0.36, 20], [0.6, 46], [0.85, 18]]) {
      const x0 = b.x + f * b.w;
      const g = x.createLinearGradient(x0, 0, x0 + w + 60, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.42)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g;
      x.beginPath(); x.moveTo(x0, b.y + b.h); x.lineTo(x0 + w, b.y + b.h); x.lineTo(x0 + w + 60, b.y); x.lineTo(x0 + 60, b.y); x.closePath(); x.fill();
    }
    x.fillStyle = '#fff';
    for (let i = 0; i < 26; i++) star(x, rx(b, rng), ry(b, 0.08 + rng() * 0.85), 1.5 + rng() * 3);
    x.restore();
    return c;
  },
};

// v1.0 — Daha zengin kasa çizimi: yüzey eğimi + üst parlama bandı, alt marşpiyel gölgesi, teker davlumbazları,
// tampon şeritleri, ayna, krom (lüks), cam yansıması, far çerçevesi/ışıltısı, stop camı eğimi.
function paintBody(x, shape, color, primer, glossy) {
  const b = shape.bbox, lux = !!shape.lux && !primer;
  const g = x.createLinearGradient(0, b.y, 0, b.y + b.h);
  g.addColorStop(0, shade(color, 0.32)); g.addColorStop(0.38, shade(color, 0.06)); g.addColorStop(0.55, color); g.addColorStop(1, shade(color, -0.45));
  x.fillStyle = g; x.fill(shape.body);

  x.save(); x.clip(shape.body);
  // yan yüzey yumuşak parlama bandı (metalik his)
  const band = x.createLinearGradient(0, shape.beltY - 18, 0, shape.beltY + 10);
  band.addColorStop(0, 'rgba(255,255,255,0)'); band.addColorStop(0.55, `rgba(255,255,255,${primer ? 0.04 : lux ? 0.2 : 0.12})`); band.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = band; x.fillRect(0, shape.beltY - 18, 400, 28);
  // alt marşpiyel gölgesi
  const wy = shape.wheels[0].y;
  const low = x.createLinearGradient(0, wy - 26, 0, wy + 6);
  low.addColorStop(0, 'rgba(0,0,0,0)'); low.addColorStop(1, 'rgba(0,0,0,0.32)');
  x.fillStyle = low; x.fillRect(0, wy - 26, 400, 40);
  // teker davlumbazları (koyu yay)
  for (const w of shape.wheels) {
    x.fillStyle = 'rgba(0,0,0,0.55)';
    x.beginPath(); x.arc(w.x, w.y, w.r + 6, Math.PI, 0); x.lineTo(w.x + w.r + 6, w.y + 4); x.lineTo(w.x - w.r - 6, w.y + 4); x.closePath(); x.fill();
    x.strokeStyle = `rgba(255,255,255,${primer ? 0.05 : 0.14})`; x.lineWidth = 1.5;
    x.beginPath(); x.arc(w.x, w.y, w.r + 7, Math.PI * 1.05, Math.PI * 1.95); x.stroke();
  }
  // tamponlar
  x.fillStyle = primer ? 'rgba(0,0,0,0.25)' : lux ? 'rgba(20,22,26,0.55)' : 'rgba(0,0,0,0.3)';
  x.fillRect(b.x - 2, wy - 14, 22, 12); x.fillRect(b.x + b.w - 20, wy - 14, 22, 12);
  x.restore();

  // Süsler (cam ve çizgilerden önce)
  if (!primer && shape.decor === 'taxi') {
    x.save(); x.clip(shape.body);
    const y = shape.beltY + 6;
    for (let i = 0; i * 8 < 330; i++) {                       // damalı şerit
      x.fillStyle = i % 2 ? '#111' : '#f8f9fa';
      x.fillRect(40 + i * 8, y, 8, 5); x.fillStyle = i % 2 ? '#f8f9fa' : '#111'; x.fillRect(40 + i * 8, y + 5, 8, 5);
    }
    x.restore();
    x.fillStyle = '#fff8db'; x.fillRect(198, 32, 42, 10);   // tepe lambası
    x.fillStyle = '#111'; x.font = '900 8px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('TAKSİ', 219, 37.5);
  }
  if (!primer && shape.decor === 'stripe') {
    x.save(); x.clip(shape.body);
    x.fillStyle = shade(color === '#f1f3f5' ? '#1c7ed6' : '#f1f3f5', 0); x.fillRect(0, shape.beltY + 4, 400, 9);
    x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, shape.beltY + 13, 400, 2);
    x.restore();
  }
  if (shape.decor === 'box') {               // kamyonet kasası: üst ray + alt bağlantı
    x.fillStyle = primer ? '#4a4f55' : '#adb5bd'; x.fillRect(148, 14, 238, 5);
    x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(140, 86, 10, 60);
  }
  if (shape.decorSuper && !primer) {        // süper spor yan hava girişi
    x.fillStyle = 'rgba(0,0,0,0.75)';
    x.beginPath(); x.moveTo(262, 112); x.quadraticCurveTo(292, 106, 300, 118); x.lineTo(296, 134); x.quadraticCurveTo(276, 130, 262, 112); x.fill();
  }

  // Camlar + yansıma + çerçeve (lüks: krom)
  const gg = x.createLinearGradient(0, b.y, 0, b.y + b.h * 0.5);
  gg.addColorStop(0, primer ? '#2a2f35' : lux ? '#5b7184' : '#8fb3d1'); gg.addColorStop(1, primer ? '#15181b' : lux ? '#141c26' : '#2d4559');
  x.fillStyle = gg; x.fill(shape.windows);
  if (!primer) {
    x.save(); x.clip(shape.windows);
    x.fillStyle = 'rgba(255,255,255,0.16)';
    for (let k = -40; k < 440; k += 90) { x.beginPath(); x.moveTo(k, b.y + b.h); x.lineTo(k + 26, b.y + b.h); x.lineTo(k + 86, b.y - 10); x.lineTo(k + 60, b.y - 10); x.closePath(); x.fill(); }
    x.restore();
  }
  x.strokeStyle = lux ? '#dee2e6' : 'rgba(0,0,0,0.4)'; x.lineWidth = lux ? 2.2 : 1.5; x.stroke(shape.windows);

  x.strokeStyle = 'rgba(0,0,0,0.3)'; x.lineWidth = 2; x.stroke(shape.details);
  x.strokeStyle = 'rgba(255,255,255,0.08)'; x.lineWidth = 1; x.save(); x.translate(1, 0); x.stroke(shape.details); x.restore();

  // Krom bel çıtası + ızgara (lüks)
  if (lux) {
    const cg = x.createLinearGradient(0, shape.beltY + 3, 0, shape.beltY + 7);
    cg.addColorStop(0, '#ffffff'); cg.addColorStop(0.5, '#adb5bd'); cg.addColorStop(1, '#f1f3f5');
    x.save(); x.clip(shape.body); x.fillStyle = cg; x.fillRect(b.x + 10, shape.beltY + 3, b.w - 20, 3.5); x.restore();
    const L0 = shape.lights.head;
    x.fillStyle = '#212529'; x.fillRect(b.x + 2, L0.y + 6, 16, 10);
    x.strokeStyle = '#dee2e6'; x.lineWidth = 1.2; x.strokeRect(b.x + 2, L0.y + 6, 16, 10);
    for (let k = 0; k < 4; k++) { x.beginPath(); x.moveTo(b.x + 4, L0.y + 8 + k * 2.2); x.lineTo(b.x + 16, L0.y + 8 + k * 2.2); x.stroke(); }
  }

  // Farlar: çerçeve + ışıltı · stop: eğimli kırmızı
  const L = shape.lights;
  x.fillStyle = primer ? '#9a9a8a' : '#fff4c2';
  x.beginPath(); x.ellipse(L.head.x, L.head.y, L.head.rx, L.head.ry, 0, 0, Math.PI * 2); x.fill();
  x.strokeStyle = primer ? 'rgba(0,0,0,0.3)' : lux ? '#e9ecef' : 'rgba(0,0,0,0.35)'; x.lineWidth = 1.2; x.stroke();
  if (!primer) { x.fillStyle = 'rgba(255,255,255,0.85)'; x.beginPath(); x.ellipse(L.head.x - L.head.rx * 0.3, L.head.y - L.head.ry * 0.3, L.head.rx * 0.35, L.head.ry * 0.3, 0, 0, Math.PI * 2); x.fill(); }
  const tg = x.createLinearGradient(L.tail.x, L.tail.y, L.tail.x, L.tail.y + L.tail.h);
  tg.addColorStop(0, primer ? '#7b4a4a' : '#ff6b6b'); tg.addColorStop(1, primer ? '#4b2a2a' : '#a61e1e');
  x.fillStyle = tg; x.fillRect(L.tail.x, L.tail.y, L.tail.w, L.tail.h);

  // Kapı kolları (lüks: krom) + ayna
  for (const [hx, hy] of shape.handles) { x.fillStyle = lux ? '#dee2e6' : 'rgba(0,0,0,0.35)'; x.fillRect(hx, hy, 14, 4); }
  if (shape.mirror && !shape.big) {
    const [mx, my] = shape.mirror;
    x.fillStyle = primer ? '#3a3f45' : shade(color, -0.25); x.beginPath(); x.ellipse(mx, my - 4, 7, 5, -0.2, 0, Math.PI * 2); x.fill();
    x.fillStyle = 'rgba(0,0,0,0.4)'; x.fillRect(mx - 1, my - 2, 3, 6);
  } else if (shape.mirror) {
    const [mx, my] = shape.mirror; x.fillStyle = '#212529'; x.fillRect(mx - 6, my - 14, 5, 16); x.fillRect(mx - 3, my - 2, 8, 2);
  }
  x.strokeStyle = `rgba(255,255,255,${glossy ? 0.5 : 0.22})`; x.lineWidth = 2;
  x.beginPath(); x.moveTo(b.x + 16, shape.beltY); x.lineTo(b.x + b.w - 10, shape.beltY); x.stroke();

  if (glossy) {
    x.save(); x.clip(shape.body);
    const r = x.createLinearGradient(0, b.y, 0, b.y + b.h * 0.55);
    r.addColorStop(0, 'rgba(255,255,255,0.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = r; x.fillRect(0, b.y, 400, b.h * 0.55);
    x.restore();
  }
}

function blotches(shape, rng, base, palette, n, sMin, sMax, opts = {}) {
  const { c, x } = surface(), b = shape.bbox;
  x.save(); x.clip(shape.body);
  x.fillStyle = base; x.fill(shape.body);
  for (let i = 0; i < n; i++) {
    x.globalAlpha = 0.35 + rng() * 0.6;
    x.fillStyle = palette[Math.floor(rng() * palette.length)];
    const s = sMin + rng() * (sMax - sMin);
    x.beginPath(); x.ellipse(rx(b, rng), ry(b, rng()), s, s * (0.5 + rng() * 0.4), rng() * Math.PI, 0, Math.PI * 2); x.fill();
  }
  for (let i = 0; i < (opts.dots || 0); i++) {
    x.globalAlpha = 0.5 + rng() * 0.5; x.fillStyle = opts.dotColor;
    x.beginPath(); x.arc(rx(b, rng), ry(b, rng()), 0.8 + rng() * 2.2, 0, Math.PI * 2); x.fill();
  }
  x.globalAlpha = 1;
  x.restore();
  return c;
}

export function star(x, cx, cy, r) {
  x.beginPath();
  x.moveTo(cx, cy - r * 2); x.lineTo(cx + r * 0.5, cy - r * 0.5); x.lineTo(cx + r * 2, cy);
  x.lineTo(cx + r * 0.5, cy + r * 0.5); x.lineTo(cx, cy + r * 2); x.lineTo(cx - r * 0.5, cy + r * 0.5);
  x.lineTo(cx - r * 2, cy); x.lineTo(cx - r * 0.5, cy - r * 0.5); x.closePath(); x.fill();
}

// ─────────────────────────────────────────────────────────────
// v0.3 adım 2 — DÜKKAN DOKULARI (duvar, zemin, tabela)
// Hepsi verilen canvas bağlamına (x,y,w,h) çizer; ShopPainter bunları önbelleğe alır.
// Deterministik: aynı semt + aynı düzen = aynı desen (rng tohumu sabit).
// ─────────────────────────────────────────────────────────────
export const ShopTextures = {
  /** Arka duvar. kind: brick | glass | corrugated | tiles · pal: semt paleti */
  wall(c, kind, pal, x0, y0, w, h, scrap = false) {
    const rng = mulberry32(7 + kind.length * 13);
    const base = scrap ? '#5f6368' : pal.wall, dark = scrap ? '#3e4146' : pal.wallDark;
    const g = c.createLinearGradient(0, y0, 0, y0 + h);
    g.addColorStop(0, base); g.addColorStop(1, dark);
    c.fillStyle = g; c.fillRect(x0, y0, w, h);
    c.save(); c.beginPath(); c.rect(x0, y0, w, h); c.clip();
    if (kind === 'brick') {
      const bh = 12, bw = 30;
      for (let row = 0, y = y0; y < y0 + h; row++, y += bh) {
        for (let x = x0 - (row % 2 ? bw / 2 : 0); x < x0 + w; x += bw) {
          c.fillStyle = `rgba(${120 + rng() * 40 | 0},${60 + rng() * 25 | 0},${45 + rng() * 20 | 0},${scrap ? 0.25 : 0.32})`;
          c.fillRect(x + 1, y + 1, bw - 2, bh - 2);
        }
        c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(x0, y + bh - 1, w, 1);
      }
    } else if (kind === 'glass') {
      const pw = 64;
      for (let x = x0; x < x0 + w; x += pw) {
        const gg = c.createLinearGradient(x, y0, x + pw, y0 + h);
        gg.addColorStop(0, 'rgba(255,255,255,0.28)'); gg.addColorStop(0.5, 'rgba(160,200,230,0.12)'); gg.addColorStop(1, 'rgba(255,255,255,0.05)');
        c.fillStyle = gg; c.fillRect(x + 2, y0, pw - 4, h);
        c.fillStyle = 'rgba(30,40,55,0.55)'; c.fillRect(x, y0, 3, h);
      }
      c.fillStyle = 'rgba(30,40,55,0.55)'; c.fillRect(x0, y0 + h * 0.45, w, 3);
    } else if (kind === 'corrugated') {
      for (let x = x0; x < x0 + w; x += 10) {
        const gg = c.createLinearGradient(x, 0, x + 10, 0);
        gg.addColorStop(0, 'rgba(255,255,255,0.14)'); gg.addColorStop(0.5, 'rgba(0,0,0,0.12)'); gg.addColorStop(1, 'rgba(255,255,255,0.14)');
        c.fillStyle = gg; c.fillRect(x, y0, 10, h);
      }
      for (let i = 0; i < 14; i++) {                         // pas akıntıları
        const x = x0 + rng() * w, len = 20 + rng() * h * 0.6;
        const gg = c.createLinearGradient(0, y0, 0, y0 + len);
        gg.addColorStop(0, 'rgba(150,75,30,0.45)'); gg.addColorStop(1, 'rgba(150,75,30,0)');
        c.fillStyle = gg; c.fillRect(x, y0, 2 + rng() * 4, len);
      }
    } else if (kind === 'tiles') {
      const t = 22, cols = [pal.wall, '#ffffff', pal.neon || '#e599f7', pal.accent];
      for (let y = y0; y < y0 + h; y += t) {
        for (let x = x0; x < x0 + w; x += t) {
          c.globalAlpha = 0.18; c.fillStyle = cols[Math.floor(rng() * cols.length)];
          c.fillRect(x + 1, y + 1, t - 2, t - 2);
        }
      }
      c.globalAlpha = 1;
    }
    // süpürgelik
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x0, y0 + h - 6, w, 6);
    c.restore();
  },

  /** Perspektif zemin. kind: tile | epoxy | concrete | checker */
  floor(c, kind, pal, x0, y0, w, h, scrap = false) {
    const rng = mulberry32(99 + kind.length);
    const vx = x0 + w / 2, cols = 12, rows = 7;
    const base = { tile: '#aab4bd', epoxy: '#3a4654', concrete: '#7b7d80', checker: '#e9ecef' }[kind] || pal.floor;
    const g = c.createLinearGradient(0, y0, 0, y0 + h);
    g.addColorStop(0, scrap ? '#3e4146' : base); g.addColorStop(1, scrap ? '#2a2c30' : shade(base.length === 7 ? base : '#7b7d80', -0.35));
    c.fillStyle = g; c.fillRect(x0, y0, w, h);
    c.save(); c.beginPath(); c.rect(x0, y0, w, h); c.clip();
    // perspektif ızgara: üstte sıkışık (×0,55), altta geniş
    const px = (j, t) => { const top = vx + (j / cols - 0.5) * w * 0.9, bot = vx + (j / cols - 0.5) * w * 1.7; return top + (bot - top) * t; };
    const py = (i) => y0 + h * Math.pow(i / rows, 1.6);
    if (kind === 'checker') {
      for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
        if ((i + j) % 2) continue;
        const t0 = i / rows, t1 = (i + 1) / rows;
        c.fillStyle = '#212529';
        c.beginPath(); c.moveTo(px(j, Math.pow(t0, 1.6)), py(i)); c.lineTo(px(j + 1, Math.pow(t0, 1.6)), py(i));
        c.lineTo(px(j + 1, Math.pow(t1, 1.6)), py(i + 1)); c.lineTo(px(j, Math.pow(t1, 1.6)), py(i + 1)); c.closePath(); c.fill();
      }
    }
    if (kind === 'concrete') {
      for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(0,0,0,${rng() * 0.12})`; c.fillRect(x0 + rng() * w, y0 + rng() * h, 1.5, 1.5); }
      c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(x0 + w * 0.2, y0 + h * 0.3); c.lineTo(x0 + w * 0.32, y0 + h * 0.55); c.lineTo(x0 + w * 0.28, y0 + h); c.stroke();
    }
    if (kind !== 'checker') {
      c.strokeStyle = kind === 'epoxy' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.16)'; c.lineWidth = 1;
      for (let j = 0; j <= cols; j++) { c.beginPath(); c.moveTo(px(j, 0), y0); c.lineTo(px(j, 1), y0 + h); c.stroke(); }
      for (let i = 1; i <= rows; i++) { c.beginPath(); c.moveTo(x0, py(i)); c.lineTo(x0 + w, py(i)); c.stroke(); }
    }
    if (kind === 'epoxy' || kind === 'tile') {                   // parlak zemin yansıması
      const r = c.createLinearGradient(0, y0, 0, y0 + h * 0.6);
      r.addColorStop(0, 'rgba(255,255,255,0.18)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = r; c.fillRect(x0, y0, w, h * 0.6);
    }
    // gider ızgarası (ortada)
    c.fillStyle = 'rgba(20,20,20,0.55)'; c.fillRect(vx - 26, y0 + h * 0.72, 52, 8);
    c.strokeStyle = 'rgba(160,160,160,0.5)';
    for (let k = -22; k <= 22; k += 6) { c.beginPath(); c.moveTo(vx + k, y0 + h * 0.72); c.lineTo(vx + k, y0 + h * 0.72 + 8); c.stroke(); }
    c.restore();
  },

  /**
   * Tabela levhası (x,y,w,h) — v0.4 marka:
   *   style  : SHOP_OPTIONS.sign[...] (malzeme: ahşap/klasik/sac/neon)
   *   text   : dükkan adı (oyuncunun ya da semt varsayılanı)
   *   opts   : { accent (yazı rengi; neon'da ışık rengi), emblem (anahtar), glow (neon için) }
   * Yazı OTOMATİK ölçeklenir: en büyük boyuttan başlar, sığana kadar küçülür (alt sınır 7 px);
   * yine sığmazsa sondan kısaltılıp "…" eklenir → uzun isimde asla taşma olmaz.
   */
  sign(c, style, text, x, y, w, h, opts = {}) {
    c.save();
    c.fillStyle = style.edge; roundRectPath(c, x - 2, y - 2, w + 4, h + 4, 5); c.fill();
    c.fillStyle = style.plate; roundRectPath(c, x, y, w, h, 4); c.fill();
    if (style.rivets) { c.fillStyle = '#ced4da'; for (const rx of [x + 4, x + w - 4]) for (const ry of [y + 4, y + h - 4]) { c.beginPath(); c.arc(rx, ry, 1.3, 0, Math.PI * 2); c.fill(); } }
    if (style.plate === '#7a4a24') {                                // ahşap damarı
      c.strokeStyle = 'rgba(0,0,0,0.18)'; c.lineWidth = 1;
      for (let k = 1; k < 3; k++) { c.beginPath(); c.moveTo(x, y + (h * k) / 3); c.lineTo(x + w, y + (h * k) / 3); c.stroke(); }
    }
    const ink = style.glow ? (opts.accent || '#ffd43b') : (opts.accent && style.plate !== '#f8f9fa' ? opts.accent : style.text);
    // Amblem (solda, yuvarlak rozet)
    let tx = x, tw = w;
    if (opts.emblem) {
      const r = h * 0.38, cx = x + 4 + r, cy = y + h / 2;
      c.fillStyle = style.glow ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.18)';
      c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill();
      if (style.glow) { c.shadowColor = ink; c.shadowBlur = 6; }
      ShopTextures.emblem(c, opts.emblem, cx, cy, r * 0.78, ink);
      c.shadowBlur = 0;
      tx = x + 8 + r * 2; tw = w - (8 + r * 2);
    }
    // Yazı: sığana kadar küçült, gerekirse kısalt
    let fs = Math.min(h * 0.62, 16), t = text;
    const fit = () => { c.font = `900 ${fs}px system-ui, sans-serif`; return c.measureText(t).width <= tw - 10; };
    while (!fit() && fs > 7) fs -= 0.5;
    if (!fit()) { const chars = Array.from(text); while (chars.length > 1 && !fit()) { chars.pop(); t = chars.join('').trimEnd() + '…'; } }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    if (style.glow) { c.shadowColor = ink; c.shadowBlur = 8; }
    c.fillStyle = ink;
    c.fillText(t, tx + tw / 2, y + h / 2 + 0.5);
    if (style.glow) { c.shadowBlur = 0; c.fillStyle = '#fff'; c.globalAlpha = 0.7; c.fillText(t, tx + tw / 2, y + h / 2 + 0.5); }
    c.restore();
  },

  /** Vektör amblemler (r = yarıçap). kind: wash | wrench | polish | anchor | flame | gear */
  emblem(c, kind, cx, cy, r, color) {
    c.save(); c.translate(cx, cy); c.fillStyle = color; c.strokeStyle = color; c.lineCap = 'round'; c.lineJoin = 'round';
    c.lineWidth = Math.max(1.2, r * 0.22);
    switch (kind) {
      case 'wash':   // su damlası
        c.beginPath(); c.moveTo(0, -r); c.bezierCurveTo(r * 0.9, -r * 0.1, r * 0.8, r, 0, r); c.bezierCurveTo(-r * 0.8, r, -r * 0.9, -r * 0.1, 0, -r); c.fill(); break;
      case 'wrench': // anahtar
        c.rotate(-Math.PI / 4);
        c.fillRect(-r * 0.18, -r * 0.35, r * 0.36, r * 1.3);
        c.beginPath(); c.arc(0, -r * 0.55, r * 0.45, 0, Math.PI * 2); c.fill();
        c.globalCompositeOperation = 'destination-out'; c.fillRect(-r * 0.16, -r * 1.05, r * 0.32, r * 0.5); break;
      case 'polish': // 4 köşeli parıltı
        c.beginPath();
        for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4 - Math.PI / 2, d = k % 2 ? r * 0.3 : r; c.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
        c.closePath(); c.fill(); break;
      case 'anchor': // çapa
        c.beginPath(); c.arc(0, -r * 0.7, r * 0.22, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.moveTo(0, -r * 0.48); c.lineTo(0, r * 0.8); c.moveTo(-r * 0.45, -r * 0.2); c.lineTo(r * 0.45, -r * 0.2); c.stroke();
        c.beginPath(); c.arc(0, r * 0.15, r * 0.7, Math.PI * 0.15, Math.PI * 0.85); c.stroke(); break;
      case 'flame':  // alev
        c.beginPath(); c.moveTo(0, -r); c.bezierCurveTo(r * 0.9, -r * 0.2, r * 0.7, r, 0, r); c.bezierCurveTo(-r * 0.7, r, -r * 0.8, 0, -r * 0.2, -r * 0.35);
        c.bezierCurveTo(-r * 0.1, 0, r * 0.1, -r * 0.5, 0, -r); c.fill(); break;
      case 'gear':   // dişli
        c.beginPath();
        for (let k = 0; k < 16; k++) { const a = (k * Math.PI) / 8, d = k % 2 ? r * 0.72 : r; c.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
        c.closePath(); c.fill();
        c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(0, 0, r * 0.32, 0, Math.PI * 2); c.fill(); break;
    }
    c.restore();
  },

  /**
   * Marka deseni (x,y,w,h) — tamamen geometrik, rastgelelik yok → her açılışta aynı.
   *   plain | stripes (çapraz şerit) | diamond (baklava) | industrial (sarı-siyah değil: ana/vurgu ikaz şeridi + perçin)
   */
  pattern(c, kind, x, y, w, h, primary, accent) {
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    c.fillStyle = primary; c.fillRect(x, y, w, h);
    c.fillStyle = accent; c.strokeStyle = accent;
    if (kind === 'stripes') {
      c.globalAlpha = 0.28; const s = 12;
      for (let k = -h; k < w + h; k += s) { c.beginPath(); c.moveTo(x + k, y + h); c.lineTo(x + k + h, y); c.lineTo(x + k + h + s / 2, y); c.lineTo(x + k + s / 2, y + h); c.closePath(); c.fill(); }
    } else if (kind === 'diamond') {
      c.globalAlpha = 0.26; const dw = 14, dh = Math.min(h, 14);
      for (let row = 0; y + row * dh / 2 < y + h + dh; row++) {
        for (let k = (row % 2) * dw / 2; k < w + dw; k += dw) {
          const cx = x + k, cy = y + row * dh / 2;
          c.beginPath(); c.moveTo(cx, cy - dh / 2); c.lineTo(cx + dw / 2, cy); c.lineTo(cx, cy + dh / 2); c.lineTo(cx - dw / 2, cy); c.closePath(); c.fill();
        }
      }
    } else if (kind === 'carbon') {          // v1.0 karbon dokuma
      c.fillStyle = '#16181b'; c.fillRect(x, y, w, h);
      for (let i = 0; i < w; i += 6) for (let j = 0; j < h; j += 6) { c.fillStyle = (i + j) % 12 ? '#24272c' : '#2e3238'; c.fillRect(x + i, y + j, 3, 6); c.fillRect(x + i + 3, y + j, 3, 3); }
      c.globalAlpha = 0.8; c.fillStyle = accent; c.fillRect(x, y + h - 2, w, 2);
    } else if (kind === 'chevron') {         // v1.0 retro zikzak
      c.globalAlpha = 0.55; const s = 14; c.lineWidth = Math.max(2, h * 0.22);
      c.beginPath(); for (let k = 0; k <= w + s; k += s) c.lineTo(x + k, y + (k / s % 2 ? h * 0.25 : h * 0.75)); c.stroke();
    } else if (kind === 'grid') {            // v1.0 siber ızgara
      c.globalAlpha = 0.6; c.lineWidth = 1;
      for (let k = 0; k < w; k += 10) { c.beginPath(); c.moveTo(x + k, y); c.lineTo(x + k, y + h); c.stroke(); }
      c.beginPath(); c.moveTo(x, y + h / 2); c.lineTo(x + w, y + h / 2); c.stroke();
    } else if (kind === 'industrial') {
      c.globalAlpha = 0.5; const s = 16;
      for (let k = -h; k < w + h; k += s) { c.beginPath(); c.moveTo(x + k, y + h); c.lineTo(x + k + h * 0.8, y); c.lineTo(x + k + h * 0.8 + s / 2, y); c.lineTo(x + k + s / 2, y + h); c.closePath(); c.fill(); }
      c.globalAlpha = 0.9; c.fillStyle = 'rgba(0,0,0,0.35)';
      c.fillRect(x, y, w, Math.max(2, h * 0.12)); c.fillRect(x, y + h - Math.max(2, h * 0.12), w, Math.max(2, h * 0.12));
      c.fillStyle = '#ced4da';
      for (let k = 6; k < w; k += 22) { c.beginPath(); c.arc(x + k, y + h * 0.06 + 1, 1, 0, Math.PI * 2); c.fill(); }
    }
    c.restore();
  },
};

function roundRectPath(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
