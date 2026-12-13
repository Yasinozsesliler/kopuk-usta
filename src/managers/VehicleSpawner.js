import { BALANCE } from '../config/balance.js';
import { VEHICLES, CUSTOMERS, RARITY } from '../config/vehicles.js';
import { Vehicle } from '../entities/Vehicle.js';
import { pickWeighted } from '../utils/math.js';

// Müşteri akışı + kuyruk + bay'e atama.
// Darboğaz: gelme sıklığı zamanla artar; kuyruk dolunca gelen araç korna çalıp gider.
// v0.2: müşteri tipi (süreyle açılır), hurdada nadirlik, Yoğun Saat çarpanı.
export class VehicleSpawner {
  constructor(game) {
    this.g = game;
    this.reset();
    game.bus.on('customer:lost', () => this.lost++);
  }

  /** v0.3: semt değişince kuyruk ve sahnedeki araçlar temizlenir. */
  reset() {
    this.vehicles = [];
    this.queues = { wash: [], scrap: [] };
    this.timers = { wash: 0.6, scrap: 1.0 };
    this.servedCount = 0;
    this.lost = 0;
    this.tutorialSpawned = false;
  }

  /** Semtin araç sınıfı ağırlıkları (yoksa vehicles.js varsayılanı). */
  classWeights(zone) {
    const dw = this.g.districts.active.vehicles?.[zone];
    let list = dw ? Object.entries(dw).filter(([k, w]) => VEHICLES[k] && w > 0)
      : Object.entries(VEHICLES).filter(([, c]) => c.zone === zone && c.weight > 0).map(([k, c]) => [k, c.weight]);
    // v1.0 büyük ve lüks araçlar: her semtte (yoksa) eklenir
    //   büyük: sanayi/mahalle semtlerinde daha sık · lüks: itibar seviyesi × fiyat seviyesi ile artar
    if (zone === 'wash') {
      const did = this.g.districts.activeId, B = this.g.business;
      const bigW = { ikitelli: 0.5, uskudar: 0.3, karakoy: 0.18 }[did] ?? 0.12;
      const luxBase = { sisli: 1.6, besiktas: 1.5, kadikoy: 1.2 }[did] ?? 0.7;
      const lvl = B.repLevel, pm = B.price().lux;
      const add = (k, w) => { if (w > 0 && !list.some(([x]) => x === k)) list.push([k, w]); };
      add('van', bigW); add('truck', bigW * 0.8); add('bus', lvl >= 2 ? bigW * 0.6 : 0);
      add('lux', 0.035 * lvl * luxBase * pm); add('luxsuv', 0.03 * lvl * luxBase * pm);
      add('supercar', lvl >= 3 ? 0.015 * lvl * luxBase * pm : 0); add('limo', lvl >= 4 ? 0.012 * lvl * luxBase * pm : 0);
    }
    // v0.9 günün teması: ilgili sınıfı ağırlaştırır (semt listesinde yoksa ekler)
    const tv = this.g.days?.theme.mods.vehicles || {};
    for (const [k, m] of Object.entries(tv)) {
      if (VEHICLES[k]?.zone !== zone) continue;
      const i = list.findIndex(([x]) => x === k);
      if (i >= 0) list[i] = [k, list[i][1] * m]; else list.push([k, m * 0.5]);
    }
    return list;
  }

  get cap() { return BALANCE.queue.baseCap + this.g.upgrades.effect('queue'); }
  queueIndex(v) { return Math.max(0, this.queues[v.zone].indexOf(v)); }
  queueFull(zone) { return this.queues[zone].length >= this.cap; }

  interval(zone) {
    const c = BALANCE.spawn[zone];
    const minutes = (this.g.playTime - (this.g.zoneUnlockedAt[zone] ?? 0)) / 60;
    let iv = Math.max(c.minInterval, c.interval * (1 - c.rampPerMin * minutes));
    if (zone === 'wash') iv /= this.g.upgrades.effect('sign');
    if (zone === 'wash') iv /= this.g.social.flowMult(); // v0.4: Köpükgram ün bonusu
    return iv / this.g.rush.spawnMult() / this.g.districts.mod().spawnMult[zone] // v0.4: semt temposu
      / this.g.ambient.spawnMult() / this.g.business.spawnMult()
      / this.g.business.repFlow();                                                 // v0.9b: itibar arttıkça müşteri artar                // v0.8: müşteri puanı, gecikmiş fatura                                              // v0.7: saat · hava · semt olayı
  }

  update(dt) {
    const S = this.g.stations;
    for (const zone of ['wash', 'scrap']) {
      if (!S.zoneUnlocked(zone)) continue;
      if (zone === 'wash' && this.servedCount === 0 && this.vehicles.some((v) => v.zone === 'wash')) continue;
      if (!this.g.days.acceptsCustomers) continue;   // v0.9: 23:00'te kapı kapanır
      this.timers[zone] -= dt;
      if (this.timers[zone] <= 0) {
        this.timers[zone] = this.interval(zone);
        this.spawn(zone);
      }
    }
    for (const zone of ['wash', 'scrap']) {
      for (const st of S.freeStations(zone)) {
        const v = this.queues[zone].shift();
        if (!v) break;
        st.reserved = v;
        v.sendToStation(st);
      }
    }
    for (const v of this.vehicles) v.update(dt);
    this.vehicles = this.vehicles.filter((v) => !v.removed);
  }

  /** Süresi gelmiş müşteri tiplerinden ağırlıklı seçim. */
  pickCustomer() {
    const t = this.g.playTime;
    const dm = this.g.districts.active.customers || {};
    const A = this.g.ambient, vipFame = this.g.life.mult('vipWeight');   // v0.7: hava/saat/olay + yaşam tarzı ünü (VIP çeker)
    return pickWeighted(Object.values(CUSTOMERS).filter((c) => t >= c.unlockSec)
      .map((c) => [c.id, c.weight * (dm[c.id] ?? 1) * A.customerMult(c.id) * (c.id === 'vip' ? vipFame * this.g.business.repVip() : 1)]));
  }

  pickRarity(zone) {
    if (zone !== 'scrap') return 'standard';
    const dm = this.g.districts.active.rarity || {};
    const rare = this.g.mastery.mult('rare');   // v0.7: Göz Kararı
    const tr = this.g.days.theme.mods.rarity || {};   // v0.9: Klasik araba fuarı
    return pickWeighted(Object.values(RARITY).map((r) => [r.id, r.weight * (dm[r.id] ?? 1) * (r.id === 'standard' ? 1 : rare) * (tr[r.id] || 1)]));
  }

  spawn(zone) {
    let classId, customer = 'standard';
    if (zone === 'wash' && !this.tutorialSpawned && this.servedCount === 0) {
      classId = 'tutorial'; this.tutorialSpawned = true;
      this.timers.wash = 0.8;
    } else {
      classId = pickWeighted(this.classWeights(zone));
      customer = this.pickCustomer();
    }
    if (VEHICLES[classId]?.lux && customer === 'standard' && Math.random() < 0.55) customer = 'vip';   // v1.0 lüks araç sahibi çoğunlukla VIP
    const v = new Vehicle(this.g, classId, customer, this.pickRarity(zone));
    this.vehicles.push(v);
    if (this.queueFull(zone)) { v.fsm.change('angry'); return; }
    this.queues[zone].push(v);
    this.g.bus.emit('vehicle:arrived', { vehicle: v });
  }

  /** v0.7: dışarıdan araç ekle (müdavim / proje). front → kuyruğun başına (proje aracı). */
  enqueue(v, front = false) {
    this.vehicles.push(v);
    if (front) this.queues[v.zone].unshift(v); else this.queues[v.zone].push(v);
    this.g.bus.emit('vehicle:arrived', { vehicle: v });
  }

  removeFromQueue(v) {
    const q = this.queues[v.zone], i = q.indexOf(v);
    if (i >= 0) q.splice(i, 1);
  }
}
