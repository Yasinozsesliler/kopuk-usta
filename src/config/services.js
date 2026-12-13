// ─────────────────────────────────────────────────────────────
// MEKANİK ONARIM & MODİFİYE / TUNING (v0.5)
// Tüm noktalar 0..1 UV; kasa-özel konumlar shapes.js (wheels, lights, modAnchors) üzerinden hesaplanır.
// Akış:  [yıkama / hurda adımları] → 🛠️ repair (onarım) → 🏁 tune (modifiye) → 📈 Dyno (opsiyonel bonus)
// ─────────────────────────────────────────────────────────────

// ── ONARIMLAR ────────────────────────────────────────────────
//  input: 'tap' (dokun: her dokunuş need'e katkı) | 'rub' (sürt: kaynak / taşlama; fırça noktanın üstünden geçtikçe ilerler)
//  far/stop sök-tak: 1. dokunuş kırık camı SÖKER (boş yuva), 2. dokunuş yenisini TAKAR
//  need : tamamlanmak için gereken dokunuş / sürtme miktarı · value: ödüle eklenen taban ₺
//  where: konum kaynağı → wheel | head | tail | hood | body (rastgele ama tohumlu gövde noktası)
//  fx   : FeedbackDirector'ın seçtiği ses/parçacık imzası
export const REPAIRS = {
  tire:   { id: 'tire',   icon: '🛞', name: 'Patlak lastik',   input: 'tap', need: 3,   value: 10, where: 'wheel', fx: 'clank' , mini: 'pump' },
  light:  { id: 'light',  icon: '💡', name: 'Kırık far/stop',  input: 'tap', need: 2,   value: 7,  where: 'light', fx: 'glass' , mini: 'screws' },
  dent:   { id: 'dent',   icon: '🔨', name: 'Kaporta göçüğü',  input: 'tap', need: 4,   value: 9,  where: 'body',  fx: 'thud' , mini: 'hammer' },
  rust:   { id: 'rust',   icon: '🟠', name: 'Pas lekesi (taşlama)', input: 'rub', need: 1.8, value: 8, where: 'body', fx: 'grind' },
  weld:   { id: 'weld',   icon: '🔥', name: 'Çatlak kaynağı',  input: 'rub', need: 2.2, value: 12, where: 'body',  fx: 'weld' , mini: 'weld' },
  engine: { id: 'engine', icon: '🔋', name: 'Akü/filtre',      input: 'tap', need: 2,   value: 14, where: 'hood',  fx: 'click' , mini: 'battery' },
};

// ── MODİFİYELER ──────────────────────────────────────────────
// Her modifiye bir "takma noktası"dır (tune adımı). Seçenekler görsel katmanı belirler (game/ModSystem.js).
//  premium: 'modPack' yükseltmesi alınmadan gelmez · value: ödüle eklenen taban ₺ (× modifiye kâr çarpanı)
export const MODS = {
  rims: {
    id: 'rims', icon: '🛞', name: 'Jant seti', input: 'tap', need: 1, where: 'wheel',
    options: {
      sport:  { name: 'Spor',  color: '#adb5bd', spokes: 5,  value: 14 },
      chrome: { name: 'Krom',  color: '#e9ecef', spokes: 10, value: 22, premium: true },
      gold:   { name: 'Altın', color: '#f5c85a', spokes: 6,  value: 30, premium: true },
    },
  },
  spoiler: {
    id: 'spoiler', icon: '🪽', name: 'Rüzgarlık', input: 'tap', need: 2, where: 'spoiler',
    options: {
      lip:  { name: 'Bagaj dudağı', value: 10 },
      wing: { name: 'Yarış kanadı', value: 20, premium: true },
    },
  },
  wrap: {
    id: 'wrap', icon: '🏁', name: 'Şerit / kaplama', input: 'rub', need: 2.6, where: 'stripe',
    options: {
      race:  { name: 'Yarış şeridi', value: 16 },
      flame: { name: 'Alev kaplama', value: 26, premium: true },
    },
  },
  neon: {
    id: 'neon', icon: '💜', name: 'Alt neon + far', input: 'tap', need: 1, where: 'under',
    options: {
      cyan:   { name: 'Camgöbeği', color: '#22d3ee', value: 12 },
      purple: { name: 'Mor',       color: '#c026d3', value: 16, premium: true },
      lime:   { name: 'Fıstık',    color: '#a3e635', value: 16, premium: true },
    },
  },
};

// ── SİPARİŞ ÜRETİMİ ──────────────────────────────────────────
// Semt bazlı olasılıklar config/districts.js → services { repair, heavy, mod, premium }.
//  repair : araçta onarım çıkma olasılığı · heavy: ağır onarım (2-3 iş, motor/kaynak ağırlıklı)
//  mod    : modifiye siparişi olasılığı · premium: premium seçenek olasılığı (modPack alınmışsa)
export const SERVICE_RULES = {
  unlockRepairSec: 60,     // öğretici akışı bozulmasın: ilk dakika onarım yok
  unlockModSec: 140,
  repairWeights: { light: { tire: 1, light: 1, dent: 1, rust: 0.6, weld: 0.5, engine: 0.4 }, heavy: { tire: 0.7, light: 0.5, dent: 1, rust: 1, weld: 1.3, engine: 1.4 } },
  maxRepairs: { light: 1, heavy: 3 },
  maxMods: 3,
  shapesWithRoofSpoiler: ['suv', 'minibus'],
};

// ── DYNO / MOTOR AYARI ───────────────────────────────────────
// Modifiye siparişinin sonunda, oyuncu o bay'deyse: ibre 0→1→0 salınır; yeşil bölgede dokun → bahşiş +%25 ödül.
// Kaçırırsan ceza yok; süre dolunca iş normal biter. İşçi yapıyorsa Dyno atlanır.
export const DYNO = { durationSec: 3, speed: 1.15, zone: [0.64, 0.8], bonus: 0.25 };

/**
 * Araç geldiğinde siparişi üret: { repairs: [{id}], mods: [{id, option}] }.
 * @param ctx { playTime, district: {services}, premiumOk, classId, zone, shape }
 * Tutorial aracı ve ilk dakikalar sade kalır. Hurda kasada modifiye yok (zaten boyanıyor), onarım ağırlıklı.
 */
export function rollOrder(ctx, rng) {
  const out = { repairs: [], mods: [] };
  if (ctx.classId === 'tutorial') return out;
  const R = SERVICE_RULES, w = ctx.district?.services || { repair: 0.15, heavy: 0.15, mod: 0.1, premium: 0.25 };
  if (ctx.playTime >= R.unlockRepairSec && rng() < w.repair * (ctx.zone === 'scrap' ? 1.4 : 1)) {
    const heavy = rng() < w.heavy;
    const weights = heavy ? R.repairWeights.heavy : R.repairWeights.light;
    const n = heavy ? 2 + (rng() < 0.4 ? 1 : 0) : R.maxRepairs.light;
    const pool = Object.entries(weights).filter(([id]) => !(id === 'tire' && ctx.zone === 'scrap'));
    for (let i = 0; i < n && pool.length; i++) {
      const id = pickW(pool, rng);
      out.repairs.push({ id });
      pool.splice(pool.findIndex(([k]) => k === id), 1);
    }
  }
  if (ctx.zone === 'wash' && ctx.playTime >= R.unlockModSec && rng() < w.mod) {
    const ids = Object.keys(MODS).sort(() => rng() - 0.5).slice(0, 1 + Math.floor(rng() * R.maxMods));
    for (const id of ids) {
      const opts = Object.entries(MODS[id].options).filter(([, o]) => !o.premium || (ctx.premiumOk && rng() < w.premium));
      const free = Object.entries(MODS[id].options).filter(([, o]) => !o.premium);
      const pick = (opts.length > free.length ? opts.filter(([, o]) => o.premium) : free);
      out.mods.push({ id, option: pick[Math.floor(rng() * pick.length)][0] });
    }
  }
  return out;
}

/** Siparişin taban değeri (₺) — EconomyManager bunu sınıf ödülüne ekler. */
export function orderValue(order) {
  let v = 0;
  for (const r of order?.repairs || []) v += REPAIRS[r.id]?.value || 0;
  for (const m of order?.mods || []) v += MODS[m.id]?.options[m.option]?.value || 0;
  return v;
}

/** Sipariş kartı / rozet ikonları. */
export function orderIcons(order) {
  return [...(order?.repairs || []).map((r) => REPAIRS[r.id]?.icon), ...(order?.mods || []).map((m) => MODS[m.id]?.icon)].filter(Boolean);
}

function pickW(entries, rng) {
  const tot = entries.reduce((a, [, w]) => a + w, 0);
  let x = rng() * tot;
  for (const [k, w] of entries) { x -= w; if (x <= 0) return k; }
  return entries[entries.length - 1][0];
}
