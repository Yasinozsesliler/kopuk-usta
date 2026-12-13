// v1.2 USTA KARTI 🎫 — 30 günlük sezon kartı (gerçek takvim). Tek ücretli seçenek: ₺149,99 (sezona özel ürün).
// Kart Puanı (KP): araç teslimi, günlük hedef, sözleşme, proje, hurda turu, hikâye bölümü ve KART GÖREVLERİ (günde 3, haftada 5).
// 30 seviye × 100 KP. Bedava yol herkese; Usta yolu kartı alana. Seviye 🔑 ile atlanabilir.
// Ödüller çoğunlukla kozmetik/konfor: oyunu satın alınamaz (kazanmak için ödeme yok).
// v1.2d Sezonlar takvime göre döner: EPOCH'tan itibaren her 30 gün yeni sezon (no: 1, 2, 3…; içerik 4'lü döngü).
// Tek mağaza ürünü: 'usta_kart' (TÜKETİLEBİLİR) → o anki sezonun kartını açar. Sezon bitince kart da biter.
export const PASS_EPOCH = new Date(2026, 11, 1).getTime();   // 1 Aralık 2026 (yerel)
export const PASS_PRODUCT = 'usta_kart';
export const SEASONS = [
  { key: 'kis',      name: 'Kış Bakımı',       icon: '❄️', theme: 'kis',      project: 'kisEfsane',   title: 'Kış Efsanesi',
    desc: 'Antifriz, kış lastiği ve tuzlu yol: kar yağmadan dükkanını hazırla!' },
  { key: 'bahar',    name: 'Bahar Temizliği',  icon: '🌸', theme: 'bahar',    project: 'baharEfsane', title: 'Bahar Efsanesi',
    desc: 'Polen, yağmur, çamur: bahar geldi, herkes arabasını parlatmak istiyor!' },
  { key: 'yaz',      name: 'Ege Yazı',         icon: '☀️', theme: 'yaz',      project: 'yazEfsane',   title: 'Yaz Efsanesi',
    desc: 'Tuzlu deniz, kumlu jant, yazlık yolculuklar: sezonun en yoğun ayı!' },
  { key: 'sonbahar', name: 'Sonbahar Rallisi', icon: '🍂', theme: 'sonbahar', project: 'ralliEfsane', title: 'Ralli Efsanesi',
    desc: 'Yaprak, çamur ve ralli tozu: sonbaharın çamur krallığına hoş geldin!' },
];
export function seasonAt(t = Date.now()) {
  const no = Math.max(1, Math.floor((t - PASS_EPOCH) / (30 * 864e5)) + 1);
  const cfg = SEASONS[(no - 1) % SEASONS.length];
  return { ...cfg, no, id: `s${no}`, start: PASS_EPOCH + (no - 1) * 30 * 864e5, days: 30, product: PASS_PRODUCT, price: '₺149,99' };
}
/** Geriye uyum: o anki sezon */
export const SEASON = seasonAt();

export const PASS_RULES = { tiers: 30, xpPerTier: 100, skipKeys: 5 };

// KP kaynakları (serbest oyun)
export const PASS_XP = { serve: 2, perfect: 1, goal: 15, contract: 25, project: 40, yard: 10, deal: 15, chapter: 80 };

// Ödül tipleri: cash (semt ödül çarpanıyla) · keys · up (ustalık puanı) · refill (depo) · slot (vitrin yeri)
//               theme (kozmetik tema) · project (sezona özel proje aracı) · title (profil unvanı)
const F = (t) => ({
  1: { cash: 400 }, 2: { keys: 1 }, 3: { cash: 700 }, 4: { refill: true }, 5: { keys: 2 }, 6: { cash: 1000 }, 7: { up: 1 }, 8: { cash: 1300 },
  9: { keys: 2 }, 10: { cash: 1800 }, 11: { refill: true }, 12: { keys: 2 }, 13: { cash: 2200 }, 14: { up: 1 }, 15: { keys: 3 },
  16: { cash: 2800 }, 17: { refill: true }, 18: { keys: 3 }, 19: { cash: 3400 }, 20: { up: 2 }, 21: { keys: 3 }, 22: { cash: 4200 },
  23: { refill: true }, 24: { keys: 4 }, 25: { cash: 5200 }, 26: { up: 2 }, 27: { keys: 4 }, 28: { cash: 6500 }, 29: { keys: 5 }, 30: { keys: 8, title: 'Sezon Ustası' },
}[t]);
const P = (t, S) => ({
  1: { theme: S.theme }, 2: { keys: 3 }, 3: { cash: 1500 }, 4: { keys: 3 }, 5: { up: 2 }, 6: { cash: 2500 }, 7: { keys: 4 }, 8: { refill: true },
  9: { cash: 3500 }, 10: { slot: 1 }, 11: { keys: 4 }, 12: { cash: 4500 }, 13: { up: 2 }, 14: { keys: 5 }, 15: { cash: 6000 },
  16: { keys: 5 }, 17: { up: 3 }, 18: { cash: 7500 }, 19: { keys: 6 }, 20: { cash: 9000 }, 21: { up: 3 }, 22: { keys: 6 },
  23: { cash: 11000 }, 24: { keys: 7 }, 25: { cash: 13000 }, 26: { up: 4 }, 27: { keys: 8 }, 28: { cash: 16000 }, 29: { keys: 10 },
  30: { project: S.project, title: S.title },
}[t]);
export const tiersFor = (S) => Array.from({ length: PASS_RULES.tiers }, (_, i) => ({ tier: i + 1, free: F(i + 1), prem: P(i + 1, S) }));
export const PASS_TIERS = tiersFor(SEASON);

// Kart görevleri: { id, desc(n), n, xp, ev } — ev: sayaç anahtarı (PassManager.count)
export const DAILY_MISSIONS = [
  { id: 'd_serve',   ev: 'serve',   n: 15, xp: 30, desc: (n) => `${n} aracı teslim et` },
  { id: 'd_perfect', ev: 'perfect', n: 5,  xp: 30, desc: (n) => `${n} kusursuz iş çıkar` },
  { id: 'd_earn',    ev: 'earn',    n: 3000, xp: 30, desc: (n) => `₺${n.toLocaleString('tr-TR')} kazan`, scale: true },
  { id: 'd_share',   ev: 'share',   n: 2,  xp: 30, desc: (n) => `Köpükgram'da ${n} paylaşım yap` },
  { id: 'd_stars',   ev: 'stars5',  n: 4,  xp: 30, desc: (n) => `${n} kez 5 yıldız al` },
  { id: 'd_yard',    ev: 'yard',    n: 1,  xp: 30, desc: () => 'Hurda sahasında bir tur at' },
  { id: 'd_repair',  ev: 'mini',    n: 4,  xp: 30, desc: (n) => `${n} tamir mini oyunu bitir` },
  { id: 'd_goal',    ev: 'goal',    n: 2,  xp: 30, desc: (n) => `${n} günlük hedef tamamla` },
];
export const WEEKLY_MISSIONS = [
  { id: 'w_serve',   ev: 'serve',    n: 120, xp: 80, desc: (n) => `${n} aracı teslim et` },
  { id: 'w_deal',    ev: 'deal',     n: 2,   xp: 80, desc: (n) => `Pazarlıkla ${n} kasa al` },
  { id: 'w_project', ev: 'project',  n: 1,   xp: 80, desc: () => 'Bir proje aracını bitir' },
  { id: 'w_contract',ev: 'contract', n: 3,   xp: 80, desc: (n) => `${n} günün sözleşmesini tamamla` },
  { id: 'w_vip',     ev: 'vip',      n: 15,  xp: 80, desc: (n) => `${n} VIP müşteriyi memnun et` },
  { id: 'w_inspect', ev: 'inspect',  n: 3,   xp: 80, desc: (n) => `${n} ilanda ekspertiz yaptır` },
  { id: 'w_earn',    ev: 'earn',     n: 40000, xp: 80, desc: (n) => `₺${n.toLocaleString('tr-TR')} kazan`, scale: true },
];
