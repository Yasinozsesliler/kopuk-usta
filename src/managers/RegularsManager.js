import { REGULARS, REGULAR_RULES } from '../config/regulars.js';
import { Vehicle } from '../entities/Vehicle.js';
import { pickWeighted } from '../utils/math.js';

// Müdavim müşteriler (v0.7, GLOBAL ilerleme). Her müdavimin 2-3 ziyaretlik serisi var; ziyaretler sırayla gelir.
//   state[id] = { step, done, lastAt (oyun süresi), visits }
// Ziyaret bitince: sadakat bahşişi (sıra × ödülün %25'i) · seri bitince: rozet + özel parça + 1 UP + mesaj
export class RegularsManager {
  constructor(game) {
    this.g = game;
    this.state = {};
    this.badges = [];
    this.timer = REGULAR_RULES.firstAfterSec;
    game.bus.on('vehicle:serviced', (e) => this.onServiced(e));
    game.bus.on('customer:lost', ({ vehicle }) => {
      const r = vehicle.regular; if (!r) return;
      this.st(r.id).lastAt = this.g.playTime;
      const d = REGULARS[r.id];
      this.g.inbox.push(d.name, d.avatar, 'Bugün çok bekledim usta, başka zaman gelirim…', 'regular');
    });
  }

  st(id) { return (this.state[id] ||= { step: 0, done: false, lastAt: -1e9, visits: 0 }); }
  def(id) { return REGULARS[id]; }
  all() { return Object.values(REGULARS).map((d) => ({ d, s: this.st(d.id) })); }

  present(id) { return this.g.spawner.vehicles.some((v) => v.regular?.id === id && !v.removed); }

  eligible() {
    const g = this.g, A = g.ambient, now = g.playTime;
    return Object.values(REGULARS).filter((d) => {
      const s = this.st(d.id);
      if (s.done || !d.districts.includes(g.districts.activeId) || now - s.lastAt < REGULAR_RULES.cooldownSec || this.present(d.id)) return false;
      const step = d.steps[s.step];
      return g.stations.zoneUnlocked(step.zone);   // tanıdık müşteri kuyruk dolu olsa da sıraya girer (sabırlı)
    }).map((d) => [d.id, (A.isNight ? d.nightBias || 1 : 1) * (A.raining ? d.rainBias || 1 : 1)]);
  }

  update(dt) {
    if (this.g.playTime < REGULAR_RULES.firstAfterSec || this.g.tutorial.active || !this.g.days.acceptsCustomers) return;
    this.timer -= dt;
    if (this.timer > 0) return;
    const [a, b] = REGULAR_RULES.checkEverySec;
    this.timer = a + Math.random() * (b - a);
    const pool = this.eligible();
    if (pool.length) this.spawn(pickWeighted(pool));
  }

  spawn(id) {
    const d = REGULARS[id], s = this.st(id), step = d.steps[s.step];
    const v = new Vehicle(this.g, step.cls, step.customer || 'standard', step.rarity || 'standard', {
      color: d.color, regular: { id, step: s.step },
      order: { repairs: (step.repairs || []).map((x) => ({ id: x })), mods: (step.mods || []).map((m) => ({ ...m })) },
    });
    this.g.spawner.enqueue(v);
    this.g.inbox.push(d.name, d.avatar, step.msg, 'regular');
    this.g.bus.emit('regular:arrived', { def: d, step: s.step, vehicle: v });
    return v;
  }

  onServiced({ vehicle, reward, station }) {
    const r = vehicle.regular; if (!r) return;
    const d = REGULARS[r.id], s = this.st(r.id);
    if (s.done || r.step !== s.step) return;
    const loyalty = Math.round(reward * REGULAR_RULES.tipPerStep * (s.step + 1) * (s.step === d.steps.length - 1 ? d.reward.tipMult : 1));
    s.visits++; s.lastAt = this.g.playTime;
    this.g.inbox.push(d.name, d.avatar, d.steps[s.step].done, 'regular');
    s.step++;
    const finished = s.step >= d.steps.length;
    if (finished) {
      s.done = true;
      this.badges.push(d.reward.badge);
      this.g.projects.addPart(d.reward.part, `${d.name} hediyesi`);
      this.g.mastery.grant(1, `${d.name} serisi`);
      this.g.inbox.push(d.name, d.avatar, `Sana "${d.reward.badge}" rozetini ve bir hediye bıraktım. Garaj'a bak!`, 'regular');
    }
    this.g.bus.emit('regular:visit', { def: d, step: s.step, finished, loyalty, station });
    // Sadakat bahşişi: odaktaysa uçan para (FeedbackDirector), değilse yığına
    if (loyalty > 0) { if (station === this.g.stations.focused) this.g.economy.add(loyalty, 'loyalty'); else station.pile += loyalty; }
  }

  serialize() { return { state: this.state, badges: this.badges }; }
  apply(d = {}) {
    this.state = {};
    for (const [id, s] of Object.entries(d.state || {})) {
      const def = REGULARS[id]; if (!def || !s || typeof s !== 'object') continue;
      const step = Math.max(0, Math.min(def.steps.length, Math.floor(Number(s.step) || 0)));
      this.state[id] = { step, done: step >= def.steps.length, lastAt: -1e9, visits: Math.max(0, Math.floor(Number(s.visits) || 0)) };
    }
    this.badges = (Array.isArray(d.badges) ? d.badges : []).filter((b) => typeof b === 'string').slice(0, 20);
    this.timer = REGULAR_RULES.firstAfterSec * 0.5;
  }
}
