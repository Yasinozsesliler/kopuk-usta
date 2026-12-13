import { SHOWCASE } from '../config/world.js';
import { RARITY } from '../config/vehicles.js';

// Vitrin: Klasik/Nadir hurda işleri bitince "Vitrine koy" ya da "Sat" seçeneği çıkar.
// Vitrindeki her parça TÜM istasyonların kazancına pasif çarpan ekler:
//   mult() = 1 + Σ RARITY[item].showcaseBonus
// Slot sayısı sınırlı (baseSlots + satın alınan + Premium). Doluysa en zayıf parça değiştirilebilir.
export class ShowcaseManager {
  constructor(game) {
    this.g = game;
    this.items = [];       // { rarity, color, name }
    this.boughtSlots = 0;  // satın alınan ek slot
    this.bonusSlots = 0;   // IAP (Premium) ile gelen
    this.pending = [];     // karar bekleyen adaylar (sırayla modal açılır)
    game.bus.on('vehicle:serviced', ({ vehicle, reward }) => {
      if (vehicle.rarity.showcaseBonus > 0 && !vehicle.regular && !vehicle.project) this.pending.push({ rarity: vehicle.rarity.id, color: vehicle.color, reward });
    });
  }

  get slots() { return SHOWCASE.baseSlots + this.boughtSlots + this.bonusSlots; }
  get free() { return this.slots - this.items.length; }
  nextSlotCost() { return SHOWCASE.slotCosts[this.boughtSlots] ?? null; }

  mult() { return 1 + this.items.reduce((s, it) => s + RARITY[it.rarity].showcaseBonus, 0); }
  bonusPct() { return Math.round((this.mult() - 1) * 100); }

  /** En düşük bonuslu parçanın indeksi (değiştirme için). */
  weakestIndex() {
    let wi = -1, wb = Infinity;
    this.items.forEach((it, i) => { const b = RARITY[it.rarity].showcaseBonus; if (b < wb) { wb = b; wi = i; } });
    return wi;
  }

  /** Aday bu vitrine girebilir mi (boş slot ya da daha zayıf bir parçanın yerine)? */
  canPlace(c) {
    if (this.free > 0) return true;
    const wi = this.weakestIndex();
    return wi >= 0 && RARITY[this.items[wi].rarity].showcaseBonus < RARITY[c.rarity].showcaseBonus;
  }

  place(c) {
    if (this.free > 0) this.items.push({ rarity: c.rarity, color: c.color });
    else {
      const wi = this.weakestIndex();
      if (wi < 0) return false;
      this.items[wi] = { rarity: c.rarity, color: c.color };
    }
    this.g.bus.emit('showcase:changed', { bonus: this.bonusPct() });
    return true;
  }

  /** Vitrin yerine satmak: ödülün 1 katı kadar ek nakit. */
  sell(c) { this.g.economy.add(c.reward, 'showcase_sell'); }

  buySlot() {
    const cost = this.nextSlotCost();
    if (cost == null || !this.g.economy.spend(cost)) return false;
    this.boughtSlots++;
    this.g.bus.emit('showcase:changed', { bonus: this.bonusPct() });
    return true;
  }

  /** Bekleyen aday varsa ve ekran müsaitse kararı sor. */
  update() {
    if (!this.pending.length || this.g.ui.modalOpen || this.g.monetization.busy) return;
    this.g.ui.showShowcaseOffer(this.pending.shift());
  }

  serialize() { return { items: this.items, boughtSlots: this.boughtSlots, bonusSlots: this.bonusSlots }; }
  apply(d = {}) {
    this.items = d.items || [];
    this.boughtSlots = d.boughtSlots || 0;
    this.bonusSlots = d.bonusSlots || 0;
  }
}
