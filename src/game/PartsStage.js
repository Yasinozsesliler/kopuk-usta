import { BALANCE } from '../config/balance.js';

// "Hasarlı Parçayı Sök / Yeni Parça Tak" — dokun-yerleştir etkileşimi.
// Her parça noktası iki dokunuş ister:  damaged ──tap──▶ removed ──tap──▶ installed
// cleanProgress = tamamlanan dokunuş / (2 × parça sayısı). Koordinatlar UV (0..1).
const S = BALANCE.surface;

export class PartsStage {
  constructor(spots) {
    this.spots = spots.map((s) => ({ ...s, state: 'damaged', anim: 0 }));
  }

  get progress() {
    const done = this.spots.reduce((n, s) => n + (s.state === 'removed' ? 1 : s.state === 'installed' ? 2 : 0), 0);
    return done / (this.spots.length * 2);
  }

  get complete() { return this.spots.every((s) => s.state === 'installed'); }

  /** UV noktasına en yakın, işlem bekleyen parça (dokunma toleransı: yarıçapın 1,7 katı). */
  hitTest(u, v) {
    let best = null, bestD = Infinity;
    for (const s of this.spots) {
      if (s.state === 'installed') continue;
      const d = Math.hypot((u - s.u) * S.w, (v - s.v) * S.h);
      if (d < s.r * S.w * 1.7 && d < bestD) { best = s; bestD = d; }
    }
    return best;
  }

  next() { return this.spots.find((s) => s.state !== 'installed') || null; }

  /** Bir dokunuş uygula; yeni durumu döndürür ('removed' | 'installed'). */
  act(spot) {
    spot.state = spot.state === 'damaged' ? 'removed' : 'installed';
    spot.anim = 1;
    return spot.state;
  }

  update(dt) { for (const s of this.spots) if (s.anim > 0) s.anim = Math.max(0, s.anim - dt * 2.5); }
}
