// v0.9 — Gün döngüsü: açılış/kapanış, günün teması (+ sözleşme), günlük hedefler, ünlü müşteri.
// 1 oyun günü = 8 dk (ambient.DAY_SEC). Dükkan 07:00-23:00 açık; 22:30 "son müşteri" uyarısı, 23:00 kapı kapanır,
// içerideki işler bitince Gün Sonu Raporu → "Yeni güne başla" (gece atlanır, işçiler gece vardiyası kazancı getirir).
export const DAY_RULES = {
  openHour: 7, closeHour: 23, lastCallHour: 22.5,
  goalsPerDay: 3,
  allGoalsBonusUP: 1,          // 3/3 hedef → +1 Ustalık Puanı
  nightShiftSec: 150,          // gece atlanınca işçilerin "çevrimdışı" kazancı bu kadar saniye sayılır
  celebrityChance: 0.45,       // günde bir ünlü müşteri olasılığı
};

// Günün teması: müşteri/araç/servis ağırlıklarını ve bahşişi değiştirir + bir sözleşme getirir.
//   contract: { type, target, desc, reward (× semt ödül çarpanı), up }
//   type: 'cls:<sınıf>' | 'customer:<tip>' | 'mods' | 'scrapRare' | 'serve'
export const THEMES = {
  normal:  { id: 'normal',  icon: '☕', name: 'Sıradan bir gün', desc: 'Mahallenin her zamanki akışı.', mods: {},
             contract: { type: 'serve', target: 10, desc: '10 aracı teslim et', reward: 220, up: 0 } },
  rally:   { id: 'rally',   icon: '🏁', name: 'Ralli dönüşü', desc: 'Şehir dışı ralliden dönen çamur canavarları geliyor!',
             mods: { customers: { muddy: 4 }, vehicles: { suv: 3 } },
             contract: { type: 'cls:suv', target: 4, desc: '4 SUV / arazi aracını temizle', reward: 380, up: 1 } },
  wedding: { id: 'wedding', icon: '💍', name: 'Düğün sezonu', desc: 'Gelin arabaları süslenecek: jant, neon, şerit talebi bol.',
             mods: { customers: { special: 3 }, services: { mod: 0.55, premium: 0.5 }, tip: 1.2 },
             contract: { type: 'mods', target: 3, desc: '3 modifiye işi teslim et', reward: 420, up: 1 } },
  taxi:    { id: 'taxi',    icon: '🚕', name: 'Taksi filosu ihalesi', desc: 'Bir taksi şirketi filosunu sana emanet etti.',
             mods: { vehicles: { taxi: 6 } },
             contract: { type: 'cls:taxi', target: 6, desc: '6 taksiyi teslim et', reward: 400, up: 1 } },
  fair:    { id: 'fair',    icon: '🏛️', name: 'Klasik araba fuarı', desc: 'Fuar öncesi koleksiyoncular hurda alanına akın ediyor.',
             mods: { rarity: { classic: 2.2, rare: 2.5 }, needsScrap: true },
             contract: { type: 'scrapRare', target: 2, desc: '2 Klasik/Nadir hurda yenile', reward: 600, up: 1 } },
  lodos:   { id: 'lodos',   icon: '🌬️', name: 'Lodos günü', desc: 'Lodos çamur getirdi, yağmur eksik olmayacak.',
             mods: { customers: { muddy: 2.2 }, forceRain: true, spawn: 1.15 },
             contract: { type: 'serve', target: 9, desc: '9 aracı teslim et', reward: 320, up: 0 } },
  plaza:   { id: 'plaza',   icon: '🏢', name: 'Plaza açılışı', desc: 'Yeni plazanın yöneticileri araçlarını parlatıyor.',
             mods: { customers: { vip: 3.5 }, tip: 1.15 },
             contract: { type: 'customer:vip', target: 3, desc: '3 VIP müşteriyi memnun et', reward: 450, up: 1 } },
};

// Günlük hedef havuzu (her gün 3 tanesi). t: gün/bay sayısına göre ölçeklenen hedef · need: koşul
export const GOALS = {
  serve:   { id: 'serve',   icon: '🚗', desc: (n) => `${n} araç teslim et`, t: (c) => 6 + c.bays * 2 + Math.min(6, c.day) },
  perfect: { id: 'perfect', icon: '💯', desc: (n) => `${n} kusursuz iş`, t: (c) => 2 + Math.min(4, Math.floor(c.day / 2)) },
  stars5:  { id: 'stars5',  icon: '⭐', desc: (n) => `${n} kez 5 yıldız al`, t: (c) => 1 + Math.min(3, Math.floor(c.day / 3)) },
  earn:    { id: 'earn',    icon: '💰', desc: (n) => `₺${n.toLocaleString('tr-TR')} kazan`, t: (c) => Math.round((120 + c.day * 60) * c.rewardMult / 10) * 10 },
  share:   { id: 'share',   icon: '📸', desc: (n) => `Köpükgram'da ${n} paylaşım`, t: () => 2 },
  service: { id: 'service', icon: '🛠️', desc: (n) => `${n} onarım/modifiye işi`, t: () => 2, need: (c) => c.playTime > 140 },
  scrap:   { id: 'scrap',   icon: '🔧', desc: (n) => `${n} hurda yenile`, t: () => 2, need: (c) => c.scrap },
  regular: { id: 'regular', icon: '🤝', desc: () => 'Bir müdavimi ağırla', t: () => 1, need: (c) => c.playTime > 90 },
  streak:  { id: 'streak',  icon: '🔥', desc: (n) => `${n}'lik seri yap`, t: (c) => 4 + Math.min(4, c.day) },
};
export const GOAL_REWARD = (c) => Math.round((60 + c.day * 25) * c.rewardMult / 5) * 5;

// Ünlü müşteri (kurgusal isimler): paylaşırsan Köpükgram'da büyük etki
export const CELEBRITIES = [
  { name: 'Influencer Duru', icon: '🤳' }, { name: 'Rapçi K-Lal', icon: '🎤' }, { name: 'Dizi oyuncusu Kerem', icon: '🎬' },
  { name: 'Futbolcu Emre', icon: '⚽' }, { name: 'Şef Ayla', icon: '👩‍🍳' },
];
