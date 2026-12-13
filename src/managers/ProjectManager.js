import { PROJECTS, PARTS, PROJECT_RULES, CONDITIONS, DEAL_RULES } from '../config/projects.js';
import { KEYS } from '../config/keys.js';
import { VEHICLES, RARITY } from '../config/vehicles.js';
import { Vehicle } from '../entities/Vehicle.js';
import { fmtMoney } from '../utils/math.js';

let UID = 1;
// Hurda Alım-Satım & Proje Araçları (v0.7, GLOBAL).
//   owned: [{ uid, id, state: 'idle'|'working'|'done', perfect, mods }] · inventory: { partId: adet } · finished: toplam
// Akış: Hurda Pazarı'ndan al → (gerekli özel parça) → Atölyeye al (hurda kuyruğunun başı) → bitince karar:
//   Vitrin (nadirlik bonusu) · Açık artırma (değer × 0,8–1,55, 3 teklif) · Özel alıcı (değer × 1,12 sabit)
export class ProjectManager {
  constructor(game) {
    this.g = game;
    this.owned = []; this.inventory = {}; this.finished = 0; this.pending = [];
    this.listings = []; this.listDay = -1; this.sale = null; this.deals = 0;
    game.bus.on('vehicle:serviced', (e) => this.onServiced(e));
    game.bus.on('day:start', () => this.refreshListings());
  }

  // ── v1.1 İlanlar · Ekspertiz · Pazarlık ──
  rnd(a, b) { return a + Math.random() * (b - a); }
  round50(n) { return Math.max(50, Math.round(n / 50) * 50); }
  pickCond() {
    let r = Math.random() * Object.values(CONDITIONS).reduce((a, c) => a + c.w, 0);
    for (const c of Object.values(CONDITIONS)) if ((r -= c.w) <= 0) return c.id;
    return 'orta';
  }
  rollExtra(d, cond) {
    const pool = DEAL_RULES.extraPool.filter((x) => !d.repairs.includes(x)).sort(() => Math.random() - 0.5);
    return pool.slice(0, CONDITIONS[cond].extra);
  }
  makeListing(id) {
    const d = PROJECTS[id], cond = this.pickCond(), R = DEAL_RULES;
    const ask = this.round50(d.cost * this.rnd(...R.askRange) * this.g.districts.costMult());
    return { lid: UID++, id, ask, cond, extra: this.rollExtra(d, cond), inspected: 0, min: this.round50(ask * this.rnd(...R.sellerMin)),
      patience: R.patience, counter: null, walked: false, hint: false };
  }
  /** Yeni oyun günü (ya da ilk açılış) → 3 yeni ilan; force → anahtarla yenileme */
  refreshListings(force = false) {
    const day = this.g.days?.day ?? 0;
    if (!force && this.listDay === day && this.listings.length) return;
    this.listDay = day;
    const pool = this.catalog().map((d) => d.id).sort(() => Math.random() - 0.5);
    this.listings = pool.slice(0, DEAL_RULES.listings).map((id) => this.makeListing(id));
  }
  relist() {
    if (!this.g.keys.spend(KEYS.cost.relist)) return false;
    this.refreshListings(true); this.g.save(); return true;
  }
  listing(lid) { return this.listings.find((l) => l.lid === lid); }
  inspectFee(l) { return this.round50(l.ask * DEAL_RULES.inspectFee); }
  /** deep=false → ₺ temel ekspertiz (durum) · deep=true → 🔑 detaylı (arızalar + değer) */
  inspect(lid, deep = false) {
    const l = this.listing(lid);
    if (!l || l.walked || l.inspected >= (deep ? 2 : 1)) return false;
    if (deep ? !this.g.keys.spend(KEYS.cost.deepInspect) : !this.g.economy.spend(this.inspectFee(l))) return false;
    l.inspected = deep ? 2 : 1;
    this.g.bus.emit('deal:inspected', { listing: l, deep });
    this.g.save();
    return true;
  }
  /** Satıcının fiilî tabanı: "Yorgun" ekspertiz raporu gösterilmişse −%10 */
  effMin(l) { return this.round50(l.min * (l.inspected >= 1 && l.cond === 'kotu' ? 1 - DEAL_RULES.badLeverage : 1)); }
  hint(lid) {
    const l = this.listing(lid);
    if (!l || l.hint || l.walked || !this.g.keys.spend(KEYS.cost.hint)) return false;
    l.hint = true; this.g.save(); return true;
  }
  hintRange(l) { const m = this.effMin(l); return [this.round50(m * 0.95), this.round50(m * 1.07)]; }
  /** Teklif ver → { result: 'accept'|'counter'|'walk'|'cash'|'full', price } */
  offer(lid, pct) {
    const l = this.listing(lid);
    if (!l || l.walked) return { result: 'walk' };
    if (this.full) return { result: 'full' };
    const price = this.round50(l.ask * pct), min = this.effMin(l);
    if (price >= min) return this.buyListing(l, price);
    l.patience--;
    if (l.patience <= 0) { l.walked = true; l.counter = null; this.g.bus.emit('deal:walked', { listing: l }); this.g.save(); return { result: 'walk' }; }
    const prev = l.counter ?? l.ask;
    l.counter = Math.max(min, this.round50(prev - (prev - price) * 0.35));
    this.g.save();
    return { result: 'counter', price: l.counter };
  }
  acceptCounter(lid) { const l = this.listing(lid); return l?.counter && !l.walked ? this.buyListing(l, l.counter) : { result: 'walk' }; }
  buyAtAsk(lid) { const l = this.listing(lid); return l && !l.walked ? this.buyListing(l, l.counter ?? l.ask) : { result: 'walk' }; }
  buyListing(l, price) {
    if (this.full) return { result: 'full' };
    if (!this.g.economy.spend(price)) return { result: 'cash', price };
    const d = PROJECTS[l.id];
    this.owned.push({ uid: UID++, id: l.id, state: 'idle', cond: l.cond, extra: l.extra.slice(), paid: price });
    this.listings = this.listings.filter((x) => x !== l);
    this.deals++;
    this.g.inbox.push('Hurda Pazarı', '🤝', `${d.name} ${fmtMoney(price)}'ye senin! (istek ${fmtMoney(l.ask)})`, 'project');
    this.g.bus.emit('deal:bought', { def: d, price, ask: l.ask });
    this.g.save();
    return { result: 'accept', price };
  }
  /** Bedava proje ekle (Hurda Sahası ahır bulgusu). Yer yoksa false. */
  grantProject(id) {
    if (this.full || !PROJECTS[id]) return false;
    const cond = this.pickCond();
    this.owned.push({ uid: UID++, id, state: 'idle', cond, extra: this.rollExtra(PROJECTS[id], cond), paid: 0 });
    this.g.save();
    return true;
  }

  // Satış pazarlığı (Özel alıcı)
  startSale(uid) {
    const p = this.owned.find((o) => o.uid === uid);
    if (!p || p.state !== 'done') return null;
    if (this.sale?.uid === uid) return this.sale;
    const val = this.value(p), S = DEAL_RULES.sell;
    this.sale = { uid, val, offer: this.round50(val * this.rnd(...S.open)), max: this.round50(val * this.rnd(...S.max)), patience: S.patience, gone: false, last: null };
    return this.sale;
  }
  /** mult: değerin katı olarak istenen fiyat → { result: 'accept'|'counter'|'walk', price } */
  askSale(mult) {
    const s = this.sale; if (!s || s.gone) return { result: 'walk' };
    const ask = this.round50(s.val * mult);
    if (ask <= s.max) { const text = this.decide(s.uid, 'private', ask); return { result: 'accept', price: ask, text }; }
    s.patience--;
    if (s.patience <= 0) { s.gone = true; return { result: 'walk' }; }
    s.offer = Math.max(s.offer, this.round50(s.offer + (Math.min(ask, s.max) - s.offer) * 0.55));
    s.last = ask;
    return { result: 'counter', price: s.offer };
  }
  acceptSale() { const s = this.sale; if (!s || s.gone) return null; return this.decide(s.uid, 'private', s.offer); }

  // ── Parçalar ──
  partCount(id) { return this.inventory[id] || 0; }
  addPart(id, why = '') {
    if (!PARTS[id]) return;
    this.inventory[id] = this.partCount(id) + 1;
    this.g.bus.emit('part:gained', { part: PARTS[id], why });
  }
  marketParts() { return Object.values(PARTS).filter((p) => p.market?.district === this.g.districts.activeId); }
  buyPart(id) {
    const p = PARTS[id];
    if (!p?.market || p.market.district !== this.g.districts.activeId || !this.g.economy.spend(Math.round(p.market.price * this.g.districts.costMult()))) return false;
    this.addPart(id, 'Hurda Pazarı');
    this.g.save();
    return true;
  }
  partPrice(p) { return Math.round(p.market.price * this.g.districts.costMult()); }

  // ── Projeler ──
  catalog() { return Object.values(PROJECTS).filter((d) => !d.barn); }
  get full() { return this.owned.length >= PROJECT_RULES.maxOwned; }
  buy(id) {
    const d = PROJECTS[id];
    if (!d || this.full || !this.g.economy.spend(d.cost)) return false;
    this.owned.push({ uid: UID++, id, state: 'idle' });
    this.g.inbox.push('Hurda Pazarı', '🏚️', `${d.name} senin! Atölyeye almak için Hurda Pazarı > Projelerim.`, 'project');
    this.g.save();
    return true;
  }
  /** Başlatma engeli (metin) ya da null */
  blocker(p) {
    const d = PROJECTS[p.id];
    if (p.state !== 'idle') return p.state === 'working' ? 'Atölyede' : 'Karar bekliyor';
    if (!this.g.stations.zoneUnlocked('scrap')) return 'Önce Hurda Alanı\'nı aç';
    if (this.owned.some((o) => o.state === 'working')) return 'Atölyede başka proje var';
    if (d.needs && !this.partCount(d.needs)) return `Gerekli: ${PARTS[d.needs].name}`;
    return null;
  }
  start(uid) {
    const p = this.owned.find((o) => o.uid === uid);
    if (!p || this.blocker(p)) return false;
    const d = PROJECTS[p.id];
    if (d.needs) this.inventory[d.needs]--;
    const cls = { ...VEHICLES.scrap, name: d.name, shape: d.shape, reward: Math.round(d.value * 0.08), parts: 3, resistance: 1.15, colors: [d.color] };
    const v = new Vehicle(this.g, 'scrap', 'standard', 'standard', {
      cls, color: d.color, project: p.uid,
      order: { repairs: [...d.repairs, ...(p.extra || [])].map((x) => ({ id: x })), mods: d.mods.map((m) => ({ ...m })) },
    });
    this.g.spawner.enqueue(v, true);
    p.state = 'working';
    this.g.bus.emit('project:started', { def: d });
    this.g.save();
    return true;
  }

  /** Semt değişince kuyruktaki proje aracı silinir → proje beklemeye döner, parça iade. */
  abortWorking() {
    for (const p of this.owned) if (p.state === 'working') {
      p.state = 'idle';
      const need = PROJECTS[p.id].needs; if (need) this.inventory[need] = this.partCount(need) + 1;
    }
  }

  value(p) {
    const d = PROJECTS[p.id];
    const part = Math.min(PROJECT_RULES.partBonusCap, d.needs ? PARTS[d.needs].valueBonus : 0);
    return Math.round(d.value * (CONDITIONS[p.cond]?.valueMult ?? 1) * (1 + (p.perfect ? PROJECT_RULES.perfectBonus : 0) + part) * this.g.mastery.mult('project') * this.g.districts.rewardMult());
  }

  onServiced({ vehicle, tip }) {
    // Parça Avcısı (ustalık): normal hurda işinden özel parça çıkabilir
    if (!vehicle.project && vehicle.zone === 'scrap' && Math.random() < this.g.mastery.effect('partFind')) {
      const pool = Object.values(PARTS).filter((x) => x.market);
      this.addPart(pool[Math.floor(Math.random() * pool.length)].id, 'hurdadan çıktı');
    }
    if (!vehicle.project) return;
    const p = this.owned.find((o) => o.uid === vehicle.project);
    if (!p) return;
    p.state = 'done'; p.perfect = tip > 0;
    this.pending.push(p.uid);
  }

  /** Karar modalı (UI müsaitse) */
  update() {
    if (!this.pending.length || this.g.ui.modalOpen || this.g.monetization.busy) return;
    const p = this.owned.find((o) => o.uid === this.pending.shift());
    if (p) this.g.ui.showProjectDecision(p);
  }

  /** choice: 'showcase' | 'auction' | 'private' → sonuç metni */
  decide(uid, choice, opt = null) {
    const i = this.owned.findIndex((o) => o.uid === uid);
    if (i < 0) return null;
    const p = this.owned[i], d = PROJECTS[p.id], val = this.value(p), A = PROJECT_RULES.auction;
    let text;
    if (choice === 'showcase' && this.g.showcase.canPlace({ rarity: d.rarity })) {
      this.g.showcase.place({ rarity: d.rarity, color: d.color });
      text = `${d.name} vitrinde: tüm kazanç +%${Math.round(RARITY[d.rarity].showcaseBonus * 100)}`;
    } else if (choice === 'auction') {
      const bids = Array.from({ length: A.bidders + (opt?.extraBid ? 1 : 0) }, () => Math.round(val * (A.min + Math.random() * (A.max - A.min))));
      const best = Math.max(...bids);
      this.g.economy.add(best, 'project_auction');
      text = `Teklifler: ${bids.map(fmtMoney).join(' · ')} → ${fmtMoney(best)} ile satıldı`;
    } else {
      const price = typeof opt === 'number' ? opt : Math.round(val * PROJECT_RULES.privateBuyer);
      this.g.economy.add(price, 'project_private');
      text = `Pazarlık bitti: özel alıcıya ${fmtMoney(price)} ile satıldı`;
    }
    this.owned.splice(i, 1);
    if (this.sale?.uid === uid) this.sale = null;
    this.finished++;
    this.g.mastery.grant(2, `${d.name} projesi`);
    this.g.inbox.push('Hurda Pazarı', '🏚️', text, 'project');
    this.g.bus.emit('project:finished', { def: d, choice, text });
    this.g.save();
    return text;
  }

  serialize() {
    return { owned: this.owned.map(({ uid, id, state, perfect, cond, extra, paid }) => ({ uid, id, state, perfect: !!perfect, cond, extra, paid })), inventory: this.inventory, finished: this.finished,
      listings: this.listings, listDay: this.listDay, deals: this.deals };
  }
  apply(d = {}) {
    this.inventory = {};
    for (const [k, n] of Object.entries(d.inventory || {})) if (PARTS[k] && Number.isFinite(n) && n > 0) this.inventory[k] = Math.floor(n);
    this.owned = [];
    for (const o of Array.isArray(d.owned) ? d.owned : []) {
      if (!o || !PROJECTS[o.id] || this.owned.length >= PROJECT_RULES.maxOwned) continue;
      let state = ['idle', 'working', 'done'].includes(o.state) ? o.state : 'idle';
      if (state === 'working') { state = 'idle'; const need = PROJECTS[o.id].needs; if (need) this.inventory[need] = this.partCount(need) + 1; } // yarım proje: parça iade, baştan
      const cond = CONDITIONS[o.cond] ? o.cond : 'orta';
      const extra = (Array.isArray(o.extra) ? o.extra : []).filter((x) => DEAL_RULES.extraPool.includes(x)).slice(0, 2);
      this.owned.push({ uid: UID++, id: o.id, state, perfect: !!o.perfect, cond, extra, paid: Number.isFinite(o.paid) ? o.paid : PROJECTS[o.id].cost });
    }
    this.listings = (Array.isArray(d.listings) ? d.listings : []).filter((l) => l && PROJECTS[l.id] && !PROJECTS[l.id].barn && CONDITIONS[l.cond] && Number.isFinite(l.ask) && Number.isFinite(l.min))
      .slice(0, DEAL_RULES.listings).map((l) => ({ lid: UID++, id: l.id, ask: l.ask, cond: l.cond, extra: (Array.isArray(l.extra) ? l.extra : []).filter((x) => DEAL_RULES.extraPool.includes(x)),
        inspected: Math.min(2, Math.max(0, l.inspected | 0)), min: l.min, patience: Math.max(0, l.patience | 0), counter: Number.isFinite(l.counter) ? l.counter : null, walked: !!l.walked, hint: !!l.hint }));
    this.listDay = Number.isFinite(d.listDay) ? d.listDay : -1;
    this.deals = Number.isFinite(d.deals) ? d.deals : 0;
    this.sale = null;
    this.pending = this.owned.filter((o) => o.state === 'done').map((o) => o.uid);
    this.finished = Number.isFinite(d.finished) ? Math.max(0, Math.floor(d.finished)) : 0;
  }
}
