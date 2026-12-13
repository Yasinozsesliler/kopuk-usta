// Bölgeler, istasyonlar (bay'ler) ve vitrin (v0.2).

export const ZONES = {
  wash:  { name: 'Oto Yıkama',     icon: '🧽', unlockCost: 0 },
  // revealAt: bu eşiklerden biri geçilince kilitli bölge "görünür hedef" olur (≈ 4. dakika).
  scrap: { name: 'Hurda Atölyesi', icon: '🔧', unlockCost: 600, revealAt: { playTime: 240, totalEarned: 600 } },
};

// cost: 0 → bölge açılınca bedava gelir.
export const STATIONS = [
  { id: 'w1', zone: 'wash',  index: 0, cost: 0 },
  { id: 'w2', zone: 'wash',  index: 1, cost: 60 },
  { id: 'w3', zone: 'wash',  index: 2, cost: 450 },
  { id: 's1', zone: 'scrap', index: 0, cost: 0 },
  { id: 's2', zone: 'scrap', index: 1, cost: 2000 },
  { id: 's3', zone: 'scrap', index: 2, cost: 6000 },
];

// Vitrin: Hurda Atölyesi'nin duvarındaki raf. Klasik/Nadir işler buraya konabilir.
// Her parça TÜM istasyonların kazancına pasif çarpan ekler (RARITY.showcaseBonus).
// slotCosts[i] → (baseSlots + i). slotu açma bedeli.
export const SHOWCASE = { baseSlots: 2, slotCosts: [1500, 5000] };

// Hurda işlerinde sökülecek/takılacak parçaların olası yerleri (UV, araç yüzeyi).
export const PART_SPOTS = [
  { id: 'door',      u: 0.42, v: 0.58, r: 0.055, icon: '🚪' },
  { id: 'headlight', u: 0.09, v: 0.54, r: 0.04,  icon: '💡' },
  { id: 'fender',    u: 0.25, v: 0.62, r: 0.05,  icon: '🛡️' },
  { id: 'rearDoor',  u: 0.63, v: 0.58, r: 0.05,  icon: '🚪' },
  { id: 'trunk',     u: 0.86, v: 0.52, r: 0.045, icon: '📦' },
];
