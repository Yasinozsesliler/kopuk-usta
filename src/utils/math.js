// Küçük yardımcılar — hiçbir oyun durumuna bağlı değil.

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);
export const inRect = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

/** Deterministik RNG: aynı tohum = aynı kir/pas deseni (tekrar oynatma, test). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** entries: [[anahtar, ağırlık], ...] */
export function pickWeighted(entries) {
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [k, w] of entries) if ((r -= w) <= 0) return k;
  return entries[entries.length - 1][0];
}

/** ₺ biçimi: 950 → ₺950, 1250 → ₺1,2B (Bin), 2.300.000 → ₺2,30Mn */
export function fmtMoney(n) {
  n = Math.floor(n);
  if (n < 1000) return '₺' + n;
  if (n < 1e6) return '₺' + (n / 1e3).toFixed(n < 1e4 ? 1 : 0).replace('.', ',') + 'B';
  return '₺' + (n / 1e6).toFixed(n < 1e7 ? 2 : 1).replace('.', ',') + 'Mn';
}

/** #rrggbb rengini aç (amt > 0) veya koyulaştır (amt < 0). amt: -1..1 */
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const t = amt < 0 ? 0 : 255, p = Math.abs(amt);
  r = Math.round((t - r) * p + r);
  g = Math.round((t - g) * p + g);
  b = Math.round((t - b) * p + b);
  return `rgb(${r},${g},${b})`;
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
