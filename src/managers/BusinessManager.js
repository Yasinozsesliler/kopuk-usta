import { KEYS } from '../config/keys.js';
import { SUPPLIES, SUPPLY_RULES, BILL_RULES, BILL_TYPES, RATING_RULES, REPUTATION, PRICING } from '../config/business.js';
import { DAY_SEC, DAY_START_HOUR } from '../config/ambient.js';

const BILL_HOUR = 9;
let BID = 1;
// İşletme (v0.8, SEMT kapsamı): depo & tedarik, faturalar, müşteri puanı.
//   stock{id}: mevcut · orders[{item, qty, eta}] · auto: otomatik sipariş açık mı (Otomatik Tedarik yükseltmesi ile)
//   meter{water, power, revenue}: fatura dönemi sayaçları · bills[{id,type,amount,day,due,paid,late}] · autopay
//   ratings[]: son N iş yıldızı
export class BusinessManager {
  constructor(game) {
    this.g = game;
    this.reset();
    game.bus.on('stage:complete', ({ station, stage }) => this.onStage(station, stage));
    game.bus.on('customer:lost', () => this.addRep(REPUTATION.lost));
    game.bus.on('contract:done', () => this.addRep(REPUTATION.contract, 'Sözleşme'));
    game.bus.on('goals:all', () => this.addRep(REPUTATION.allGoals, 'Günlük hedefler'));
    game.bus.on('cash:changed', ({ delta, source }) => { if (delta > 0 && ['coin', 'tip', 'loyalty', 'project_auction', 'project_private', 'showcase_sell', 'transition'].includes(source)) this.meter.revenue += delta; });
  }

  reset() {
    this.stock = Object.fromEntries(Object.values(SUPPLIES).map((s) => [s.id, s.start]));
    this.orders = [];
    this.meter = { water: 0, power: 0, revenue: 0 };
    this.bills = [];
    this.autopay = false;
    this.ratings = [];
    this.rep = 0;           // v0.9b itibar puanı (semt kapsamı)
    this.priceTier = 'std'; // v1.0 fiyat seviyesi
    this.repToday = 0;
    this.lastDay = this.day;
    this.warned = {};
  }

  // ── Takvim ──
  get day() { return Math.floor((this.g.playTime / DAY_SEC * 24 + DAY_START_HOUR - BILL_HOUR) / 24); }

  // ── Depo ──
  capacity() { return Math.round(SUPPLY_RULES.baseCapacity * this.g.upgrades.effect('depot')); }
  level(id) { return this.stock[id] / this.capacity(); }
  incoming(id) { return this.orders.filter((o) => o.item === id).reduce((a, o) => a + o.qty, 0); }
  lowCount() { return Object.keys(SUPPLIES).filter((id) => this.stock[id] <= 2).length; }

  /** Bu adım için gereken malzeme (yoksa null) */
  needFor(stage, work) {
    for (const s of Object.values(SUPPLIES)) {
      if (s.use[stage.id]) return s.id;
      if (stage.id === 'parts' && s.perPart) return s.id;
      if (stage.id === 'repair' && s.repair && work?.order?.repairs.some((r) => s.repair[r.id])) return s.id;
    }
    return null;
  }
  /** Station.effPower çarpanı: malzeme yoksa adım çok yavaş + gecikmiş fatura cezası */
  powerMult(stage, work) {
    let m = this.overdue ? BILL_RULES.penalty.power : 1;
    const need = stage && this.needFor(stage, work);
    if (need && this.stock[need] <= 0) {
      m *= SUPPLY_RULES.emptyPowerMult;
      if (work) work.noSupply = true;
      if (!this.warned[need] || this.g.playTime - this.warned[need] > 25) {
        this.warned[need] = this.g.playTime;
        this.g.bus.emit('supply:empty', { item: SUPPLIES[need] });
      }
    }
    return m;
  }

  onStage(station, stage) {
    const w = station.work;
    // malzeme düş
    for (const s of Object.values(SUPPLIES)) {
      let n = s.use[stage.id] || 0;
      if (stage.id === 'parts' && s.perPart) n += w?.parts?.spots.length || 0;
      if (stage.id === 'repair' && s.repair) n += (w?.order?.repairs || []).reduce((a, r) => a + (s.repair[r.id] || 0), 0);
      if (n) this.stock[s.id] = Math.max(0, this.stock[s.id] - n);
    }
    // sayaçlar
    if (BILL_RULES.water.stages.includes(stage.id)) this.meter.water += BILL_RULES.water.perStage;
    this.meter.power += BILL_RULES.power.perStageTier * station.tier;
    this.autoOrder();
  }

  orderCost(id, express = false) { return Math.round(SUPPLIES[id].pack.price * this.g.districts.costMult() * (express ? SUPPLY_RULES.expressMult : 1)); }
  canOrder(id) { return this.stock[id] + this.incoming(id) < this.capacity(); }
  /** Sipariş ver: normal (kargo bekler) ya da ekspres (anında, pahalı). Paket kapasiteyi aşarsa kalan kadar gelir. */
  order(id, express = false) {
    const s = SUPPLIES[id];
    if (!s || !this.canOrder(id)) return 'full';
    const cost = this.orderCost(id, express);
    if (!this.g.economy.spend(cost)) return 'cash';
    const qty = Math.min(s.pack.qty, this.capacity() - this.stock[id] - this.incoming(id));
    if (express) { this.stock[id] += qty; this.g.bus.emit('supply:delivered', { item: s, qty, express: true }); }
    else {
      const [a, b] = SUPPLY_RULES.deliverySec;
      this.orders.push({ item: id, qty, eta: a + Math.random() * (b - a) });
      this.g.bus.emit('supply:ordered', { item: s, qty });
    }
    return 'ok';
  }
  /** v1.1 ödüllü: bir paket bedava ve anında */
  freeExpress(id) {
    const s = SUPPLIES[id]; if (!s || !this.canOrder(id)) return false;
    const qty = Math.min(s.pack.qty, this.capacity() - this.stock[id] - this.incoming(id));
    this.stock[id] += qty; this.g.bus.emit('supply:delivered', { item: s, qty, express: true }); return true;
  }
  /** v1.1 🔑: rafı tamamen doldur */
  keyFill(id) {
    const s = SUPPLIES[id]; if (!s || this.stock[id] >= this.capacity() || !this.g.keys.spend(KEYS.cost.cargo)) return false;
    const qty = this.capacity() - this.stock[id];
    this.stock[id] = this.capacity(); this.g.bus.emit('supply:delivered', { item: s, qty, express: true }); this.g.save(); return true;
  }
  autoOrder() {
    if (!this.g.upgrades.has('autoOrder')) return;
    for (const s of Object.values(SUPPLIES)) {
      if (this.stock[s.id] + this.incoming(s.id) < this.capacity() * SUPPLY_RULES.autoBelow && this.g.economy.canAfford(this.orderCost(s.id))) this.order(s.id);
    }
  }

  // ── Faturalar ──
  get unpaid() { return this.bills.filter((b) => !b.paid); }
  get unpaidTotal() { return this.unpaid.reduce((a, b) => a + b.amount, 0); }
  get overdue() { return this.bills.some((b) => !b.paid && this.day > b.due); }
  rentPerDay() { return Math.round(BILL_RULES.rentBase * this.g.districts.costMult()); }
  /** Bu dönem tahmini fatura (canlı sayaç) */
  estimate() {
    const bays = this.g.stations.list.filter((s) => s.unlocked && this.g.stations.zoneUnlocked(s.zone)).length;
    return {
      rent: this.rentPerDay(),
      water: Math.round(this.meter.water),
      power: Math.round(this.meter.power + bays * BILL_RULES.power.perBayDay),
      tax: Math.round(this.meter.revenue * BILL_RULES.taxRate),
    };
  }
  issueBills(day) {
    const est = this.estimate();
    for (const [type, amount] of Object.entries(est)) {
      if (amount <= 0) continue;
      this.bills.push({ id: BID++, type, amount, day, due: day + BILL_RULES.dueDays, paid: false, late: false });
    }
    this.meter = { water: 0, power: 0, revenue: 0 };
    this.bills = this.bills.filter((b) => !b.paid || day - b.day < 4).slice(-24);   // ödenmiş eskileri at
    this.g.bus.emit('bills:issued', { day, total: Object.values(est).reduce((a, b) => a + b, 0) });
    if (this.autopay) this.payAll(true);
  }
  pay(id) {
    const b = this.bills.find((x) => x.id === id && !x.paid);
    if (!b || !this.g.economy.spend(b.amount)) return false;
    b.paid = true;
    this.g.bus.emit('bill:paid', { bill: b });
    return true;
  }
  payAll(silent = false) {
    let ok = true;
    for (const b of [...this.unpaid].sort((x, y) => x.due - y.due)) if (!this.pay(b.id)) ok = false;
    if (!silent) this.g.bus.emit('bills:paidAll', { ok });
    return ok;
  }

  // ── İtibar (v0.9b) ──
  get repLevel() { const L = REPUTATION.levels; let i = 0; while (i + 1 < L.length && this.rep >= L[i + 1]) i++; return i + 1; }
  get repName() { return REPUTATION.names[this.repLevel - 1]; }
  /** Sonraki seviyeye ilerleme 0..1 */
  get repProgress() { const L = REPUTATION.levels, i = this.repLevel - 1; return i + 1 >= L.length ? 1 : (this.rep - L[i]) / (L[i + 1] - L[i]); }
  /** Müşteri akışı: itibar düşükken sakin, yükseldikçe kalabalık */
  repFlow() { return REPUTATION.flow.base + REPUTATION.flow.perLevel * (this.repLevel - 1); }
  repVip() { return (1 + REPUTATION.vipPerLevel * (this.repLevel - 1)) * this.price().vip; }
  // ── Fiyat (v1.0) ──
  price() { return PRICING[this.priceTier] || PRICING.std; }
  canPrice(id) { return !!PRICING[id] && this.repLevel >= PRICING[id].needRep; }
  setPrice(id) { if (!this.canPrice(id) || id === this.priceTier) return false; this.priceTier = id; this.g.bus.emit('price:changed', { tier: PRICING[id] }); this.g.save(); return true; }
  addRep(n, why = '') {
    if (!n) return;
    const before = this.repLevel;
    this.rep = Math.max(0, this.rep + n); this.repToday += n;
    if (this.repLevel > before) this.g.bus.emit('rep:levelUp', { level: this.repLevel, name: this.repName });
    else if (this.repLevel < before) this.g.bus.emit('rep:levelDown', { level: this.repLevel, name: this.repName });
  }

  // ── Müşteri puanı ──
  addRating(stars) { const t = this.price().stars || REPUTATION.stars; this.addRep(t[stars] ?? 0); this.ratings.push(stars); if (this.ratings.length > RATING_RULES.window) this.ratings.shift(); }
  get rating() { return this.ratings.length ? this.ratings.reduce((a, b) => a + b, 0) / this.ratings.length : 0; }
  /** Müşteri akışı çarpanı: yüksek puan +%10, düşük puan −%10, gecikmiş fatura −%25 */
  spawnMult() {
    const r = this.rating, R = RATING_RULES;
    let m = this.price().spawn * (this.ratings.length >= 5 ? (r >= R.highBonus.min ? R.highBonus.spawn : r <= R.lowPenalty.max ? R.lowPenalty.spawn : 1) : 1);
    if (this.overdue) m *= BILL_RULES.penalty.spawn;
    return m;
  }

  update(dt) {
    for (const o of this.orders) o.eta -= dt;
    const arrived = this.orders.filter((o) => o.eta <= 0);
    if (arrived.length) {
      this.orders = this.orders.filter((o) => o.eta > 0);
      for (const o of arrived) { this.stock[o.item] = Math.min(this.capacity(), this.stock[o.item] + o.qty); this.g.bus.emit('supply:delivered', { item: SUPPLIES[o.item], qty: o.qty }); }
    }
    const d = this.day;
    if (d > this.lastDay) {
      // gecikme bedeli: vadesi geçen her fatura bir kez
      for (const b of this.unpaid) if (d > b.due && !b.late) { b.late = true; b.amount = Math.round(b.amount * (1 + BILL_RULES.lateFee)); this.g.bus.emit('bill:late', { bill: b }); }
      for (let k = this.lastDay + 1; k <= d; k++) this.issueBills(k);
      this.lastDay = d;
    }
  }

  serialize() {
    return { stock: { ...this.stock }, orders: this.orders.map((o) => ({ ...o })), meter: { ...this.meter }, bills: this.bills.map((b) => ({ ...b })),
      autopay: this.autopay, ratings: [...this.ratings], lastDay: this.lastDay, rep: this.rep, repToday: this.repToday, priceTier: this.priceTier };
  }
  apply(d) {
    this.reset();
    if (!d || typeof d !== 'object') return;
    const num = (v, def = 0) => (Number.isFinite(v) && v >= 0 ? v : def);
    for (const id of Object.keys(SUPPLIES)) if (d.stock && Number.isFinite(d.stock[id])) this.stock[id] = Math.max(0, Math.min(this.capacity(), Math.floor(d.stock[id])));
    this.orders = (Array.isArray(d.orders) ? d.orders : []).filter((o) => SUPPLIES[o?.item] && num(o.qty) > 0).map((o) => ({ item: o.item, qty: Math.floor(o.qty), eta: Math.min(num(o.eta, 5), 60) }));
    if (d.meter) this.meter = { water: num(d.meter.water), power: num(d.meter.power), revenue: num(d.meter.revenue) };
    this.bills = (Array.isArray(d.bills) ? d.bills : []).filter((b) => BILL_TYPES[b?.type] && num(b.amount) > 0)
      .map((b) => ({ id: BID++, type: b.type, amount: Math.round(b.amount), day: Math.floor(num(b.day)), due: Math.floor(num(b.due)), paid: !!b.paid, late: !!b.late })).slice(-24);
    this.autopay = !!d.autopay;
    this.rep = num(d.rep); this.priceTier = PRICING[d.priceTier] ? d.priceTier : 'std'; this.repToday = Number.isFinite(d.repToday) ? d.repToday : 0;
    this.ratings = (Array.isArray(d.ratings) ? d.ratings : []).filter((r) => r >= 1 && r <= 5).slice(-RATING_RULES.window);
    // Kayıttaki gün, oyun süresiyle uyumlu değilse (eski kayıt) bugünden başla — geriye dönük fatura kesilmez
    this.lastDay = Number.isFinite(d.lastDay) && d.lastDay <= this.day ? Math.max(d.lastDay, this.day - 1) : this.day;
  }
}
