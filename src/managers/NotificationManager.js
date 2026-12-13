import { pickNotificationProvider } from '../services/NotificationProviders.js';
import { fmtMoney } from '../utils/math.js';

// v1.1 Geri çağırma bildirimleri (yerel, sunucusuz).
// Oyun arka plana geçince / kapanınca: eski plan iptal → güncel durumdan YENİ plan kurulur. Açılışta hepsi iptal.
// Kurallar: en çok 4 bildirim · aralarında en az 4 saat · gece sessiz (22:00–09:30 arası 10:00'a kayar)
// İzin: önce oyun içi yumuşak soru (2. gün raporundan sonra, bir kez), kabul ederse sistem izni istenir.
const MAX = 4, GAP_H = 4;
export class NotificationManager {
  constructor(game, provider = pickNotificationProvider()) {
    this.g = game; this.p = provider;
    this.asked = false; this.granted = false;
  }

  get enabled() { return this.granted && this.g.settings.notifications !== false; }

  /** Gün sonu raporundan sonra (2. günden itibaren) bir kez sorulur */
  maybeAsk() {
    if (this.asked || this.g.days.day < 1 || !this.p.available()) return;
    this.asked = true;
    this.g.ui.showModal(`
      <div class="vt-head"><span class="vt-ico">🔔</span><div><small>BİLDİRİMLER</small><b>Dükkandan haber alalım mı?</b></div></div>
      <ul class="nt-list"><li><span>💰 Kasa dolunca: işçilerin kazancı seni bekliyor</span></li>
        <li><span>🏚️ Yeni hurda turu ve ilanlar</span></li><li><span>☕ Müdavimin dükkanın önünde</span></li></ul>
      <p class="vt-note">Gece rahatsız etmeyiz, günde en çok birkaç tane. Ayarlar'dan kapatabilirsin.</p>`,
      [{ label: 'Şimdi değil', fn: () => this.g.save() },
       { label: 'Aç', cls: 'primary', fn: () => this.enable() }], 'vt');
  }
  async enable() {
    this.granted = await this.p.requestPermission();
    this.g.settings.notifications = this.granted;
    this.g.save();
    if (this.granted) this.g.ui.toast('🔔 Bildirimler açık');
  }

  /** Planı kur (arka plana geçerken çağrılır) */
  async plan(now = Date.now()) {
    try { await this.p.cancelAll(); } catch { /* yoksay */ }
    if (!this.enabled) return [];
    const g = this.g, list = [], H = 3600e3;
    const push = (afterH, title, body) => list.push({ title, body, at: now + afterH * H });
    // 1) Kasa doldu: çevrimdışı kazanç tavanına ulaşınca
    if (g.workers.count > 0) {
      const capH = Math.max(1, (g.workers.offlineCapSec?.() ?? 4 * 3600) / 3600);
      const amt = g.workers.offlineEarnings(capH * 3600);
      if (amt > 0) push(capH, '💰 Kasa doldu!', `İşçilerin ${fmtMoney(amt)} kazandı. Toplamaya gel, yoksa birikmez.`);
    }
    // 2) Hurda sahası / ilanlar
    if (g.yard.freeReady()) push(5, '🏚️ Hurda sahası seni bekliyor', 'Bugünün bedava turu hazır. Brandaların altında ahır bulgusu olabilir!');
    else push(20, '🤝 Yeni ilanlar düştü', 'Hurda Pazarı\'nda yeni kasalar var. Ekspertizi yap, pazarlığı kap!');
    // 3) Müdavim
    const reg = g.regulars.all?.().find(({ d, s }) => !s.done && d.districts.includes(g.districts.activeId));
    if (reg) push(9, `☕ ${reg.d.name} uğradı`, `"${g.districts.brandName() || 'Dükkan'} açık mı? Arabamı getirdim."`);
    // 4) Telif
    if (g.franchise.royaltyPerDay() > 0) push(14, '🏢 Franchise telifi yattı', `Devrettiğin şehirlerden ${fmtMoney(g.franchise.royaltyPerDay())} seni bekliyor.`);
    // 5) Geri çağırma
    push(26, '🧽 Müşteriler kapıda kuyruk oldu', 'Dükkanın kepengi bugün hiç açılmadı. Bir tur atalım mı?');
    push(74, '🔑 Altın Anahtar hediyen hazır', 'Uzun zamandır yoksun; yeni günün ilk ödüllü anahtarı seni bekliyor.');
    // sırala, aralık + sessiz saat uygula, en çok MAX
    list.sort((a, b) => a.at - b.at);
    const out = []; let last = -1e15;
    for (const n of list) {
      let at = Math.max(n.at, last + GAP_H * H);
      const d = new Date(at), h = d.getHours() + d.getMinutes() / 60;
      if (h >= 22 || h < 9.5) { if (h >= 22) d.setDate(d.getDate() + 1); d.setHours(10, 0, 0, 0); at = d.getTime(); }
      out.push({ id: 1000 + out.length, title: n.title, body: n.body, at: new Date(at) });
      last = at;
      if (out.length >= MAX) break;
    }
    try { await this.p.schedule(out); } catch { /* yoksay */ }
    return out;
  }
  async clear() { try { await this.p.cancelAll(); } catch { /* yoksay */ } }

  serialize() { return { asked: this.asked, granted: this.granted }; }
  apply(d = {}) { this.asked = !!d.asked; this.granted = !!d.granted; }
}
