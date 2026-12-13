import { BALANCE } from '../config/balance.js';
import { STAGES } from '../config/vehicles.js';
import { ROLES } from '../config/workers.js';

// Bay işçisi: aracın üzerinde zikzak çizen "sanal parmak" (UV uzayında).
// Rol (config/workers.js) gücünü belirler: Detay & Boya Uzmanı taşlama/boya/cila'da 2,2x.
// Parça adımında belli aralıklarla sıradaki parçaya "dokunur".
export class Worker {
  constructor(station, roleId = 'apprentice') {
    this.station = station;
    this.role = ROLES[roleId];
    this.u = 0; this.v = 0; this.dir = 1;
    this.active = false;
    this.partT = 0;
    this.bob = Math.random() * 6;
  }

  /** Aktif adımdaki güç çarpanı (rol × eğitim × araç zorluğu). */
  stageMult(stage, game) {
    const expert = STAGES[stage.id]?.expert ? this.role.expertMult : 1;
    return this.role.powerMult * expert * game.workers.speedMult() * (this.station.vehicle.cls.workMult ?? 1);
  }

  update(dt, game) {
    this.bob += dt;
    const st = this.station;
    if (!st.canWork) { this.active = false; return; }
    const stage = st.work.stage;
    const mult = this.stageMult(stage, game);

    if (stage.kind === 'inspect') {   // v1.0: işçi sadece bildirilen arızaları bulur (gizliler oyuncunun gözüne kalır)
      this.partT += dt * mult;
      if (this.partT >= 2.2) { this.partT = 0; st.completeStage(); }
      return;
    }
    if (stage.kind === 'parts' || stage.kind === 'service') {
      const next = stage.kind === 'parts' ? st.work.parts.next() : st.work.service.next();
      if (next) { this.u = next.u; this.v = next.v; this.active = true; }
      this.partT += dt * mult;
      const every = stage.kind === 'service' ? this.role.partsSec * 0.45 : this.role.partsSec;   // servis dokunuşları kısa
      if (this.partT >= every) { this.partT = 0; st.tapAt(0, 0, 'worker'); }
      return;
    }

    const b = st.work.shape.bboxUV, B = BALANCE.brush, S = BALANCE.surface;
    const r = B.baseRadius * 0.9;
    const rowStep = (r * S.w * 1.1) / S.h; // satır aralığı (UV.v) = yarıçapın 1,1 katı piksel
    if (!this.active) { this.u = b.u; this.v = b.v + rowStep * 0.4; this.dir = 1; this.active = true; }

    const pu = this.u, pv = this.v;
    this.u += this.dir * B.workerSweepSpeed * mult * dt;
    if (this.u > b.u + b.w || this.u < b.u) {
      this.u = Math.max(b.u, Math.min(b.u + b.w, this.u));
      this.dir *= -1;
      this.v += rowStep;
      if (this.v > b.v + b.h) this.v = b.v + rowStep * 0.3;
    }
    st.stampLine(pu, pv, this.u, this.v, B.basePower * B.workerPowerRatio * mult, r, 'worker');
  }
}
