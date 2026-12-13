// Çalışan rolleri (v0.2).
// Bay çalışanları: tek bir bay'e atanır, aracın üstünde "sanal parmak" olarak çalışır.
//   costMult   → işe alma maliyeti = BALANCE.worker formülü × costMult
//   powerMult  → genel güç çarpanı (oyuncu gücüne oranla, BALANCE.brush.workerPowerRatio ile çarpılır)
//   expertMult → STAGES[x].expert olan adımlarda (taşlama/boya/cila) ek çarpan
//   unlock     → rol ne zaman seçilebilir olur
// Kasa & Toplayıcı Asistan bay'e atanmaz; 'cashier' yükseltmesiyle seviye atlar (WorkerManager yönetir).
export const ROLES = {
  apprentice: {
    id: 'apprentice', icon: '👷', name: 'Çırak', desc: 'Her işi yapar',
    costMult: 1, powerMult: 1, expertMult: 1, partsSec: 1.4,
    unlock: () => true,
  },
  detailer: {
    id: 'detailer', icon: '🧑‍🎨', name: 'Detay & Boya Uzmanı', desc: 'Taşlama/boya/cila 2x',
    costMult: 1.8, powerMult: 0.9, expertMult: 2.2, partsSec: 1.2,
    unlock: (g) => g.stations.zoneUnlocked('scrap') || g.economy.totalEarned >= 500,
  },
};
