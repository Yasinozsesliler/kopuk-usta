import { KEYS } from '../config/keys.js';

// v1.1 Altın Anahtar 🔑 (GLOBAL). Nakitten ayrı tek kapı: add() / spend().
// Kendi kazanım kancalarını da burada dinler (günlük hedefler, itibar seviyesi).
export class KeyManager {
  constructor(game) {
    this.g = game;
    this.count = KEYS.start;
    this.earned = 0;
    this.repSeen = new Set();   // "semt:seviye" — düşüp tekrar çıkınca ikinci kez verilmez
    game.bus.on('goals:all', () => this.add(KEYS.earn.allGoals, 'Günün 3 hedefi'));
    game.bus.on('rep:levelUp', ({ level }) => {
      const k = `${game.districts.activeId}:${level}`;
      if (level > 1 && !this.repSeen.has(k)) { this.repSeen.add(k); this.add(KEYS.earn.repLevel, `İtibar Sv.${level}`); }
    });
  }

  add(n, why = '') {
    n = Math.floor(n);
    if (!(n > 0)) return;
    this.count += n; this.earned += n;
    this.g.bus.emit('keys:changed', { delta: n, why });
    if (why) this.g.ui?.toast(`🔑 +${n} Altın Anahtar · ${why}`);
  }
  has(n) { return this.count >= n; }
  spend(n) {
    if (this.count < n) return false;
    this.count -= n;
    this.g.bus.emit('keys:changed', { delta: -n });
    return true;
  }
  /** Ücretsiz anahtar: günde 1 ödüllü reklam */
  async freeKey() {
    if (!(await this.g.monetization.rewarded('free_key'))) return false;
    this.add(1, 'Ödül');
    this.g.save();
    return true;
  }

  serialize() { return { count: this.count, earned: this.earned, repSeen: [...this.repSeen].slice(-200) }; }
  apply(d = {}) {
    this.count = Number.isFinite(d.count) ? Math.max(0, Math.floor(d.count)) : KEYS.start;
    this.earned = Number.isFinite(d.earned) ? Math.max(0, Math.floor(d.earned)) : 0;
    this.repSeen = new Set((Array.isArray(d.repSeen) ? d.repSeen : []).filter((x) => typeof x === 'string'));
  }
}
