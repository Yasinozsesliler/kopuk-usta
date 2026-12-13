// ─────────────────────────────────────────────────────────────
// İSTANBUL SEMTLERİ (v0.3 → v0.4: 6 semt + oynanış modları)
// Her semt ayrı bir dükkândır: kendi bay'leri, işçileri, yükseltmeleri, kademeleri, kuyruğu, düzeni ve kaydı vardır.
// Ortak (global) olanlar: nakit cüzdanı, toplam kazanç, oyun süresi, vitrin koleksiyonu, satın alımlar.
//
//  side / region → yaka (Avrupa | Anadolu) ve semt karakteri (harita filtresi + kart)
//  unlockCost    → haritadan açma bedeli (global nakitten)
//  rewardMult    → bu semtteki tüm araç ödülleri ×
//  costMult      → bu semtteki bay/kademe/işçi/yükseltme fiyatları ×
//  gameplayMod   → GAMEPLAY_MODS anahtarı: semtin oynanış kuralı (aşağıda)
//  zones         → bölge başlangıç durumu ve hurda açma bedeli (semte özel)
//  vehicles      → bölge başına araç sınıfı ağırlıkları (vehicles.js'teki sınıflar)
//  customers     → müşteri tipi ağırlık ÇARPANLARI (CUSTOMERS.weight × bu)
//  rarity        → hurda nadirlik ağırlık çarpanları
//  palette       → atmosfer: gökyüzü/duvar/zemin/vurgu/neon (Renderer/ShopPainter okur)
//  shop          → varsayılan dükkan düzeni (SHOP_OPTIONS anahtarları); oyuncu değiştirirse store.<semt>.shop'a yazılır
//  map           → illüstre harita (assets/istanbul-map.jpg) üzerindeki pin başı merkezi (0..1)
// ─────────────────────────────────────────────────────────────

// ── OYNANIŞ MODLARI ─────────────────────────────────────────
// Her alan bir ÇARPAN ya da EK'tir; tanımlanmayan alan MOD_DEFAULTS'tan gelir (1 / 0 / false = etkisiz).
// Uygulayıcılar (tek bakışta):
//   patienceMult     → Vehicle.maxPatience                     (VehicleSpawner'ın ürettiği her araç)
//   spawnMult        → VehicleSpawner.interval  (÷, bölge başına: { wash, scrap })
//   rushEveryMult    → RushHourManager: bir sonraki dalgaya kalan süre ×
//   rushIncomeBonus  → RushHourManager.incomeMult: +
//   tipRatioMult     → Station: Kusursuz İşçilik bahşişi ×
//   parMult          → Station: kusursuz sayılma süresi (par) ×  (>1 = daha toleranslı)
//   streakStepMult / streakMaxBonus / streakKeep → EconomyManager seri bonusu (kızgın müşteride serinin ne kadarı kalır)
//   vipRewardMult    → EconomyManager: VIP ödülü ×
//   showcaseMult     → EconomyManager: vitrin bonusunun bu semtteki etkisi ×
//   tierRewardStep   → EconomyManager: işi yapan bay'in kademesi başına ödül +  (T3 = +2 × step)
export const MOD_DEFAULTS = {
  patienceMult: 1, spawnMult: { wash: 1, scrap: 1 }, rushEveryMult: 1, rushIncomeBonus: 0,
  tipRatioMult: 1, parMult: 1, streakStepMult: 1, streakMaxBonus: null, streakKeep: 0,
  vipRewardMult: 1, showcaseMult: 1, tierRewardStep: 0,
};

export const GAMEPLAY_MODS = {
  balanced: {
    id: 'balanced', icon: '⚖️', name: 'Dengeli',
    lines: ['Standart tempo, öğretici ritim'],
  },
  rush_vip: {
    id: 'rush_vip', icon: '👑', name: 'VIP Telaşı',
    lines: ['Sabır %20 kısa', 'VIP ödülü +%15'],
    patienceMult: 0.8, vipRewardMult: 1.15,
  },
  scrap_showcase: {
    id: 'scrap_showcase', icon: '💎', name: 'Hurda & Vitrin',
    lines: ['Hurda %35 daha sık gelir', 'Vitrin bonusu burada x1,5'],
    spawnMult: { wash: 1, scrap: 1.35 }, showcaseMult: 1.5,
  },
  combo_tip: {
    id: 'combo_tip', icon: '🔥', name: 'Bahşiş & Yoğun Saat',
    lines: ['Yoğun Saat %30 daha sık, +%15 kazanç', 'Kusursuz bahşişi x1,6, par süresi +%20'],
    rushEveryMult: 0.7, rushIncomeBonus: 0.15, tipRatioMult: 1.6, parMult: 1.2,
  },
  steady_streak: {
    id: 'steady_streak', icon: '🧘', name: 'Sakin Seri',
    lines: ['Müşteri %15 seyrek, sabır +%15', 'Seri bonusu x1,5 hızlı, en çok +%75', 'Kızgın müşteri serinin yarısını korur'],
    spawnMult: { wash: 0.85, scrap: 0.9 }, patienceMult: 1.15, streakStepMult: 1.5, streakMaxBonus: 0.75, streakKeep: 0.5,
  },
  high_tier: {
    id: 'high_tier', icon: '⭐', name: 'Üst Kademe',
    lines: ['Bay kademesi başına ödül +%12 (T3 = +%24)', 'En yüksek ödül skalası'],
    tierRewardStep: 0.12,
  },
};

export const DISTRICTS = {
  karakoy: {
    id: 'karakoy', name: 'Karaköy', icon: '⚓', side: 'Avrupa', region: 'Kıyı',
    tagline: 'Liman kenarında küçük, samimi bir yıkamacı. Öğrenmek için ideal.',
    unlockCost: 0, rewardMult: 1, costMult: 1, gameplayMod: 'balanced',
    services: { repair: 0.15, heavy: 0.15, mod: 0.08, premium: 0.2 }, // v0.5: onarım / ağır onarım / modifiye / premium mod olasılığı
    zones: { wash: { open: true }, scrap: { open: false, unlockCost: 600 } },
    vehicles: { wash: { sedan: 1, taxi: 0.7, suv: 0.1, hatch: 0.6, pickup: 0.15 }, scrap: { scrap: 1 } },
    customers: { standard: 1, muddy: 0.8, vip: 0.8, special: 1 },
    rarity: { standard: 1, classic: 1, rare: 1 },
    palette: { sky: '#f4a259', wall: '#e7d8c9', wallDark: '#8c6f5a', floor: '#6f7f8f', accent: '#e8463a', neon: '#ffb4a2', yard: '#3d4a57', sign: 'KARAKÖY OTO YIKAMA' },
    shop: { sign: 'wood', wall: 'brick', floor: 'tile', light: 'warm', awning: 'red', emblem: 'anchor', primary: 'navy', accent: 'gold', pattern: 'stripes', name: '' },
    map: { x: 0.4665, y: 0.4949 }, // assets/istanbul-map.jpg üzerindeki pin merkezi
  },
  sisli: {
    id: 'sisli', name: 'Şişli', icon: '🏙️', side: 'Avrupa', region: 'Merkez',
    tagline: 'Plazalar arası: taksi ve SUV akını, aceleci VIP bol, sabır kısa.',
    unlockCost: 2500, rewardMult: 1.5, costMult: 1.6, gameplayMod: 'rush_vip',
    services: { repair: 0.15, heavy: 0.1, mod: 0.3, premium: 0.45 }, // v0.5: onarım / ağır onarım / modifiye / premium mod olasılığı
    zones: { wash: { open: true }, scrap: { open: false, unlockCost: 1800 } },
    vehicles: { wash: { taxi: 0.9, suv: 1, sedan: 0.4, coupe: 0.35, hatch: 0.3 }, scrap: { scrap: 1 } },
    customers: { standard: 1, muddy: 0.4, vip: 3, special: 1.2 },
    rarity: { standard: 1, classic: 1.2, rare: 1.2 },
    palette: { sky: '#7aa6c2', wall: '#dfe6ee', wallDark: '#4b5d70', floor: '#5c6670', accent: '#4dabf7', neon: '#a5d8ff', yard: '#34404c', sign: 'ŞİŞLİ PREMIUM DETAY' },
    shop: { sign: 'neon', wall: 'glass', floor: 'epoxy', light: 'cool', awning: 'navy', emblem: 'polish', primary: 'charcoal', accent: 'cyan', pattern: 'plain', name: '' },
    map: { x: 0.4011, y: 0.3234 }, // assets/istanbul-map.jpg üzerindeki pin merkezi
  },
  ikitelli: {
    id: 'ikitelli', name: 'İkitelli Hurda Sahası', icon: '🏗️', side: 'Avrupa', region: 'Sanayi',
    tagline: 'Sanayinin göbeği: hurda atölyesi açık başlar, nadir kasa ve çamur bol.',
    unlockCost: 4000, rewardMult: 1.3, costMult: 1.4, gameplayMod: 'scrap_showcase',
    services: { repair: 0.55, heavy: 0.6, mod: 0.05, premium: 0.2 }, // v0.5: onarım / ağır onarım / modifiye / premium mod olasılığı
    zones: { wash: { open: true }, scrap: { open: true, unlockCost: 0 } },
    vehicles: { wash: { minibus: 1, sedan: 0.5, suv: 0.4, pickup: 0.9 }, scrap: { scrap: 1 } },
    customers: { standard: 1, muddy: 2.5, vip: 0.3, special: 1 },
    rarity: { standard: 0.8, classic: 1.6, rare: 2.5 },
    palette: { sky: '#9a8f80', wall: '#a39a8f', wallDark: '#4d453d', floor: '#4a4640', accent: '#ff922b', neon: '#ffc078', yard: '#3b3631', sign: 'İKİTELLİ HURDA & YENİLEME' },
    shop: { sign: 'metal', wall: 'corrugated', floor: 'concrete', light: 'warm', awning: 'orange', emblem: 'gear', primary: 'charcoal', accent: 'orange', pattern: 'industrial', name: '' },
    map: { x: 0.1605, y: 0.352 }, // assets/istanbul-map.jpg üzerindeki pin merkezi
  },
  besiktas: {
    id: 'besiktas', name: 'Beşiktaş / Ortaköy', icon: '🌉', side: 'Avrupa', region: 'Boğaz',
    tagline: 'Köprü manzaralı sahil: sık Yoğun Saat, cömert bahşiş.',
    unlockCost: 6500, rewardMult: 1.75, costMult: 1.85, gameplayMod: 'combo_tip',
    services: { repair: 0.15, heavy: 0.15, mod: 0.45, premium: 0.4 }, // v0.5: onarım / ağır onarım / modifiye / premium mod olasılığı
    zones: { wash: { open: true }, scrap: { open: false, unlockCost: 2500 } },
    vehicles: { wash: { suv: 0.9, sedan: 0.8, taxi: 0.7, coupe: 0.45 }, scrap: { scrap: 1 } },
    customers: { standard: 1, muddy: 0.5, vip: 1.3, special: 1.1 },
    rarity: { standard: 1, classic: 1.2, rare: 1.2 },
    palette: { sky: '#89c2d9', wall: '#e9f1f7', wallDark: '#3d5a73', floor: '#5f6f7d', accent: '#0b7285', neon: '#66d9e8', yard: '#2f3d4a', sign: 'ORTAKÖY BOĞAZ OTO KUAFÖR' },
    shop: { sign: 'classic', wall: 'glass', floor: 'tile', light: 'cool', awning: 'navy', emblem: 'wash', primary: 'teal', accent: 'white', pattern: 'stripes', name: '' },
    map: { x: 0.5163, y: 0.2929 }, // assets/istanbul-map.jpg üzerindeki pin merkezi
  },
  uskudar: {
    id: 'uskudar', name: 'Üsküdar / Kuzguncuk', icon: '🏡', side: 'Anadolu', region: 'Mahalle',
    tagline: 'Sakin mahalle: yumuşak tempo, sadık müşteri, seri bonusu korunur.',
    unlockCost: 8000, rewardMult: 1.85, costMult: 1.9, gameplayMod: 'steady_streak',
    services: { repair: 0.3, heavy: 0.25, mod: 0.12, premium: 0.25 }, // v0.5: onarım / ağır onarım / modifiye / premium mod olasılığı
    zones: { wash: { open: true }, scrap: { open: false, unlockCost: 2800 } },
    vehicles: { wash: { sedan: 1, minibus: 0.8, taxi: 0.2, hatch: 0.8, pickup: 0.3 }, scrap: { scrap: 1 } },
    customers: { standard: 1.3, muddy: 0.6, vip: 0.5, special: 1.8 },
    rarity: { standard: 1, classic: 1.3, rare: 1 },
    palette: { sky: '#ffc078', wall: '#fff4e6', wallDark: '#7a5c3e', floor: '#6b6258', accent: '#e8590c', neon: '#ffa94d', yard: '#3d3a36', sign: 'KUZGUNCUK MAHALLE YIKAMA' },
    shop: { sign: 'wood', wall: 'tiles', floor: 'tile', light: 'warm', awning: 'green', emblem: 'wash', primary: 'green', accent: 'gold', pattern: 'diamond', name: '' },
    map: { x: 0.6911, y: 0.3929 }, // assets/istanbul-map.jpg üzerindeki pin merkezi
  },
  kadikoy: {
    id: 'kadikoy', name: 'Kadıköy', icon: '⛴️', side: 'Anadolu', region: 'Sahil & Çarşı',
    tagline: 'Moda sahili ve çarşı: minibüs, SUV, hurda; Özel Talep ve VIP yoğun.',
    unlockCost: 11000, rewardMult: 2.2, costMult: 2.2, gameplayMod: 'high_tier',
    services: { repair: 0.2, heavy: 0.2, mod: 0.55, premium: 0.55 }, // v0.5: onarım / ağır onarım / modifiye / premium mod olasılığı
    zones: { wash: { open: true }, scrap: { open: false, unlockCost: 3000 } },
    vehicles: { wash: { minibus: 1, suv: 0.9, sedan: 0.3, coupe: 0.5, hatch: 0.6 }, scrap: { scrap: 1 } },
    customers: { standard: 1, muddy: 0.7, vip: 2, special: 2.5 },
    rarity: { standard: 1, classic: 1.3, rare: 1.4 },
    palette: { sky: '#c77dff', wall: '#f1e3f3', wallDark: '#6a4c7a', floor: '#5d5a6b', accent: '#9c36b5', neon: '#e599f7', yard: '#3e3a4a', sign: 'KADIKÖY MODA OTO SPA' },
    shop: { sign: 'neon', wall: 'tiles', floor: 'checker', light: 'neon', awning: 'purple', emblem: 'flame', primary: 'plum', accent: 'pink', pattern: 'diamond', name: '' },
    map: { x: 0.7206, y: 0.6514 }, // assets/istanbul-map.jpg üzerindeki pin merkezi
  },
};

// ─────────────────────────────────────────────────────────────
// v1.1 ŞEHİRLER (Franchise): her şehir kendi semt setiyle gelir. Bir şehirdeki dükkanlar franchise'a
// devredilince (prestij) bir sonraki şehre geçilir; eski şehir her gün telif geliri yollar.
// Yeni şehir semtleri İstanbul semtlerinden "kalıp" alır (araç/müşteri/hizmet karakteri), üstüne kendi
// adı, paleti, düzeni, harita pini ve çarpanları yazılır.
// ─────────────────────────────────────────────────────────────
for (const d of Object.values(DISTRICTS)) d.city = 'istanbul';
const cityDistrict = (base, o) => ({ ...DISTRICTS[base], ...o,
  palette: { ...DISTRICTS[base].palette, ...(o.palette || {}) }, shop: { ...DISTRICTS[base].shop, ...(o.shop || {}), name: '' } });
Object.assign(DISTRICTS, {
  kizilay: cityDistrict('karakoy', { id: 'kizilay', city: 'ankara', name: 'Kızılay', icon: '⚓', side: 'Merkez', region: 'Bulvar',
    tagline: 'Başkentin kalbi: memur arabası, taksi ve sabırlı müşteri. Ankara\'ya ilk adım.',
    unlockCost: 0, rewardMult: 1.7, costMult: 1.6, gameplayMod: 'balanced',
    zones: { wash: { open: true }, scrap: { open: false, unlockCost: 2400 } },
    vehicles: { wash: { sedan: 1, taxi: 0.9, hatch: 0.6, suv: 0.3, van: 0.15 }, scrap: { scrap: 1 } },
    palette: { sky: '#d9c7a7', wall: '#efe6d8', wallDark: '#7a6a55', accent: '#c92a2a', neon: '#ffa8a8', sign: 'KIZILAY OTO YIKAMA' },
    shop: { sign: 'classic', awning: 'red', primary: 'navy', accent: 'gold', emblem: 'wash' }, map: { x: 0.514, y: 0.411 } }),
  ostim: cityDistrict('ikitelli', { id: 'ostim', city: 'ankara', name: 'OSTİM Sanayi', icon: '🔧', side: 'Sanayi', region: 'Sanayi',
    tagline: 'Organize sanayi: kamyon, panelvan, ağır hasar. Hurda alanı açık başlar.',
    unlockCost: 9000, rewardMult: 2.1, costMult: 2.2, gameplayMod: 'scrap_showcase',
    vehicles: { wash: { pickup: 1, van: 0.8, truck: 0.5, minibus: 0.5, sedan: 0.3 }, scrap: { scrap: 1 } },
    palette: { sign: 'OSTİM HURDA & YENİLEME' }, map: { x: 0.1045, y: 0.152 } }),
  cankaya: cityDistrict('sisli', { id: 'cankaya', city: 'ankara', name: 'Çankaya', icon: '🏛️', side: 'Merkez', region: 'Elçilikler',
    tagline: 'Elçilik plakaları, makam araçları: VIP yoğun, sabır kısa, lüks bol.',
    unlockCost: 16000, rewardMult: 2.6, costMult: 2.7, gameplayMod: 'rush_vip',
    zones: { wash: { open: true }, scrap: { open: false, unlockCost: 5200 } },
    vehicles: { wash: { lux: 0.6, luxsuv: 0.5, suv: 0.8, sedan: 0.5, limo: 0.15 }, scrap: { scrap: 1 } },
    palette: { sign: 'ÇANKAYA MAKAM DETAY' }, shop: { primary: 'charcoal', accent: 'gold', emblem: 'polish' }, map: { x: 0.891, y: 0.785 } }),
  bahcelievler: cityDistrict('uskudar', { id: 'bahcelievler', city: 'ankara', name: 'Bahçelievler', icon: '🏘️', side: 'Merkez', region: 'Mahalle',
    tagline: 'Öğrenci evleri ve aile apartmanları: sakin tempo, sadık müşteri.',
    unlockCost: 24000, rewardMult: 2.9, costMult: 2.9, gameplayMod: 'steady_streak',
    zones: { wash: { open: true }, scrap: { open: false, unlockCost: 6000 } },
    palette: { sign: '7. CADDE OTO BAKIM' }, map: { x: 0.219, y: 0.672 } }),
  // İzmir (harita: oyuncunun verdiği illüstrasyon · pin konumları görseldeki pinlerle aynı)
  alsancak: cityDistrict('karakoy', { id: 'alsancak', city: 'izmir', name: 'Alsancak', icon: '⚓', side: 'Körfez', region: 'Kordon',
    tagline: 'Kordon boyunda samimi bir atölye: standart tempo, Ege esintisi. İzmir\'e hoş geldin.',
    unlockCost: 0, rewardMult: 2.8, costMult: 2.6, gameplayMod: 'balanced',
    zones: { wash: { open: true }, scrap: { open: false, unlockCost: 4800 } },
    vehicles: { wash: { sedan: 1, taxi: 0.8, suv: 0.5, van: 0.3, hatch: 0.5 }, scrap: { scrap: 1 } },
    palette: { sky: '#8fd3f4', accent: '#1971c2', neon: '#a5d8ff', sign: 'KORDON OTO KUAFÖR' }, shop: { awning: 'navy', emblem: 'anchor' }, map: { x: 0.637, y: 0.437 } }),
  konak: cityDistrict('besiktas', { id: 'konak', city: 'izmir', name: 'Konak', icon: '🕰️', side: 'Körfez', region: 'Saat Kulesi & Kemeraltı',
    tagline: 'Çarşı ve iskele kalabalığı: sık Yoğun Saat, cömert bahşiş.',
    unlockCost: 16000, rewardMult: 3.1, costMult: 3.0, gameplayMod: 'combo_tip',
    zones: { wash: { open: true }, scrap: { open: false, unlockCost: 5500 } },
    palette: { sign: 'KEMERALTI OTO SPA' }, map: { x: 0.421, y: 0.733 } }),
  karsiyaka: cityDistrict('uskudar', { id: 'karsiyaka', city: 'izmir', name: 'Karşıyaka', icon: '⛴️', side: 'Körfez', region: 'İskele & Çarşı',
    tagline: 'Vapur iskelesi ve sadık mahalleli: yumuşak tempo, seri bonusu korunur.',
    unlockCost: 24000, rewardMult: 3.4, costMult: 3.3, gameplayMod: 'steady_streak',
    zones: { wash: { open: true }, scrap: { open: false, unlockCost: 6500 } },
    palette: { sign: 'KARŞIYAKA İSKELE YIKAMA' }, map: { x: 0.561, y: 0.173 } }),
  bornova: cityDistrict('ikitelli', { id: 'bornova', city: 'izmir', name: 'Bornova', icon: '🏭', side: 'Körfez', region: 'Sanayi',
    tagline: 'Fabrikalar ve sanayi sitesi: pikap, kamyonet, nadir kasa. Hurda alanı açık başlar.',
    unlockCost: 30000, rewardMult: 3.7, costMult: 3.6, gameplayMod: 'scrap_showcase',
    vehicles: { wash: { pickup: 0.9, van: 0.8, truck: 0.5, sedan: 0.4, minibus: 0.4 }, scrap: { scrap: 1 } },
    palette: { sign: 'BORNOVA HURDA & YENİLEME' }, map: { x: 0.902, y: 0.321 } }),
  buca: cityDistrict('kadikoy', { id: 'buca', city: 'izmir', name: 'Buca', icon: '🔧', side: 'Körfez', region: 'Usta Sitesi',
    tagline: 'Usta sitesi: modifiye ve özel talep bol, kademe başına ödül yüksek.',
    unlockCost: 38000, rewardMult: 4.0, costMult: 3.9, gameplayMod: 'high_tier',
    zones: { wash: { open: true }, scrap: { open: false, unlockCost: 7500 } },
    palette: { sign: 'BUCA USTA DETAY' }, shop: { emblem: 'gear' }, map: { x: 0.766, y: 0.79 } }),
  cesme: cityDistrict('sisli', { id: 'cesme', city: 'izmir', name: 'Çeşme', icon: '🏖️', side: 'Yarımada', region: 'Marina',
    tagline: 'Yazlıkçılar ve süper arabalar: lüks, üstü açık, tuzlu kum. En yüksek ödül.',
    unlockCost: 52000, rewardMult: 4.6, costMult: 4.4, gameplayMod: 'rush_vip',
    zones: { wash: { open: true }, scrap: { open: false, unlockCost: 9000 } },
    vehicles: { wash: { supercar: 0.5, lux: 0.7, luxsuv: 0.6, coupe: 0.6, suv: 0.4 }, scrap: { scrap: 1 } },
    customers: { standard: 1, muddy: 1.2, vip: 3, special: 1.2 },
    palette: { sky: '#74c0fc', accent: '#1c7ed6', neon: '#99e9f2', sign: 'ÇEŞME MARİNA DETAY' }, shop: { awning: 'navy', accent: 'white', primary: 'teal' }, map: { x: 0.094, y: 0.678 } }),
});

export const CITIES = {
  istanbul: { id: 'istanbul', name: 'İstanbul', icon: '🌉', start: 'karakoy', districts: ['karakoy', 'sisli', 'ikitelli', 'besiktas', 'uskudar', 'kadikoy'],
    art: 'assets/istanbul-map.jpg', sides: ['Avrupa', 'Anadolu'], startCash: 0,
    franchise: { minDistricts: 4, minRep: 5, minEarned: 150000 } },
  ankara: { id: 'ankara', name: 'Ankara', icon: '🏛️', start: 'kizilay', districts: ['kizilay', 'ostim', 'cankaya', 'bahcelievler'],
    art: 'assets/ankara-map.jpg', aspect: 1540 / 990, pinScale: 1.2, sides: ['Merkez', 'Sanayi'], startCash: 6000,
    franchise: { minDistricts: 3, minRep: 6, minEarned: 450000 } },
  izmir: { id: 'izmir', name: 'İzmir', icon: '⚓', start: 'alsancak', districts: ['alsancak', 'konak', 'karsiyaka', 'bornova', 'buca', 'cesme'],
    art: 'assets/izmir-map.jpg', aspect: 2170 / 950, pinScale: 1.0, sides: ['Körfez', 'Yarımada'], startCash: 12000,
    franchise: { minDistricts: 4, minRep: 7, minEarned: 1200000 } },
};
export const CITY_ORDER = ['istanbul', 'ankara', 'izmir'];

export const START_DISTRICT = 'karakoy';
// Harita/kart sırası: açma bedeline göre (Avrupa → Anadolu karışık, ilerleme sırası)
export const DISTRICT_ORDER = ['karakoy', 'sisli', 'ikitelli', 'besiktas', 'uskudar', 'kadikoy'];
export const SIDES = ['Avrupa', 'Anadolu'];

/** Semtin çözülmüş mod parametreleri (MOD_DEFAULTS + mod). */
export function resolveMod(districtId) {
  const m = GAMEPLAY_MODS[DISTRICTS[districtId]?.gameplayMod] || GAMEPLAY_MODS.balanced;
  return { ...MOD_DEFAULTS, ...m, spawnMult: { ...MOD_DEFAULTS.spawnMult, ...(m.spawnMult || {}) } };
}

// ─────────────────────────────────────────────────────────────
// DÜKKAN DÜZENİ SEÇENEKLERİ (v0.3 adım 2)
// districts.store.<semt>.shop = { v, name, sign, emblem, primary, accent, pattern, wall, floor, light, awning }
// name: serbest metin (BRAND_NAME_MAX karakter; boşsa semt tabelası palette.sign kullanılır)
// Her alan aşağıdaki anahtarlardan biri olmalı; DistrictManager.normalizeShop geçersiz/eksik alanı
// semt varsayılanıyla doldurur (eski/bozuk kayıt dükkanı asla kırmaz).
// ─────────────────────────────────────────────────────────────
export const SHOP_VERSION = 2; // v2: marka alanları (name, emblem, primary, accent, pattern)
export const SHOP_OPTIONS = {
  sign: {
    label: 'Tabela',
    wood:    { name: 'Ahşap',   plate: '#7a4a24', edge: '#4e2e14', text: '#fff1d6', glow: null },
    classic: { name: 'Klasik',  plate: '#f8f9fa', edge: '#c92a2a', text: '#c92a2a', glow: null },
    metal:   { name: 'Sac',     plate: '#868e96', edge: '#495057', text: '#212529', glow: null, rivets: true },
    neon:    { name: 'Neon',    plate: '#15171c', edge: '#2b2f36', text: null,      glow: true }, // metin rengi = ışık/semt neonu
    // v1.0 kozmetik (premium: hangi tema paketi açar)
    gold:    { name: 'Altın varak', plate: '#141414', edge: '#d4af37', text: '#f5d68a', glow: null, premium: 'showroom' },
    chrome:  { name: 'Krom',    plate: '#dee2e6', edge: '#868e96', text: '#212529', glow: null, rivets: true, premium: 'chrome' },
    retro:   { name: 'Retro 80', plate: '#2b1055', edge: '#ff6ec7', text: '#ffe066', glow: null, premium: 'retro' },
    tokyo:   { name: 'Neon Tokyo', plate: '#0b0b16', edge: '#ff2e88', text: null, glow: true, premium: 'tokyo' },
  },
  wall: {
    label: 'Duvar',
    brick:      { name: 'Tuğla' },
    glass:      { name: 'Cam panel' },
    corrugated: { name: 'Oluklu sac' },
    tiles:      { name: 'Çini' },
  },
  floor: {
    label: 'Zemin',
    tile:     { name: 'Fayans' },
    epoxy:    { name: 'Epoksi' },
    concrete: { name: 'Beton' },
    checker:  { name: 'Dama' },
  },
  light: {
    label: 'Işık',
    warm: { name: 'Sıcak', color: '#ffd8a8', glow: 'rgba(255,200,120,' },
    cool: { name: 'Soğuk', color: '#d0ebff', glow: 'rgba(170,215,255,' },
    neon: { name: 'Neon',  color: '#e599f7', glow: 'rgba(230,140,255,' },
    gold:   { name: 'Altın',      color: '#ffe8a3', glow: 'rgba(255,215,130,', premium: 'showroom' },
    sunset: { name: 'Gün batımı', color: '#ffb3c1', glow: 'rgba(255,150,170,', premium: 'retro' },
    cyber:  { name: 'Siber',      color: '#66d9e8', glow: 'rgba(80,220,255,', premium: 'tokyo' },
  },
  awning: {
    label: 'Tente',
    red:    { name: 'Kırmızı', a: '#e03131', b: '#fff5f5' },
    navy:   { name: 'Lacivert', a: '#1c3d5a', b: '#e7f5ff' },
    orange: { name: 'Turuncu', a: '#f76707', b: '#fff4e6' },
    purple: { name: 'Mor',     a: '#862e9c', b: '#f8f0fc' },
    green:  { name: 'Yeşil',   a: '#2b8a3e', b: '#ebfbee' },
    black:  { name: 'Siyah-altın', a: '#111418', b: '#d4af37', premium: 'showroom' },
    pink:   { name: 'Pembe',   a: '#d6336c', b: '#fff0f6', premium: 'retro' },
    steel:  { name: 'Çelik',   a: '#868e96', b: '#f8f9fa', premium: 'chrome' },
  },
  // ── v0.4 marka ───────────────────────────────────────────
  emblem: {
    label: 'Amblem',
    wash:   { name: 'Yıkama', icon: '💧' },
    wrench: { name: 'Anahtar', icon: '🔧' },
    polish: { name: 'Cila',    icon: '✨' },
    anchor: { name: 'Çapa',    icon: '⚓' },
    flame:  { name: 'Alev',    icon: '🔥' },
    gear:   { name: 'Dişli',   icon: '⚙️' },
  },
  primary: {
    label: 'Ana renk',
    navy:     { name: 'Lacivert', hex: '#1c3d5a' },
    ice:      { name: 'Buz mavisi', hex: '#2f5f86', premium: 'kis' },
    blossom:  { name: 'Çiçek pembesi', hex: '#8f2d56', premium: 'bahar' },
    lagoon:   { name: 'Lagün', hex: '#0b7285', premium: 'yaz' },
    rust:     { name: 'Pas kızılı', hex: '#8a3b12', premium: 'sonbahar' },
    red:      { name: 'Kırmızı',  hex: '#a61e1e' },
    green:    { name: 'Yeşil',    hex: '#1f6b3a' },
    teal:     { name: 'Petrol',   hex: '#0b6e75' },
    plum:     { name: 'Mor',      hex: '#5c2a6e' },
    charcoal: { name: 'Antrasit', hex: '#2b2f36' },
    mustard:  { name: 'Hardal',   hex: '#9a6b0b' },
    black:    { name: 'Gece siyahı', hex: '#0f1115', premium: 'showroom' },
    magenta:  { name: 'Fuşya',    hex: '#7b1f5c', premium: 'retro' },
    steel:    { name: 'Çelik',    hex: '#3d4a57', premium: 'chrome' },
    midnight: { name: 'Gece mavisi', hex: '#141a3a', premium: 'tokyo' },
  },
  accent: {
    label: 'Vurgu rengi',
    gold:   { name: 'Altın',   hex: '#f5c85a' },
    white:  { name: 'Beyaz',   hex: '#f8f9fa' },
    frost:  { name: 'Kırağı',  hex: '#c5e6ff', premium: 'kis' },
    mint:   { name: 'Nane',    hex: '#96f2d7', premium: 'bahar' },
    sand:   { name: 'Kum',     hex: '#ffe8a1', premium: 'yaz' },
    amber:  { name: 'Kehribar', hex: '#ffa94d', premium: 'sonbahar' },
    cyan:   { name: 'Camgöbeği', hex: '#66d9e8' },
    orange: { name: 'Turuncu', hex: '#ff922b' },
    pink:   { name: 'Pembe',   hex: '#f783ac' },
    lime:   { name: 'Fıstık',  hex: '#a9e34b' },
    rosegold: { name: 'Roze altın', hex: '#e8b4a0', premium: 'showroom' },
    chrome:   { name: 'Krom',    hex: '#dee2e6', premium: 'chrome' },
    hotpink:  { name: 'Neon pembe', hex: '#ff2e88', premium: 'tokyo' },
    sunny:    { name: 'Retro sarı', hex: '#ffe066', premium: 'retro' },
  },
  pattern: {
    label: 'Desen',
    plain:      { name: 'Düz' },
    stripes:    { name: 'Çizgili' },
    diamond:    { name: 'Baklava' },
    industrial: { name: 'Sanayi' },
    carbon:     { name: 'Karbon', premium: 'chrome' },
    chevron:    { name: 'Zikzak', premium: 'retro' },
    grid:       { name: 'Izgara', premium: 'tokyo' },
  },
};

export const BRAND_NAME_MAX = 22;

// "Öner" düğmesi için semte özgü isim bankası (ön ek × son ek).
export const NAME_BANK = {
  karakoy:  { pre: ['Liman', 'Galata', 'Rıhtım', 'Martı', 'Kıyı', 'Karaköy'], suf: ['Oto Yıkama', 'Oto Kuaför', 'Parlatma', 'Garaj'] },
  sisli:    { pre: ['Plaza', 'Elit', 'Kule', 'Metro', 'Mecidiyeköy', 'Şişli'], suf: ['Premium Detay', 'Oto Spa', 'Detailing', 'Oto Kuaför'] },
  ikitelli: { pre: ['Sanayi', 'Demir', 'Usta', 'Çelik', 'İkitelli', 'Pas'], suf: ['Hurda & Yenileme', 'Atölye', 'Garaj', 'Oto Tamir'] },
  besiktas: { pre: ['Boğaz', 'Köprü', 'Ortaköy', 'Sahil', 'Yalı', 'Beşiktaş'], suf: ['Oto Kuaför', 'Oto Spa', 'Parlatma', 'Detay'] },
  uskudar:  { pre: ['Kuzguncuk', 'Çınar', 'Salacak', 'Kız Kulesi', 'Mahalle', 'Üsküdar'], suf: ['Oto Yıkama', 'Garaj', 'Oto Bakım', 'Yıkamacı'] },
  kizilay:  { pre: ['Başkent', 'Kızılay', 'Meclis', 'Atakule', 'Güvenpark', 'Bulvar'], suf: ['Oto Yıkama', 'Oto Kuaför', 'Garaj', 'Parlatma'] },
  ostim:    { pre: ['OSTİM', 'Sanayi', 'Demirci', 'Çelik', 'Usta', 'Torna'], suf: ['Hurda & Yenileme', 'Atölye', 'Oto Tamir', 'Garaj'] },
  cankaya:  { pre: ['Çankaya', 'Makam', 'Elçi', 'Tunalı', 'Kavaklıdere', 'Köşk'], suf: ['Premium Detay', 'Oto Spa', 'Detailing', 'Oto Kuaför'] },
  bahcelievler: { pre: ['7. Cadde', 'Bahçe', 'Emek', 'Mahalle', 'Çınar', 'Ihlamur'], suf: ['Oto Bakım', 'Oto Yıkama', 'Garaj', 'Yıkamacı'] },
  alsancak: { pre: ['Kordon', 'Alsancak', 'Gün Batımı', 'Pasaport', 'Liman', 'Körfez'], suf: ['Oto Kuaför', 'Oto Spa', 'Parlatma', 'Detay'] },
  konak:    { pre: ['Konak', 'Kemeraltı', 'Saat Kulesi', 'Kadifekale', 'İskele', 'Çarşı'], suf: ['Oto Spa', 'Oto Kuaför', 'Parlatma', 'Detay'] },
  buca:     { pre: ['Buca', 'Usta Sitesi', 'Şirinyer', 'Tınaztepe', 'Kaynaklar', 'Ege'], suf: ['Detay Stüdyo', 'Modifiye', 'Oto Tamir', 'Garaj'] },
  bornova:  { pre: ['Bornova', 'Ege', 'Kampüs', 'Sanayi', 'Usta', 'Zeytin'], suf: ['Yenileme Atölyesi', 'Garaj', 'Oto Tamir', 'Atölye'] },
  karsiyaka:{ pre: ['Karşıyaka', 'Çarşı', 'İskele', 'Bostanlı', 'Kaf Kaf', 'Sahil'], suf: ['Oto Spa', 'Detay Stüdyo', 'Oto Kuaför', 'Garaj'] },
  cesme:    { pre: ['Çeşme', 'Marina', 'Ilıca', 'Alaçatı', 'Rüzgar', 'Mavi'], suf: ['Detay', 'Oto Spa', 'Premium Bakım', 'Parlatma'] },
  kadikoy:  { pre: ['Moda', 'Bahariye', 'Çarşı', 'Yeldeğirmeni', 'Rıhtım', 'Kadıköy'], suf: ['Oto Spa', 'Detay Stüdyo', 'Oto Kuaför', 'Garaj'] },
};
// Seçenekli alanlar (normalizeShop doğrular). name serbest metindir, ayrı temizlenir.
export const SHOP_FIELDS = ['sign', 'emblem', 'primary', 'accent', 'pattern', 'wall', 'floor', 'light', 'awning'];
