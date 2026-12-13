// v0.7 — Müdavim müşteriler (tanıdık yüzler) ve kademeli hikâye siparişleri.
// Her müdavimin semtleri, kasası, rengi ve 2-3 ziyaretlik bir serisi var. Ziyaretler sırayla gelir (aralarında bekleme).
//   step: { zone, cls, customer, rarity, repairs:[id], mods:[{id,option}], msg }  → o ziyaretin iş emri
//   msg    : araç geldiğinde Mesajlar'a düşen metin · done: ziyaret bitince teşekkür mesajı
//   reward : seri bitince → rozet + özel parça (projeler için) + ustalık puanı
// Not: isimler kurgusal karakterlerdir.
export const REGULAR_RULES = {
  firstAfterSec: 75,        // oyunun ilk dakikası sade kalsın
  checkEverySec: [55, 95],  // müdavim denemesi aralığı (rastgele)
  cooldownSec: 150,         // aynı müdavimin iki ziyareti arası en az
  tipPerStep: 0.25,         // ziyaret sırası × ödülün %25'i ek bahşiş (sadakat)
  patienceMult: 1.6,        // tanıdık müşteri daha sabırlı
};

export const REGULARS = {
  remzi: {
    id: 'remzi', name: 'Remzi', title: 'Gece vardiyası taksicisi', avatar: '🚕', color: '#f6c90e',
    districts: ['sisli', 'karakoy', 'besiktas'], nightBias: 2.5,
    bio: 'Gece 12\'de kontak açar, sabah ezanında kapatır. Arabası pırıl pırıl değilse yolcu almaz.',
    steps: [
      { zone: 'wash', cls: 'taxi', customer: 'standard', repairs: ['light'], mods: [], msg: 'Usta, farım patlamış, araba da çamur. Gece mesaisi öncesi yetişir mi?', done: 'Eline sağlık usta, farlar ışıl ışıl!' },
      { zone: 'wash', cls: 'taxi', customer: 'muddy', repairs: ['tire', 'engine'], mods: [], msg: 'Yine ben. Lastik indi, akü de nazlanıyor. Bir bakıver.', done: 'Motor kedi gibi mırlıyor. Sağ ol!' },
      { zone: 'wash', cls: 'taxi', customer: 'special', repairs: [], mods: [{ id: 'neon', option: 'cyan' }], msg: 'Bu sefer keyfime: altına neon taktıralım, gece yolcular görsün beni!', done: 'Şimdi şehrin en havalı taksisi bende. Herkese seni anlatacağım!' },
    ],
    reward: { badge: 'Gece Kuşu', part: 'farSeti', tipMult: 1.5 },
  },
  hasan: {
    id: 'hasan', name: 'Hasan Reis', title: 'Kıyı balıkçısı', avatar: '🎣', color: '#1c7ed6',
    districts: ['karakoy', 'kadikoy', 'uskudar'], rainBias: 2,
    bio: 'Sabah 5\'te ağ çeker, öğlen pazara iner. Panelvanı tuz ve çamurdan geçilmez.',
    steps: [
      { zone: 'wash', cls: 'minibus', customer: 'muddy', repairs: ['rust'], mods: [], msg: 'Evlat, tuz yemiş kasayı pas sardı. Bir ovuver şunu.', done: 'Maşallah, deniz kokusu bile gitmiş!' },
      { zone: 'wash', cls: 'minibus', customer: 'special', repairs: ['dent'], mods: [{ id: 'wrap', option: 'race' }], msg: 'Bayram geliyor, minibüse şerit çekelim. Torunlar sevsin.', done: 'Limanda herkes sordu: "Hangi usta?" diye. Senin adını verdim.' },
    ],
    reward: { badge: 'Liman Dostu', part: 'paslanmazTampon', tipMult: 1.3 },
  },
  nermin: {
    id: 'nermin', name: 'Nermin Hanım', title: 'Klasik araba koleksiyoneri', avatar: '🧐', color: '#7b2d26',
    districts: ['sisli', 'besiktas', 'kadikoy'],
    bio: 'Garajında 14 klasik var. Hepsinin hikâyesini ezbere bilir; aslına uygun olmayan parçaya tahammülü yok.',
    steps: [
      { zone: 'scrap', cls: 'scrap', customer: 'special', rarity: 'classic', repairs: ['weld'], mods: [], msg: 'Merhaba Usta Bey. Bir kasa getirdim, aslına uygun yenilenmesini istiyorum.', done: 'Beklentimin üzerinde. Bir tane daha getireceğim.' },
      { zone: 'scrap', cls: 'scrap', customer: 'special', rarity: 'rare', repairs: ['rust', 'light'], mods: [], msg: 'Bu sefer gerçekten nadir bir parça. Ellerinize emanet.', done: 'Koleksiyonumun en güzeli oldu. Size bir hediyem var.' },
    ],
    reward: { badge: 'Koleksiyoner Onayı', part: 'kromJant', tipMult: 1.6 },
  },
  berk: {
    id: 'berk', name: 'Berk', title: 'Modifiye meraklısı', avatar: '🏁', color: '#2b2f36',
    districts: ['kadikoy', 'besiktas', 'sisli'], nightBias: 1.6,
    bio: 'Hafta içi muhasebeci, hafta sonu pist faresi. Köpükgram\'da 40 bin takipçisi var.',
    steps: [
      { zone: 'wash', cls: 'sedan', customer: 'standard', repairs: [], mods: [{ id: 'rims', option: 'sport' }], msg: 'Abi selam! Önce jantla başlayalım, sonra işi büyütürüz 😎', done: 'Jantlar efsane. Hikâye attım, etiketledim!' },
      { zone: 'wash', cls: 'sedan', customer: 'special', repairs: [], mods: [{ id: 'spoiler', option: 'wing' }, { id: 'wrap', option: 'flame' }], msg: 'Kanat + alev kaplama. Bu hafta sonu buluşmada olay olacak!', done: 'Buluşmada herkes başına toplandı!' },
      { zone: 'wash', cls: 'sedan', customer: 'vip', repairs: [], mods: [{ id: 'neon', option: 'purple' }, { id: 'rims', option: 'gold' }], msg: 'Final: altın jant, mor neon. Bir de Dyno\'ya sok, beygiri görelim!', done: 'Arabam Köpükgram\'da patladı. Turbo kitimi sana bırakıyorum, sen daha iyi kullanırsın.' },
    ],
    reward: { badge: 'Pist Efsanesi', part: 'turboKiti', tipMult: 1.8 },
  },
  ahmet: {
    id: 'ahmet', name: 'Ahmet Abi', title: 'Sanayi esnafı', avatar: '🔧', color: '#3b4a3f',
    districts: ['ikitelli', 'uskudar', 'karakoy'],
    bio: 'Otuz yıllık torna ustası. İşi beğenmezse söyler, beğenirse bütün sanayiye söyler.',
    steps: [
      { zone: 'wash', cls: 'suv', customer: 'muddy', repairs: ['dent', 'weld'], mods: [], msg: 'Yeğenim, kasa göçük, şasi çatlak. Kaynağı sağlam at.', done: 'Kaynak dikişin düzgün. Aferin.' },
      { zone: 'wash', cls: 'suv', customer: 'standard', repairs: ['engine'], mods: [{ id: 'rims', option: 'sport' }], msg: 'Bu sefer bakım + bir jant. Esnaf da şık olur.', done: 'Sanayide seni sordular, hepsini sana yolluyorum.' },
    ],
    reward: { badge: 'Sanayi Referansı', part: 'motorBlok', tipMult: 1.4 },
  },
};
