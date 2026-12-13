import { VEHICLES, CUSTOMERS, RARITY } from '../config/vehicles.js';
import { BALANCE } from '../config/balance.js';
import { StateMachine } from '../core/StateMachine.js';
import { mulberry32 } from '../utils/math.js';
import { rollOrder, orderIcons } from '../config/services.js';

let NEXT_ID = 1;

// Araç yaşam döngüsü (durum makinesi):
//   arrive → queued → toBay → service → leave
//                 ↘ angry (sabır bitti / kuyruk dolu)
// v0.2: customer (Standart / Çamur Batkını / Aceleci VIP / Özel Talep) ve rarity (hurda: Standart / Klasik / Nadir).
// Konumlar bahçe ekranında pikseldir; hedef her karede yeniden hesaplanır
// (ekran döndürülse/yeniden boyutlansa da araçlar kayarak yerine gider).
export class Vehicle {
  /**
   * opts (v0.7): { cls, color, order, regular, project }
   *   cls     → sınıf tanımı geçersiz kılma (proje araçları: kendi kasası/ödülü)
   *   order   → hazır iş emri (müdavim serisi, proje) — rastgele sipariş üretilmez
   *   regular → { id, step } müdavim ziyareti · project → proje kimliği (sabırsız: beklemez)
   */
  constructor(game, classId, customerId = 'standard', rarityId = 'standard', opts = {}) {
    this.game = game;
    this.id = NEXT_ID++;
    this.classId = classId;
    this.cls = opts.cls || VEHICLES[classId];
    this.regular = opts.regular || null;
    this.project = opts.project || null;
    this.celebrity = opts.celebrity || null;
    this.appointment = opts.appointment || null;   // v0.9 randevulu müşteri { name, avatar }   // v0.9 ünlü müşteri { name, icon }
    this.zone = this.cls.zone;
    this.customer = CUSTOMERS[customerId];
    this.rarity = RARITY[rarityId];
    this.seed = (Math.random() * 2 ** 31) | 0;
    const rng = mulberry32(this.seed);
    const palette = this.rarity.colors || this.cls.colors;
    this.color = opts.color || palette[Math.floor(rng() * palette.length)];
    // Sabır = taban × müşteri tipi × Kasa Asistanı bonusu
    this.maxPatience = BALANCE.patienceSec * this.customer.patienceMult * game.workers.patienceMult()
      * game.districts.mod().patienceMult  // v0.4: semt modu (Şişli kısa, Üsküdar uzun)
      * game.ambient.patienceMult() * game.mastery.mult('patience') * game.life.mult('patience')   // v0.7
      * game.business.price().patience;                                                             // v1.0 fiyat
    this.patience = this.maxPatience;
    // v0.5 — Mekanik onarım & modifiye siparişi (semt ağırlıklı). Ayrı tohum: renk/kir dağılımı değişmesin.
    const orng = mulberry32(this.seed ^ 0x5eed);
    this.order = opts.order || rollOrder({
      playTime: game.playTime, district: { services: game.ambient.services(game.districts.active.services) }, premiumOk: game.upgrades.has('modPack'),
      classId, zone: this.zone,
    }, orng);
    this.orderIcons = orderIcons(this.order);
    // Servis işi uzun sürer → müşteri biraz daha sabırlı (iş başına +%12)
    const jobs = this.order.repairs.length + this.order.mods.length;
    if (jobs) { this.maxPatience *= 1 + 0.12 * jobs; this.patience = this.maxPatience; }
    if (this.regular) { this.maxPatience *= 1.6; this.patience = this.maxPatience; }
    if (this.celebrity) { this.maxPatience *= 1.8; this.patience = this.maxPatience; }
    if (this.project) { this.maxPatience = 1e9; this.patience = this.maxPatience; }   // proje aracı senin: beklemez
    this.station = null;
    this.removed = false;
    const L = game.renderer.zoneLayout(this.zone);
    this.pos = { x: -40, y: L.laneY };
    this.target = { ...this.pos };
    this.fsm = new StateMachine(this, VEHICLE_STATES, 'arrive');
  }

  /** Hedefe yumuşak yaklaş; vardıysa true. */
  moveTo(dt) {
    const dx = this.target.x - this.pos.x, dy = this.target.y - this.pos.y;
    const d = Math.hypot(dx, dy);
    if (d < 1.5) { this.pos.x = this.target.x; this.pos.y = this.target.y; return true; }
    const step = Math.min(d, 420 * dt * (0.35 + Math.min(1, d / 50)));
    this.pos.x += (dx / d) * step; this.pos.y += (dy / d) * step;
    return false;
  }

  update(dt) { this.fsm.update(dt); }
  sendToStation(st) { this.station = st; this.fsm.change('toBay'); }
  leave() { this.fsm.change('leave'); }
  get patienceRatio() { return this.patience / this.maxPatience; }
  /** Bahçede aracın üstünde gösterilecek rozet (👑, 🟤, ✨, 💎…). */
  get badge() { return this.appointment ? '📅' : this.celebrity ? '🌟' : this.project ? '🛠️' : this.regular ? '⭐' : this.rarity.badge || this.customer.icon || (this.order.mods.length ? '🏁' : this.order.repairs.length ? '🛠️' : ''); }
  get hasService() { return this.order.repairs.length + this.order.mods.length > 0; }
}

const VEHICLE_STATES = {
  arrive: {
    update(dt) {
      this.target = this.game.renderer.queueSlot(this.zone, this.game.spawner.queueIndex(this));
      if (this.moveTo(dt)) this.fsm.change('queued');
    },
  },
  queued: {
    update(dt) {
      this.target = this.game.renderer.queueSlot(this.zone, this.game.spawner.queueIndex(this));
      this.moveTo(dt);
      this.patience -= dt;
      if (this.patience <= 0) this.fsm.change('angry');
    },
  },
  toBay: {
    update(dt) {
      this.target = this.game.renderer.bayCenter(this.station.id);
      if (this.moveTo(dt)) { this.station.receive(this); this.fsm.change('service'); }
    },
  },
  service: {},
  leave: {
    enter() { this.target = this.game.renderer.exitPoint(this.zone); },
    update(dt) { if (this.moveTo(dt)) this.removed = true; },
  },
  angry: {
    // Kızgın müşteri: girişe kadar gelir, korna çalar, geri döner. Darboğazı GÖRÜNÜR kılar.
    enter() {
      this.game.spawner.removeFromQueue(this);
      this.angryT = 0;
      const L = this.game.renderer.zoneLayout(this.zone);
      this.target = { x: Math.max(this.pos.x, 26), y: L.laneY };
      this.game.bus.emit('customer:lost', { vehicle: this });
    },
    update(dt) {
      this.angryT += dt;
      if (this.angryT < 0.7) { this.moveTo(dt); return; }
      const L = this.game.renderer.zoneLayout(this.zone);
      this.target = { x: -60, y: L.laneY };
      if (this.moveTo(dt)) this.removed = true;
    },
  },
};
