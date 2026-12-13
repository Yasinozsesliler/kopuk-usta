// ─────────────────────────────────────────────────────────────
// KÖPÜKGRAM — dükkanın sosyal medya hesabı (v0.4)
// Oyuncu bitirdiği aracın fotoğrafını paylaşır → beğeni gelir → takipçi artar →
// "Ün" bonusu: yıkamaya gelen müşteri sıklığı artar + takipçi eşiklerinde nakit ödül / mavi tik.
// Tüm sayılar burada; mantık managers/SocialManager.js, çizim game/PhotoRenderer.js, arayüz ui/SocialController.js.
// ─────────────────────────────────────────────────────────────
export const SOCIAL = {
  appName: 'Köpükgram',
  shareWindowSec: 10,     // araç bitince "📸 Paylaş" balonu bu kadar görünür
  recentMax: 6,           // paylaşılabilir son işler (kayda girmez)
  postsMax: 60,           // kayıtta tutulan gönderi sayısı (eskiler düşer)

  // Etkileşim: hedef beğeni = (base + takipçi × perFollower) × kalite × tazelik × (0,85..1,15)
  base: { likes: 8, perFollower: 0.12, followerConv: 0.35 },
  likeTauSec: 12,         // beğeniler üstel yaklaşır: likes(t) = hedef × (1 − e^(−t/τ)) — gerçek zaman (çevrimdışı da işler)
  spamCooldownSec: 45,    // arka arkaya paylaşım tazeliği düşürür (0..1)
  quality: {
    classic: 0.8, rare: 2.5, scrap: 0.7, perfect: 0.6, vip: 0.5, special: 0.3, muddy: 0.25,
    perTier: 0.3, filter: 0.15, caption: 0.1,
    perMod: 0.3, premiumMod: 0.2, repaired: 0.15, dyno: 0.25, // v0.5: modifiyeli araçlar Köpükgram'da daha çok beğeni alır
  },
  // Ün bonusu: yıkama geliş aralığı ÷ (1 + min(max, log10(1+takipçi) × perLog10))
  flow: { perLog10: 0.06, max: 0.25 },

  milestones: [
    { f: 50,    cash: 200,   label: 'İlk 50 takipçi' },
    { f: 250,   cash: 1000,  label: 'Mahallede tanınıyorsun' },
    { f: 1000,  cash: 5000,  label: 'Mavi tik ✓', verified: true },
    { f: 5000,  cash: 20000, label: 'Semtin yıldızı' },
    { f: 20000, cash: 80000, label: 'İstanbul fenomeni' },
  ],

  filters: {
    normal: { name: 'Normal' },
    sunset: { name: 'Gün batımı', top: 'rgba(255,146,43,0.32)', bottom: 'rgba(132,59,148,0.30)' },
    noir:   { name: 'Siyah-beyaz', mono: true },
    neon:   { name: 'Neon', top: 'rgba(102,217,232,0.26)', bottom: 'rgba(247,131,172,0.30)', vignette: 0.55 },
  },

  hashtags: {
    common: ['#otoyıkama', '#detailing', '#temizlik', '#asmr', '#istanbul'],
    karakoy: ['#karaköy', '#galata'], sisli: ['#şişli', '#plaza'], ikitelli: ['#ikitelli', '#sanayi'],
    besiktas: ['#beşiktaş', '#ortaköy', '#boğaz'], uskudar: ['#üsküdar', '#kuzguncuk'], kadikoy: ['#kadıköy', '#moda'],
    scrap: ['#hurda', '#restorasyon'],
  },
  captions: {
    generic: ['Bugünün yıldızı ✨', 'Çamurdan çıktı, ayna gibi oldu 🪞', 'Önce / sonra farkını siz söyleyin 👀', 'Köpük terapisi bitti 🫧'],
    vip: ['Patron arabası teslim 👑'], perfect: ['Kusursuz işçilik, tek seferde 💯'],
    muddy: ['Bu çamur nereden geldi?! 🟤➡️✨'], classic: ['Bu kasa bir daha zor gelir 🏷️'], rare: ['Hurdadan müzeye 💎'],
    scrap: ['Pastan kurtulup yeniden doğdu 🔧'], taxi: ['Sarı kaplan parlıyor 🚕'], suv: ['Arazi dönüşü klasik 🚙'],
    minibus: ['Dolmuş da bakımı hak eder 🚐'],
  },
  comments: {
    generic: ['Pırıl pırıl olmuş 🔥', 'Abi bu ne temizlik 😍', 'Randevu var mı yarın?', 'Benimkini de getiriyorum 🙌', 'Parlaklığa bak 🤩', 'Usta eline sağlık 👏'],
    vip: ['Patron arabası 👑', 'Bu araba sahibini görmek lazım 😎'], rare: ['Bu kasa müzelik 💎', 'Satılık mı?? 👀'],
    perfect: ['Kusursuz işçilik 💯', 'Tek damla iz yok'], scrap: ['Hurdadan yeniden doğdu 🔧', 'Önceki halini görmek isterdim'],
    muddy: ['O çamur nasıl çıktı 😮'],
  },
  users: {
    a: ['oto', 'araba', 'motor', 'tork', 'direksiyon', 'vites', 'jant', 'kaporta', 'pist', 'egzoz'],
    b: ['sever', 'tutkunu', '_34', '_ist', 'kanka', 'reis', '_06', 'meraklısı', '_garaj', 'usta'],
  },
};
