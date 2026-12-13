// v0.7 — Hurda Alım-Satım & Proje Araçları ("Topla – Dirilt – Sat").
// Hurda Pazarı'ndan proje kasası satın alınır → Atölyeye alınınca hurda kuyruğunun başına girer (sabırsız müşteri yok, beklemez)
// → taşlama, parça, boya, cila + proje onarımları/modifiyeleri → bitince: Vitrin | Açık artırma (riskli) | Özel alıcı (sabit).
// needs: projeye başlamak için gereken ÖZEL PARÇA (müdavim serilerinden veya semt pazarından gelir).
export const PROJECTS = {
  murat: { id: 'murat', name: '70\'lerin Sedanı', icon: '🚗', shape: 'sedan', color: '#c9a227', rarity: 'classic', cost: 900, value: 2800,
    repairs: ['rust', 'dent'], mods: [{ id: 'rims', option: 'sport' }], needs: null, unlockSec: 0,
    story: 'Bir köy kahvesinin arkasında 20 yıl beklemiş. Motoru sağlam, gerisi emek ister.' },
  kayak: { id: 'kayak', name: 'Fiberglas Kupa', icon: '🏎️', shape: 'sedan', color: '#0b6e4f', rarity: 'classic', cost: 2200, value: 7200,
    repairs: ['weld', 'light'], mods: [{ id: 'rims', option: 'chrome' }], needs: 'kromJant', unlockSec: 0,
    story: 'Yerli üretim efsane kupa. Orijinal krom jant olmadan alıcısı dudak büker.' },
  panelvan: { id: 'panelvan', name: 'Kıyı Panelvanı', icon: '🚐', shape: 'minibus', color: '#f1f3f5', rarity: 'classic', cost: 3400, value: 9800,
    repairs: ['rust', 'weld', 'dent'], mods: [{ id: 'wrap', option: 'race' }], needs: 'paslanmazTampon', unlockSec: 0,
    story: 'Balıkçı barınağında unutulmuş. Paslanmaz tampon takılırsa koleksiyonluk olur.' },
  arazi: { id: 'arazi', name: 'Askeri Arazi Aracı', icon: '🚙', shape: 'suv', color: '#3b4a3f', rarity: 'classic', cost: 5200, value: 15500,
    repairs: ['weld', 'engine', 'tire'], mods: [{ id: 'spoiler', option: 'lip' }], needs: 'motorBlok', unlockSec: 0,
    story: 'Ordu müzayedesinden. Motor bloğu yenilenirse dağ bayır gider.' },
  efsane: { id: 'efsane', name: 'Efsane Coupé', icon: '✨', shape: 'sedan', color: '#8a1538', rarity: 'rare', cost: 9000, value: 32000,
    repairs: ['rust', 'weld', 'light'], mods: [{ id: 'rims', option: 'gold' }, { id: 'neon', option: 'purple' }], needs: 'turboKiti', unlockSec: 0,
    story: 'Sadece 300 adet üretildi. Turbo kitiyle aslına döndürülürse müzayedede rekor kırar.' },
  // v1.1 — sadece Hurda Sahası'ndan çıkan "ahır bulguları" (ilanlarda görünmez)
  ahirSpor: { id: 'ahirSpor', name: 'Ahır Bulgusu: 60\'lar Spor', icon: '🐎', shape: 'coupe', color: '#2f6f4f', rarity: 'rare', cost: 0, value: 26000,
    repairs: ['rust', 'weld', 'dent'], mods: [{ id: 'rims', option: 'chrome' }], needs: null, unlockSec: 0, barn: true,
    story: 'Samanların altında 40 yıl bekledi. Orijinal boyası hâlâ altında.' },
  ahirKamyonet: { id: 'ahirKamyonet', name: 'Ahır Bulgusu: Köy Kamyoneti', icon: '🛻', shape: 'pickup', color: '#a8452f', rarity: 'classic', cost: 0, value: 12000,
    repairs: ['rust', 'engine', 'tire'], mods: [{ id: 'wrap', option: 'race' }], needs: null, unlockSec: 0, barn: true,
    story: 'Tarla kenarında unutulmuş. Motoru bir dokunuşla uyanır.' },
  // v1.2 — Usta Kartı Sezon 1 (30. seviye, Usta yolu) — sadece karttan gelir
  kisEfsane: { id: 'kisEfsane', name: 'Kış Efsanesi: Buz Coupé', icon: '❄️', shape: 'coupe', color: '#dbe9f5', rarity: 'rare', cost: 0, value: 42000,
    repairs: ['rust', 'light', 'tire'], mods: [{ id: 'rims', option: 'chrome' }, { id: 'neon', option: 'cyan' }], needs: null, unlockSec: 0, barn: true,
    story: 'Sezonun ödülü. Buz beyazı boyası ve krom jantlarıyla vitrinin yıldızı olur.' },
  baharEfsane: { id: 'baharEfsane', name: 'Bahar Efsanesi: Pembe Cabrio', icon: '🌸', shape: 'coupe', color: '#f7a1c4', rarity: 'rare', cost: 0, value: 42000,
    repairs: ['dent', 'light', 'tire'], mods: [{ id: 'rims', option: 'gold' }], needs: null, unlockSec: 0, barn: true,
    story: 'Usta Kartı Bahar sezonu ödülü. Pembe boyası ve altın jantlarıyla bahar gibi.' },
  yazEfsane: { id: 'yazEfsane', name: 'Ege Yazı: Turkuaz Pikap', icon: '☀️', shape: 'pickup', color: '#22b8cf', rarity: 'rare', cost: 0, value: 42000,
    repairs: ['rust', 'tire', 'engine'], mods: [{ id: 'rims', option: 'chrome' }], needs: null, unlockSec: 0, barn: true,
    story: 'Usta Kartı Yaz sezonu ödülü. Sahil yolunun turkuaz efsanesi.' },
  ralliEfsane: { id: 'ralliEfsane', name: 'Ralli Efsanesi: Turuncu Sedan', icon: '🍂', shape: 'sedan', color: '#e8590c', rarity: 'rare', cost: 0, value: 42000,
    repairs: ['dent', 'weld', 'rust'], mods: [{ id: 'rims', option: 'sport' }, { id: 'wrap', option: 'race' }], needs: null, unlockSec: 0, barn: true,
    story: 'Usta Kartı Sonbahar sezonu ödülü. Çamurlu ralli yollarının turuncu canavarı.' },
};

// v1.1 — İLANLAR · EKSPERTİZ · PAZARLIK
//   Her oyun günü 3 ilan gelir (katalog modeli × rastgele istek fiyatı × GİZLİ durum).
//   Durum ekspertizle görülür: Temel (₺, istek fiyatının %4'ü) → durum notu · Detaylı (🔑1) → ek arızalar + gerçek değer.
//   Pazarlık: teklif ver (%70/80/90) → satıcı kabul / karşı teklif / küser (3 hak). "Yorgun" raporu gösterilirse taban −%10.
//   Satış pazarlığı: alıcı değerin %88–100'ünü açar; sen +%10/+%20/+%35 iste; alıcının gizli tavanı %112–138, sabrı 2.
export const CONDITIONS = {
  temiz: { id: 'temiz', name: 'Temiz', icon: '✨', valueMult: 1.12, extra: 0, w: 0.3, note: 'Bakımlı, sürpriz yok.' },
  orta:  { id: 'orta',  name: 'Orta',  icon: '🔧', valueMult: 1.0,  extra: 1, w: 0.45, note: '1 gizli arıza var.' },
  kotu:  { id: 'kotu',  name: 'Yorgun', icon: '⚠️', valueMult: 0.85, extra: 2, w: 0.25, note: '2 gizli arıza, değeri düşük. Pazarlık kozu!' },
};
export const DEAL_RULES = {
  listings: 3,
  askRange: [0.9, 1.3],          // istek fiyatı = katalog bedeli ×
  sellerMin: [0.72, 0.9],        // satıcının gizli tabanı = istek ×
  patience: 3,
  offers: [0.7, 0.8, 0.9],
  inspectFee: 0.04,
  badLeverage: 0.1,
  extraPool: ['rust', 'dent', 'weld', 'light', 'tire', 'engine'],
  sell: { open: [0.88, 1.0], max: [1.12, 1.38], patience: 2, asks: [1.1, 1.2, 1.35] },
};

// Özel parçalar: kaynakları (müdavim ödülü ve/veya semt pazarı)
//   market: { district, price } → o semtteyken Hurda Pazarı'nda satın alınabilir
export const PARTS = {
  farSeti:         { id: 'farSeti', name: 'Orijinal Far Seti', icon: '💡', desc: 'Klasiklerin yüzü. Proje değerine +%8.', valueBonus: 0.08, market: { district: 'karakoy', price: 1600 } },
  kromJant:        { id: 'kromJant', name: 'Orijinal Krom Jant', icon: '🛞', desc: 'Fiberglas Kupa projesi için şart.', valueBonus: 0.05, market: { district: 'besiktas', price: 4200 } },
  paslanmazTampon: { id: 'paslanmazTampon', name: 'Paslanmaz Tampon', icon: '🛡️', desc: 'Kıyı Panelvanı projesi için şart.', valueBonus: 0.05, market: { district: 'ikitelli', price: 3000 } },
  motorBlok:       { id: 'motorBlok', name: 'Revizyonlu Motor Bloğu', icon: '⚙️', desc: 'Askeri Arazi Aracı için şart.', valueBonus: 0.05, market: { district: 'ikitelli', price: 6500 } },
  turboKiti:       { id: 'turboKiti', name: 'Turbo Kiti', icon: '🌀', desc: 'Efsane Coupé için şart. Satın alınamaz — bir müdavimden gelir.', valueBonus: 0.1, market: null },
};

export const PROJECT_RULES = {
  maxOwned: 3,
  auction: { min: 0.8, max: 1.55, bidders: 3 },  // açık artırma: değer × rastgele (en iyi teklif)
  privateBuyer: 1.12,                             // özel alıcı: değer × sabit
  perfectBonus: 0.15,                             // kusursuz işçilik → değer +%15
  partBonusCap: 0.2,
};
