import { DAY_RULES, THEMES, GOALS, GOAL_REWARD, CELEBRITIES } from '../config/days.js';
import { DAY_SEC, DAY_START_HOUR, WEATHER } from '../config/ambient.js';
import { Vehicle } from '../entities/Vehicle.js';
import { REPUTATION } from '../config/business.js';

// Gün döngüsü (v0.9, GLOBAL): açılış → gün içi (tema, sözleşme, 3 hedef, ünlü müşteri) → 22:30 son çağrı → 23:00 kapanış
// → içerideki işler bitince Gün Sonu Raporu → "Yeni güne başla" (07:00'a atla) → Günaydın kartı.
//   day: gün no (07:00'da artar) · state: 'open' | 'closing' | 'summary'
//   stats: gün içi sayaçlar · goals: [{id, target, progress, done}] · contract: {…, progress, done}
export class DayManager {
  constructor(game) {
    this.g = game;
    this.day = 0; this.state = 'open'; this.theme = THEMES.normal; this.goals = []; this.contract = null;
    this.stats = this.blankStats(); this.lastCall = false; this.celeb = null; this.history = [];
    const bus = game.bus;
    bus.on('vehicle:serviced', (e) => this.onServiced(e));
    bus.on('cash:changed', ({ delta, source }) => { if (delta > 0 && !['offline', 'iap', 'ad_topup', 'daily'].includes(source)) this.stats.earned += delta; });
    bus.on('social:posted', () => { this.stats.shares++; this.bump('share', 1); });
    bus.on('regular:visit', () => { this.stats.regulars++; this.bump('regular', 1); });
    bus.on('customer:lost', () => { this.stats.lost++; });
  }

  blankStats() { return { served: 0, earned: 0, tips: 0, stars: [], perfect: 0, shares: 0, regulars: 0, lost: 0, best: null, startFollowers: this.g?.social?.followers || 0, startUP: this.g?.mastery?.earned || 0 }; }

  // ── Saat ──
  get hour() { return this.g.ambient.hour; }
  /** Gün no: 07:00'da artar */
  calcDay() { return Math.floor((this.g.playTime / DAY_SEC * 24 + DAY_START_HOUR - DAY_RULES.openHour) / 24); }
  get isOpen() { return this.state === 'open'; }
  /** Spawner sorar: kapıdan yeni müşteri girebilir mi */
  get acceptsCustomers() { return this.state === 'open'; }

  ctx() {
    const g = this.g;
    return { day: this.day, bays: g.stations.list.filter((s) => s.unlocked && g.stations.zoneUnlocked(s.zone)).length,
      rewardMult: g.districts.rewardMult(), scrap: g.stations.zoneUnlocked('scrap'), playTime: g.playTime };
  }

  // ── Gün başlangıcı ──
  startDay(showCard = true) {
    const g = this.g, c = this.ctx();
    this.state = 'open'; this.lastCall = false;
    this.stats = this.blankStats();
    // Tema: ilk gün sıradan; sonra rastgele (hurda kapalıysa fuar yok, dün ile aynı olmasın)
    const pool = Object.values(THEMES).filter((t) => t.id !== this.theme?.id && (!t.mods.needsScrap || c.scrap));
    this.theme = this.day === 0 && g.spawner.servedCount < 3 ? THEMES.normal : pool[Math.floor(Math.random() * pool.length)];
    this.contract = { ...this.theme.contract, progress: 0, done: false, reward: Math.round(this.theme.contract.reward * c.rewardMult) };
    // 3 hedef (koşulu tutanlardan, tekrarsız)
    const avail = Object.values(GOALS).filter((x) => !x.need || x.need(c)).sort(() => Math.random() - 0.5).slice(0, DAY_RULES.goalsPerDay);
    this.goals = avail.map((x) => ({ id: x.id, target: x.t(c), progress: 0, done: false }));
    this.goalReward = GOAL_REWARD(c);
    if (this.theme.mods.forceRain) { this.g.ambient.weather = WEATHER.rain; this.g.ambient.weatherLeft = 120; }
    this.celeb = Math.random() < DAY_RULES.celebrityChance ? { at: DAY_RULES.openHour + 3 + Math.random() * 9, who: CELEBRITIES[Math.floor(Math.random() * CELEBRITIES.length)], spawned: false } : null;
    g.bus.emit('day:start', { day: this.day, theme: this.theme });
    if (showCard && !g.tutorial.active) setTimeout(() => g.ui.showMorning(), 500);
  }

  // ── Gün içi ──
  bump(id, n = 1, value = null) {
    for (const goal of this.goals) {
      if (goal.id !== id || goal.done) continue;
      goal.progress = value != null ? Math.max(goal.progress, value) : goal.progress + n;
      if (goal.progress >= goal.target) this.completeGoal(goal);
    }
  }
  completeGoal(goal) {
    goal.done = true; goal.progress = goal.target;
    this.g.economy.add(this.goalReward, 'daily');
    this.g.bus.emit('goal:done', { goal, def: GOALS[goal.id], reward: this.goalReward });
    if (this.goals.every((x) => x.done)) { this.g.mastery.grant(DAY_RULES.allGoalsBonusUP, 'Günlük hedefler'); this.g.bus.emit('goals:all'); }
  }

  onServiced({ vehicle, reward, tip, stars = 3 }) {
    const s = this.stats;
    s.served++; s.tips += tip || 0; s.stars.push(stars);
    if (tip > 0) s.perfect++;
    if (!s.best || reward + tip > s.best.value) s.best = { value: reward + tip, name: vehicle.cls.name, color: vehicle.color };
    this.bump('serve'); if (tip > 0) this.bump('perfect'); if (stars >= 5) this.bump('stars5');
    if (vehicle.order && vehicle.order.repairs.length + vehicle.order.mods.length > 0) this.bump('service');
    if (vehicle.zone === 'scrap') this.bump('scrap');
    this.bump('streak', 0, this.g.economy.streak);
    // sözleşme
    const C = this.contract; if (!C || C.done) return;
    const t = C.type, hit = t === 'serve' || (t.startsWith('cls:') && vehicle.classId === t.slice(4)) || (t.startsWith('customer:') && vehicle.customer.id === t.slice(9))
      || (t === 'mods' && vehicle.order?.mods.length > 0) || (t === 'scrapRare' && vehicle.zone === 'scrap' && vehicle.rarity.id !== 'standard');
    if (hit && ++C.progress >= C.target) {
      C.done = true;
      this.g.economy.add(C.reward, 'daily');
      if (C.up) this.g.mastery.grant(C.up, 'Günün sözleşmesi');
      this.g.bus.emit('contract:done', { contract: C, theme: this.theme });
    }
  }

  update() {
    const g = this.g, h = this.hour;
    if (this.state === 'summary') return;
    if (this.state === 'open') {
      this.bump('earn', 0, this.stats.earned);
      if (!this.lastCall && h >= DAY_RULES.lastCallHour && h < DAY_RULES.closeHour) { this.lastCall = true; g.bus.emit('day:lastCall'); }
      if (this.celeb && !this.celeb.spawned && h >= this.celeb.at && h < DAY_RULES.lastCallHour) this.spawnCelebrity();
      if (h >= DAY_RULES.closeHour || h < DAY_RULES.openHour) { this.state = 'closing'; g.bus.emit('day:close'); }
    }
    if (this.state === 'closing') {
      // Kapı kapandı: kuyruktakiler gönderilir (sabırları biter), içerideki işler bitince rapor
      const busy = g.stations.list.some((s) => (s.vehicle && ((s.work && !s.work.done) || s.hold || s.celebrate > 0 || s.dyno)) || s.reserved);
      for (const z of ['wash', 'scrap']) for (const v of [...g.spawner.queues[z]]) if (!v.project) {
        if (v.regular || v.appointment) g.inbox.push(v.regular ? v.regular.name || 'Müdavim' : v.appointment.name, '🌙', 'Kapanmışsınız, yarın uğrarım.', 'regular');
        g.spawner.removeFromQueue(v); v.fsm.change('leave');
      }
      const left = g.spawner.queues.wash.length + g.spawner.queues.scrap.length;
      if ((!busy && left === 0) || (h >= 1 && h < DAY_RULES.openHour)) this.showSummary();   // en geç 01:00'de rapor
    }
  }

  spawnCelebrity() {
    const g = this.g, who = this.celeb.who; this.celeb.spawned = true;
    if (!g.stations.zoneUnlocked('wash')) return;
    const cls = ['sedan', 'suv'][Math.floor(Math.random() * 2)];
    const v = new Vehicle(g, cls, 'vip', 'standard', { celebrity: who });
    g.spawner.enqueue(v, true);
    g.bus.emit('celebrity:arrived', { who });
  }

  // ── Gün sonu ──
  summary() {
    const s = this.stats, g = this.g;
    const avg = s.stars.length ? s.stars.reduce((a, b) => a + b, 0) / s.stars.length : 0;
    const bills = g.business.bills.filter((b) => b.day === g.business.day).reduce((a, b) => a + b.amount, 0);
    const night = g.workers.count > 0 ? g.workers.offlineEarnings(DAY_RULES.nightShiftSec) : 0;
    return { day: this.day, served: s.served, earned: s.earned, tips: s.tips, avg, perfect: s.perfect, shares: s.shares, regulars: s.regulars, lost: s.lost,
      best: s.best, followers: g.social.followers - s.startFollowers, up: g.mastery.earned - s.startUP, goals: this.goals, contract: this.contract, theme: this.theme,
      bills, unpaid: g.business.unpaidTotal, night, royalty: Math.round(g.franchise.royaltyPerDay()), rep: { level: g.business.repLevel, name: g.business.repName, today: g.business.repToday, progress: g.business.repProgress } };
  }
  showSummary() {
    if (this.state === 'summary') return;
    this.state = 'summary';
    const sum = this.summary();
    this.history.unshift({ day: sum.day, served: sum.served, earned: sum.earned, avg: +sum.avg.toFixed(2), theme: sum.theme.id });
    this.history.length = Math.min(this.history.length, 14);
    this.g.ui.showDaySummary(sum);
  }

  /** "Yeni güne başla": gece atlanır (07:00), gece vardiyası kazancı eklenir, yeni tema + hedefler */
  nextDay(nightEarnings = 0) {
    const g = this.g, H = this.hour;
    const hoursToOpen = (DAY_RULES.openHour - H + 24) % 24 || 24;
    if (hoursToOpen < 23.9) g.playTime += (hoursToOpen / 24) * DAY_SEC;
    if (nightEarnings > 0) g.economy.add(nightEarnings, 'offline');
    const royalty = g.franchise.payRoyalty();   // v1.1 franchise telifi
    g.business.addRep(REPUTATION.day, 'Gün tamamlandı');   // v0.9b: her biten gün itibar getirir
    g.business.repToday = 0;
    this.day = this.calcDay();
    g.ambient.reset();
    g.save();
    this.startDay(true);
    if (royalty > 0) setTimeout(() => g.ui.toast(`🏢 Franchise telifi +₺${royalty.toLocaleString('tr-TR')}`), 900);
    g.monetization.requestInterstitial('day_end');   // v1.1 doğal mola: gün sonu raporu kapandı
    const ask = () => { if (g.ui.modalOpen || g.monetization.busy) setTimeout(ask, 1500); else g.notify.maybeAsk(); };
    setTimeout(ask, 2500);
  }

  /** Kayıttan yükleme / semt değişimi: kapalı saatteysek sessizce sabaha geç */
  sync() {
    const h = this.hour;
    if (h >= DAY_RULES.closeHour || h < DAY_RULES.openHour) {
      const hoursToOpen = (DAY_RULES.openHour - h + 24) % 24;
      this.g.playTime += (hoursToOpen / 24) * DAY_SEC;
    }
    const d = this.calcDay();
    if (d !== this.day || !this.goals.length) { this.day = d; this.startDay(false); }
    else this.state = 'open';
  }

  serialize() {
    return { day: this.day, theme: this.theme.id, goals: this.goals, contract: this.contract, goalReward: this.goalReward, stats: { ...this.stats, stars: this.stats.stars.slice(-60) }, history: this.history };
  }
  apply(d = {}) {
    const num = (v) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
    this.day = num(d.day);
    this.theme = THEMES[d.theme] || THEMES.normal;
    this.goals = (Array.isArray(d.goals) ? d.goals : []).filter((x) => GOALS[x?.id]).slice(0, DAY_RULES.goalsPerDay)
      .map((x) => ({ id: x.id, target: Math.max(1, num(x.target)), progress: num(x.progress), done: !!x.done }));
    const c = d.contract;
    this.contract = c && typeof c.type === 'string' ? { ...this.theme.contract, progress: num(c.progress), done: !!c.done, reward: num(c.reward) || this.theme.contract.reward } : null;
    this.goalReward = num(d.goalReward) || 60;
    const s = d.stats && typeof d.stats === 'object' ? d.stats : {};
    this.stats = { ...this.blankStats(), ...Object.fromEntries(['served', 'earned', 'tips', 'perfect', 'shares', 'regulars', 'lost', 'startFollowers', 'startUP'].map((k) => [k, num(s[k])])),
      stars: (Array.isArray(s.stars) ? s.stars : []).filter((x) => x >= 1 && x <= 5), best: s.best && typeof s.best.name === 'string' ? s.best : null };
    this.history = (Array.isArray(d.history) ? d.history : []).slice(0, 14);
    this.celeb = null;
  }
}
