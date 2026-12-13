// Yükseltmeler.
// Maliyet  = round(base * growth ^ seviye)
// Etki     = kind 'mult' → 1 + perLevel * seviye  (çarpan)
//            kind 'add'  → perLevel * seviye      (düz ekleme)
//            kind 'flag' → seviye > 0             (tek seferlik kilit açma)
// group    = kartın sayfadaki başlığı ('İşletme' / 'Personel')
// visibleIf: kart ancak bu koşulda görünür (ekranı kalabalıklaştırmamak için).

export const UPGRADES = [
  { id: 'pressure', group: 'İşletme',  icon: '💦', name: 'Basınç',          desc: 'Temizlik gücü +%20',     base: 15,  growth: 1.55, max: 25, kind: 'mult', perLevel: 0.2 },
  { id: 'queue',    group: 'İşletme',  icon: '🅿️', name: 'Bekleme Alanı',   desc: 'Kuyruk +1 araç',         base: 30,  growth: 2.2,  max: 4,  kind: 'add',  perLevel: 1 },
  { id: 'nozzle',   group: 'İşletme',  icon: '🔫', name: 'Geniş Başlık',    desc: 'Fırça çapı +%8',         base: 35,  growth: 1.7,  max: 8,  kind: 'mult', perLevel: 0.08 },
  { id: 'price',    group: 'İşletme',  icon: '🧴', name: 'Premium Şampuan', desc: 'Araç başı kazanç +%15',  base: 45,  growth: 1.6,  max: 30, kind: 'mult', perLevel: 0.15 },
  { id: 'sign',     group: 'İşletme',  icon: '🪧', name: 'Reklam Tabelası', desc: 'Daha sık müşteri +%20',  base: 60,  growth: 1.65, max: 15, kind: 'mult', perLevel: 0.2,
    visibleIf: (g) => g.stations.unlockedCount('wash') >= 2 },
  { id: 'polish',   group: 'İşletme',  icon: '✨', name: 'Cila Makinesi',   desc: 'Yeni adım: kazanç +%50', base: 180, growth: 1,    max: 1,  kind: 'flag',
    visibleIf: (g) => g.economy.totalEarned >= 80 },
  { id: 'training', group: 'Personel', icon: '🎓', name: 'İşçi Eğitimi',    desc: 'Tüm işçiler +%25 hız',   base: 120, growth: 1.7,  max: 20, kind: 'mult', perLevel: 0.25,
    visibleIf: (g) => g.workers.count > 0 },
  // v0.2 — Kasa & Toplayıcı Asistan: yığınları otomatik toplar, sabrı artırır.
  { id: 'cashier',  group: 'Personel', icon: '💼', name: 'Kasa Asistanı',   desc: 'Yığınları toplar, sabır +%15', base: 220, growth: 2.4, max: 5, kind: 'add', perLevel: 1,
    visibleIf: (g) => g.workers.count > 0 },
  // v0.8 — Depo & Tedarik
  { id: 'depot',     group: 'Depo', icon: '📦', name: 'Depo Rafları',      desc: 'Malzeme kapasitesi +%50',   base: 120, growth: 1.9, max: 6, kind: 'mult', perLevel: 0.5 },
  { id: 'autoOrder', group: 'Depo', icon: '🚚', name: 'Otomatik Tedarik',  desc: 'Azalan malzemeyi kendisi sipariş eder', base: 350, growth: 1, max: 1, kind: 'flag',
    visibleIf: (g) => g.spawner.servedCount >= 8 },
  // v0.5 — Atölye: mekanik onarım & modifiye (siparişler oyunun 1.-2. dakikasından sonra gelir)
  { id: 'repairTools', group: 'Atölye', icon: '🧰', name: 'Tamir Takımı',     desc: 'Onarım/modifiye hızı +%25', base: 90,  growth: 1.7, max: 12, kind: 'mult', perLevel: 0.25,
    visibleIf: (g) => g.playTime >= 50 },
  { id: 'modProfit',   group: 'Atölye', icon: '📈', name: 'Modifiye Ustalığı', desc: 'Onarım+mod kazancı +%20',   base: 140, growth: 1.65, max: 20, kind: 'mult', perLevel: 0.2,
    visibleIf: (g) => g.playTime >= 120 },
  { id: 'modPack',     group: 'Atölye', icon: '💎', name: 'Premium Mod Paketi', desc: 'Krom/altın jant, kanat, alev, renkli neon', base: 650, growth: 1, max: 1, kind: 'flag',
    visibleIf: (g) => g.playTime >= 150 },
];
