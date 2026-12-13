import { BALANCE } from '../config/balance.js';
import { makeCanvas } from '../utils/math.js';

// ASMR'ın kalbi: bir katman (çamur/pas/köpük/boya/cila).
//
// v0.2 — KOORDİNATLAR NORMALİZE UV:
//   stamp(u, v, radius, power, op)   u, v ∈ 0..1   radius: yüzey GENİŞLİĞİNİN oranı
//   Canvas 2D'de u,v yan görünüş dokusuna; Three.js'te raycast hit.uv'ye karşılık gelir.
//   Böylece aynı SurfaceLayer, display canvas'ı bir CanvasTexture olarak 3D araç mesh'ine
//   giydirildiğinde hiçbir mantık değişmeden çalışır.
//
//  full    : katmanın tamamen uygulanmış görüntüsü (TextureFactory)
//  mask    : katmanın NEREDE var olduğu (beyaz = var). Fırça burayı siler/boyar.
//  display : full ∩ mask (sadece maske değişince yeniden birleştirilir → ucuz)
//  values  : 40x20 mantık ızgarası, hücre başına 0..1 kaplama → cleanProgress
const S = BALANCE.surface;

export class SurfaceLayer {
  constructor(shape, fullTexture, prefilled) {
    this.shape = shape;
    this.full = fullTexture;
    this.mask = makeCanvas(S.w * S.res, S.h * S.res);
    this.mctx = this.mask.getContext('2d');
    this.display = makeCanvas(S.w * S.res, S.h * S.res);
    this.dctx = this.display.getContext('2d');
    this.values = new Float32Array(S.cellsX * S.cellsY);
    if (prefilled) this.fillAll();
    this.dirty = true;
  }

  fillAll() {
    const m = this.mctx;
    m.setTransform(S.res, 0, 0, S.res, 0, 0);
    m.globalCompositeOperation = 'source-over';
    m.fillStyle = '#fff'; m.fill(this.shape.body);
    this.values.fill(1); this.dirty = true;
  }

  clearAll() {
    this.mctx.setTransform(1, 0, 0, 1, 0, 0);
    this.mctx.clearRect(0, 0, this.mask.width, this.mask.height);
    this.values.fill(0); this.dirty = true;
  }

  /**
   * Tek fırça damgası (UV uzayında).
   * @param u,v     0..1 yüzey koordinatı
   * @param radius  UV.u cinsinden yarıçap (genişliğin oranı); dikeyde de aynı piksel yarıçap kullanılır
   * @returns bu damganın değiştirdiği toplam kaplama (efekt yoğunluğu için)
   */
  stamp(u, v, radius, power, op) {
    const B = BALANCE.brush;
    const x = u * S.w, y = v * S.h, r = radius * S.w; // doku pikseli (iç temsil)

    // 1) Görsel maske
    const m = this.mctx;
    m.setTransform(S.res, 0, 0, S.res, 0, 0);
    m.globalCompositeOperation = op === 'erase' ? 'destination-out' : 'source-over';
    const a = Math.min(1, power * B.visualK);
    const g = m.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(0.55, `rgba(255,255,255,${a * 0.7})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    m.fillStyle = g;
    m.beginPath(); m.arc(x, y, r, 0, Math.PI * 2); m.fill();
    m.globalCompositeOperation = 'source-over';

    // 2) Mantık ızgarası (merkezden kenara doğrusal azalan etki)
    const { cellW, cellH, inside } = this.shape;
    const i0 = Math.max(0, Math.floor((x - r) / cellW)), i1 = Math.min(S.cellsX - 1, Math.floor((x + r) / cellW));
    const j0 = Math.max(0, Math.floor((y - r) / cellH)), j1 = Math.min(S.cellsY - 1, Math.floor((y + r) / cellH));
    const sign = op === 'erase' ? -1 : 1;
    let changed = 0;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const idx = j * S.cellsX + i;
        if (!inside[idx]) continue;
        const d = Math.hypot((i + 0.5) * cellW - x, (j + 0.5) * cellH - y);
        if (d >= r) continue;
        const v0 = this.values[idx];
        const nv = Math.min(1, Math.max(0, v0 + sign * power * B.stampK * (1 - d / r)));
        changed += Math.abs(nv - v0);
        this.values[idx] = nv;
      }
    }
    this.dirty = true;
    return changed;
  }

  coverage() {
    const { inside, insideCount } = this.shape;
    let s = 0;
    for (let i = 0; i < inside.length; i++) if (inside[i]) s += this.values[i];
    return s / insideCount;
  }

  progress(op) { const c = this.coverage(); return op === 'erase' ? 1 - c : c; }

  snap(op) { op === 'erase' ? this.clearAll() : this.fillAll(); }

  /** Kalan lekelerin merkezleri (UV) — "burayı unuttun" ipucu için. */
  remainingSpots(op, n = 5) {
    const { inside, cellW, cellH } = this.shape, spots = [];
    for (let i = 0; i < this.values.length && spots.length < n; i++) {
      if (!inside[i]) continue;
      const left = op === 'erase' ? this.values[i] : 1 - this.values[i];
      if (left < 0.35) continue;
      const u = ((i % S.cellsX) + 0.5) * cellW / S.w, v = (Math.floor(i / S.cellsX) + 0.5) * cellH / S.h;
      if (spots.some((p) => Math.hypot((p.u - u) * S.w, (p.v - v) * S.h) < 40)) continue;
      spots.push({ u, v });
    }
    return spots;
  }

  getDisplay() {
    if (this.dirty) {
      const d = this.dctx;
      d.globalCompositeOperation = 'source-over';
      d.clearRect(0, 0, this.display.width, this.display.height);
      d.drawImage(this.full, 0, 0);
      d.globalCompositeOperation = 'destination-in';
      d.drawImage(this.mask, 0, 0);
      d.globalCompositeOperation = 'source-over';
      this.dirty = false;
    }
    return this.display;
  }
}
