import { ARCS, CAST } from '../config/story.js';
import { THEMES } from '../config/store.js';
import { fmtMoney } from '../utils/math.js';

// v1.2 Hikâye modu (GLOBAL).
//   done: [bölüm id] · active: { id, prog: {i: sayı}, paid: {i: true}, mid } | null
// Akış: start(id) → giriş diyaloğu (StoryUI) → görevler serbest oyunda ilerler → complete() → kapanış diyaloğu → ödül → sıradaki bölüm.
const COUNTERS = ['serve', 'perfect', 'stars5', 'share', 'regular', 'vip', 'scrap', 'project', 'deal', 'inspect', 'yard', 'hire', 'upgrade', 'contract', 'earn'];
export class StoryManager {
  constructor(game) {
    this.g = game; this.done = []; this.active = null; this.seenArcs = [];
    this.flags = []; this.rel = {}; this.picks = {};   // v1.2c seçimler: bayraklar, ilişkiler, verilen cevaplar
    const b = game.bus;
    b.on('vehicle:serviced', ({ vehicle, tip, stars = 3 }) => {
      this.bump('serve'); if (tip > 0) this.bump('perfect'); if (stars >= 5) this.bump('stars5');
      if (vehicle?.customer?.id === 'vip') this.bump('vip'); if (vehicle?.zone === 'scrap' && !vehicle.project) this.bump('scrap');
    });
    b.on('social:posted', () => this.bump('share'));
    b.on('regular:visit', () => this.bump('regular'));
    b.on('project:finished', () => this.bump('project'));
    b.on('deal:bought', () => this.bump('deal'));
    b.on('deal:inspected', () => this.bump('inspect'));
    b.on('yard:tour', () => this.bump('yard'));
    b.on('worker:hired', () => this.bump('hire'));
    b.on('upgrade:bought', () => this.bump('upgrade'));
    b.on('contract:done', () => this.bump('contract'));
    b.on('cash:changed', ({ delta, source }) => {
      if (delta > 0 && !['iap', 'ad_topup', 'ad_day', 'gift', 'offline', 'transition', 'franchise', 'pass', 'story'].includes(source)) this.bump('earn', delta);
    });
  }

  // ── Bölüm listesi ──
  arc(id) { return ARCS.find((a) => a.id === id); }
  chapter(id) { for (const a of ARCS) { const c = a.chapters.find((x) => x.id === id); if (c) return { arc: a, ch: c, idx: a.chapters.indexOf(c) }; } return null; }
  arcDone(a) { return a.chapters.length > 0 && a.chapters.every((c) => this.done.includes(c.id)); }
  /** Arkın kilit nedeni (metin) ya da null */
  arcLock(a) {
    if (a.soon || !a.chapters.length) return 'Yakında';
    if (this.arcDone(a) || a.chapters.some((c) => this.done.includes(c.id) || this.active?.id === c.id)) return null;   // başlamış/bitmiş hikâye kilitlenmez
    const r = a.req, F = this.g.franchise;
    if (r?.arc && !this.arcDone(this.arc(r.arc))) return `Önce "${this.arc(r.arc).title}"`;
    if (r?.city && F.city !== r.city && !F.sold.some((x) => x.city === r.city)) return r.city === 'ankara' ? 'Franchise ile Ankara\'ya geç (Holding)' : 'Franchise ile İzmir\'e geç (Holding)';
    if (r?.rep && F.bestRep() < r.rep) return `İtibar Sv.${r.rep}`;
    return null;
  }
  /** Oynanabilir sıradaki bölüm (aktif yoksa) */
  next() {
    for (const a of ARCS) { if (this.arcLock(a)) continue; const c = a.chapters.find((x) => !this.done.includes(x.id)); if (c) return c; }
    return null;
  }
  progressText() { const tot = ARCS.reduce((s, a) => s + a.chapters.length, 0); return `${this.done.length}/${tot} bölüm`; }

  // ── Aktif bölüm ──
  get current() { return this.active ? this.chapter(this.active.id) : null; }
  /** Hikâye modunun ayrı kaydı var mı (serbest oyun menüsü için) */
  get hasSave() { try { return !!localStorage.getItem('oto_yikama_story_v1'); } catch { return false; } }
  start(id) {
    if (!this.g.isStory) return false;   // v1.2b hikâye sadece hikâye modunda
    const info = this.chapter(id);
    if (!info || this.done.includes(id) || this.arcLock(info.arc) || (this.active && this.active.id !== id)) return false;
    if (!this.active) this.active = { id, prog: {}, paid: {}, mid: false };
    this.g.save();
    return true;
  }
  // ── v1.2c Seçimler ──
  has(flag) { return this.flags.includes(flag); }
  /** Bayrağa göre görevin geçerli hâli (alt) */
  resolve(gl) { const a = (gl.alt || []).find((x) => this.has(x.flag)); return a ? { ...gl, ...a, alt: undefined } : gl; }
  /** Seçimi uygula → ilişki değişimi metni (toast için) */
  choose(key, idx, ch) {
    this.picks[key] = idx;
    const fx = ch.fx || {}, g = this.g, notes = [];
    if (fx.flag && !this.has(fx.flag)) this.flags.push(fx.flag);
    for (const [who, d] of Object.entries(fx.rel || {})) {
      this.rel[who] = Math.max(-5, Math.min(5, (this.rel[who] || 0) + d));
      notes.push(`${CAST[who].name} ${d > 0 ? 'bunu sevdi' : 'bunu unutmayacak'}`);
    }
    if (fx.cash > 0) g.economy.add(fx.cash, 'story'); else if (fx.cash < 0) g.economy.cash = Math.max(0, g.economy.cash + fx.cash);
    if (fx.keys) g.keys.add(fx.keys);
    if (fx.rep) g.business.addRep(fx.rep, 'Hikâye');
    g.save();
    return notes;
  }
  reward(ch) {
    const r = { ...ch.reward };
    for (const [f, extra] of Object.entries(ch.rewardIf || {})) if (this.has(f)) for (const [k, v] of Object.entries(extra)) r[k] = typeof v === 'number' ? (r[k] || 0) + v : v;
    return r;
  }

  bump(type, n = 1) {
    const cur = this.g.isStory && this.current; if (!cur) return;
    cur.ch.goals.forEach((gl, i) => { if (this.resolve(gl).type === type) this.active.prog[i] = (this.active.prog[i] || 0) + n; });
    this.checkMid();
  }
  /** Görevin mevcut değeri (sayaç ya da durum) */
  goalValue(gl, i) {
    const g = this.g, a = this.active;
    if (COUNTERS.includes(gl.type)) return a.prog[i] || 0;
    switch (gl.type) {
      case 'rep': return g.franchise.bestRep();
      case 'districts': return g.districts.ordered().filter((id) => g.districts.isUnlocked(id)).length;
      case 'scrapOpen': return g.stations.zoneUnlocked('scrap') ? 1 : 0;
      case 'showcase': return g.showcase.items.length;
      case 'priceTier': return ['prem', 'lux'].includes(g.business.priceTier) ? 1 : 0;
      case 'pay': return a.paid[i] ? gl.n : 0;
      default: return 0;
    }
  }
  goalDone(gl, i) { return this.goalValue(gl, i) >= gl.n; }
  goals() {
    const cur = this.current; if (!cur) return [];
    return cur.ch.goals.map((g0, i) => { const gl = this.resolve(g0); return { ...gl, i, v: Math.min(gl.n, this.goalValue(gl, i)), done: this.goalDone(gl, i) }; });
  }
  get ready() { const gs = this.goals(); return gs.length > 0 && gs.every((x) => x.done); }
  doneCount() { return this.goals().filter((x) => x.done).length; }
  checkMid() {
    const cur = this.current; if (!cur || this.active.mid || !cur.ch.mid) return;
    if (this.doneCount() * 2 >= cur.ch.goals.length) {
      this.active.mid = true;
      const m = cur.ch.mid, who = CAST[m.c];
      this.g.inbox.push(who.name, who.avatar, this.fill(m.t), 'story');
    }
  }
  /** Borç taksiti öde */
  pay(i) {
    const cur = this.current, gl = cur && this.resolve(cur.ch.goals[i]);
    if (!gl || gl.type !== 'pay' || this.active.paid[i] || !this.g.economy.spend(gl.n)) return false;
    this.active.paid[i] = true;
    this.checkMid();
    this.g.save();
    return true;
  }
  /** Bölümü bitir → ödül (kapanış diyaloğunu StoryUI oynatır) */
  complete() {
    if (!this.ready) return null;
    const { ch, arc } = this.current, r = this.reward(ch), g = this.g, out = [];
    this.done.push(ch.id); this.active = null;
    if (r.cash) { const n = Math.round(r.cash * g.districts.rewardMult()); g.economy.add(n, 'story'); out.push(`💵 ${fmtMoney(n)}`); }
    if (r.keys) { g.keys.add(r.keys); out.push(`🔑 ${r.keys}`); }
    if (r.up) { g.mastery.grant(r.up, 'Hikâye'); out.push(`⭐ ${r.up} Ustalık P.`); }
    if (r.freeWorkers) { g.workers.freeHires += r.freeWorkers; out.push(`👷 ${r.freeWorkers} bedava işçi`); }
    if (r.slot) { g.showcase.bonusSlots += r.slot; out.push(`🏆 +${r.slot} vitrin yeri`); }
    if (r.theme) { g.store.unlock(r.theme, true); out.push(`${THEMES[r.theme].icon} ${THEMES[r.theme].name} teması`); }
    if (r.title && !g.pass.titles.includes(r.title)) { g.pass.titles.push(r.title); out.push(`🏅 "${r.title}"`); }
    g.bus.emit('story:chapter', { id: ch.id, arc: arc.id });
    if (this.arcDone(arc)) g.bus.emit('story:arc', { id: arc.id });
    g.save();
    return out;
  }
  fill(t) { return t.replaceAll('{brand}', this.g.districts.brandName() || 'Dükkan'); }

  serialize() { return { done: this.done, active: this.active, flags: this.flags, rel: this.rel, picks: this.picks }; }
  apply(d = {}) {
    const all = ARCS.flatMap((a) => a.chapters.map((c) => c.id));
    this.done = (Array.isArray(d.done) ? d.done : []).filter((x) => all.includes(x));
    this.flags = (Array.isArray(d.flags) ? d.flags : []).filter((x) => typeof x === 'string');
    this.rel = Object.fromEntries(Object.entries(d.rel && typeof d.rel === 'object' ? d.rel : {}).filter(([k, v]) => CAST[k] && Number.isFinite(v)));
    this.picks = Object.fromEntries(Object.entries(d.picks && typeof d.picks === 'object' ? d.picks : {}).filter(([, v]) => Number.isInteger(v)));
    const a = d.active;
    this.active = a && all.includes(a.id) && !this.done.includes(a.id)
      ? { id: a.id, prog: a.prog && typeof a.prog === 'object' ? Object.fromEntries(Object.entries(a.prog).filter(([, v]) => Number.isFinite(v))) : {},
          paid: a.paid && typeof a.paid === 'object' ? Object.fromEntries(Object.entries(a.paid).map(([k, v]) => [k, !!v])) : {}, mid: !!a.mid } : null;
  }
}
