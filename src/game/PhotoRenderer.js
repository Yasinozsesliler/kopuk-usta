import { VEHICLES } from '../config/vehicles.js';
import { DISTRICTS, SHOP_OPTIONS } from '../config/districts.js';
import { SOCIAL } from '../config/social.js';
import { BALANCE } from '../config/balance.js';
import { mulberry32, makeCanvas } from '../utils/math.js';
import { getShape } from './shapes.js';
import { Textures, ShopTextures, star } from './TextureFactory.js';
import { drawWheels, drawModsOver, drawNeon } from './ModSystem.js';

// Köpükgram fotoğrafı: gönderi metasından (kasa, renk, tohum, semt…) KARE kare fotoğraf çizer.
// Fotoğraf kaydedilmez; aynı meta → aynı fotoğraf (deterministik). Bellekte küçük bir önbellek tutulur.
//   • arka plan: semt duvarı + marka bandı + zemin (semt atmosferi)
//   • araç: temiz taban/boya + cila katmanı, gölge, pırıltılar
//   • rozetler: nadirlik, KUSURSUZ şeridi · filigran: dükkan adı + uygulama adı
//   • filtre: normal / gün batımı / siyah-beyaz / neon (renk katmanları — eski tarayıcılarda da çalışır)
const S = BALANCE.surface;
const cache = new Map();

export function renderPhoto(post, size, brandName, shop) {
  const key = `${post.seed}|${post.cls}|${post.color}|${post.filter}|${size}|${brandName}|${post.district}|${post.rarity}|${post.perfect}|${JSON.stringify(post.mods || {})}|${post.dyno ? 1 : 0}|${post.stars || 0}`;
  if (cache.has(key)) return cache.get(key);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cv = makeCanvas(Math.round(size * dpr), Math.round(size * dpr));
  const c = cv.getContext('2d');
  c.scale(dpr, dpr);
  draw(c, post, size, brandName, shop);
  if (cache.size > 80) cache.delete(cache.keys().next().value);
  cache.set(key, cv);
  return cv;
}

function draw(c, post, W, brandName, shop) {
  const d = DISTRICTS[post.district] || DISTRICTS.karakoy, pal = d.palette, rng = mulberry32(post.seed);
  const sh = shop || d.shop;
  const primary = SHOP_OPTIONS.primary[sh.primary]?.hex || '#1c3d5a', accent = SHOP_OPTIONS.accent[sh.accent]?.hex || '#f5c85a';
  const fy = W * 0.66;
  // Arka plan
  ShopTextures.wall(c, sh.wall || 'brick', pal, 0, 0, W, fy, post.cls === 'scrap');
  ShopTextures.pattern(c, sh.pattern || 'plain', 0, fy - W * 0.05, W, W * 0.035, primary, accent);
  ShopTextures.floor(c, post.cls === 'scrap' ? 'concrete' : (sh.floor || 'tile'), pal, 0, fy, W, W - fy, false);
  const spot = c.createRadialGradient(W / 2, fy * 0.9, 10, W / 2, fy * 0.9, W * 0.7);
  spot.addColorStop(0, 'rgba(255,255,255,0.28)'); spot.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = spot; c.fillRect(0, 0, W, W);

  // Araç (bitmiş hâli)
  const cls = VEHICLES[post.cls] || VEHICLES.sedan, shape = getShape(cls.shape);
  const scale = (W * 0.9) / S.w, ox = (W - S.w * scale) / 2, oy = fy - 168 * scale;
  c.save(); c.translate(ox, oy); c.scale(scale, scale);
  c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(200, 172, 180, 12, 0, 0, Math.PI * 2); c.fill();
  const body = post.cls === 'scrap' ? Textures.paint(shape, post.color) : Textures.base(shape, post.color, rng, false);
  c.drawImage(body, 0, 0, S.w, S.h);
  c.globalAlpha = 0.85; c.drawImage(Textures.shine(shape, post.color, rng), 0, 0, S.w, S.h); c.globalAlpha = 1;
  // v0.5: takılı modifiyeler fotoğrafta da görünür (aynı ModSystem çizimi)
  const mods = post.mods || {};
  drawModsOver(c, shape, mods, post.color, '#f8f9fa', 0);
  drawWheels(c, shape, { rim: mods.rims || null });
  if (mods.neon) drawNeon(c, shape, mods.neon, 0.5);
  c.restore();
  if (post.stars && W >= 160) {   // v0.8 müşteri yıldızları (sol alt, filigranın üstü)
    const fs = Math.round(W * 0.045);
    c.font = `700 ${fs}px system-ui`; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillText('★★★★★', W * 0.035 + 1, W * 0.84 + 1);
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillText('★★★★★', W * 0.035, W * 0.84);
    c.fillStyle = '#f5c85a'; c.fillText('★'.repeat(post.stars), W * 0.035, W * 0.84);
  }
  if (post.dyno && W >= 160) {   // v0.6: DYNO rozeti (sağ alt, pirinç)
    const fs = Math.round(W * 0.04), bw = fs * 4.6, bx = W - bw - W * 0.03, by = W * 0.8;
    c.fillStyle = 'rgba(12,19,29,0.82)'; c.fillRect(bx, by, bw, fs * 1.7);
    c.strokeStyle = '#c9a25c'; c.lineWidth = 1; c.strokeRect(bx + 0.5, by + 0.5, bw - 1, fs * 1.7 - 1);
    c.fillStyle = '#ead39c'; c.font = `700 ${fs}px system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('DYNO ✓', bx + bw / 2, by + fs * 0.88);
  }
  if (post.repaired) { c.font = `${Math.round(W * 0.07)}px system-ui`; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText('🛠️', W * 0.04, W * 0.04); }
  c.fillStyle = '#fff';
  for (let i = 0; i < 9; i++) star(c, W * (0.12 + rng() * 0.76), fy * (0.35 + rng() * 0.5), 1.5 + rng() * 2.5);

  // Filtre
  const F = SOCIAL.filters[post.filter] || SOCIAL.filters.normal;
  if (F.mono) {
    c.save(); c.globalCompositeOperation = 'saturation'; c.fillStyle = '#808080'; c.fillRect(0, 0, W, W); c.restore();
    c.fillStyle = 'rgba(20,20,20,0.12)'; c.fillRect(0, 0, W, W);
  }
  if (F.top) {
    const g = c.createLinearGradient(0, 0, 0, W);
    g.addColorStop(0, F.top); g.addColorStop(1, F.bottom);
    c.save(); c.globalCompositeOperation = 'overlay'; c.fillStyle = g; c.fillRect(0, 0, W, W); c.restore();
    c.fillStyle = g; c.globalAlpha = 0.35; c.fillRect(0, 0, W, W); c.globalAlpha = 1;
  }
  const vg = c.createRadialGradient(W / 2, W / 2, W * 0.35, W / 2, W / 2, W * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${F.vignette ?? 0.3})`);
  c.fillStyle = vg; c.fillRect(0, 0, W, W);

  // Rozetler + filigran (küçük ızgara kareciklerinde filigran çizilmez → beğeni sayısıyla çakışmaz)
  const fs = Math.max(9, W * 0.045), small = W < 160;
  c.font = `800 ${fs}px system-ui, sans-serif`; c.textBaseline = 'middle';
  if (post.perfect) {
    c.fillStyle = 'rgba(47,158,68,0.92)'; c.fillRect(0, W * 0.06, W * 0.36, fs * 1.6);
    c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText('💯 KUSURSUZ', W * 0.03, W * 0.06 + fs * 0.8);
  }
  if (post.rarity !== 'standard') {
    c.textAlign = 'right'; c.font = `${fs * 1.5}px system-ui, sans-serif`;
    c.fillText(post.rarity === 'rare' ? '💎' : '🏷️', W * 0.96, W * 0.1);
  }
  if (small) return;
  c.textAlign = 'left'; c.font = `800 ${fs * 0.9}px system-ui, sans-serif`;
  c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(0, W - fs * 1.9, W, fs * 1.9);
  c.fillStyle = '#fff'; c.fillText(brandName, W * 0.03, W - fs * 0.95);
  c.textAlign = 'right'; c.fillStyle = 'rgba(255,255,255,0.75)'; c.fillText(`@ ${SOCIAL.appName}`, W * 0.97, W - fs * 0.95);
}
