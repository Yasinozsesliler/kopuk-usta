// MAĞAZA / SDK KİMLİKLERİ — AdMob gerçek birimler · RevenueCat anahtarı girilene kadar satın almalar doğrudan StoreKit ile yapılır.
export const NATIVE = {
  appId: 'com.ozsstudio.kopukusta',
  admob: {
    testing: false,                                       // true: SDK test reklamı ister (geliştirme)
    // AdMob (yasinozsesliler2231) → "Köpük Usta: Oto Yıkama" iOS · Uygulama kimliği: ca-app-pub-6387108639379747~3139149593
    ios: {
      interstitial: 'ca-app-pub-6387108639379747/9066584490',   // KopukUsta_iOS_Gecis
      rewarded: 'ca-app-pub-6387108639379747/5767127021',       // KopukUsta_iOS_Odullu
    },
    android: {
      interstitial: 'ca-app-pub-3940256099942544/1033173712',
      rewarded: 'ca-app-pub-3940256099942544/5224354917',
    },
  },
  revenuecat: {
    iosApiKey: 'appl_wETVHHGowRYIEHdAFGASBLLXpxw',           // RevenueCat > Project > API keys
    androidApiKey: 'goog_XXXXXXXXXXXXXXXXXXXXXXXX',
  },
  // Oyun ürün kimliği → mağaza ürün kimliği (App Store Connect / Play Console'da AYNEN bu adlarla oluştur)
  //   type: 'non_consumable' (kalıcı) | 'consumable' (tekrar alınır)
  products: {
    starter_pack:   { store: 'com.ozsstudio.kopukusta.starter',  type: 'non_consumable' },
    premium:        { store: 'com.ozsstudio.kopukusta.premium',  type: 'non_consumable' },
    usta_pack:      { store: 'com.ozsstudio.kopukusta.usta',     type: 'non_consumable' },
    patron_pack:    { store: 'com.ozsstudio.kopukusta.patron',   type: 'non_consumable' },
    theme_showroom: { store: 'com.ozsstudio.kopukusta.showroom', type: 'non_consumable' },
    theme_tokyo:    { store: 'com.ozsstudio.kopukusta.tokyo',    type: 'non_consumable' },
    cash_s:         { store: 'com.ozsstudio.kopukusta.cash_s',   type: 'consumable' },
    cash_m:         { store: 'com.ozsstudio.kopukusta.cash_m',   type: 'consumable' },
    cash_l:         { store: 'com.ozsstudio.kopukusta.cash_l',   type: 'consumable' },
    keys_s:         { store: 'com.ozsstudio.kopukusta.keys_s',   type: 'consumable' },
    keys_m:         { store: 'com.ozsstudio.kopukusta.keys_m',   type: 'consumable' },
    keys_l:         { store: 'com.ozsstudio.kopukusta.keys_l',   type: 'consumable' },
    usta_kart:      { store: 'com.ozsstudio.kopukusta.ustakart', type: 'consumable' },
  },
  privacyUrl: 'https://ozsstudio.vercel.app/kopuk-usta/privacy.html',
  supportUrl: 'https://ozsstudio.vercel.app/kopuk-usta/support.html',
};
