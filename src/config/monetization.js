// Hibrit-casual gelir ayarları (v0.2).
// Reklamsız (noAds) aktifse: geçiş reklamı hiç yok, ödüllü düğmeler reklam izletmeden anında ödül verir.

export const MONETIZATION = {
  rewarded: {
    boost: { durationSec: 180, cooldownSec: 60, unlockAfterSec: 75, mult: 2 },
    topUp: { maxMissingRatio: 0.35 },
  },
  // v1.1 — geçiş reklamı SADECE doğal molalarda: gün sonu raporu kapanınca, semt yolculuğu, telefondan oyuna dönüş.
  // Yıkama/tamir sırasında asla. İlk 10 dk hiç yok · en az 4,5 dk arayla · oyun günü başına en çok 2
  // · ödüllü reklamdan sonraki 2 dk geçiş yok · her 3. geçişten sonra (günde 1 kez) paket kartı.
  interstitial: {
    triggers: ['day_end', 'travel', 'phone_close'],
    minPlayTimeSec: 600,
    cooldownSec: 270,
    maxPerDay: 2,
    afterRewardedSec: 120,
    upsellEvery: 3,
  },
  // v1.1 — ödüllü yerleşimler ve oyun günü başına limitler (limit dolunca/reklam hazır değilse düğme gizlenir)
  placements: {
    boost_x2:      { cap: 3,  label: 'x2 kazanç' },
    day_end_x2:    { cap: 1,  label: 'Günün kazancı x2' },
    customer_wait: { cap: 5,  label: 'Müşteriler +20 sn bekler', sec: 20 },
    express_cargo: { cap: 2,  label: 'Bedava ekspres kargo' },
    mini_retry:    { cap: 3,  label: 'Usta işi: tekrar dene' },
    auction_bid:   { cap: 2,  label: '+1 teklif' },
    free_key:      { cap: 1,  label: '+1 Altın Anahtar' },
    yard_tour:     { cap: 1,  label: 'Ekstra hurda turu' },
    offline_x2:    { cap: 99, label: 'Çevrimdışı x2' },
    daily_gift:    { cap: 99, label: 'Günlük hediye' },
    top_up:        { cap: 5,  label: 'Eksik bakiye' },
  },
  // Reklamsız TEK BAŞINA satılmaz; sadece paketlerin içinde gelir.
  products: {
    starter_pack: {
      id: 'starter_pack', icon: '🎁', title: 'Başlangıç Paketi', price: '₺69,99',
      lines: ['₺1.500 nakit', '1 bedava işçi'],
      grants: { cash: 1500, freeWorkers: 1 }, showAfterSec: 240,
    },
    premium: {
      id: 'premium', icon: '👑', title: 'Premium', price: '₺199,99',
      lines: ['Kalıcı kazanç x1,5', '₺5.000 nakit', '+1 vitrin slotu', 'Reklamsız + anında ödüller'],
      grants: { cash: 5000, incomeMult: 1.5, showcaseSlots: 1, noAds: true }, showAfterSec: 240,
    },
    // v1.0 paketler
    usta_pack: {
      id: 'usta_pack', icon: '🧰', title: 'Usta Paketi', price: '₺129,99',
      lines: ['₺8.000 nakit', '🔑 10 Altın Anahtar', '1 bedava işçi', '3 Ustalık Puanı', 'Depo tamamen dolu'],
      grants: { cash: 8000, keys: 10, freeWorkers: 1, masteryPoints: 3, refillSupplies: true }, showAfterSec: 0,
    },
    patron_pack: {
      id: 'patron_pack', icon: '🎩', title: 'Patron Paketi', price: '₺349,99', badge: 'EN İYİ DEĞER',
      lines: ['₺25.000 nakit', '🔑 40 Altın Anahtar', '2 bedava işçi', '"Lüks Showroom" teması', '+1 vitrin yeri', 'Reklamsız + anında ödüller'],
      grants: { cash: 25000, keys: 40, freeWorkers: 2, cosmetics: ['showroom'], showcaseSlots: 1, noAds: true }, showAfterSec: 0,
    },
    theme_showroom: { id: 'theme_showroom', icon: '🏆', title: 'Lüks Showroom teması', price: '₺59,99', lines: ['Kozmetik tema'], grants: { cosmetics: ['showroom'] }, cosmetic: true },
    theme_tokyo:    { id: 'theme_tokyo', icon: '🌃', title: 'Neon Tokyo teması', price: '₺49,99', lines: ['Kozmetik tema'], grants: { cosmetics: ['tokyo'] }, cosmetic: true },
    // nakit (tüketilebilir)
    cash_s: { id: 'cash_s', consumable: true, grants: { cash: 3000 } },
    cash_m: { id: 'cash_m', consumable: true, grants: { cash: 10000 } },
    cash_l: { id: 'cash_l', consumable: true, grants: { cash: 30000 } },
    // v1.2 Usta Kartı (sezon başına ayrı ürün; kalıcı = o sezon için)
    // v1.2d tek ürün, tüketilebilir: her sezon yeniden alınabilir (App Store: Consumable)
    usta_kart: { id: 'usta_kart', icon: '🎫', title: 'Usta Kartı', price: '₺149,99', consumable: true, lines: ['Bu sezonun Usta ödül yolu (30 seviye)', 'Sezon teması', 'Sezonun efsane proje aracı'], grants: { pass: true } },
    // v1.1 Altın Anahtar (tüketilebilir)
    keys_s: { id: 'keys_s', consumable: true, grants: { keys: 15 } },
    keys_m: { id: 'keys_m', consumable: true, grants: { keys: 50 } },
    keys_l: { id: 'keys_l', consumable: true, grants: { keys: 140 } },
  },
};
