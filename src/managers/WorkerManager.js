import { BALANCE } from '../config/balance.js';
import { VEHICLES } from '../config/vehicles.js';
import { ROLES } from '../config/workers.js';
import { Worker } from '../entities/Worker.js';

// Çalışanlar (v0.2):
//  • Bay rolleri (Çırak, Detay & Boya Uzmanı) — bay başına bir kişi, maliyet her işe alımda katlanır.
//  • Kasa & Toplayıcı Asistan — bay'siz, 'cashier' yükseltme seviyesiyle çalışır:
//      her N sn'de tüm para yığınlarını toplar, tüm müşterilerin sabrı +%15/seviye.
export class WorkerManager {
  constructor(game) {
    this.g = game;
    this.freeHires = 0;
    this.cashierT = 0;
  }

  get count() { return this.g.stations.list.filter((s) => s.worker).length; }
  availableRoles() { return Object.values(ROLES).filter((r) => r.unlock(this.g)); }

  nextHireCost(roleId = 'apprentice') {
    if (this.freeHires > 0) return 0;
    const w = BALANCE.worker;
    return Math.round(w.hireBase * Math.pow(w.hireGrowth, this.count) * ROLES[roleId].costMult * this.g.districts.costMult());
  }

  hireUnlocked() { return this.count > 0 || this.g.stations.byId.w2.unlocked || this.g.playTime > 120; }

  hire(st, roleId = 'apprentice') {
    if (!st || !st.unlocked || st.worker || !ROLES[roleId]?.unlock(this.g)) return false;
    if (this.freeHires > 0) this.freeHires--;
    else if (!this.g.economy.spend(this.nextHireCost(roleId))) return false;
    this.attach(st, roleId);
    this.g.bus.emit('worker:hired', { station: st, role: roleId });
    return true;
  }

  attach(st, roleId = 'apprentice') { st.worker = new Worker(st, roleId); }

  speedMult() { return this.g.upgrades.effect('training') * this.g.mastery.mult('workerSpeed'); }

  // ── Kasa & Toplayıcı Asistan ─────────────────────────────
  get cashierLevel() { return this.g.upgrades.level('cashier'); }
  patienceMult() { return 1 + BALANCE.cashier.patiencePerLevel * this.cashierLevel; }
  cashierInterval() {
    const C = BALANCE.cashier;
    return Math.max(C.minCollectSec, C.baseCollectSec + C.collectSecPerLevel * (this.cashierLevel - 1));
  }

  update(dt) {
    for (const s of this.g.stations.list) {
      if (s.worker && this.g.stations.zoneUnlocked(s.zone)) s.worker.update(dt, this.g);
    }
    if (this.cashierLevel > 0) {
      this.cashierT += dt;
      if (this.cashierT >= this.cashierInterval()) {
        this.cashierT = 0;
        const piles = this.g.stations.list.filter((s) => s.pile > 0);
        for (const s of piles) this.g.coins.collectPile(s);
        if (piles.length) this.g.bus.emit('cashier:collected', { count: piles.length });
      }
    }
  }

  offlineCapSec() { return BALANCE.offline.maxHours * 3600; }

  /** Çevrimdışı kazanç tahmini (sadece işçili bay'ler, verim %50, üst sınır 2 saat). */
  offlineEarnings(elapsedSec) {
    const o = BALANCE.offline;
    const t = Math.min(elapsedSec, o.maxHours * 3600);
    let perSec = 0;
    for (const s of this.g.stations.list) {
      if (!s.worker || !s.unlocked || !this.g.stations.zoneUnlocked(s.zone)) continue;
      const cls = s.zone === 'wash' ? VEHICLES.sedan : VEHICLES.scrap;
      const speed = this.speedMult() * (cls.workMult ?? 1) * s.worker.role.powerMult * s.powerMult();
      const secPerCar = (cls.stages.length * o.estSecPerStage) / speed;
      perSec += (cls.reward * this.g.upgrades.effect('price') * this.g.showcase.mult()) / secPerCar;
    }
    return Math.floor(perSec * t * o.efficiency * this.g.life.mult('offline'));   // v0.7 ev
  }

  serialize() {
    return Object.fromEntries(this.g.stations.list.filter((s) => s.worker).map((s) => [s.id, s.worker.role.id]));
  }
}
