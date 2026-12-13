import { UPGRADES } from '../config/upgrades.js';

export class UpgradeManager {
  constructor(game) {
    this.g = game;
    this.defs = new Map(UPGRADES.map((d) => [d.id, d]));
    this.levels = Object.fromEntries(UPGRADES.map((d) => [d.id, 0]));
  }

  /** v0.3: semt değişince seviyeler semtin kendi kaydından gelir. */
  reset() { for (const k of Object.keys(this.levels)) this.levels[k] = 0; }

  def(id) { return this.defs.get(id); }
  level(id) { return this.levels[id] ?? 0; }
  has(id) { return this.level(id) > 0; }
  isMax(id) { return this.level(id) >= this.def(id).max; }
  isVisible(id) { const d = this.def(id); return !d.visibleIf || d.visibleIf(this.g) || this.level(id) > 0; }

  /** maliyet = round(base * growth ^ seviye) */
  cost(id) {
    const d = this.def(id);
    return Math.round(d.base * Math.pow(d.growth, this.level(id)) * this.g.districts.costMult()); // v0.3: semt fiyat çarpanı
  }

  effect(id) {
    const d = this.def(id), L = this.level(id);
    switch (d.kind) {
      case 'mult': return 1 + d.perLevel * L;
      case 'add': return d.perLevel * L;
      case 'flag': return L > 0;
      default: return 0;
    }
  }

  buy(id) {
    if (this.isMax(id)) return false;
    if (!this.g.economy.spend(this.cost(id))) return false;
    this.levels[id]++;
    this.g.bus.emit('upgrade:bought', { id, level: this.levels[id] });
    return true;
  }

  available() { return UPGRADES.filter((d) => this.isVisible(d.id) && !this.isMax(d.id)); }
  affordableCount() { return this.available().filter((d) => this.g.economy.canAfford(this.cost(d.id))).length; }
  cheapestCost() {
    const a = this.available();
    return a.length ? Math.min(...a.map((d) => this.cost(d.id))) : Infinity;
  }
}
