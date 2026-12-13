import { BALANCE } from '../config/balance.js';

// Yoğun Saat (Rush Hour): periyodik 30 sn'lik dalga.
//   • müşteri gelişi × spawnMult (VehicleSpawner.interval böler)
//   • kazanç × incomeMult (EconomyManager.incomeMult çarpar)
//   • HUD: geri sayım bandı + x2 düğmesi vurgusu (UIController)
// Olaylar: rush:warn (3 sn önce), rush:start, rush:end
export class RushHourManager {
  constructor(game) {
    this.g = game;
    this.nextAt = BALANCE.rush.firstAtSec;
    this.left = 0;
    this.warned = false;
  }

  get active() { return this.left > 0; }
  spawnMult() { return this.active ? BALANCE.rush.spawnMult : 1; }
  incomeMult() { return this.active ? BALANCE.rush.incomeMult + this.g.districts.mod().rushIncomeBonus : 1; }
  /** v0.4: semt modu dalga aralığını kısaltabilir (Beşiktaş ×0,7). */
  gap() { return BALANCE.rush.everySec * this.g.districts.mod().rushEveryMult; }

  update(dt) {
    const R = BALANCE.rush, t = this.g.playTime;
    if (this.active) {
      this.left = Math.max(0, this.left - dt);
      if (!this.active) { this.nextAt = t + this.gap(); this.warned = false; this.g.bus.emit('rush:end'); }
      return;
    }
    // Öğretici (ilk yükseltme) bitmeden dalga başlamaz; ertelenir.
    if (this.g.tutorial.active) { if (t > this.nextAt - R.warnSec) this.nextAt = t + R.warnSec + 1; return; }
    if (!this.warned && t >= this.nextAt - R.warnSec) { this.warned = true; this.g.bus.emit('rush:warn'); }
    if (t >= this.nextAt) {
      this.left = R.durationSec;
      // Kuyruk zamanlayıcılarını sıfırla → dalga hemen hissedilsin.
      this.g.spawner.timers.wash = Math.min(this.g.spawner.timers.wash, 0.5);
      this.g.bus.emit('rush:start');
    }
  }
}
