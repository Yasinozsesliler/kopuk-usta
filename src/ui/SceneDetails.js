import { mulberry32 } from '../utils/math.js';

// Dükkan sahne detayları (v0.6).
// İki tür katman:
//   • STATİK  → ShopPainter'ın önbellekli paint* fonksiyonlarından çağrılır (exteriorDetails / interiorDetails).
//               Önbellek anahtarı semt · bölge · düzen (marka/renk/desen) · kademe içerir → seçimler anında yansır, kare başına maliyet 0.
//   • CANLI   → Renderer her karede çağırır (atmosphere / bayDetails): az sayıda tohumlu parçacık, ucuz şekiller.
// Konum kuralı: tüm ölçüler Renderer.zoneLayout (bahçe satırı) ve Renderer.close (yakın plan) dikdörtgenlerinden türetilir;
// dokunma alanı/araç hedefi üretmez → zoneLayout tek kaynak kuralı bozulmaz. Detaylar araç alanının ARKASINDA / kenar boşluklarında kalır.
//
// Kademe dili (her iki alan):  T1 sade esnaf · T2 düzenli atölye (LED şerit, raf, ekipman) · T3 premium (krom, neon, lift/vinç)

// ── Ortak küçük çizimler ─────────────────────────────────────
function tire(c, x, y, r, rim = '#5b6168') {
  c.fillStyle = '#17191c'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.07)'; c.lineWidth = Math.max(1, r * 0.18); c.beginPath(); c.arc(x, y, r * 0.78, 0, Math.PI * 2); c.stroke();
  c.fillStyle = rim; c.beginPath(); c.arc(x, y, r * 0.42, 0, Math.PI * 2); c.fill();
}
/** Yan yatırılmış lastik istifi (n adet, alttan üste). */
function tireStack(c, x, yBottom, w, n) {
  for (let i = 0; i < n; i++) {
    const y = yBottom - i * 6;
    c.fillStyle = '#1a1c1f'; rr(c, x, y - 6, w, 6, 2.5); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(x + 2, y - 5, w - 4, 1);
    c.fillStyle = '#3a3f45'; c.fillRect(x + w * 0.3, y - 4.5, w * 0.4, 3);
  }
}
function barrel(c, x, y, w, h, color) {
  c.fillStyle = color; rr(c, x, y, w, h, 2); c.fill();
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x, y + h * 0.3, w, 1.5); c.fillRect(x, y + h * 0.68, w, 1.5);
  c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(x + 2, y + 2, 2, h - 4);
}
function rr(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
/** Delikli pano + asılı aletler. tools: 'wash' | 'scrap' */
function pegboard(c, x, y, w, h, kind, primary, accent) {
  c.fillStyle = kind === 'scrap' ? '#5c4a3a' : '#c8b79c'; rr(c, x, y, w, h, 2); c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1; c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  c.fillStyle = 'rgba(0,0,0,0.22)';
  for (let i = 4; i < w - 2; i += 7) for (let j = 4; j < h - 2; j += 7) c.fillRect(x + i, y + j, 1.5, 1.5);
  c.lineCap = 'round';
  if (kind === 'scrap') {
    c.strokeStyle = '#ced4da'; c.lineWidth = 2.4;
    for (let i = 0; i < 4; i++) { const tx = x + 7 + i * 6; c.beginPath(); c.moveTo(tx, y + 6); c.lineTo(tx, y + 14 + i * 3); c.stroke(); }  // anahtar takımı
    c.strokeStyle = '#8d6e4f'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(x + w - 14, y + 8); c.lineTo(x + w - 14, y + h - 6); c.stroke();     // çekiç sapı
    c.fillStyle = '#868e96'; c.fillRect(x + w - 19, y + 5, 10, 5);
    c.fillStyle = '#e8590c'; rr(c, x + w * 0.42, y + h - 14, 14, 8, 2); c.fill();                                                           // avuç taşlama
    c.fillStyle = '#495057'; c.beginPath(); c.arc(x + w * 0.42 + 16, y + h - 10, 4, 0, Math.PI * 2); c.fill();
  } else {
    c.strokeStyle = '#2f3a45'; c.lineWidth = 3; c.beginPath(); c.arc(x + 12, y + h / 2, 7, 0, Math.PI * 2); c.stroke();                     // hortum makarası
    c.strokeStyle = primary; c.lineWidth = 1.5; c.beginPath(); c.arc(x + 12, y + h / 2, 3.5, 0, Math.PI * 2); c.stroke();
    [primary, accent, '#4dabf7'].forEach((col, i) => {                                                                                       // sprey şişeleri
      const bx = x + 25 + i * 8; c.fillStyle = col; rr(c, bx, y + h - 14, 6, 10, 1.5); c.fill();
      c.fillStyle = '#212529'; c.fillRect(bx + 1, y + h - 17, 4, 3);
    });
    c.fillStyle = '#ffd43b'; rr(c, x + w - 14, y + 5, 9, 12, 2); c.fill();                                                                // sünger/fırça
    c.fillStyle = '#e9ecef'; c.fillRect(x + w - 13, y + 17, 7, 2);
  }
  c.lineCap = 'butt';
}

// ── DIŞ CEPHE / SOKAK (önbellekli) ───────────────────────────
// L: zoneLayout (satır yerel koordinatına çevrilmiş) · look: ShopPainter.look() · tier: alanın en yüksek bay kademesi
export function exteriorDetails(c, zone, L, d, look, tier) {
  const scrap = zone === 'scrap', fh = L.facadeH, bx0 = L.bx0, H = L.h, W = L.w, laneY = L.laneY;
  const rng = mulberry32(d.id.length * 997 + (scrap ? 7 : 3));
  const curb = fh + 3;

  // Asfalt su birikintileri (yıkama) / yağ lekeleri (hurda)
  for (let i = 0; i < 3; i++) {
    const x = 20 + rng() * (bx0 - 60), y = laneY + 8 + rng() * Math.max(4, H - laneY - 12);
    const g = c.createRadialGradient(x, y, 1, x, y, 14);
    g.addColorStop(0, scrap ? 'rgba(10,10,12,0.45)' : 'rgba(150,200,240,0.22)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.beginPath(); c.ellipse(x, y, 16, 4.5, 0, 0, Math.PI * 2); c.fill();
  }

  // Semt imza aksesuarı (kaldırım üstü, sol-orta; kuyruk şeridinin üstünde kalır)
  const px = Math.min(bx0 - 70, 64), py = curb + 2;
  switch (d.id) {
    case 'karakoy':   // liman babası + halat
      c.fillStyle = '#2b2f36'; rr(c, px, py + 2, 8, 9, 2); c.fill(); c.fillRect(px - 1, py + 1, 10, 3);
      c.strokeStyle = '#c9a46a'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(px + 8, py + 5); c.quadraticCurveTo(px + 18, py + 12, px + 28, py + 5); c.stroke();
      break;
    case 'sisli':     // parkmetre + taksi durağı levhası
      c.fillStyle = '#495057'; c.fillRect(px + 3, py + 4, 2, 9); c.fillStyle = '#adb5bd'; rr(c, px, py - 1, 8, 6, 1.5); c.fill();
      c.fillStyle = '#f6c90e'; rr(c, px + 14, py - 2, 14, 6, 1); c.fill(); c.fillStyle = '#212529'; c.font = '900 4px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TAKSİ', px + 21, py + 1);
      c.fillStyle = '#495057'; c.fillRect(px + 20, py + 4, 2, 9);
      break;
    case 'ikitelli':  // trafik konisi + varil
      c.fillStyle = '#fd7e14'; c.beginPath(); c.moveTo(px, py + 12); c.lineTo(px + 4, py); c.lineTo(px + 8, py + 12); c.closePath(); c.fill();
      c.fillStyle = '#fff'; c.fillRect(px + 2, py + 6, 4, 1.5);
      barrel(c, px + 12, py, 9, 12, '#1864ab');
      break;
    case 'besiktas':  // klasik sokak feneri
      c.fillStyle = '#212529'; c.fillRect(px + 4, py - 6, 2, 19); rr(c, px + 1, py - 10, 8, 5, 1.5); c.fill();
      c.fillStyle = look.light.color; c.globalAlpha = 0.9; c.fillRect(px + 2, py - 9, 6, 3); c.globalAlpha = 1;
      break;
    case 'uskudar':   // saksılar + çay kasası
      for (let i = 0; i < 2; i++) { c.fillStyle = '#b5651d'; c.fillRect(px + i * 10, py + 6, 7, 6); c.fillStyle = '#2f9e44'; c.beginPath(); c.arc(px + 3.5 + i * 10, py + 4, 4.5, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = '#8d6e4f'; c.fillRect(px + 22, py + 5, 10, 7);
      break;
    case 'kadikoy':   // bisiklet park demiri + bisiklet
      c.strokeStyle = '#adb5bd'; c.lineWidth = 1.5; c.beginPath(); c.arc(px + 6, py + 12, 5, Math.PI, 0); c.stroke();
      c.strokeStyle = '#e8463a'; c.beginPath(); c.arc(px + 16, py + 9, 3.5, 0, Math.PI * 2); c.arc(px + 27, py + 9, 3.5, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(px + 16, py + 9); c.lineTo(px + 21, py + 4); c.lineTo(px + 27, py + 9); c.stroke();
      break;
  }

  if (!scrap) {
    // Fiyat panosu (A-tabela, marka ana rengi)
    const ax = Math.max(52, Math.min(bx0 - 40, 100)), ay = curb + 1;
    c.fillStyle = look.primary; c.beginPath(); c.moveTo(ax, ay + 13); c.lineTo(ax + 4, ay); c.lineTo(ax + 16, ay); c.lineTo(ax + 20, ay + 13); c.closePath(); c.fill();
    c.fillStyle = '#f8f9fa'; c.fillRect(ax + 5, ay + 2.5, 10, 7);
    c.fillStyle = look.accent; c.fillRect(ax + 6, ay + 4, 8, 1.2); c.fillRect(ax + 6, ay + 6.5, 6, 1.2);
    // Lastik istifi duvar dibinde (T1: 2, T2: 3, T3 krom jantlı istif)
    if (tier >= 2) for (let i = 0; i < tier; i++) tire(c, bx0 - 14, H - 8 - i * 9, 5, tier >= 3 ? '#e9ecef' : '#5b6168');
  } else {
    // Tel örgü çit (sokak arkası) + varil grubu
    c.strokeStyle = 'rgba(200,200,200,0.16)'; c.lineWidth = 1;
    for (let x = 0; x < bx0 - 10; x += 6) { c.beginPath(); c.moveTo(x, curb + 1); c.lineTo(x + 6, curb + 9); c.moveTo(x + 6, curb + 1); c.lineTo(x, curb + 9); c.stroke(); }
    c.fillStyle = '#6c757d'; for (let x = 0; x < bx0 - 10; x += 30) c.fillRect(x, curb, 1.5, 10);
    barrel(c, bx0 - 26, H - 16, 8, 12, '#c92a2a');
    if (tier >= 2) barrel(c, bx0 - 36, H - 15, 8, 11, '#2b8a3e');
    if (tier >= 3) { // hurda vinç kancası (cephenin önünden sarkar)
      c.strokeStyle = '#495057'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(bx0 - 50, fh); c.lineTo(bx0 - 50, fh + 12); c.stroke();
      c.strokeStyle = '#fab005'; c.lineWidth = 2; c.beginPath(); c.arc(bx0 - 50, fh + 15, 3, -Math.PI * 0.2, Math.PI * 1.1); c.stroke();
    }
  }

  // T2: cephe altı LED şerit · T3: + spot lambalar (marka ışık rengi)
  if (tier >= 2) {
    c.fillStyle = look.light.color; c.globalAlpha = 0.75; c.fillRect(bx0, fh + 6, W - bx0 - 6, 1.5); c.globalAlpha = 1;
  }
  if (tier >= 3) {
    for (let x = bx0 + 20; x < W - 10; x += 60) {
      c.fillStyle = '#212529'; c.fillRect(x - 3, fh - 1, 6, 3);
      const g = c.createLinearGradient(0, fh, 0, fh + 26);
      g.addColorStop(0, `${look.light.glow}0.35)`); g.addColorStop(1, `${look.light.glow}0)`);
      c.fillStyle = g; c.beginPath(); c.moveTo(x - 3, fh + 2); c.lineTo(x + 3, fh + 2); c.lineTo(x + 14, fh + 26); c.lineTo(x - 14, fh + 26); c.closePath(); c.fill();
    }
  }
}

// ── İÇ MEKÂN (önbellekli; yakın plan arka planı) ─────────────
// r: Renderer.close boyutu (yerel) · fy: zemin çizgisi · look: marka · tier: odaktaki bay kademesi
export function interiorDetails(c, zone, r, fy0, d, look, tier) {
  // Telefon yakın planı geniş/uzun: detaylar tek bir ölçekle büyütülür (konumlar da ölçeklenir → oranlar korunur)
  const k = Math.max(1, Math.min(2, Math.min(r.w / 260, r.h / 300)));
  c.save(); c.scale(k, k);
  try { drawInterior(c, zone, r.w / k, fy0 / k, d, look, tier); } finally { c.restore(); }
}
function drawInterior(c, zone, W, fy, d, look, tier) {
  const scrap = zone === 'scrap';
  const primary = scrap ? '#3a3633' : look.primary, accent = look.accent;

  // Duvar saati + çerçeveli marka posteri (sağ üst, iki alanda da)
  const cx = W - 34, cy = 34;
  c.fillStyle = '#f8f9fa'; c.beginPath(); c.arc(cx, cy, 11, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#212529'; c.lineWidth = 2; c.stroke();
  c.lineWidth = 1.5; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx, cy - 7); c.moveTo(cx, cy); c.lineTo(cx + 5, cy + 2); c.stroke();

  if (!scrap) {
    // Sol: alet panosu (hortum, spreyler marka renklerinde)
    pegboard(c, 10, fy - 92, 66, 40, 'wash', look.primary, accent);
    // Havlu rafı (marka rengi havlular)
    c.fillStyle = '#6c757d'; c.fillRect(84, fy - 64, 44, 2.5);
    [look.primary, accent, '#f1f3f5', look.primary].forEach((col, i) => { c.fillStyle = col; rr(c, 86 + i * 10, fy - 76, 9, 12, 1.5); c.fill(); });
    // Kimyasal bidonları (zemin, sol)
    for (let i = 0; i < 2; i++) barrel(c, 12 + i * 14, fy - 2, 11, 18, i ? '#4dabf7' : accent);
    if (tier >= 2) {
      // LED şerit (duvar üst) + köpük jeneratörü
      c.fillStyle = look.light.color; c.globalAlpha = 0.8; c.fillRect(0, 22, W, 2); c.globalAlpha = 1;
      c.fillStyle = '#ced4da'; rr(c, 44, fy - 30, 22, 28, 3); c.fill();
      c.fillStyle = primary; c.fillRect(44, fy - 30, 22, 5);
      c.fillStyle = '#212529'; c.beginPath(); c.arc(55, fy - 16, 4, 0, Math.PI * 2); c.fill();
    }
    if (tier >= 3) {
      // Krom süpürgelik + premium ürün rafı (altın kapaklı şişeler)
      const g = c.createLinearGradient(0, fy - 4, 0, fy + 2);
      g.addColorStop(0, '#f8f9fa'); g.addColorStop(1, '#868e96');
      c.fillStyle = g; c.fillRect(0, fy - 3, W, 3);
      c.fillStyle = '#495057'; c.fillRect(W - 120, 64, 70, 2.5);
      for (let i = 0; i < 5; i++) { c.fillStyle = '#212529'; rr(c, W - 116 + i * 13, 50, 8, 14, 2); c.fill(); c.fillStyle = '#d4af37'; c.fillRect(W - 115 + i * 13, 47, 6, 3); }
    }
  } else {
    // Sol: büyük alet panosu + kaynak/taşlama
    pegboard(c, 96, fy - 96, 70, 40, 'scrap', primary, accent);
    // Lastik istifi (sağ dip) — kademe ile büyür
    tireStack(c, W - 52, fy + 4, 30, 2 + tier);
    if (tier >= 2) tireStack(c, W - 86, fy + 4, 30, 1 + tier);
    // Varil + yağ lekesi
    barrel(c, W - 112, fy - 18, 12, 20, '#c92a2a');
    const oil = c.createRadialGradient(W / 2 + 60, fy + 30, 2, W / 2 + 60, fy + 30, 40);
    oil.addColorStop(0, 'rgba(0,0,0,0.35)'); oil.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = oil; c.beginPath(); c.ellipse(W / 2 + 60, fy + 30, 44, 9, 0, 0, Math.PI * 2); c.fill();
    if (tier >= 2) {
      // Kaynak arabası: iki gaz tüpü + makine
      const kx = 180;
      c.fillStyle = '#495057'; c.fillRect(kx, fy - 6, 26, 4);
      c.fillStyle = '#2b8a3e'; rr(c, kx + 2, fy - 34, 7, 28, 3); c.fill();
      c.fillStyle = '#1864ab'; rr(c, kx + 11, fy - 30, 7, 24, 3); c.fill();
      c.fillStyle = '#fab005'; rr(c, kx + 19, fy - 20, 10, 14, 2); c.fill();
      // Motor bloğu standı
      c.fillStyle = '#343a40'; rr(c, W - 170, fy - 26, 26, 18, 2); c.fill();
      c.fillStyle = '#868e96'; for (let i = 0; i < 3; i++) c.fillRect(W - 166 + i * 8, fy - 31, 5, 5);
      c.fillStyle = '#495057'; c.fillRect(W - 162, fy - 8, 3, 10); c.fillRect(W - 151, fy - 8, 3, 10);
    }
    if (tier >= 3) {
      // Araç lifti kolonları + tavandan zincirli vinç
      c.fillStyle = '#1c7ed6'; c.fillRect(8, 30, 9, fy - 26); c.fillRect(W - 17, 30, 9, fy - 26);
      c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(10, 30, 2, fy - 26); c.fillRect(W - 15, 30, 2, fy - 26);
      c.fillStyle = '#c92a2a'; c.fillRect(0, 14, W, 5);
      c.strokeStyle = '#adb5bd'; c.lineWidth = 1.5; c.setLineDash([3, 2]);
      c.beginPath(); c.moveTo(W * 0.72, 19); c.lineTo(W * 0.72, 58); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#fab005'; rr(c, W * 0.72 - 6, 58, 12, 8, 2); c.fill();
    }
  }
}

// ── CANLI ATMOSFER (her kare; yakın plan) ────────────────────
// Yıkama: zeminde süzülen buhar/köpük sisi + tavandan arada damla.  Hurda: ışık konisinde toz zerreleri + arka planda kaynak çakması.
const motes = Array.from({ length: 16 }, (_, i) => { const r = mulberry32(i * 7919 + 13); return { x: r(), y: r(), s: 0.4 + r() * 0.8, p: r() * 6.28 }; });
export function atmosphere(c, zone, r, t, tier, lightGlow) {
  const scrap = zone === 'scrap', fy = r.y + r.h * 0.62;
  c.save();
  if (!scrap) {
    for (let i = 0; i < 7; i++) {
      const m = motes[i], x = ((m.x * r.w + t * 8 * m.s) % (r.w + 160)) - 80, y = fy + 8 + m.y * 40;
      const g = c.createRadialGradient(x, y, 2, x, y, 60);
      g.addColorStop(0, 'rgba(225,240,255,0.10)'); g.addColorStop(1, 'rgba(225,240,255,0)');
      c.fillStyle = g; c.beginPath(); c.ellipse(x, y, 70, 16, 0, 0, Math.PI * 2); c.fill();
    }
    // Damla: 2,4 sn'de bir tavandan düşer
    const k = (t % 2.4) / 2.4, dx = r.w * 0.31;
    if (k < 0.5) { c.fillStyle = 'rgba(170,215,255,0.7)'; c.beginPath(); c.ellipse(dx, r.y + 12 + k * 2 * (fy - r.y - 12), 1.4, 3, 0, 0, Math.PI * 2); c.fill(); }
  } else {
    c.fillStyle = lightGlow ? `${lightGlow}0.55)` : 'rgba(255,240,200,0.55)';
    for (const m of motes) {
      const x = r.x + ((m.x * r.w + Math.sin(t * 0.4 + m.p) * 14) % r.w), y = r.y + 14 + ((m.y * (fy - r.y) + t * 6 * m.s) % (fy - r.y - 14));
      c.globalAlpha = 0.35 + 0.35 * Math.sin(t * 1.3 + m.p);
      c.fillRect(x, y, 1.6, 1.6);
    }
    c.globalAlpha = 1;
    if (tier >= 2) {   // kaynak çakması: 3,1 sn'lik döngünün kısa anı (arka plan kaynak arabası hizasında)
      const k = t % 3.1;
      if (k < 0.35) {
        const x = r.x + 210, y = fy - 22, a = 0.6 + 0.4 * Math.sin(t * 60);
        const g = c.createRadialGradient(x, y, 1, x, y, 26);
        g.addColorStop(0, `rgba(190,230,255,${a})`); g.addColorStop(1, 'rgba(120,180,255,0)');
        c.fillStyle = g; c.beginPath(); c.arc(x, y, 26, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#ffd8a8';
        for (let i = 0; i < 5; i++) { const an = t * 40 + i * 1.3; c.fillRect(x + Math.cos(an) * (6 + i * 3), y + Math.sin(an) * 4 + i * 2, 1.5, 1.5); }
      }
    }
  }
  c.restore();
}

// ── BAY İÇİ CANLI DETAY (bahçe satırı) ───────────────────────
// Yıkama: kademe ile hortum/fırça silueti + çalışırken su sisi · Hurda: çalışırken kıvılcım.
export function bayDetails(c, st, b, t) {
  const scrap = st.zone === 'scrap';
  c.save();
  if (!scrap) {
    c.strokeStyle = 'rgba(30,40,50,0.6)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(b.x + 3, b.y + 10); c.quadraticCurveTo(b.x + 9, b.y + b.h * 0.6, b.x + 4, b.y + b.h - 4); c.stroke();
    if (st.tier >= 2) { c.fillStyle = 'rgba(77,171,247,0.5)'; rr(c, b.x + b.w - 7, b.y + 12, 4, b.h - 18, 2); c.fill(); }
    if (st.work && st.canWork && (st.worker?.active || st === st.game.stations.focused)) {
      c.fillStyle = 'rgba(200,230,255,0.16)';
      for (let i = 0; i < 3; i++) { const y = b.y + b.h - 8 - ((t * 10 + i * 9) % 20); c.beginPath(); c.ellipse(b.x + b.w / 2 + Math.sin(t * 2 + i) * 6, y, 10, 3, 0, 0, Math.PI * 2); c.fill(); }
    }
  } else if (st.work && st.canWork && (st.worker?.active || st === st.game.stations.focused) && Math.sin(t * 9 + st.index) > 0.3) {
    c.fillStyle = '#ffc078';
    for (let i = 0; i < 4; i++) { const an = t * 25 + i * 1.7; c.fillRect(b.x + b.w / 2 + Math.cos(an) * (4 + i * 2), b.y + b.h * 0.55 + Math.sin(an) * 3 - i, 1.4, 1.4); }
  }
  c.restore();
}

/** Vitrin rafı aksesuarı: iki parça arasına küçük jant ve far (hurda yakın plan). */
export function shelfProps(c, x0, y, total, slots, w, gap) {
  for (let i = 0; i < slots - 1; i++) {
    const x = x0 + (i + 1) * (w + gap) - gap / 2;
    if (i % 2 === 0) { tire(c, x, y + 6, 4.5, '#d4af37'); }
    else { c.fillStyle = '#e9ecef'; c.beginPath(); c.ellipse(x, y + 7, 3.5, 2.5, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = '#ffe066'; c.beginPath(); c.arc(x, y + 7, 1.4, 0, Math.PI * 2); c.fill(); }
  }
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x0 - 6, y + 17, total + 12, 2);
}
