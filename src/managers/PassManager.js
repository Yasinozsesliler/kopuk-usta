import { seasonAt, tiersFor, PASS_RULES, PASS_XP, DAILY_MISSIONS, WEEKLY_MISSIONS } from '../config/pass.js';
import { THEMES } from '../config/store.js';
import { PROJECTS } from '../config/projects.js';
import { fmtMoney } from '../utils/math.js';

// v1.2 Usta Kartı (GLOBAL, gerçek takvim).
//   xp → seviye (her 100 KP) · premium: bu sezonun kartı alındı mı · claimed: { free:[seviye], prem:[seviye] }
//   daily/weekly: { key, list:[{ id, n, p, done }] } — gün/hafta değişince yeni görevler
// Görev ve KP sayaçları oyun olaylarından beslenir (bus); görev bitince KP kendiliğinden eklenir.
const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const weekKey = (t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dayKey(d.getTime()); };
const pick = (pool, n) => [...pool].sort(() => Math.random() - 0.5).slice(0, n);

export class PassManager {
  constructor(game) {
    this.g = game;
    this.cfg = seasonAt(); this.tiers = tiersFor(this.cfg);
    this.season = this.cfg.id; this.start = this.cfg.start; this.xp = 0; this.premium = false;
    this.claimed = { free: [], prem: [] }; this.titles = [];
    this.daily = null; this.weekly = null; this.pendingProjects = [];
    const b = game.bus;
    b.on('vehicle:serviced', ({ vehicle, tip, stars = 3 }) => {
      this.addXp(PASS_XP.serve + (tip > 0 ? PASS_XP.perfect : 0));
      this.count('serve'); if (tip > 0) this.count('perfect'); if (stars >= 5) this.count('stars5');
      if (vehicle?.customer?.id === 'vip') this.count('vip');
    });
    b.on('cash:changed', ({ delta, source }) => {
      if (delta > 0 && !['iap', 'ad_topup', 'ad_day', 'gift', 'offline', 'transition', 'franchise', 'pass', 'story'].includes(source)) this.count('earn', delta);
    });
    b.on('social:posted', () => this.count('share'));
    b.on('yard:tour', () => { this.addXp(PASS_XP.yard); this.count('yard'); });
    b.on('mini:done', () => this.count('mini'));
    b.on('goal:done', () => { this.addXp(PASS_XP.goal); this.count('goal'); });
    b.on('contract:done', () => { this.addXp(PASS_XP.contract); this.count('contract'); });
    b.on('project:finished', () => { this.addXp(PASS_XP.project); this.count('project'); });
    b.on('deal:bought', () => { this.addXp(PASS_XP.deal); this.count('deal'); });
    b.on('deal:inspected', () => this.count('inspect'));
    b.on('story:chapter', () => this.addXp(PASS_XP.chapter, true));
  }

  // ── Sezon ──
  get endsAt() { return this.cfg.start + this.cfg.days * 864e5; }
  daysLeft(now = Date.now()) { return Math.max(0, Math.ceil((this.endsAt - now) / 864e5)); }
  /** Sezon bittiyse yeni sezon (prototipte aynı içerik döner) */
  /** Takvim yeni sezona geçtiyse: KP, ödüller ve kart sıfırlanır (alınmamış ödüller yanar). */
  rollSeason(now = Date.now()) {
    this.cfg = seasonAt(now); this.tiers = tiersFor(this.cfg);
    if (this.season === this.cfg.id) return false;
    this.season = this.cfg.id; this.start = this.cfg.start; this.xp = 0; this.claimed = { free: [], prem: [] };
    this.premium = this.sharedPremium();
    return true;
  }
  /** Bu sezonun kartı (iki modda ortak satın alım kaydı) */
  sharedPremium() { try { return !!JSON.parse(localStorage.getItem('oto_ent_v1') || '{}')[`pass_${this.cfg.id}`]; } catch { return false; } }
  get tier() { return Math.min(PASS_RULES.tiers, Math.floor(this.xp / PASS_RULES.xpPerTier)); }
  get tierProgress() { return this.tier >= PASS_RULES.tiers ? 1 : (this.xp % PASS_RULES.xpPerTier) / PASS_RULES.xpPerTier; }

  addXp(n, loud = false) {
    if (!(n > 0)) return;
    const before = this.tier;
    this.xp = Math.min(this.xp + n, PASS_RULES.tiers * PASS_RULES.xpPerTier);
    if (this.tier > before) { this.g.bus.emit('pass:tier', { tier: this.tier }); this.g.ui?.toast(`🎫 Usta Kartı seviye ${this.tier}! Ödülünü al`); }
    else if (loud) this.g.ui?.toast(`🎫 +${n} Kart Puanı`);
  }

  // ── Görevler ──
  rollMissions(now = Date.now()) {
    const scale = (m) => (m.scale ? Math.round(m.n * this.g.districts.rewardMult() / 100) * 100 : m.n);
    const mk = (m) => ({ id: m.id, n: scale(m), p: 0, done: false });
    if (this.daily?.key !== dayKey(now)) this.daily = { key: dayKey(now), list: pick(DAILY_MISSIONS, 3).map(mk) };
    if (this.weekly?.key !== weekKey(now)) this.weekly = { key: weekKey(now), list: pick(WEEKLY_MISSIONS, 5).map(mk) };
  }
  def(id) { return DAILY_MISSIONS.find((m) => m.id === id) || WEEKLY_MISSIONS.find((m) => m.id === id); }
  count(ev, n = 1) {
    this.rollMissions();
    for (const box of [this.daily, this.weekly]) for (const m of box.list) {
      const d = this.def(m.id);
      if (m.done || d.ev !== ev) continue;
      m.p = Math.min(m.n, m.p + n);
      if (m.p >= m.n) { m.done = true; this.addXp(d.xp); this.g.ui?.toast(`🎫 Kart görevi tamam: ${d.desc(m.n)} · +${d.xp} KP`); this.g.bus.emit('pass:mission', { id: m.id }); }
    }
  }

  // ── Ödüller ──
  canClaim(track, t) {
    if (t > this.tier || this.claimed[track].includes(t)) return false;
    return track === 'free' || this.premium;
  }
  claimableCount() {
    let n = 0;
    for (let t = 1; t <= this.tier; t++) { if (this.canClaim('free', t)) n++; if (this.canClaim('prem', t)) n++; }
    return n;
  }
  claim(track, t) {
    if (!this.canClaim(track, t)) return null;
    const row = this.tiers[t - 1], r = track === 'free' ? row.free : row.prem;
    this.claimed[track].push(t);
    const text = this.grant(r);
    this.g.save();
    return text;
  }
  claimAll() {
    const out = [];
    for (let t = 1; t <= this.tier; t++) for (const tr of ['free', 'prem']) if (this.canClaim(tr, t)) out.push(this.claim(tr, t));
    return out;
  }
  /** Ödül metni (UI) — grant ile aynı sırada */
  label(r) {
    if (!r) return '';
    if (r.project) return `${PROJECTS[r.project].icon} ${PROJECTS[r.project].name}`;
    if (r.theme) return `${THEMES[r.theme].icon} ${THEMES[r.theme].name} teması`;
    if (r.cash) return `💵 ${fmtMoney(Math.round(r.cash * this.g.districts.rewardMult()))}`;
    if (r.keys) return `🔑 ${r.keys}`;
    if (r.up) return `⭐ ${r.up} Ustalık P.`;
    if (r.refill) return '📦 Depo dolu';
    if (r.slot) return '🏆 +1 vitrin yeri';
    return '';
  }
  grant(r) {
    const g = this.g;
    if (r.cash) g.economy.add(Math.round(r.cash * g.districts.rewardMult()), 'pass');
    if (r.keys) g.keys.add(r.keys);
    if (r.up) g.mastery.grant(r.up, 'Usta Kartı');
    if (r.refill) { const B = g.business; for (const id of Object.keys(B.stock)) B.stock[id] = B.capacity(); }
    if (r.slot) g.showcase.bonusSlots += r.slot;
    if (r.theme) g.store.unlock(r.theme, false);
    if (r.title && !this.titles.includes(r.title)) this.titles.push(r.title);
    if (r.project && !g.projects.grantProject(r.project)) this.pendingProjects.push(r.project);
    return this.label(r) + (r.title ? ` · 🏅 "${r.title}"` : '');
  }
  /** Proje yeri dolduğu için bekleyen sezon aracı: yer açılınca teslim */
  update() {
    if (this.pendingProjects.length && !this.g.projects.full && this.g.projects.grantProject(this.pendingProjects[0])) {
      const d = PROJECTS[this.pendingProjects.shift()];
      this.g.ui.toast(`🎫 ${d.name} Projelerim'e eklendi`);
    }
  }

  // ── Satın alma / atlama ──
  setPremium() {
    this.premium = true;
    this.g.monetization.ent[`pass_${this.cfg.id}`] = true; this.g.monetization.saveShared();
    this.g.bus.emit('pass:premium'); this.g.save();
  }
  async buyPremium() { this.rollSeason(); return this.premium || this.g.monetization.purchase(this.cfg.product); }
  skipTier() {
    if (this.tier >= PASS_RULES.tiers || !this.g.keys.spend(PASS_RULES.skipKeys)) return false;
    this.addXp((this.tier + 1) * PASS_RULES.xpPerTier - this.xp);
    this.g.save();
    return true;
  }

  serialize() { return { season: this.season, start: this.start, xp: this.xp, premium: this.premium, claimed: this.claimed, titles: this.titles, daily: this.daily, weekly: this.weekly, pendingProjects: this.pendingProjects }; }
  apply(d = {}) {
    const n = (v, f) => (Number.isFinite(v) ? v : f);
    const tiers = (a) => (Array.isArray(a) ? a.filter((t) => Number.isInteger(t) && t >= 1 && t <= PASS_RULES.tiers) : []);
    this.season = typeof d.season === 'string' ? d.season : this.cfg.id;
    this.start = n(d.start, this.cfg.start);
    this.xp = Math.max(0, Math.min(n(d.xp, 0), PASS_RULES.tiers * PASS_RULES.xpPerTier));
    this.premium = !!d.premium;
    this.claimed = { free: tiers(d.claimed?.free), prem: tiers(d.claimed?.prem) };
    this.titles = (Array.isArray(d.titles) ? d.titles : []).filter((x) => typeof x === 'string').slice(0, 20);
    const box = (b, pool) => (b && typeof b.key === 'string' && Array.isArray(b.list)
      ? { key: b.key, list: b.list.filter((m) => pool.some((x) => x.id === m?.id)).map((m) => ({ id: m.id, n: Math.max(1, n(m.n, 1)), p: Math.max(0, n(m.p, 0)), done: !!m.done })) } : null);
    this.daily = box(d.daily, DAILY_MISSIONS); this.weekly = box(d.weekly, WEEKLY_MISSIONS);
    this.pendingProjects = (Array.isArray(d.pendingProjects) ? d.pendingProjects : []).filter((p) => PROJECTS[p]);
    this.rollSeason(); this.rollMissions();
    if (!this.premium && this.sharedPremium()) this.premium = true;
  }
}
