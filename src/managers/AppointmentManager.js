import { VEHICLES } from '../config/vehicles.js';
import { rollOrder, orderIcons } from '../config/services.js';
import { Vehicle } from '../entities/Vehicle.js';
import { pickWeighted, mulberry32 } from '../utils/math.js';

// Randevular (v0.9): müşteriler telefona yazar ("Bugün yer var mı?"). Mesajlar'dan "Gel, bekliyorum" dersen
// birkaç saniye içinde gelir — sabırlı, ödülü +%30. "Bugün olmaz" ya da 60 sn cevapsız kalırsa başka yere gider.
// Müdavimler uygulamasından tanıdık müşteriyi "Çağır" da buradan geçer.
const NAMES = ['Mert', 'Zeynep', 'Burak', 'Elif', 'Can', 'Selin', 'Emre', 'Derya', 'Kaan', 'Ayşe', 'Oğuz', 'Merve', 'Tolga', 'Ece', 'Serkan', 'Gizem', 'Hakan', 'Nil'];
const AVATARS = ['🧑', '👩', '👨', '🧔', '👱‍♀️', '👩‍🦱', '🧑‍💼', '👨‍🔧'];
const ASKS = [
  (c) => `Selam usta, ${c} için bugün yer var mı?`,
  (c) => `Merhaba, ${c} çok kirli 😅 Şimdi gelsem bakabilir misiniz?`,
  (c) => `Akşam düğüne gideceğim, ${c} parlasın istiyorum. Müsait misiniz?`,
  (c) => `Usta abi, ${c} için randevu alabilir miyim?`,
  (c) => `Köpükgram'da sizi gördüm 🔥 ${c} için gelmek istiyorum.`,
  (c) => `Yarın satışa çıkarıyorum, ${c} için hızlı bir iş lazım. Uygun musunuz?`,
];
const WISH = { repair: 'bir de ufak tamir lazım', mod: 'bir de modifiye düşünüyorum' };
const RULES = { firstAfterSec: 50, gap: [70, 130], expireSec: 60, arriveSec: [4, 10], rewardBonus: 0.3, patienceMult: 1.5, maxOpen: 2 };
let AID = 1;

export class AppointmentManager {
  constructor(game) {
    this.g = game;
    this.open = [];          // cevap bekleyen talepler
    this.incoming = [];      // kabul edilip yolda olanlar { req, eta }
    this.timer = RULES.firstAfterSec;
  }

  get rules() { return RULES; }

  update(dt) {
    const g = this.g;
    for (const r of this.open) if (g.playTime > r.expiresAt && r.state === 'open') this.expire(r);
    this.open = this.open.filter((r) => r.state === 'open');
    for (const x of this.incoming) x.eta -= dt;
    for (const x of this.incoming.filter((x) => x.eta <= 0)) this.arrive(x.req);
    this.incoming = this.incoming.filter((x) => x.eta > 0);
    if (g.tutorial.active || !g.days.acceptsCustomers || g.playTime < RULES.firstAfterSec) return;
    this.timer -= dt;
    if (this.timer <= 0) { this.timer = RULES.gap[0] + Math.random() * (RULES.gap[1] - RULES.gap[0]); if (this.open.length < RULES.maxOpen) this.request(); }
  }

  request() {
    const g = this.g, sp = g.spawner, rng = mulberry32((Math.random() * 2 ** 31) | 0);
    const clsId = pickWeighted(sp.classWeights('wash'));
    const cls = VEHICLES[clsId];
    const order = rollOrder({ playTime: g.playTime + 200, district: { services: g.ambient.services({ ...g.districts.active.services, repair: 0.45, mod: 0.4 }) },
      premiumOk: g.upgrades.has('modPack'), classId: clsId, zone: 'wash' }, rng);
    const name = NAMES[Math.floor(Math.random() * NAMES.length)], avatar = AVATARS[Math.floor(Math.random() * AVATARS.length)];
    const car = cls.name.toLocaleLowerCase('tr');
    let text = ASKS[Math.floor(Math.random() * ASKS.length)](car);
    if (order.repairs.length) text += ` (${WISH.repair})`; else if (order.mods.length) text += ` (${WISH.mod})`;
    const req = { id: AID++, name, avatar, clsId, order, state: 'open', expiresAt: g.playTime + RULES.expireSec, icons: orderIcons(order) };
    this.open.push(req);
    g.inbox.push(name, avatar, text, 'appt', { type: 'appt', id: req.id });
    g.bus.emit('appt:request', { req });
  }

  find(id) { return this.open.find((r) => r.id === id) || null; }

  /** "Gel, bekliyorum" */
  accept(id) {
    const r = this.find(id); if (!r) return false;
    r.state = 'accepted';
    this.open = this.open.filter((x) => x !== r);
    this.incoming.push({ req: r, eta: RULES.arriveSec[0] + Math.random() * (RULES.arriveSec[1] - RULES.arriveSec[0]) });
    this.g.inbox.resolve(id, 'Gel, bekliyorum 👍');
    this.g.inbox.push(r.name, r.avatar, ['Süper, hemen yoldayım! 🚗', 'Tamamdır, 5 dakikaya oradayım.', 'Harikasınız, geliyorum!'][Math.floor(Math.random() * 3)], 'appt');
    return true;
  }
  /** "Bugün olmaz" */
  decline(id) {
    const r = this.find(id); if (!r) return false;
    r.state = 'declined';
    this.open = this.open.filter((x) => x !== r);
    this.g.inbox.resolve(id, 'Bugün dolu, kusura bakma 🙏');
    return true;
  }
  expire(r) {
    r.state = 'expired';
    this.g.inbox.resolve(r.id, null);
    this.g.inbox.push(r.name, r.avatar, 'Cevap gelmedi, başka yere gidiyorum…', 'appt');
  }

  arrive(r) {
    const g = this.g;
    if (!g.days.acceptsCustomers || !g.stations.zoneUnlocked('wash')) return;
    const v = new Vehicle(g, r.clsId, 'standard', 'standard', { order: r.order, appointment: { name: r.name, avatar: r.avatar } });
    v.maxPatience *= RULES.patienceMult; v.patience = v.maxPatience;
    g.spawner.enqueue(v);
    g.bus.emit('appt:arrived', { req: r });
  }

  /** Müdavimler uygulamasından tanıdık müşteriyi çağır (seri sırasındaki ziyaret hemen gelir) */
  callRegular(id) {
    const g = this.g, R = g.regulars, d = R.def(id), s = R.st(id);
    if (!d || s.done || R.present(id) || !d.districts.includes(g.districts.activeId) || !g.days.acceptsCustomers) return false;
    if (!g.stations.zoneUnlocked(d.steps[s.step].zone)) return false;
    g.inbox.push('Sen', '📱', `${d.name}, müsaitiz, gel bekliyoruz!`, 'regular');
    R.spawn(id);
    return true;
  }

  reset() { this.open = []; this.incoming = []; }
}
