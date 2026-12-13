import { STATIONS, ZONES } from '../config/world.js';
import { Station } from '../entities/Station.js';

// Bay'ler, bölge kilitleri ve "odak" (yakın planda hangi bay'i görüyoruz).
export class StationManager {
  constructor(game) {
    this.g = game;
    this.reset();
  }

  /** v0.3: semt değişince bay'ler sıfırdan kurulur (fiyatlar semt çarpanıyla), bölgeler semtin başlangıcına döner. */
  reset() {
    const g = this.g, d = g.districts.active, cm = d.costMult || 1;
    this.list = STATIONS.map((def) => new Station(g, { ...def, cost: Math.round(def.cost * cm) }));
    this.byId = Object.fromEntries(this.list.map((s) => [s.id, s]));
    this.zones = { wash: d.zones?.wash?.open !== false, scrap: !!d.zones?.scrap?.open };
    this.focused = this.byId.w1;
    this.autoFocusT = 0;
  }

  /** Bölge açma bedeli: semt tanımı > world.js varsayılanı. */
  zoneCost(z) { return this.g.districts.active.zones?.[z]?.unlockCost ?? ZONES[z].unlockCost; }

  zoneUnlocked(z) { return !!this.zones[z]; }

  zoneRevealed(z) {
    if (this.zones[z]) return true;
    const r = ZONES[z].revealAt;
    return !r || this.g.playTime >= r.playTime || this.g.economy.totalEarned >= r.totalEarned;
  }

  inZone(z) { return this.list.filter((s) => s.zone === z); }
  unlockedCount(z) { return this.inZone(z).filter((s) => s.unlocked).length; }
  freeStations(z) {
    if (!this.zoneUnlocked(z)) return [];
    return this.inZone(z).filter((s) => s.unlocked && !s.busy);
  }

  focus(st) {
    if (!st?.unlocked || !this.zoneUnlocked(st.zone)) return;
    this.focused = st;
    this.autoFocusT = -2; // elle/kilit açarak seçilen bay'de en az ~2,6 sn kal
    this.g.bus.emit('focus:changed', { station: st });
  }

  tryUnlockStation(st) {
    if (st.unlocked) { this.focus(st); return true; }
    if (!this.g.economy.spend(st.cost)) {
      this.g.ui.offerTopUp(st.cost, () => this.tryUnlockStation(st));
      return false;
    }
    st.unlocked = true;
    this.g.bus.emit('station:unlocked', { station: st });
    this.focus(st);
    return true;
  }

  tryUnlockZone(z) {
    if (this.zones[z]) return true;
    const cost = this.zoneCost(z);
    if (!this.g.economy.spend(cost)) {
      this.g.ui.offerTopUp(cost, () => this.tryUnlockZone(z));
      return false;
    }
    this.zones[z] = true;
    this.g.zoneUnlockedAt[z] = this.g.playTime;
    this.g.bus.emit('zone:unlocked', { zone: z });
    this.focus(this.inZone(z).find((s) => s.unlocked));
    return true;
  }

  /** HUD'daki hedef çubuğu: bir sonraki büyük kilit. */
  nextGoal() {
    const w2 = this.byId.w2;
    if (!w2.unlocked) return { icon: '🚿', cost: w2.cost };
    if (!this.zones.scrap && this.zoneRevealed('scrap')) return { icon: '🔧', cost: this.zoneCost('scrap') };
    for (const s of this.list) {
      if (this.zoneUnlocked(s.zone) && !s.unlocked) return { icon: s.zone === 'wash' ? '🚿' : '🔧', cost: s.cost };
    }
    return null;
  }

  update(dt) {
    for (const s of this.list) s.update(dt);

    // Otomatik odak: baktığın bay boşsa ve işçisiz başka bir bay'de iş bekliyorsa oraya geç.
    const f = this.focused;
    if (!f.busy && !this.g.input.p.active) {
      this.autoFocusT += dt;
      if (this.autoFocusT > 0.6) {
        const next = this.list.find((s) => s !== f && s.unlocked && this.zoneUnlocked(s.zone) && !s.worker && s.canWork)
          || this.list.find((s) => s !== f && s.unlocked && this.zoneUnlocked(s.zone) && !s.worker && s.reserved);
        if (next) this.focus(next);
        this.autoFocusT = 0;
      }
    } else this.autoFocusT = 0;
  }
}
