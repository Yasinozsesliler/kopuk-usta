// Dokunsal geri bildirim. Capacitor'da @capacitor/haptics varsa onu kullanır
// (iOS'ta navigator.vibrate yoktur), yoksa web titreşimine düşer.
import { haptic } from '../services/NativeBridge.js';
export class Haptics {
  constructor() { this.last = 0; this.enabled = true; }

  _fire(ms, style) {
    if (!this.enabled) return;
    if (haptic(style === 'MEDIUM' ? 'medium' : 'light')) return;
    try { navigator.vibrate?.(ms); } catch { /* yoksay */ }
  }

  /** Sürterken hafif tık (en fazla ~11/sn — abartısız). */
  tick() {
    const n = performance.now();
    if (n - this.last < 90) return;
    this.last = n;
    this._fire(6, 'LIGHT');
  }

  success() { this._fire([12, 40, 18], 'MEDIUM'); }
}
