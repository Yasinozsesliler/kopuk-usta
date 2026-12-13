import { MODS } from '../config/services.js';

// Araç üstü katmanlı çizim: modifiye görselleri + onarım hasar görselleri (v0.5).
// Tümü araç doku pikselinde (400×200) çizilir; Renderer (yakın plan) ve PhotoRenderer (Köpükgram) aynı fonksiyonları kullanır.
//
// Katman sırası (Renderer):  taban → kir/boya/köpük/cila → [wrap] → [hasarlar] → [spoiler] → tekerler(+jant/patlak) → [neon]

/** Teker çizimi: stok jant, modifiye jant (spor/krom/altın), patlak lastik (yassı), paslı jant (hurda). */
export function drawWheels(c, shape, { rim = null, flat = -1, rusty = false } = {}) {
  shape.wheels.forEach((wh, i) => {
    const r = wh.r, isFlat = i === flat;
    c.save(); c.translate(wh.x, wh.y);
    // lastik
    c.fillStyle = '#1b1c1f';
    if (isFlat) { c.beginPath(); c.ellipse(0, r * 0.12, r * 1.08, r * 0.86, 0, 0, Math.PI * 2); c.fill(); }
    else { c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill(); }
    c.strokeStyle = 'rgba(255,255,255,0.08)'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, r * 0.86, 0, Math.PI * 2); c.stroke();
    // jant
    const opt = rim ? MODS.rims.options[rim] : null, rr = r * (opt ? 0.66 : 0.58);
    if (opt) {
      const g = c.createRadialGradient(-rr * 0.3, -rr * 0.3, 1, 0, 0, rr);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, opt.color); g.addColorStop(1, shadeHex(opt.color, -0.35));
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, rr, 0, Math.PI * 2); c.fill();
      c.strokeStyle = shadeHex(opt.color, -0.5); c.lineWidth = rr * 0.16; c.lineCap = 'round';
      for (let k = 0; k < opt.spokes; k++) {
        const a = (k / opt.spokes) * Math.PI * 2;
        c.beginPath(); c.moveTo(Math.cos(a) * rr * 0.25, Math.sin(a) * rr * 0.25); c.lineTo(Math.cos(a) * rr * 0.88, Math.sin(a) * rr * 0.88); c.stroke();
      }
      c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1.2; c.beginPath(); c.arc(0, 0, rr * 0.96, Math.PI * 1.1, Math.PI * 1.6); c.stroke();
    } else if (rusty) {
      c.fillStyle = '#7a6050'; c.beginPath(); c.arc(0, 0, rr, 0, Math.PI * 2); c.fill();
    } else {
      // v1.0 stok jant: lüks kasada çok kollu krom, büyük araçta bijonlu çelik, diğerlerinde 5 kollu alaşım
      const lux = shape.lux, big = shape.big;
      const g = c.createRadialGradient(-rr * 0.3, -rr * 0.35, 1, 0, 0, rr);
      g.addColorStop(0, lux ? '#ffffff' : '#e9ecef'); g.addColorStop(0.6, lux ? '#ced4da' : big ? '#868e96' : '#aeb4bb'); g.addColorStop(1, big ? '#495057' : '#6c7178');
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, rr, 0, Math.PI * 2); c.fill();
      c.strokeStyle = big ? '#343a40' : lux ? '#868e96' : '#5c636a'; c.lineWidth = big ? rr * 0.08 : rr * 0.13; c.lineCap = 'round';
      const n = big ? 0 : lux ? 10 : 5;
      for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + 0.3; c.beginPath(); c.moveTo(Math.cos(a) * rr * 0.28, Math.sin(a) * rr * 0.28); c.lineTo(Math.cos(a) * rr * 0.86, Math.sin(a) * rr * 0.86); c.stroke(); }
      if (big) { c.fillStyle = '#212529'; for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; c.beginPath(); c.arc(Math.cos(a) * rr * 0.5, Math.sin(a) * rr * 0.5, rr * 0.07, 0, Math.PI * 2); c.fill(); } }
      c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1; c.beginPath(); c.arc(0, 0, rr, 0, Math.PI * 2); c.stroke();
    }
    c.fillStyle = '#6c7178'; c.beginPath(); c.arc(0, 0, r * 0.18, 0, Math.PI * 2); c.fill();
    c.restore();
  });
}

/** Rüzgarlık: bagaj dudağı (lip) ya da yarış kanadı (wing); SUV/minibüste tavan tipi. */
export function drawSpoiler(c, shape, option, color) {
  const A = shape.mod.spoiler, x0 = A.x - A.w / 2, x1 = A.x + A.w / 2;
  c.save();
  c.fillStyle = shadeHex(color, -0.25); c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 1.2;
  if (option === 'wing') {
    const h = A.roof ? 10 : 14;
    c.fillStyle = '#212529';
    c.fillRect(x0 + 8, A.y - h, 3, h); c.fillRect(x1 - 11, A.y - h, 3, h);           // ayaklar
    c.fillStyle = shadeHex(color, -0.15);
    c.beginPath(); c.moveTo(x0 - 4, A.y - h); c.lineTo(x1 + 6, A.y - h - 3); c.lineTo(x1 + 6, A.y - h + 3); c.lineTo(x0 - 4, A.y - h + 4); c.closePath(); c.fill(); c.stroke();
  } else {
    c.beginPath(); c.moveTo(x0, A.y + 1); c.quadraticCurveTo(A.x, A.y - 6, x1 + 4, A.y - 4); c.lineTo(x1 + 4, A.y + 1); c.closePath(); c.fill(); c.stroke();
  }
  c.restore();
}

/** Şerit / kaplama: gövde silüetine kırpılı çift yarış şeridi veya alev deseni. */
export function drawWrap(c, shape, option, accent = '#f8f9fa') {
  const y = shape.mod.stripeY, b = shape.bbox;
  c.save(); c.clip(shape.body);
  if (option === 'flame') {
    for (let k = 0; k < 7; k++) {
      const x = b.x + 8 + k * 26, h = 18 + (k % 3) * 6;
      const g = c.createLinearGradient(x, y + 10, x + 40, y - h);
      g.addColorStop(0, '#ff6b00'); g.addColorStop(0.6, '#ffd43b'); g.addColorStop(1, 'rgba(255,212,59,0)');
      c.fillStyle = g;
      c.beginPath(); c.moveTo(x, y + 10); c.quadraticCurveTo(x + 18, y - h * 0.3, x + 44, y - h); c.quadraticCurveTo(x + 22, y, x + 30, y + 10); c.closePath(); c.fill();
    }
  } else {
    c.fillStyle = accent; c.globalAlpha = 0.92;
    c.fillRect(b.x, y - 7, b.w, 5); c.fillRect(b.x, y + 1, b.w, 5);
    c.globalAlpha = 1; c.fillStyle = 'rgba(0,0,0,0.15)'; c.fillRect(b.x, y - 2, b.w, 1);
  }
  c.restore();
}

/** Alt neon + far vurgusu (araç altına parlama, farlara renkli hale). */
export function drawNeon(c, shape, option, t = 0) {
  const col = MODS.neon.options[option]?.color || '#22d3ee', b = shape.bbox, y = shape.mod.underY;
  const pulse = 0.75 + 0.25 * Math.sin(t * 3);
  c.save(); c.globalCompositeOperation = 'lighter';
  const g = c.createRadialGradient(b.x + b.w / 2, y + 6, 4, b.x + b.w / 2, y + 6, b.w * 0.55);
  g.addColorStop(0, hexA(col, 0.75 * pulse)); g.addColorStop(1, hexA(col, 0));
  c.fillStyle = g; c.beginPath(); c.ellipse(b.x + b.w / 2, y + 8, b.w * 0.55, 16, 0, 0, Math.PI * 2); c.fill();
  const L = shape.lights.head, h = c.createRadialGradient(L.x, L.y, 1, L.x, L.y, 22);
  h.addColorStop(0, hexA(col, 0.9)); h.addColorStop(1, hexA(col, 0));
  c.fillStyle = h; c.beginPath(); c.arc(L.x, L.y, 22, 0, Math.PI * 2); c.fill();
  c.restore();
}

/** Tüm takılı modifiyeler (Renderer'da teker hariç; teker drawWheels'ten). installed: { rims?, spoiler?, wrap?, neon? } */
export function drawModsOver(c, shape, installed, color, accent, t) {
  if (installed.wrap) drawWrap(c, shape, installed.wrap, accent);
  if (installed.spoiler) drawSpoiler(c, shape, installed.spoiler, color);
}

/**
 * Onarım hasarları (henüz bitmemiş noktalar): ışık kırığı, göçük gölgesi, çatlak, açık kaput (akü).
 * Patlak lastik drawWheels(flat) ile çizilir. Biten noktada kısa "onarıldı" parıltısı.
 */
export function drawDamage(c, spots, t) {
  for (const s of spots) {
    if (s.hidden && !s.found) continue;   // v1.0: tespit edilmemiş arıza görünmez
    const x = s.u * 400, y = s.v * 200, r = s.r * 400, left = 1 - Math.min(1, s.got / s.need);
    if (left <= 0) {
      if (s.anim > 0) { c.save(); c.globalAlpha = s.anim; c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, r * (1.6 - s.anim * 0.6), 0, Math.PI * 2); c.fill(); c.restore(); }
      continue;
    }
    c.save(); c.globalAlpha = 0.35 + 0.65 * left;
    switch (s.task) {
      case 'light':
        if (s.got >= 1) {   // sökülmüş: boş yuva + takılacak parçayı bekleyen kesikli halka
          c.globalAlpha = 1;
          c.fillStyle = '#0d0f12'; c.beginPath(); c.arc(x, y, r * 0.55, 0, Math.PI * 2); c.fill();
          c.strokeStyle = '#ff922b'; c.setLineDash([3, 2]); c.lineWidth = 1.2; c.stroke(); c.setLineDash([]);
          break;
        }
        c.fillStyle = '#3d4249'; c.beginPath(); c.arc(x, y, r * 0.55, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#e9ecef'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(x - r * 0.5, y - r * 0.3); c.lineTo(x, y); c.lineTo(x + r * 0.4, y - r * 0.45); c.moveTo(x, y); c.lineTo(x + r * 0.1, y + r * 0.5); c.stroke();
        break;
      case 'dent': {
        const g = c.createRadialGradient(x - r * 0.2, y - r * 0.2, 1, x, y, r);
        g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(0.7, 'rgba(0,0,0,0.18)'); g.addColorStop(1, 'rgba(255,255,255,0.12)');
        c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r, r * 0.7, s.angle || 0, 0, Math.PI * 2); c.fill();
        break;
      }
      case 'weld':
        c.strokeStyle = '#111'; c.lineWidth = 2; c.beginPath();
        c.moveTo(x - r, y - r * 0.2); c.lineTo(x - r * 0.3, y + r * 0.15); c.lineTo(x + r * 0.2, y - r * 0.25); c.lineTo(x + r, y + r * 0.2); c.stroke();
        c.strokeStyle = 'rgba(255,146,43,0.8)'; c.lineWidth = 1; c.stroke();
        break;
      case 'rust': {   // pas lekesi: turuncu-kahve benekli leke (taşlandıkça solar)
        const g = c.createRadialGradient(x, y, 1, x, y, r);
        g.addColorStop(0, 'rgba(140,62,18,0.95)'); g.addColorStop(0.6, 'rgba(176,96,40,0.7)'); g.addColorStop(1, 'rgba(176,96,40,0)');
        c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r * 1.1, r * 0.8, s.angle || 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'rgba(90,40,10,0.8)';
        for (let k = 0; k < 6; k++) c.fillRect(x + Math.cos(k * 2.1) * r * 0.55, y + Math.sin(k * 1.7) * r * 0.4, 2, 2);
        break;
      }
      case 'engine':
        c.fillStyle = '#212529'; c.fillRect(x - r * 0.9, y - r * 0.55, r * 1.8, r * 1.1);
        c.fillStyle = '#ffd43b'; c.font = `${r}px system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('🔋', x, y + 1);
        break;
    }
    c.restore();
  }
}

// ── yardımcılar ──
export function shadeHex(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const tt = amt < 0 ? 0 : 255, p = Math.abs(amt);
  r = Math.round((tt - r) * p + r); g = Math.round((tt - g) * p + g); b = Math.round((tt - b) * p + b);
  return `rgb(${r},${g},${b})`;
}
function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
