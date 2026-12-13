// Hava & gün ışığı katmanı (v0.7) — her karede, ucuz: birkaç dolgu + sabit tohumlu yağmur çizgileri.
//   Akşam: turuncu ton · Gece: lacivert karartma + bay ışıkları / tabela parıltısı (additive) · Yağmur: çizgiler + zemin halkaları + ıslak parlama
// Konumlar Renderer.rows (zoneLayout kaynağı), bayRect ve close dikdörtgenlerinden gelir; dokunma alanı üretmez.
const DROPS = Array.from({ length: 70 }, (_, i) => ({ x: (i * 0.6180339) % 1, y: (i * 0.4142) % 1, s: 0.7 + ((i * 37) % 10) / 20 }));

export function drawWeather(c, R, A, t) {
  const dark = A.darkness, h = A.hour, W = R.W, H = R.H, yardBottom = R.close.y;
  c.save();
  // Akşam altın saati (17-20) hafif turuncu ton
  if (h >= 16.5 && h < 20) {
    const k = Math.sin(((h - 16.5) / 3.5) * Math.PI) * 0.16;
    c.fillStyle = `rgba(255,140,60,${k})`; c.fillRect(0, 0, W, H);
  }
  if (dark > 0) {
    // Bahçe daha karanlık (dış mekân), yakın plan iç mekân daha az
    c.fillStyle = `rgba(8,14,34,${0.5 * dark})`; c.fillRect(0, 0, W, yardBottom);
    c.fillStyle = `rgba(8,14,34,${0.22 * dark})`; c.fillRect(0, yardBottom, W, H - yardBottom);
    // Gece ışıkları: açık bay'lerin içi ve cephe tabelaları parlar
    c.globalCompositeOperation = 'lighter';
    const glow = R.shop.look().light.glow;
    for (const st of R.g.stations.list) {
      if (!st.unlocked || !R.g.stations.zoneUnlocked(st.zone)) continue;
      const b = R.bayRect(st.id), cx = b.x + b.w / 2;
      const g = c.createRadialGradient(cx, b.y + 4, 2, cx, b.y + b.h * 0.6, b.h);
      g.addColorStop(0, `${glow}${0.38 * dark})`); g.addColorStop(1, `${glow}0)`);
      c.fillStyle = g; c.fillRect(b.x - 6, b.y - 4, b.w + 12, b.h + 10);
    }
    for (const zone of ['wash', 'scrap']) {
      if (!R.g.stations.zoneUnlocked(zone)) continue;
      const L = R.zoneLayout(zone), y = L.row.y + L.facadeH * 0.5;
      const g = c.createLinearGradient(0, y - 10, 0, y + 14);
      g.addColorStop(0, 'rgba(255,214,120,0)'); g.addColorStop(0.5, `rgba(255,214,120,${0.22 * dark})`); g.addColorStop(1, 'rgba(255,214,120,0)');
      c.fillStyle = g; c.fillRect(L.bx0, y - 10, W - L.bx0, 24);
    }
    // Yakın plan tavan ışıkları gece daha belirgin
    const r = R.close, n = 2 + (R.g.stations.focused?.tier || 1) - 1;
    for (let i = 0; i < n; i++) {
      const x = (r.w * (i + 1)) / (n + 1), g = c.createRadialGradient(x, r.y + 8, 2, x, r.y + 8, r.h * 0.5);
      g.addColorStop(0, `${glow}${0.25 * dark})`); g.addColorStop(1, `${glow}0)`);
      c.fillStyle = g; c.fillRect(x - r.h * 0.5, r.y, r.h, r.h * 0.6);
    }
    c.globalCompositeOperation = 'source-over';
  }
  if (A.raining) {
    // Islak parlama (bahçe zemini) + yağmur çizgileri (dışarıda yoğun, iç mekânda kapıdan görünür gibi seyrek)
    c.fillStyle = 'rgba(120,160,200,0.08)'; c.fillRect(0, 0, W, yardBottom);
    c.strokeStyle = 'rgba(190,215,240,0.45)'; c.lineWidth = 1;
    c.beginPath();
    for (const d of DROPS) {
      const x = ((d.x * W + t * 60 * d.s) % (W + 40)) - 20, y = ((d.y * yardBottom + t * 520 * d.s) % (yardBottom + 30)) - 15;
      c.moveTo(x, y); c.lineTo(x - 3, y + 12 * d.s);
    }
    c.stroke();
    c.strokeStyle = 'rgba(190,215,240,0.35)';
    for (let i = 0; i < 8; i++) {   // asfaltta damla halkaları
      const d = DROPS[i * 7], k = (t * 1.6 + d.y * 5) % 1, x = d.x * W, zone = i % 2 ? 'wash' : 'scrap';
      const L = R.zoneLayout(zone), y = L.laneY + 8 + (d.s - 0.7) * 30;
      if (x > L.bx0 - 10) continue;
      c.globalAlpha = 1 - k; c.beginPath(); c.ellipse(x, y, 2 + k * 7, 1 + k * 2, 0, 0, Math.PI * 2); c.stroke();
    }
    c.globalAlpha = 1;
  }
  c.restore();
}
