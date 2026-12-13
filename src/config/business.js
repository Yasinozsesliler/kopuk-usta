// v0.8 — İşletme: sarf malzemesi (depo + sipariş), faturalar (kira, su, elektrik, vergi) ve müşteri puanı.
// Hepsi SEMT kapsamında: her dükkanın kendi deposu, kendi faturası, kendi puanı var (kayıt: districts.store[id].biz).

// ── Sarf malzemeleri ──
// use: hangi adım bitince kaç birim düşer (parts: parça başına · repair: onarım türüne göre)
// pack: normal sipariş paketi (adet, fiyat) · start: yeni dükkanda başlangıç stoğu
export const SUPPLIES = {
  sampuan: { id: 'sampuan', name: 'Köpük şampuanı', icon: '🧴', unit: 'doz', start: 30, pack: { qty: 25, price: 55 },
    use: { foam: 1 }, note: 'Köpük adımı' },
  cila:    { id: 'cila', name: 'Cila pastası', icon: '✨', unit: 'kutu', start: 16, pack: { qty: 15, price: 85 },
    use: { polish: 1, buff: 1 }, note: 'Cila ve parlatma' },
  boya:    { id: 'boya', name: 'Oto boya', icon: '🎨', unit: 'kutu', start: 8, pack: { qty: 10, price: 150 },
    use: { spray: 1 }, note: 'Hurda boyama' },
  disk:    { id: 'disk', name: 'Taşlama diski', icon: '💿', unit: 'adet', start: 10, pack: { qty: 12, price: 70 },
    use: { grind: 1 }, repair: { weld: 1, rust: 1, dent: 1 }, note: 'Taşlama, kaynak, pas' },
  parca:   { id: 'parca', name: 'Yedek parça', icon: '🔩', unit: 'adet', start: 10, pack: { qty: 10, price: 140 },
    use: {}, perPart: 1, repair: { tire: 1, light: 1, engine: 1 }, note: 'Parça değişimi ve onarım' },
};
export const SUPPLY_RULES = {
  baseCapacity: 40,          // her malzeme için depo kapasitesi (Depo yükseltmesi ile artar)
  deliverySec: [20, 35],     // normal kargo süresi (oyun saniyesi)
  expressMult: 1.6,          // ekspres: anında, %60 pahalı
  emptyPowerMult: 0.35,      // stok yoksa o adım çok yavaş ilerler
  autoBelow: 0.2,            // otomatik sipariş: kapasitenin %20'sinin altına inince
};

// ── Faturalar ──
// Her oyun günü 09:00'da kesilir (1 gün = 8 dk). Vade: 1 gün. Gecikince %10 gecikme bedeli ve "kesinti" cezası.
//   rent: semt kirası (günlük, semt costMult ile) · water: su (yıkama adımı başına) · power: elektrik (adım × kademe + açık bay başına)
//   tax : gün içi brüt hasılatın oranı
export const BILL_RULES = {
  rentBase: 70,
  water: { perStage: 1.6, stages: ['mud', 'foam', 'rinse'] },
  power: { perStageTier: 0.9, perBayDay: 5 },
  taxRate: 0.12,
  lateFee: 0.1,
  dueDays: 1,
  penalty: { power: 0.6, spawn: 0.75 },  // gecikmiş fatura varken: bay gücü ×0,6, müşteri akışı ×0,75
};
export const BILL_TYPES = {
  rent:  { name: 'Kira', icon: '🏠' },
  water: { name: 'Su (İSKİ)', icon: '💧' },
  power: { name: 'Elektrik', icon: '⚡' },
  tax:   { name: 'Vergi (KDV/stopaj)', icon: '🧾' },
};

// ── İtibar (v0.9b): dükkanın semtteki ünü. Gün geçtikçe iyi işle birikir → müşteri akışı ve VIP ilgisi artar ──
//   kazanç: yıldız başına (5★ +6 · 4★ +4 · 3★ +2 · 2★ 0 · 1★ −3), kaçan müşteri −4, gün tamamlama +8, sözleşme +15, 3/3 hedef +10
//   flow: müşteri geliş çarpanı = base + perLevel × (seviye − 1)  → Sv.1'de sakin (×0,75), Sv.10'da yoğun (×1,65)
export const REPUTATION = {
  levels: [0, 40, 100, 190, 310, 470, 680, 940, 1260, 1650],
  names: ['Yeni dükkan', 'Mahallede duyuldu', 'Semtin bilineni', 'Tavsiye edilen', 'Güvenilir usta', 'Semtin yıldızı', 'Şehirde konuşulan', 'Ünlü atölye', 'Efsane dükkan', 'İstanbul\'un en iyisi'],
  stars: { 1: -3, 2: 0, 3: 2, 4: 4, 5: 6 }, lost: -4, day: 8, contract: 15, allGoals: 10,
  flow: { base: 0.75, perLevel: 0.1 }, vipPerLevel: 0.08,
};

// ── Fiyatlandırma (v1.0): dükkanın fiyat seviyesi — kim gelir, ne kadar öder, neyi bekler ──
//   reward: ücret × · spawn: müşteri akışı × · vip/lux: VIP müşteri / lüks araç ilgisi × · patience: sabır ×
//   stars: yıldız başına itibar etkisi (pahalı dükkanda vasat iş itibar kaybettirir) · needRep: açılması için itibar seviyesi
export const PRICING = {
  eco:  { id: 'eco',  name: 'Ekonomik', tag: 'Halk dostu', icon: '🪙', reward: 0.8, spawn: 1.25, vip: 0.6, lux: 0.3, patience: 1.1, needRep: 1,
          stars: { 1: -2, 2: 1, 3: 3, 4: 4, 5: 5 }, desc: 'Kalabalık ve sabırlı müşteri, düşük ücret. İtibar kolay artar.' },
  std:  { id: 'std',  name: 'Standart', tag: 'Dengeli', icon: '⚖️', reward: 1, spawn: 1, vip: 1, lux: 1, patience: 1, needRep: 1,
          stars: null, desc: 'Herkese uygun, dengeli akış.' },
  prem: { id: 'prem', name: 'Premium', tag: 'Kaliteli hizmet', icon: '💎', reward: 1.3, spawn: 0.82, vip: 1.6, lux: 1.8, patience: 0.95, needRep: 2,
          stars: { 1: -5, 2: -2, 3: 0, 4: 4, 5: 7 }, desc: 'Daha az ama varlıklı müşteri. Vasat iş itibar kaybettirir.' },
  lux:  { id: 'lux',  name: 'Lüks', tag: 'Sadece seçkinler', icon: '👑', reward: 1.75, spawn: 0.62, vip: 2.6, lux: 3.2, patience: 0.9, needRep: 4,
          stars: { 1: -7, 2: -4, 3: -1, 4: 4, 5: 9 }, desc: 'Az müşteri, çok yüksek ücret, lüks araç akını. Sadece kusursuz iş kabul.' },
};

// ── Müşteri puanı (yıldız) ──
// 3 yıldız = iş bitti · +1 kusursuz (par süresinde, oyuncu eliyle) · +1 hızlı ya da Dyno'da tam ayar · −1 eksik malzemeyle yapıldı
export const RATING_RULES = { window: 20, fastFactor: 0.7, highBonus: { min: 4.4, spawn: 1.1 }, lowPenalty: { max: 3.2, spawn: 0.9 } };
