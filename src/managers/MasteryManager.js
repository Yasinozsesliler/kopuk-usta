import { MASTERY_PATHS, MASTERY_RULES } from '../config/mastery.js';

// Ustalık Ağacı (v0.7, GLOBAL — semtten bağımsız).
//   points: harcanabilir UP · earned: toplam kazanılan · nodes: açılmış düğüm id'leri · servedTick: 10 araçta 1 UP sayacı
export class MasteryManager {
  constructor(game) {
    this.g = game;
    this.points = 0; this.earned = 0; this.nodes = new Set(); this.servedTick = 0;
    this.cache = null;
    game.bus.on('vehicle:serviced', () => {
      if (++this.servedTick >= MASTERY_RULES.servedPerPoint) { this.servedTick = 0; this.grant(1, '10 araç tamamlandı'); }
    });
  }

  grant(n, why) {
    this.points += n; this.earned += n;
    this.g.bus.emit('mastery:point', { n, why, points: this.points });
  }

  node(id) { for (const p of Object.values(MASTERY_PATHS)) { const i = p.nodes.findIndex((n) => n.id === id); if (i >= 0) return { path: p, node: p.nodes[i], index: i }; } return null; }
  has(id) { return this.nodes.has(id); }
  /** Açılabilir mi: önceki düğüm açık + puan yeterli */
  canUnlock(id) {
    const f = this.node(id);
    if (!f || this.has(id)) return false;
    if (f.index > 0 && !this.has(f.path.nodes[f.index - 1].id)) return false;
    return this.points >= f.node.cost;
  }
  unlock(id) {
    if (!this.canUnlock(id)) return false;
    const f = this.node(id);
    this.points -= f.node.cost; this.nodes.add(id); this.cache = null;
    this.g.bus.emit('mastery:unlocked', { id, name: f.node.name });
    this.g.save();
    return true;
  }

  /** Toplam etki (eklemeli) */
  effect(key) {
    if (!this.cache) {
      this.cache = {};
      for (const p of Object.values(MASTERY_PATHS)) for (const n of p.nodes) if (this.has(n.id)) for (const [k, v] of Object.entries(n.effect)) this.cache[k] = (this.cache[k] || 0) + v;
    }
    return this.cache[key] || 0;
  }
  mult(key) { return 1 + this.effect(key); }
  pathLevel(pid) { return MASTERY_PATHS[pid].nodes.filter((n) => this.has(n.id)).length; }
  /** Oyuncu kimliği: en çok yatırım yapılan yol */
  identity() {
    let best = null, lv = 0;
    for (const p of Object.values(MASTERY_PATHS)) { const l = this.pathLevel(p.id); if (l > lv) { lv = l; best = p; } }
    return best;
  }

  serialize() { return { points: this.points, earned: this.earned, nodes: [...this.nodes], servedTick: this.servedTick }; }
  apply(d = {}) {
    const num = (v) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
    this.points = num(d.points); this.earned = num(d.earned); this.servedTick = num(d.servedTick) % MASTERY_RULES.servedPerPoint;
    this.nodes = new Set((Array.isArray(d.nodes) ? d.nodes : []).filter((id) => typeof id === 'string' && this.node(id)));
    this.cache = null;
  }
}
