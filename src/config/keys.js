// v1.1 ALTIN ANAHTAR 🔑 — ikinci (premium) para birimi. GLOBAL; franchise devrinde silinmez.
// Kazanım: günlük 3 hedef · itibar seviye atlama · hurda sahası · franchise · ödüllü reklam (günde 1) · paketler.
// Harcama: detaylı ekspertiz · ilan yenileme · ekstra hurda turu · anında kargo · VIP/ünlü çağırma ·
//          tezgâhta olmayan özel parça · pazarlıkta ipucu.
export const KEYS = {
  start: 3,
  earn: { allGoals: 1, repLevel: 2, franchise: 5 },
  cost: {
    deepInspect: 1,   // detaylı ekspertiz (ek arızalar + gerçek değer)
    hint: 1,          // pazarlık: satıcının taban fiyat aralığı
    relist: 2,        // ilanları yenile
    yardTour: 2,      // ekstra hurda sahası turu
    cargo: 1,         // seçili malzemeyi anında doldur
    vip: 2,           // VIP müşteri çağır
    celebrity: 5,     // ünlü müşteri çağır
    part: 4,          // herhangi bir özel parçayı al
  },
};

export const KEY_PACKS = [
  { id: 'keys_s', icon: '🔑', title: 'Avuç dolusu anahtar', keys: 15,  price: '₺39,99' },
  { id: 'keys_m', icon: '🗝️', title: 'Anahtar destesi',     keys: 50,  price: '₺99,99',  tag: 'POPÜLER' },
  { id: 'keys_l', icon: '🧰', title: 'Usta anahtarlığı',    keys: 140, price: '₺249,99', tag: '+%25' },
];
