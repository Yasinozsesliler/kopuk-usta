// v0.7 — Hayat: dükkan sahibinin kendi yaşamı (telefon uygulamalarından alışveriş).
// Her eşyanın prestiji var → toplam prestij "yaşam seviyesi"ni belirler (Köpükgram kalitesi + VIP müşteri ilgisi).
// Etkiler (effect): offline (çevrimdışı kazanç +), tip (bahşiş +), vip (VIP ödülü +), patience (sabır +), social (gönderi kalitesi +)
// Tatil: tek seferlik harcama → süreli gelir buff'ı (oyun süresiyle akar). Yeni tatil eskisinin yerine geçer.
export const LIFE_CATS = {
  home:   { id: 'home',   app: 'Emlak',  icon: '🏠', title: 'Ev',            slot: true },
  car:    { id: 'car',    app: 'Galeri', icon: '🚘', title: 'Kendi araban',  slot: true },
  outfit: { id: 'outfit', app: 'Butik',  icon: '🧥', title: 'Kıyafet',       slot: true },
  watch:  { id: 'watch',  app: 'Butik',  icon: '⌚', title: 'Saat & aksesuar', slot: true },
  trip:   { id: 'trip',   app: 'Tatil',  icon: '✈️', title: 'Tatil',         slot: false },
};

export const LIFE_ITEMS = {
  // Ev
  h_oda:     { cat: 'home', name: 'Dükkanın üstündeki oda', icon: '🛏️', price: 0, prestige: 0, effect: {}, desc: 'Başlangıç. Tavandan su damlıyor ama dükkana 10 saniye.' },
  h_1p1:     { cat: 'home', name: 'Kiralık 1+1', icon: '🏢', price: 6000, prestige: 5, effect: { offline: 0.1 }, desc: 'Kendi kapın, kendi anahtarın. Çevrimdışı kazanç +%10.' },
  h_moda:    { cat: 'home', name: 'Moda\'da daire', icon: '🌇', price: 60000, prestige: 18, effect: { offline: 0.25 }, desc: 'Balkondan deniz. Çevrimdışı kazanç +%25.' },
  h_rez:     { cat: 'home', name: 'Boğaz manzaralı rezidans', icon: '🏙️', price: 450000, prestige: 45, effect: { offline: 0.45 }, desc: 'Kapıcı, havuz, vale. Çevrimdışı kazanç +%45.' },
  h_yali:    { cat: 'home', name: 'Tarihi yalı', icon: '🏛️', price: 3500000, prestige: 120, effect: { offline: 0.8 }, desc: 'Boğaz\'ın kıyısında aile mirası gibi. Çevrimdışı kazanç +%80.' },
  // Araç
  c_yok:     { cat: 'car', name: 'Toplu taşıma', icon: '🚌', price: 0, prestige: 0, effect: {}, desc: 'Akbil ve sabır.' },
  c_sahin:   { cat: 'car', name: 'Emektar sedan', icon: '🚗', price: 9000, prestige: 6, effect: { tip: 0.03 }, desc: 'Esnafın atı. Müşteriler "bizden" der: bahşiş +%3.' },
  c_hatch:   { cat: 'car', name: 'Spor hatchback', icon: '🚙', price: 55000, prestige: 16, effect: { tip: 0.06, social: 0.1 }, desc: 'Köpükgram\'da yakışıklı durur. Bahşiş +%6.' },
  c_luks:    { cat: 'car', name: 'Lüks sedan', icon: '🚘', price: 300000, prestige: 40, effect: { vip: 0.12, tip: 0.08 }, desc: 'VIP\'ler sana güvenir: VIP ödülü +%12.' },
  c_super:   { cat: 'car', name: 'İtalyan süper spor', icon: '🏎️', price: 2200000, prestige: 110, effect: { vip: 0.25, social: 0.35, tip: 0.1 }, desc: 'Dükkanın önüne park et, kuyruk kendiliğinden oluşur.' },
  // Kıyafet
  o_tulum:   { cat: 'outfit', name: 'Usta tulumu', icon: '🦺', price: 0, prestige: 0, effect: {}, desc: 'Yağ lekeli, gururlu.' },
  o_ceket:   { cat: 'outfit', name: 'Deri ceket', icon: '🧥', price: 4500, prestige: 4, effect: { tip: 0.03 }, desc: 'Akşam vardiyasına yakışır.' },
  o_takim:   { cat: 'outfit', name: 'Lacivert takım', icon: '🤵', price: 28000, prestige: 12, effect: { vip: 0.06 }, desc: 'Plaza müşterisiyle aynı dili konuş.' },
  o_tasarim: { cat: 'outfit', name: 'Tasarımcı koleksiyonu', icon: '🕴️', price: 180000, prestige: 30, effect: { social: 0.25, vip: 0.08 }, desc: 'Köpükgram kalitesi +0,25.' },
  // Saat
  w_yok:     { cat: 'watch', name: 'Telefon saati', icon: '📱', price: 0, prestige: 0, effect: {}, desc: 'Saat kaç diye telefona bakarsın.' },
  w_celik:   { cat: 'watch', name: 'Çelik kol saati', icon: '⌚', price: 7500, prestige: 5, effect: { patience: 0.04 }, desc: 'Dakik usta: müşteri sabrı +%4.' },
  w_altin:   { cat: 'watch', name: 'Altın saat', icon: '🟡', price: 95000, prestige: 22, effect: { patience: 0.08, vip: 0.05 }, desc: 'Müşteri sabrı +%8.' },
  w_ozel:    { cat: 'watch', name: 'Sınırlı üretim kronograf', icon: '💠', price: 750000, prestige: 60, effect: { patience: 0.12, tip: 0.06 }, desc: 'Koleksiyoncular sana selam verir.' },
  // Tatil (buff)
  t_sile:    { cat: 'trip', name: 'Şile\'de hafta sonu', icon: '🏖️', price: 5000, prestige: 2, buff: { income: 0.15, sec: 180 }, desc: 'Dinlenip döndün: 3 dk gelir +%15.' },
  t_kapad:   { cat: 'trip', name: 'Kapadokya balon turu', icon: '🎈', price: 30000, prestige: 6, buff: { income: 0.25, sec: 300 }, desc: '5 dk gelir +%25.' },
  t_bodrum:  { cat: 'trip', name: 'Bodrum yat tatili', icon: '⛵', price: 140000, prestige: 12, buff: { income: 0.4, sec: 360 }, desc: '6 dk gelir +%40.' },
  t_maldiv:  { cat: 'trip', name: 'Maldivler su üstü villa', icon: '🏝️', price: 900000, prestige: 25, buff: { income: 0.6, sec: 480 }, desc: '8 dk gelir +%60.' },
};
export const LIFE_DEFAULTS = { home: 'h_oda', car: 'c_yok', outfit: 'o_tulum', watch: 'w_yok' };

// Yaşam seviyesi (toplam prestij eşikleri)
export const LIFE_LEVELS = [
  { min: 0,   name: 'Çırak Esnaf' },
  { min: 15,  name: 'Mahalle Ustası' },
  { min: 50,  name: 'Semt Patronu' },
  { min: 130, name: 'Boğaz Beyefendisi' },
  { min: 260, name: 'İstanbul Efsanesi' },
];
