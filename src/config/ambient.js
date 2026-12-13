// v0.7 — Hava durumu, gündüz/gece ve semt mikro olayları.
// Saat oyun süresinden türetilir (kaydedilmez): 1 oyun günü = DAY_SEC gerçek saniye.
export const DAY_SEC = 480;             // 8 dk = 24 saat
export const DAY_START_HOUR = 8;        // yeni oyun sabah 08:00'de açılır
export const PHASES = [                 // saat aralığı → evre
  { id: 'night',   from: 0,  to: 6,  name: 'Gece',    icon: '🌙' },
  { id: 'morning', from: 6,  to: 10, name: 'Sabah',   icon: '🌅' },
  { id: 'day',     from: 10, to: 17, name: 'Gündüz',  icon: '☀️' },
  { id: 'evening', from: 17, to: 20, name: 'Akşam',   icon: '🌆' },
  { id: 'night',   from: 20, to: 24, name: 'Gece',    icon: '🌙' },
];
// Evre etkileri
export const PHASE_MODS = {
  morning: { spawn: 1.0,  tip: 1.0,  customers: { vip: 1.2 } },
  day:     { spawn: 1.0,  tip: 1.0,  customers: {} },
  evening: { spawn: 1.15, tip: 1.05, customers: { vip: 1.3 } },
  night:   { spawn: 0.8,  tip: 1.2,  customers: { vip: 0.6, special: 1.4 } },   // gece: az ama cömert müşteri
};

// Hava: süre (sn) aralığı ve olasılık; kıyı semtlerinde yağmur daha sık
export const WEATHER = {
  clear:  { id: 'clear',  name: 'Açık',     icon: '☀️', weight: 0.55, dur: [120, 220], mods: { spawn: 1, customers: {} } },
  cloudy: { id: 'cloudy', name: 'Bulutlu',  icon: '☁️', weight: 0.25, dur: [90, 160],  mods: { spawn: 1, customers: { muddy: 1.2 } } },
  rain:   { id: 'rain',   name: 'Yağmurlu', icon: '🌧️', weight: 0.2,  dur: [80, 140],  mods: { spawn: 1.2, customers: { muddy: 2.4, vip: 0.7 }, resistance: 1.1 } },
};
export const RAIN_BIAS = { karakoy: 1.4, kadikoy: 1.3, uskudar: 1.3, besiktas: 1.2 };

// Semt mikro olayları: her semtin kendi olayı; süre boyunca çarpanlar uygulanır.
//   spawn: geliş çarpanı · customers: müşteri ağırlıkları × · patience × · tip × · reward × · repair: onarım olasılığı (min) · heavy
export const EVENT_RULES = { firstAfterSec: 100, gap: [140, 240], durationSec: 40 };
export const DISTRICT_EVENTS = {
  karakoy:  { id: 'vapur',   icon: '⛴️', name: 'Vapur yanaştı',        desc: 'İskeleden müşteri dalgası!',               mods: { spawn: 2.0 } },
  sisli:    { id: 'plaza',   icon: '🏢', name: 'Plaza çıkışı',          desc: 'Aceleci VIP\'ler kapıda, bahşiş bol.',       mods: { customers: { vip: 3 }, patience: 0.8, tip: 1.35 } },
  ikitelli: { id: 'sanayi',  icon: '🚧', name: 'Sanayi kazası',         desc: 'Ağır hasarlı araç akını: onarım işi bol.',   mods: { repair: 0.9, heavy: 0.8, reward: 1.2 } },
  besiktas: { id: 'mac',     icon: '⚽', name: 'Maç günü',              desc: 'Taraftar konvoyu: yoğunluk ve coşku.',       mods: { spawn: 1.7, tip: 1.2 } },
  uskudar:  { id: 'cuma',    icon: '🕌', name: 'Cuma çıkışı',           desc: 'Mahalleli toplu geldi, sabırlı ve memnun.',   mods: { spawn: 1.5, patience: 1.3 } },
  kadikoy:  { id: 'carsi',   icon: '🛍️', name: 'Çarşı kalabalığı',     desc: 'Yüksek beklentili müşteriler: modifiye talebi.', mods: { customers: { special: 2.2 }, patience: 0.85, tip: 1.3, mod: 0.6 } },
  kizilay:  { id: 'miting',  icon: '📣', name: 'Bulvar kalabalığı',      desc: 'Güvenpark çıkışı: kapıda kuyruk!',          mods: { spawn: 1.8 } },
  ostim:    { id: 'vardiya', icon: '🏭', name: 'Vardiya değişimi',       desc: 'Sanayi araçları akın etti, ağır iş bol.',   mods: { repair: 0.9, heavy: 0.8, reward: 1.2 } },
  cankaya:  { id: 'resepsiyon', icon: '🥂', name: 'Elçilik resepsiyonu', desc: 'Makam araçları sıraya girdi, bahşiş bol.', mods: { customers: { vip: 3 }, patience: 0.8, tip: 1.35 } },
  bahcelievler: { id: 'pazar', icon: '🧺', name: 'Semt pazarı',         desc: 'Pazar dönüşü aileler: sabırlı ve sadık.',    mods: { spawn: 1.5, patience: 1.2 } },
  alsancak: { id: 'kordon',  icon: '🌇', name: 'Kordon gün batımı',      desc: 'Herkes arabasını parlatmak istiyor!',       mods: { spawn: 1.7, tip: 1.3 } },
  bornova:  { id: 'vardiyaB', icon: '🏭', name: 'Fabrika çıkışı',        desc: 'Sanayi araçları akın etti, ağır iş bol.',   mods: { repair: 0.9, heavy: 0.8, reward: 1.2 } },
  konak:    { id: 'kemeralti', icon: '🛍️', name: 'Kemeraltı kalabalığı', desc: 'Çarşı çıkışı: yoğunluk ve bahşiş!',      mods: { spawn: 1.8, tip: 1.25 } },
  buca:     { id: 'usta',    icon: '🔧', name: 'Usta sitesi günü',       desc: 'Modifiye meraklıları sıraya girdi.',         mods: { customers: { special: 3 }, reward: 1.2 } },
  karsiyaka:{ id: 'mac',     icon: '🏀', name: 'Maç çıkışı',             desc: 'Taraftar konvoyu: yoğunluk ve bahşiş!',     mods: { spawn: 2.0, tip: 1.2 } },
  cesme:    { id: 'regatta', icon: '⛵', name: 'Marina festivali',        desc: 'Süper arabalar ve VIP\'ler kapıda.',         mods: { customers: { vip: 3 }, reward: 1.25 } },
};
