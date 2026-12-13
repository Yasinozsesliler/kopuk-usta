import { YARD } from '../config/yard.js';
import { PARTS, PROJECTS } from '../config/projects.js';
import { KEYS } from '../config/keys.js';
import { fmtMoney } from '../utils/math.js';

// v1.1 Hurda Sahası avı (GLOBAL). Tur: 9 brandalı kasa (ödüller tur başında gizlice belirlenir), 3 seçim.
//   freeDay: bedava turun kullanıldığı oyun günü · tour: { slots:[lootId], open:[bool], picks } | null
export class YardManager {
  constructor(game) { this.g = game; this.freeDay = -1; this.tour = null; this.finds = 0; this.barns = 0; }

  get day() { return this.g.days?.day ?? 0; }
  freeReady() { return this.freeDay !== this.day; }
  get active() { return !!this.tour && this.tour.picks > 0; }

  roll() {
    const L = YARD.loot, tot = L.reduce((a, x) => a + x.w, 0);
    let r = Math.random() * tot;
    for (const x of L) if ((r -= x.w) <= 0) return x.id;
    return L[0].id;
  }
  begin() { this.tour = { slots: Array.from({ length: YARD.tarps }, () => this.roll()), open: Array(YARD.tarps).fill(false), picks: YARD.picks, got: [] }; this.g.bus.emit('yard:tour'); this.g.save(); }

  /** Tur başlat: 'free' | 'ad' | 'key' */
  async start(mode) {
    if (this.active) return true;
    if (mode === 'free') { if (!this.freeReady()) return false; this.freeDay = this.day; }
    else if (mode === 'ad') { if (!(await this.g.monetization.rewarded('yard_tour'))) return false; }
    else if (mode === 'key') { if (!this.g.keys.spend(KEYS.cost.yardTour)) return false; }
    else return false;
    this.begin();
    return true;
  }

  /** Branda aç → ödül metni (ya da null) */
  pick(i) {
    const t = this.tour;
    if (!t || t.picks <= 0 || t.open[i] || i < 0 || i >= t.slots.length) return null;
    t.open[i] = true; t.picks--;
    const L = YARD.loot.find((x) => x.id === t.slots[i]);
    const text = this.grant(L);
    t.got.push(text);
    if (t.picks <= 0) t.open = t.open.map(() => true);   // tur bitti: kalanlar da görünür (ne kaçırdın?)
    this.finds++;
    this.g.save();
    return text;
  }

  grant(L) {
    const g = this.g, mult = g.districts.rewardMult();
    if (L.kind === 'cash') { const n = Math.round(L.cash * mult); g.economy.add(n, 'yard'); return `${L.icon} ${L.name}: +${fmtMoney(n)}`; }
    if (L.kind === 'key') { g.keys.add(L.keys); return `${L.icon} +${L.keys} Altın Anahtar`; }
    if (L.kind === 'part') {
      const pool = Object.values(PARTS).filter((p) => p.market);
      const p = L.part ? PARTS[L.part] : pool[Math.floor(Math.random() * pool.length)];
      g.projects.addPart(p.id, 'Hurda Sahası');
      return `${p.icon} ${p.name} buldun!`;
    }
    if (L.kind === 'barn') {
      const d = PROJECTS[L.project];
      if (g.projects.grantProject(d.id)) {
        this.barns++;
        g.inbox.push('Hurda Sahası', '🏚️', `${d.name} artık senin! Hurda Pazarı > Projelerim.`, 'project');
        g.bus.emit('yard:barn', { def: d });
        return `${L.icon} ${d.name} — bedava proje!`;
      }
      const n = Math.round(d.value * 0.25 * mult);
      g.economy.add(n, 'yard');
      return `${L.icon} ${d.name} (proje yerin dolu, hurdacıya ${fmtMoney(n)})`;
    }
    return '';
  }

  lootOf(i) { return YARD.loot.find((x) => x.id === this.tour?.slots[i]); }
  close() { if (this.tour && this.tour.picks <= 0) this.tour = null; }

  serialize() { return { freeDay: this.freeDay, tour: this.tour, finds: this.finds, barns: this.barns }; }
  apply(d = {}) {
    this.freeDay = Number.isFinite(d.freeDay) ? d.freeDay : -1;
    const t = d.tour, ids = YARD.loot.map((x) => x.id);
    this.tour = t && Array.isArray(t.slots) && t.slots.length === YARD.tarps && t.slots.every((x) => ids.includes(x)) && Array.isArray(t.open)
      ? { slots: t.slots, open: t.slots.map((_, i) => !!t.open[i]), picks: Math.max(0, Math.min(YARD.picks, t.picks | 0)), got: Array.isArray(t.got) ? t.got.filter((x) => typeof x === 'string').slice(0, 3) : [] } : null;
    if (this.tour && this.tour.picks <= 0) this.tour = null;
    this.finds = Number.isFinite(d.finds) ? d.finds : 0;
    this.barns = Number.isFinite(d.barns) ? d.barns : 0;
  }
}
