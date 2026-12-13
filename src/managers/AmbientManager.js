import { DAY_SEC, DAY_START_HOUR, PHASES, PHASE_MODS, WEATHER, RAIN_BIAS, EVENT_RULES, DISTRICT_EVENTS } from '../config/ambient.js';
import { pickWeighted } from '../utils/math.js';

// Hava durumu + gündüz/gece + semt mikro olayları (v0.7).
// Saat oyun süresinden türetilir (kayıt gerektirmez). Hava ve olay zamanlayıcıları oturum içinde yaşar.
// Diğer sistemler sadece çarpan fonksiyonlarını okur: spawnMult · customerMult · patienceMult · tipMult · rewardMult · resistanceMult · services()
export class AmbientManager {
  constructor(game) {
    this.g = game;
    this.weather = WEATHER.clear;
    this.weatherLeft = 90;
    this.event = null;            // { def, left }
    this.eventTimer = EVENT_RULES.firstAfterSec;
    this.rainT = 0;
  }

  // ── Saat ──
  get hour() { return ((this.g.playTime / DAY_SEC) * 24 + DAY_START_HOUR) % 24; }
  get clock() { const h = this.hour; return `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`; }
  get phase() { const h = this.hour; return PHASES.find((p) => h >= p.from && h < p.to) || PHASES[0]; }
  /** 0 (gündüz) … 1 (gece karanlığı) — yumuşak geçiş */
  get darkness() {
    const h = this.hour;
    if (h >= 21 || h < 5) return 1;
    if (h >= 17 && h < 21) return (h - 17) / 4;
    if (h >= 5 && h < 8) return 1 - (h - 5) / 3;
    return 0;
  }
  get isNight() { return this.phase.id === 'night'; }
  get raining() { return this.weather.id === 'rain'; }

  // ── Güncelleme ──
  update(dt) {
    this.weatherLeft -= dt;
    if (this.weatherLeft <= 0) this.rollWeather();
    if (this.event) {
      this.event.left -= dt;
      if (this.event.left <= 0) { this.g.bus.emit('event:end', { event: this.event.def }); this.event = null; this.eventTimer = rand(EVENT_RULES.gap); }
    } else if (this.g.spawner.servedCount > 0) {
      this.eventTimer -= dt;
      if (this.eventTimer <= 0) this.startEvent();
    }
  }

  rollWeather() {
    if (this.theme().forceRain && Math.random() < 0.7) { this.weather = WEATHER.rain; this.weatherLeft = 100; return; }   // v0.9 Lodos
    const bias = RAIN_BIAS[this.g.districts.activeId] || 1;
    const id = pickWeighted(Object.values(WEATHER).map((w) => [w.id, w.weight * (w.id === 'rain' ? bias : 1)]));
    const prev = this.weather;
    this.weather = WEATHER[id];
    this.weatherLeft = rand(this.weather.dur);
    if (prev.id !== id) this.g.bus.emit('weather:changed', { weather: this.weather });
  }

  startEvent() {
    const def = DISTRICT_EVENTS[this.g.districts.activeId];
    if (!def) { this.eventTimer = rand(EVENT_RULES.gap); return; }
    this.event = { def, left: EVENT_RULES.durationSec };
    this.g.bus.emit('event:start', { event: def });
  }

  /** Semt değişince: olay biter, hava yeniden belirlenir. */
  reset() { this.event = null; this.eventTimer = rand(EVENT_RULES.gap) * 0.6; this.rollWeather(); }

  // ── Çarpanlar ──
  mods() {
    const P = PHASE_MODS[this.phase.id], W = this.weather.mods, E = this.event?.def.mods || {};
    return { P, W, E };
  }
  theme() { return this.g.days?.theme.mods || {}; }   // v0.9 günün teması
  spawnMult() { const { P, W, E } = this.mods(); return P.spawn * (W.spawn || 1) * (E.spawn || 1) * (this.theme().spawn || 1); }
  customerMult(id) { const { P, W, E } = this.mods(); return (P.customers[id] ?? 1) * (W.customers[id] ?? 1) * (E.customers?.[id] ?? 1) * (this.theme().customers?.[id] ?? 1); }
  patienceMult() { return this.event?.def.mods.patience ?? 1; }
  tipMult() { const { P, E } = this.mods(); return P.tip * (E.tip || 1) * (this.theme().tip || 1); }
  rewardMult() { return this.event?.def.mods.reward ?? 1; }
  resistanceMult() { return this.weather.mods.resistance || 1; }
  /** Semt servis olasılıkları + olay etkisi (İkitelli kazası: onarım; Kadıköy çarşı: modifiye) */
  services(base = {}) {
    const E = { ...(this.theme().services || {}), ...(this.event?.def.mods || {}) }, out = { repair: 0.15, heavy: 0.15, mod: 0.1, premium: 0.25, ...base };
    if (E.repair) out.repair = Math.max(out.repair, E.repair);
    if (E.heavy) out.heavy = Math.max(out.heavy, E.heavy);
    if (E.mod) out.mod = Math.max(out.mod, E.mod);
    return out;
  }
}

function rand([a, b]) { return a + Math.random() * (b - a); }
