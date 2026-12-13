import { BALANCE } from '../config/balance.js';
import { clamp, lerp } from '../utils/math.js';

// Tek parmak kontrol:
//  • Üst bölge (bahçe) → dokun: bay seç / kilit aç / para yığını topla
//  • Alt bölge (yakın plan) → sürt: aktif adımı uygula; paraların üstünden geç: topla
//    Parça adımında → dokun: hasarlı parçayı sök / yeni parçayı tak
// v0.2: ekran → UV (renderer.toUV) dönüşümü; tüm oyun mantığı 0..1 UV ile çalışır.
export class InputController {
  constructor(game, canvas) {
    this.g = game;
    this.p = { active: false, id: null, x: 0, y: 0, px: 0, py: 0, speed: 0 };
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    window.addEventListener('pointermove', (e) => this.move(e), { passive: true });
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointercancel', (e) => this.up(e));
  }

  down(e) {
    const g = this.g, R = g.renderer;
    g.audio.init();
    const x = e.clientX, y = e.clientY;
    if (y < R.close.y) {
      const hit = R.hitTest(x, y);
      if (hit) { hit.tap(); g.haptics.tick(); }
      return;
    }
    Object.assign(this.p, { active: true, id: e.pointerId, x, y, px: x, py: y, speed: 0 });
    g.coins.collectAt(x, y);

    // v0.5 Dyno: alt bölgenin herhangi bir yerine dokun
    const st = g.stations.focused;
    if (st?.dyno) { st.dynoTap(); this.p.active = false; return; }
    // Parça / servis adımı: dokun-yerleştir (servis sürt noktası varsa ıska sayılmaz, sürtmeye başlanır)
    if (st?.canWork && st.work.isTap) {
      const uv = R.toUV(x, y);
      if (!st.tapAt(uv.u, uv.v, 'player') && !(st.work.isService && st.work.service.hasRub)) g.audio.deny();
    }
  }

  move(e) {
    if (!this.p.active || e.pointerId !== this.p.id) return;
    this.p.x = e.clientX; this.p.y = e.clientY;
  }

  up(e) {
    if (e.pointerId !== this.p.id) return;
    this.p.active = false; this.p.id = null;
    this.g.audio.stopBrush();
  }

  cancel() { this.p.active = false; this.p.id = null; this.g.audio.stopBrush(); }

  update(dt) {
    const p = this.p, g = this.g;
    if (!p.active) return;
    const d = Math.hypot(p.x - p.px, p.y - p.py);
    p.speed = lerp(p.speed, d / Math.max(dt, 1e-3), 0.3);
    g.coins.collectAt(p.x, p.y);

    const st = g.stations.focused;
    if (!st || !st.canWork || st.work.isParts || p.y < g.renderer.close.y) {
      g.audio.stopBrush(); p.px = p.x; p.py = p.y; return;
    }

    const R = g.renderer, B = BALANCE.brush;
    const a = R.toUV(p.px, p.py), b = R.toUV(p.x, p.y);
    const radius = B.baseRadius * g.upgrades.effect('nozzle');
    const power = B.basePower * g.upgrades.effect('pressure') * g.mastery.mult('power');   // v0.7 Seri Eller
    const stage = st.work.stage;
    const color = st.vehicle.color;
    if (st.work.isInspect) {   // v1.0: büyüteçle tarama (fırça sesi yok)
      st.stampLine(a.u, a.v, b.u, b.v, power, radius * 1.15, 'player');
      p.px = p.x; p.py = p.y; return;
    }
    if (st.work.isService) {   // v0.5: kaynak / kaplama sürtmesi
      const amt = st.stampLine(a.u, a.v, b.u, b.v, power, radius, 'player');
      if (amt > 0) { g.audio.setBrush('grinder', clamp(p.speed / 1400, 0.2, 0.8)); g.haptics.tick(); } else g.audio.stopBrush();
      p.px = p.x; p.py = p.y; return;
    }

    const amt = d > 0.5
      ? st.stampLine(a.u, a.v, b.u, b.v, power, radius, 'player')
      : st.stampAt(b.u, b.v, power * B.holdPowerPerSec * dt, radius, 'player');

    const intensity = clamp(p.speed / 1400, 0.15, 1);
    g.audio.setBrush(stage.tool, intensity);
    if (amt > 0.01) {
      g.fx.tool(stage.tool, p.x, p.y, intensity, color);
      if (stage.op === 'erase' && (stage.layer === 'mud' || stage.layer === 'rust') && Math.random() < 0.6) {
        g.fx.debris(stage.layer, p.x, p.y);
      }
      g.haptics.tick();
    }
    p.px = p.x; p.py = p.y;
  }
}
