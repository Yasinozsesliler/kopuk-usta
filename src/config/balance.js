// ─────────────────────────────────────────────────────────────
// OYUN DENGESİ — tüm "sihirli sayılar" burada (v0.2).
// Tempoyu değiştirmek için kod değil, sadece bu dosya düzenlenir.
// ─────────────────────────────────────────────────────────────
export const BALANCE = {
  startCash: 0,
  saveEverySec: 5,

  // Yüzey dokusu 400x200 piksel (×res), 40x20 mantık ızgarası.
  // v0.2: Fırça koordinatları NORMALİZE UV (u,v ∈ 0..1). Doku boyutu sadece görsel çözünürlüktür;
  // Three.js'e geçişte raycast'in verdiği uv doğrudan stamp(u, v, …) olarak kullanılır.
  surface: { w: 400, h: 200, res: 2, cellsX: 40, cellsY: 20 },

  brush: {
    baseRadius: 0.085,     // UV — yüzey GENİŞLİĞİNİN oranı (0.085 × 400 = 34 px)
    basePower: 1.0,
    stampK: 0.3,           // tek damganın hücreye etkisi (mantık)
    visualK: 0.45,         // tek damganın maskedeki alfa etkisi (görsel)
    holdPowerPerSec: 1.5,  // parmak sabit dururken temizlik — bilerek zayıf
    workerPowerRatio: 0.7, // çırak gücü = oyuncu gücünün %70'i
    workerSweepSpeed: 0.75,// işçinin zikzak hızı (UV.u / sn)
  },
  completeThreshold: 0.93,
  graceThreshold: 0.85,
  graceStallSec: 0.8,
  hintFromProgress: 0.7,
  celebrateSec: 0.9,

  spawn: {
    // interval(sn) = max(min, interval * (1 - rampPerMin * dakika)) / tabelaÇarpanı / yoğunSaatÇarpanı
    // v0.9b: zamanla hızlanma YOK — akışı dükkanın İTİBARI belirler (BusinessManager.repFlow)
    wash:  { interval: 13.0, minInterval: 5.5, rampPerMin: 0 },
    scrap: { interval: 26.0, minInterval: 11.0, rampPerMin: 0 },
  },
  patienceSec: 26,
  queue: { baseCap: 2 },

  worker: { hireBase: 50, hireGrowth: 3 },   // 50, 150, 450… (× rol çarpanı)

  streak: { step: 0.05, max: 0.5 },

  coins: { autoCollectSec: 3.2, minCoins: 5, maxCoins: 14, pickupRadius: 46, flySec: 0.45 },

  // ── v0.2 ────────────────────────────────────────────────
  // Kusursuz İşçilik: her adım "par" süresinin altında bittiyse ve oyuncu bizzat çalıştıysa
  // ödülün %30'u kadar bahşiş ayrı (yeşil) paralarla saçılır.
  perfect: { parSecPerStage: 3.2, tipRatio: 0.3, minTip: 3 },

  // Yoğun Saat: ilk 100. sn'de, sonra her 150 sn'de bir, 30 sn sürer.
  rush: { firstAtSec: 160, everySec: 260, durationSec: 30, spawnMult: 1.6, incomeMult: 1.25, warnSec: 3 },

  // Bay kademesi (Tier 1 → 3): bay'deki herkesin (oyuncu + işçi) gücü ve görsel ekipman.
  bayTier: {
    max: 3,
    powerMult: [1, 1.3, 1.65],            // tier 1, 2, 3
    cost: { wash: [150, 600], scrap: [2500, 8000] }, // T1→T2, T2→T3
  },

  // Kasa & Toplayıcı Asistan (seviye = 'cashier' yükseltmesi)
  cashier: { baseCollectSec: 10, collectSecPerLevel: -1.6, minCollectSec: 2.5, patiencePerLevel: 0.15 },

  offline: { maxHours: 2, efficiency: 0.5, estSecPerStage: 6 },
};
