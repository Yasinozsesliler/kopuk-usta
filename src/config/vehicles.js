// Araç sınıfları, iş adımları, müşteri tipleri ve nadirlik (veri odaklı, v0.2).

// Katmanların çizim sırası (alttan üste). Taban boya bunların altındadır.
export const LAYER_ORDER = ['rust', 'paint', 'mud', 'foam', 'shine'];
export const PREFILLED = new Set(['rust', 'mud']);

// kind: 'surface' (varsayılan) → sürterek SurfaceLayer sil/boya
//       'parts'               → dokun-yerleştir: hasarlı parçayı sök, yenisini tak (PartsStage)
// requires: ilgili yükseltme alınmadıysa adım atlanır (Özel Talep müşterisi bunu zorlar).
// expert: "Detay & Boya Uzmanı"nın hızlandığı adımlar.
export const STAGES = {
  mud:    { id: 'mud',    layer: 'mud',   op: 'erase', tool: 'hose',    icon: '💦' },
  foam:   { id: 'foam',   layer: 'foam',  op: 'paint', tool: 'foam',    icon: '🫧' },
  rinse:  { id: 'rinse',  layer: 'foam',  op: 'erase', tool: 'hose',    icon: '🚿' },
  polish: { id: 'polish', layer: 'shine', op: 'paint', tool: 'polish',  icon: '✨', requires: 'polish', expert: true },
  grind:  { id: 'grind',  layer: 'rust',  op: 'erase', tool: 'grinder', icon: '⚙️', expert: true },
  parts:  { id: 'parts',  kind: 'parts',  tool: 'wrench', icon: '🔩' },
  spray:  { id: 'spray',  layer: 'paint', op: 'paint', tool: 'spray',   icon: '🎨', expert: true },
  buff:   { id: 'buff',   layer: 'shine', op: 'paint', tool: 'polish',  icon: '✨', expert: true },
  // v0.5 — 'service': dokun/sürt noktaları (game/ServiceStage.js). Sadece araç siparişinde (Vehicle.order) varsa eklenir.
  //   repair → yıkama/boya bitmeden önce (cila/boya adımından hemen önce) · tune → en sonda (+ opsiyonel Dyno)
  repair: { id: 'repair', kind: 'service', tool: 'wrench', icon: '🛠️', name: 'Onarım' },
  inspect:{ id: 'inspect', kind: 'inspect', tool: 'magnifier', icon: '🔍', name: 'Hasar tespiti' },   // v1.0: onarımdan önce
  tune:   { id: 'tune',   kind: 'service', tool: 'wrench', icon: '🏁', name: 'Modifiye' },
};
// Onarım adımının sokulacağı yer: bu adımlardan ilkinden önce (yoksa sona).
export const FINISH_STAGES = ['polish', 'spray', 'buff'];

// v0.3 — 5 kasa tipi. Her sınıfın kendi zorluk/ödül profili var:
//   shape       → shapes.js kasası (silüet, kir dağılımı, parça noktaları)
//   reward      → taban ödül
//   resistance  → kir/pas inatçılığı (müşteri inatçılığıyla ÇARPILIR; fırça gücü buna bölünür, par süresi bununla çarpılır)
//   workMult    → işçi hızı (büyük kasa yavaş)
//   weight      → semt tanımında ağırlık yoksa kullanılan varsayılan
export const VEHICLES = {
  tutorial: { name: 'Klasik Sedan', zone: 'wash', shape: 'sedan', reward: 15, stages: ['mud'], colors: ['#e8463a'], weight: 0 },
  sedan: {
    name: 'Klasik Sedan', zone: 'wash', shape: 'sedan', reward: 12, resistance: 1, weight: 1,
    stages: ['mud', 'foam', 'rinse', 'polish'],
    colors: ['#e8463a', '#2f80ed', '#eeeeee', '#27ae60', '#2b2f36', '#9b51e0'],
  },
  taxi: {
    name: 'Sarı Taksi', zone: 'wash', shape: 'taxi', reward: 15, resistance: 0.85, weight: 0.3,
    stages: ['mud', 'foam', 'rinse', 'polish'], colors: ['#f6c90e'],
  },
  suv: {
    name: 'SUV / Arazi', zone: 'wash', shape: 'suv', reward: 26, resistance: 1.35, workMult: 0.85, weight: 0.2,
    stages: ['mud', 'foam', 'rinse', 'polish'],
    colors: ['#3b4a3f', '#1f2a36', '#c9c3b6', '#7a1f1f', '#e9ecef'],
  },
  minibus: {
    name: 'Minibüs / Panelvan', zone: 'wash', shape: 'minibus', reward: 32, resistance: 1.15, workMult: 0.75, weight: 0.15,
    stages: ['mud', 'foam', 'rinse', 'polish'],
    colors: ['#f1f3f5', '#1c7ed6', '#f59f00', '#2b8a3e'],
  },
  // v0.9 — yeni kasalar
  hatch: {
    name: 'Şehir Hatchback', zone: 'wash', shape: 'hatch', reward: 10, resistance: 0.9, workMult: 1.1, weight: 0.5,
    stages: ['mud', 'foam', 'rinse', 'polish'], colors: ['#e03131', '#f59f00', '#74c0fc', '#f8f9fa', '#5f3dc4', '#2b8a3e'],
  },
  pickup: {
    name: 'Esnaf Pikabı', zone: 'wash', shape: 'pickup', reward: 24, resistance: 1.45, workMult: 0.85, weight: 0.2,
    stages: ['mud', 'foam', 'rinse', 'polish'], colors: ['#f1f3f5', '#495057', '#1864ab', '#a61e4d'],
  },
  coupe: {
    name: 'Spor Coupé', zone: 'wash', shape: 'coupe', reward: 30, resistance: 0.9, weight: 0.12,
    stages: ['mud', 'foam', 'rinse', 'polish'], colors: ['#c92a2a', '#212529', '#fab005', '#1971c2', '#f8f9fa'],
  },
  // ── v1.0 BÜYÜK ARAÇLAR (yavaş, inatçı, yüksek ücret) — her semtte az; sanayi/mahalle semtlerinde çok ──
  van: {
    name: 'Büyük Panelvan', zone: 'wash', shape: 'van', reward: 38, resistance: 1.3, workMult: 0.7, weight: 0, big: true,
    stages: ['mud', 'foam', 'rinse', 'polish'], colors: ['#f1f3f5', '#ced4da', '#1864ab', '#e8590c', '#2b8a3e'],
  },
  truck: {
    name: 'Kamyonet', zone: 'wash', shape: 'truck', reward: 46, resistance: 1.5, workMult: 0.62, weight: 0, big: true,
    stages: ['mud', 'foam', 'rinse', 'polish'], colors: ['#f1f3f5', '#1c7ed6', '#c92a2a', '#495057'],
  },
  bus: {
    name: 'Midibüs', zone: 'wash', shape: 'bus', reward: 58, resistance: 1.35, workMult: 0.55, weight: 0, big: true,
    stages: ['mud', 'foam', 'rinse', 'polish'], colors: ['#f8f9fa', '#fab005', '#1971c2', '#2b8a3e'],
  },
  // ── v1.0 LÜKS ARAÇLAR (az kirli ama titiz; yüksek ücret) — itibar ve fiyat seviyesiyle artar ──
  lux: {
    name: 'Lüks Sedan', zone: 'wash', shape: 'lux', reward: 48, resistance: 0.85, workMult: 0.9, weight: 0, lux: true,
    stages: ['mud', 'foam', 'rinse', 'polish'], colors: ['#111418', '#ced4da', '#f8f9fa', '#1b2a41', '#4a0e1c'],
  },
  luxsuv: {
    name: 'Lüks SUV', zone: 'wash', shape: 'luxsuv', reward: 60, resistance: 0.95, workMult: 0.8, weight: 0, lux: true,
    stages: ['mud', 'foam', 'rinse', 'polish'], colors: ['#111418', '#e9ecef', '#495057', '#1b2a41', '#3d2b1f'],
  },
  supercar: {
    name: 'Süper Spor', zone: 'wash', shape: 'supercar', reward: 78, resistance: 0.8, workMult: 0.95, weight: 0, lux: true,
    stages: ['mud', 'foam', 'rinse', 'polish'], colors: ['#e03131', '#fcc419', '#fd7e14', '#82c91e', '#f8f9fa', '#111418'],
  },
  limo: {
    name: 'Limuzin', zone: 'wash', shape: 'limo', reward: 90, resistance: 0.85, workMult: 0.7, weight: 0, lux: true,
    stages: ['mud', 'foam', 'rinse', 'polish'], colors: ['#111418', '#f8f9fa', '#343a40'],
  },
  scrap: {
    name: 'Hurda Kasa', zone: 'scrap', shape: 'scrapBox', reward: 150, resistance: 1, weight: 1, workMult: 0.6, parts: 2,
    stages: ['grind', 'parts', 'spray', 'buff'],
    colors: ['#c0392b', '#2e86de', '#16a085', '#f39c12', '#8e44ad'],
  },
};

// ── Müşteri tipleri ─────────────────────────────────────────
// unlockSec: oyun süresi bu değeri geçince havuza girer (ilk dakikalar sade kalsın).
// resistance: kir/pas ne kadar inatçı (fırça gücü buna bölünür; kusursuz par süresi bununla çarpılır).
// forceStages: Özel Talep → yükseltme olmasa da bu adım(lar) eklenir.
// extraParts: Özel Talep (hurda) → +1 sökülecek/takılacak parça.
export const CUSTOMERS = {
  standard: { id: 'standard', icon: '',   name: 'Standart',       weight: 1,    unlockSec: 0,   rewardMult: 1,   patienceMult: 1,    resistance: 1 },
  muddy:    { id: 'muddy',    icon: '🟤', name: 'Çamur Batkını',  weight: 0.35, unlockSec: 45,  rewardMult: 1.3, patienceMult: 1,    resistance: 1.5, heavy: true },
  vip:      { id: 'vip',      icon: '👑', name: 'Aceleci VIP',    weight: 0.15, unlockSec: 100, rewardMult: 2,   patienceMult: 0.75, resistance: 1 },
  special:  { id: 'special',  icon: '✨', name: 'Özel Talep',     weight: 0.2,  unlockSec: 150, rewardMult: 1.6, patienceMult: 1,    resistance: 1,
              forceStages: { wash: ['polish'] }, extraParts: { scrap: 1 } },
};

// ── Nadirlik (sadece hurda işleri) ──────────────────────────
// showcaseBonus: vitrine konursa TÜM istasyonlara eklenen pasif kazanç (+%).
export const RARITY = {
  standard: { id: 'standard', name: 'Standart', weight: 0.75, rewardMult: 1,   showcaseBonus: 0,    color: null,      badge: '' },
  classic:  { id: 'classic',  name: 'Klasik',   weight: 0.2,  rewardMult: 2.2, showcaseBonus: 0.06, color: '#7b3f00', badge: '🏷️',
              colors: ['#0b6e4f', '#7b2d26', '#c9a227', '#1f3a5f'] },
  rare:     { id: 'rare',     name: 'Nadir',    weight: 0.05, rewardMult: 5,   showcaseBonus: 0.15, color: '#d4af37', badge: '💎',
              colors: ['#d4af37', '#e5e4e2', '#8a1538'] },
};
