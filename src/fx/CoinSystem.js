import { BALANCE } from '../config/balance.js';
import { clamp, rand } from '../utils/math.js';

// "Düşen parayı topla" anı.
//  • Araç bitince paralar zıplayarak yere saçılır (loose).
//  • Parmağını üzerinden geçir → HUD'daki kasaya uçar (flying) → varınca bakiyeye eklenir.
//  • 3,2 sn içinde dokunmazsan kendiliğinden uçar (sinir bozucu olmasın).
// Para ancak kasaya ULAŞINCA eklenir: sayaç, gözün gördüğüyle senkron artar.
export class CoinSystem {
  constructor(game) { this.g = game; this.loose = []; this.flying = []; }

  get idle() { return this.loose.length === 0 && this.flying.length === 0; }

  /** kind: 'cash' (altın) | 'tip' (yeşil bahşiş — Kusursuz İşçilik) */
  burst(total, x, y, kind = 'cash') {
    const C = BALANCE.coins;
    const n = clamp(Math.round(total / 3), C.minCoins, C.maxCoins);
    const per = Math.floor(total / n), rem = total - per * n;
    for (let i = 0; i < n; i++) {
      this.loose.push({ x, y, vx: rand(-220, 220), vy: rand(-520, -260), value: per + (i < rem ? 1 : 0), age: 0, spin: rand(0, 6), kind });
    }
  }

  collectAt(x, y) {
    const r = BALANCE.coins.pickupRadius;
    for (let i = this.loose.length - 1; i >= 0; i--) {
      const c = this.loose[i];
      if (Math.hypot(c.x - x, c.y - y) < r) { this.loose.splice(i, 1); this.fly(c.x, c.y, c.value, 0, c.kind); }
    }
  }

  /** Bahçedeki para yığını (işçili bay'ler). */
  collectPile(st) {
    const total = st.pile;
    if (total <= 0) return;
    st.pile = 0;
    const p = this.g.renderer.bayCenter(st.id);
    const n = clamp(Math.round(total / 5), 4, 10);
    const per = Math.floor(total / n), rem = total - per * n;
    for (let i = 0; i < n; i++) this.fly(p.x + rand(-10, 10), p.y - 16 + rand(-6, 6), per + (i < rem ? 1 : 0), -i * 0.05);
  }

  fly(x, y, value, t, kind = 'cash') { this.flying.push({ sx: x, sy: y, x, y, value, t, spin: rand(0, 6), kind }); }

  update(dt) {
    const R = this.g.renderer, floorY = R.coinFloorY;
    const C = BALANCE.coins;
    for (let i = this.loose.length - 1; i >= 0; i--) {
      const c = this.loose[i];
      c.vy += 1400 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.age += dt; c.spin += dt * 8;
      if (c.y > floorY) { c.y = floorY; c.vy *= -0.35; c.vx *= 0.7; }
      if (c.x < 12 || c.x > R.W - 12) { c.vx *= -0.6; c.x = clamp(c.x, 12, R.W - 12); }
      if (c.age > C.autoCollectSec) { this.loose.splice(i, 1); this.fly(c.x, c.y, c.value, 0, c.kind); }
    }
    const target = this.g.ui.cashAnchor();
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i];
      f.t += dt / C.flySec; f.spin += dt * 12;
      if (f.t < 0) continue;
      const t = Math.min(1, f.t), e = t * t;
      const cx = (f.sx + target.x) / 2, cy = Math.min(f.sy, target.y) - 80;
      f.x = (1 - e) * (1 - e) * f.sx + 2 * (1 - e) * e * cx + e * e * target.x;
      f.y = (1 - e) * (1 - e) * f.sy + 2 * (1 - e) * e * cy + e * e * target.y;
      if (t >= 1) {
        this.flying.splice(i, 1);
        this.g.economy.add(f.value, f.kind === 'tip' ? 'tip' : 'coin');
        this.g.audio.coin();
        this.g.haptics.tick();
        this.g.bus.emit('coin:collected', { value: f.value });
      }
    }
  }

  draw(c) {
    for (const k of this.loose) drawCoin(c, k.x, k.y, k.spin, k.age > BALANCE.coins.autoCollectSec - 0.8, k.kind);
    for (const k of this.flying) if (k.t >= 0) drawCoin(c, k.x, k.y, k.spin, false, k.kind);
  }
}

const COIN_COLORS = {
  cash: ['#b8860b', '#fff1a8', '#ffd43b', '#e8a100'],
  tip:  ['#2b8a3e', '#d3f9d8', '#69db7c', '#2f9e44'],
};

function drawCoin(c, x, y, spin, blink, kind = 'cash') {
  const [rim, c0, c1, c2] = COIN_COLORS[kind] || COIN_COLORS.cash;
  const w = 10 * Math.abs(Math.cos(spin)) + 2;
  c.save();
  if (blink) c.globalAlpha = 0.6 + 0.4 * Math.sin(performance.now() / 60);
  c.fillStyle = rim; c.beginPath(); c.ellipse(x, y + 1.5, w, 10, 0, 0, Math.PI * 2); c.fill();
  const g = c.createLinearGradient(x, y - 10, x, y + 10);
  g.addColorStop(0, c0); g.addColorStop(0.5, c1); g.addColorStop(1, c2);
  c.fillStyle = g; c.beginPath(); c.ellipse(x, y, w, 10, 0, 0, Math.PI * 2); c.fill();
  c.restore();
}
