import { BALANCE } from '../config/balance.js';
import { REPAIRS, MODS } from '../config/services.js';

// Onarım (🛠️ repair) ve modifiye (🏁 tune) adımlarının ortak dokun/sürt mantığı (v0.5).
// PartsStage ile AYNI arayüz: progress · complete · hitTest(u,v) · next() · act(spot, power) · update(dt)
// + rub(u0,v0,u1,v1,radius,amount): sürtme girdili noktalar (kaynak, şerit kaplama) fırça yolundan ilerler.
//
// Nokta: { task, def, option, input:'tap'|'rub', need, got, u, v, r, rx?, anim, state }
//   u,v,r: UV (r = genişliğin oranı) · rx: yatay yarı-genişlik (şerit gibi uzun noktalar için)
//   cleanProgress = Σ min(got, need) / Σ need  → Station 0.93 snap / 0.85 stall kuralını aynen uygular.
const S = BALANCE.surface;

export class ServiceStage {
  /**
   * @param kind   'repair' | 'tune'
   * @param tasks  [{ id, option? }]   (Vehicle.order'dan)
   * @param shape  kasa (wheels, lights, mod anchors, inside mask)
   * @param rng    tohumlu rastgele (gövde noktaları)
   */
  constructor(kind, tasks, shape, rng) {
    this.kind = kind;
    this.spots = [];
    for (const t of tasks) {
      const def = kind === 'repair' ? REPAIRS[t.id] : MODS[t.id];
      if (!def) continue;
      for (const p of placeSpots(def, shape, rng)) {
        this.spots.push({ task: t.id, def, option: t.option || null, input: def.input, need: def.need, got: 0, anim: 0, bonus: !!t.bonus, ...p });
      }
    }
  }

  get progress() {
    let need = 0, got = 0;
    for (const s of this.spots) { need += s.need; got += Math.min(s.got, s.need); }
    return need ? got / need : 1;
  }
  get complete() { return this.spots.every((s) => s.got >= s.need); }
  get hasRub() { return this.spots.some((s) => s.input === 'rub' && s.got < s.need); }

  /** Bir görev (ör. 'rims') tamamen bitti mi? Görsel katman buna göre "takılı" çizilir. */
  taskDone(id) { const ss = this.spots.filter((s) => s.task === id); return ss.length > 0 && ss.every((s) => s.got >= s.need); }

  dist(s, u, v) {
    const dx = (u - s.u) * S.w / (s.rx ? s.rx / s.r : 1), dy = (v - s.v) * S.h;
    return Math.hypot(dx, dy);
  }

  hitTest(u, v) {
    let best = null, bestD = Infinity;
    for (const s of this.spots) {
      if (s.got >= s.need || (s.input !== 'tap' && !s.def.mini)) continue;   // v0.9b: mini oyunlu sürtme noktası (kaynak) dokunuşla açılır
      const d = this.dist(s, u, v);
      if (d < s.r * S.w * 1.7 && d < bestD) { best = s; bestD = d; }
    }
    return best;
  }

  next() { return this.spots.find((s) => s.got < s.need) || null; }

  /** Dokunuş (oyuncu) ya da işçi adımı. power: tamir ekipmanı × kademe. */
  act(spot, power = 1) {
    spot.got = Math.min(spot.need, spot.got + power);
    spot.anim = 1;
    return spot.got >= spot.need ? 'done' : 'progress';
  }

  /** Sürtme: fırça yolu sürtülecek noktanın içinden geçtikçe ilerler. Döndürür: { spot, done } | null */
  rub(u0, v0, u1, v1, radius, amount, player = false) {
    let hit = null;
    for (const s of this.spots) {
      if (s.input !== 'rub' || s.got >= s.need || (player && s.def.mini)) continue;   // oyuncu: kaynak mini oyunla yapılır
      const steps = 6;
      let inside = 0;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        if (this.dist(s, u0 + (u1 - u0) * t, v0 + (v1 - v0) * t) < s.r * S.w + radius * S.w * 0.5) inside++;
      }
      if (!inside) continue;
      const before = s.got;
      s.got = Math.min(s.need, s.got + amount * (inside / (steps + 1)));
      s.anim = Math.max(s.anim, 0.4);
      hit = { spot: s, done: before < s.need && s.got >= s.need };
    }
    return hit;
  }

  update(dt) { for (const s of this.spots) if (s.anim > 0) s.anim = Math.max(0, s.anim - dt * 2.5); }
}

// ── Nokta yerleşimi (kasa-özel) ─────────────────────────────
function placeSpots(def, shape, rng) {
  const U = (x) => x / S.w, V = (y) => y / S.h, A = shape.mod;
  switch (def.where) {
    case 'wheel':
      // Lastik onarımı tek teker, jant seti iki teker
      if (def.id === 'tire') { const w = shape.wheels[Math.floor(rng() * shape.wheels.length)]; return [{ u: U(w.x), v: V(w.y), r: U(w.r * 0.9), wheel: shape.wheels.indexOf(w) }]; }
      return shape.wheels.map((w, i) => ({ u: U(w.x), v: V(w.y), r: U(w.r * 0.9), wheel: i, need: 1 }));
    case 'light': {
      const L = rng() < 0.6 ? { x: shape.lights.head.x, y: shape.lights.head.y, side: 'head' } : { x: shape.lights.tail.x + shape.lights.tail.w / 2, y: shape.lights.tail.y + shape.lights.tail.h / 2, side: 'tail' };
      return [{ u: U(L.x), v: V(L.y), r: 0.04, side: L.side }];
    }
    case 'hood': return [{ u: U(A.hood.x), v: V(A.hood.y), r: 0.05 }];
    case 'spoiler': return [{ u: U(A.spoiler.x), v: V(A.spoiler.y + (A.spoiler.roof ? -2 : 0)), r: 0.05 }];
    case 'stripe': return [{ u: U(shape.bbox.x + shape.bbox.w * 0.5), v: V(A.stripeY), r: 0.035, rx: 0.36 }];
    case 'under': return [{ u: U(shape.bbox.x + shape.bbox.w * 0.5), v: V(A.underY - 6), r: 0.05 }];
    case 'body': default: {
      // Silüet içinde, tekerlerden ve camlardan uzak tohumlu nokta
      const b = shape.bbox;
      for (let k = 0; k < 40; k++) {
        const x = b.x + b.w * (0.18 + rng() * 0.64), y = b.y + b.h * (0.55 + rng() * 0.3);
        const ci = Math.floor((y / S.h) * S.cellsY) * S.cellsX + Math.floor((x / S.w) * S.cellsX);
        if (!shape.inside[ci] || shape.wheels.some((w) => Math.hypot(w.x - x, w.y - y) < w.r + 14)) continue;
        return [{ u: U(x), v: V(y), r: def.input === 'rub' ? 0.045 : 0.05, angle: rng() * Math.PI }];
      }
      return [{ u: U(b.x + b.w / 2), v: V(b.y + b.h * 0.7), r: 0.05, angle: 0.4 }];
    }
  }
}
