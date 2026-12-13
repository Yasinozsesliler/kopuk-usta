import { BALANCE } from '../config/balance.js';
import { WorkPiece } from '../game/WorkPiece.js';
import { DYNO } from '../config/services.js';
import { RATING_RULES } from '../config/business.js';

// StationController: bir yıkama/yenileme bay'i.
// Oyuncu ve işçi AYNI API'yi kullanır (stampLine / stampAt / tapAt, hepsi UV'de) →
// otomasyon görsel olarak da birebir aynı işi yapar.
// v0.2: bay kademesi (tier), parça adımı, kusursuz işçilik takibi, kayıt için bekleyen ödül.
export class Station {
  constructor(game, def) {
    this.game = game;
    this.id = def.id; this.zone = def.zone; this.index = def.index; this.cost = def.cost;
    this.unlocked = def.cost === 0;
    this.tier = 1;         // 1..BALANCE.bayTier.max — güç çarpanı + görsel ekipman
    this.vehicle = null;
    this.reserved = null;
    this.work = null;
    this.worker = null;
    this.pile = 0;
    this.celebrate = 0;
    this.pulse = 0;
    this.bestProg = 0; this.bestAt = 0;
    this.stageStartedAt = 0;
    this.jobStartedAt = 0;
    this.hold = false;     // v0.8: İş Raporu açıkken araç teslim edilmeyi bekler
    this.dyno = null;      // v0.5: { t, dur, needle, result, reward, tip }
  }

  get busy() { return !!(this.vehicle || this.reserved); }
  get canWork() { return !!this.work && !this.work.done && this.celebrate <= 0 && !this.dyno; }

  // ── Kademe ────────────────────────────────────────────────
  get maxTier() { return this.tier >= BALANCE.bayTier.max; }
  tierCost() { return this.maxTier ? Infinity : Math.round(BALANCE.bayTier.cost[this.zone][this.tier - 1] * this.game.districts.costMult()); }
  powerMult() { return BALANCE.bayTier.powerMult[this.tier - 1]; }
  upgradeTier() {
    if (this.maxTier || !this.game.economy.spend(this.tierCost())) return false;
    this.tier++;
    this.game.bus.emit('station:tier', { station: this, tier: this.tier });
    return true;
  }

  receive(vehicle) {
    this.vehicle = vehicle;
    this.reserved = null;
    this.work = new WorkPiece(vehicle, this.game);
    this.stageStartedAt = this.jobStartedAt = this.game.playTime;
    this.bestProg = 0; this.bestAt = this.game.playTime;
    this.hold = false;
    this.game.bus.emit('station:started', { station: this });
  }

  /** Efektif güç: tier × (1 / inatçılık). */
  effPower(power) { return (power * this.powerMult() * this.game.business.powerMult(this.work.stage, this.work)) / this.work.resistance; }   // v0.8: malzeme/fatura

  /** Parmak/işçi bir çizgi boyunca sürttü (UV). */
  stampLine(u0, v0, u1, v1, power, radius, source = 'player') {
    if (!this.canWork || this.work.isParts) return 0;
    if (this.work.isInspect) return this.inspectLine(u0, v0, u1, v1, radius, source);
    if (this.work.isService) return this.rubService(u0, v0, u1, v1, power, radius, source);
    const S = BALANCE.surface, layer = this.work.layer, op = this.work.stage.op, p = this.effPower(power);
    const distPx = Math.hypot((u1 - u0) * S.w, (v1 - v0) * S.h);
    const n = Math.ceil(distPx / Math.max(2, radius * S.w * 0.35));
    let amt = 0;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      amt += layer.stamp(u0 + (u1 - u0) * t, v0 + (v1 - v0) * t, radius, p, op);
    }
    if (source === 'player' && amt > 0) this.work.playerTouched = true;
    this.check();
    return amt;
  }

  /** Parmak sabit duruyor (UV). */
  stampAt(u, v, power, radius, source = 'player') {
    if (!this.canWork || this.work.isParts) return 0;
    if (this.work.isInspect) return this.inspectLine(u, v, u, v, radius, source);
    if (this.work.isService) return this.rubService(u, v, u, v, power, radius, source);
    const amt = this.work.layer.stamp(u, v, radius, this.effPower(power), this.work.stage.op);
    if (source === 'player' && amt > 0) this.work.playerTouched = true;
    this.check();
    return amt;
  }

  // ── v1.0 Hasar tespiti: büyüteçle tara ───────────────────
  inspectLine(u0, v0, u1, v1, radius, source) {
    const w = this.work, r = radius * 0.9, n = Math.max(1, Math.ceil(Math.hypot((u1 - u0) * 2, v1 - v0) / (r * 0.8)));
    let found = 0;
    for (let i = 0; i <= n; i++) {
      for (const s of w.inspectAt(u0 + ((u1 - u0) * i) / n, v0 + ((v1 - v0) * i) / n, r)) {
        found++; w.inspectLastFound = this.game.playTime;
        this.game.bus.emit('inspect:found', { station: this, spot: s, bonus: s.bonus, source });
      }
    }
    if (source === 'player') w.playerTouched = true;
    this.check();
    return found ? 1 : 0.001;
  }

  // ── v0.5 Servis (onarım / modifiye) ──────────────────────
  /** Servis gücü: Tamir Takımı × kademe (inatçılık uygulanmaz — kir değil, mekanik iş). */
  servicePower() { return this.game.upgrades.effect('repairTools') * this.powerMult() * this.game.business.powerMult(this.work.stage, this.work); }

  /** Sürt-girdili servis noktaları (kaynak, şerit kaplama). */
  rubService(u0, v0, u1, v1, power, radius, source) {
    const sv = this.work.service;
    if (!sv.hasRub) return 0;
    const amt = (source === 'player' ? 0.09 : 0.06) * Math.max(0.3, power / BALANCE.brush.basePower) * this.servicePower();
    const hit = sv.rub(u0, v0, u1, v1, radius, Math.max(amt, 0.02), source === 'player');
    if (!hit) return 0;
    if (source === 'player') this.work.playerTouched = true;
    this.game.bus.emit('service:rub', { station: this, spot: hit.spot, done: hit.done, source, kind: sv.kind });
    this.check();
    return amt;
  }

  /** Servis dokunuşu: oyuncu dokunduğu noktaya, işçi sıradaki noktaya (sürtme noktasına işçi küçük adımlarla). */
  tapService(u, v, source) {
    const sv = this.work.service;
    const spot = source === 'player' ? sv.hitTest(u, v) : sv.next();
    if (!spot) return null;
    // v0.9b: oyuncu onarım noktasına dokununca o arızanın MİNİ OYUNU açılır (işçi eskisi gibi kendisi yapar)
    if (source === 'player' && sv.kind === 'repair' && spot.def.mini && !this.game.mini.active) {
      this.game.mini.open(spot.def.mini, { station: this, spot, onDone: (score, mistakes) => this.finishMini(spot, score, mistakes) });
      return spot;
    }
    const p = this.servicePower() * (source === 'worker' && spot.input === 'rub' ? 0.5 : 1);
    const state = sv.act(spot, spot.input === 'tap' ? Math.max(1, Math.floor(p)) + (Math.random() < p % 1 ? 1 : 0) : p);
    if (source === 'player') this.work.playerTouched = true;
    this.game.bus.emit(sv.kind === 'repair' ? 'repair:action' : 'mod:action', { station: this, spot, state, source });
    if (state === 'done' && sv.kind === 'tune' && sv.taskDone(spot.task)) this.game.bus.emit('mod:installed', { station: this, mod: spot.task, option: spot.option });
    this.check();
    return spot;
  }

  /** v0.9b Mini oyun bitti: noktayı tamamla; skor kusursuzluğu ve bahşişi etkiler */
  finishMini(spot, score, mistakes) {
    const sv = this.work?.service;
    if (!sv || spot.got >= spot.need) return;
    const state = sv.act(spot, spot.need - spot.got);
    this.work.playerTouched = true;
    if (score < 0.5) this.work.perfect = false;
    this.game.bus.emit('repair:action', { station: this, spot, state, source: 'player' });
    this.game.bus.emit('mini:done', { station: this, spot, score, mistakes });
    this.check();
  }

  /** Parça adımında dokunuş (UV). Oyuncu için null döndürürse dokunuş bir parçaya denk gelmedi. */
  tapAt(u, v, source = 'player') {
    if (this.canWork && this.work.isService) return this.tapService(u, v, source);
    if (!this.canWork || !this.work.isParts) return null;
    const spot = source === 'player' ? this.work.parts.hitTest(u, v) : this.work.parts.next();
    if (!spot) return null;
    if (this.game.business.powerMult(this.work.stage, this.work) < 0.5 && Math.random() < 0.6) { this.game.audio.deny(); return spot; }   // v0.8: parça yoksa çoğu dokunuş boşa
    const state = this.work.parts.act(spot);
    if (source === 'player') this.work.playerTouched = true;
    this.game.bus.emit('part:action', { station: this, spot, state, source });
    this.check();
    return spot;
  }

  // Tamamlama kuralı (piksel avcılığı yok):
  //  • cleanProgress ≥ %93 → bitti
  //  • ya da ≥ %85 ve ~0,8 sn boyunca anlamlı artış yok → bitti
  //  • parça adımı: tüm parçalar takılınca
  check() {
    const w = this.work, p = w.refresh(), now = this.game.playTime;
    if (w.isParts) { if (w.parts.complete) this.completeStage(); return; }
    // v1.0 tespit: hepsi bulununca biter; bildirilenler bulunduysa ve 2,5 sn yeni bulgu yoksa da biter (gizliler kaybolur)
    if (w.isInspect) { if (w.inspectAllFound || (w.progress >= 1 && now - w.inspectLastFound > 2.5)) this.completeStage(); return; }
    if (w.isService && w.service.complete) { this.completeStage(); return; }   // servis: aynı 0.93 / 0.85 kuralı aşağıda da geçerli
    if (p > this.bestProg + 0.004) { this.bestProg = p; this.bestAt = now; }
    if (p >= BALANCE.completeThreshold || (p >= BALANCE.graceThreshold && now - this.bestAt > BALANCE.graceStallSec)) {
      this.completeStage();
    }
  }

  completeStage() {
    const w = this.work, stage = w.stage, now = this.game.playTime;
    // Kusursuz işçilik: adım par süresi (× inatçılık) içinde bitmeli.
    const mod = this.game.districts.mod();
    if (now - this.stageStartedAt > BALANCE.perfect.parSecPerStage * w.resistance * mod.parMult) w.perfect = false;
    w.completeStage();
    this.stageStartedAt = now;
    this.bestProg = 0; this.bestAt = now;
    this.pulse = 0.3;
    this.game.bus.emit('stage:complete', { station: this, stage });
    if (w.done) {
      const reward = this.game.economy.rewardFor(this.vehicle, w);
      const P = BALANCE.perfect;
      const g = this.game, tipMult = g.ambient.tipMult() * g.mastery.mult('tip') * g.life.mult('tip');   // v0.7
      const tip = w.perfect && w.playerTouched ? Math.max(P.minTip, Math.round(reward * P.tipRatio * mod.tipRatioMult * tipMult)) : 0;
      // v0.5 Dyno: modifiyeli iş + oyuncu bu bay'de → kısa zamanlama mini oyunu (opsiyonel, cezasız)
      if (w.order.mods.length && w.playerTouched && this === this.game.stations.focused) {
        this.dyno = { t: 0, dur: DYNO.durationSec, needle: 0, result: null, reward, tip, hold: 0 };
        this.game.bus.emit('dyno:start', { station: this });
        return;
      }
      this.finishJob(reward, tip);
    }
  }

  /** v0.8 Müşteri puanı (1-5): 3 = bitti · +1 kusursuz · +1 hızlı veya Dyno tam ayar · −1 eksik malzeme */
  stars(dynoBonus) {
    const w = this.work, R = RATING_RULES;
    const par = BALANCE.perfect.parSecPerStage * w.stages.length * w.resistance * R.fastFactor;
    let s = 3 + (w.perfect && w.playerTouched ? 1 : 0) + (dynoBonus > 0 || (w.playerTouched && this.game.playTime - this.jobStartedAt <= par) ? 1 : 0) - (w.noSupply ? 1 : 0);
    return Math.max(1, Math.min(5, s));
  }

  finishJob(reward, tip, dynoBonus = 0) {
    this.celebrate = BALANCE.celebrateSec;
    const stars = this.stars(dynoBonus);
    if (this.work.noSupply) tip = 0;                        // eksik malzemeyle yapılan işe bahşiş yok
    this.game.business.addRating(stars);
    // Oyuncu kendi bitirdiyse araç İş Raporu kapanana kadar bekler (yıldızlar + paylaşım fırsatı)
    this.hold = this.work.playerTouched && this === this.game.stations.focused;
    this.game.bus.emit('vehicle:serviced', { station: this, vehicle: this.vehicle, reward, tip: tip + dynoBonus, dynoBonus, stars });
  }

  /** İbre konumu 0..1 (üçgen dalga, kolay okunur) */
  dynoNeedle(t) { const x = (t * DYNO.speed) % 2; return x < 1 ? x : 2 - x; }

  /** Dyno dokunuşu: yeşil bölgede → bahşiş +%25 (ödül üzerinden). Iskalarsan ceza yok. */
  dynoTap() {
    const d = this.dyno;
    if (!d || d.result) return null;
    const wid = this.game.mastery.effect('dyno'), n = this.dynoNeedle(d.t), a = DYNO.zone[0] - wid, b = DYNO.zone[1] + wid;   // v0.7 Kıvrak Ayar
    d.result = n >= a && n <= b ? 'win' : 'miss';
    d.bonus = d.result === 'win' ? Math.max(1, Math.round(d.reward * DYNO.bonus)) : 0;
    d.hold = 0.55;
    this.game.bus.emit('dyno:result', { station: this, result: d.result, bonus: d.bonus });
    return d.result;
  }

  updateDyno(dt) {
    const d = this.dyno;
    if (d.result) { d.hold -= dt; if (d.hold <= 0) { this.dyno = null; this.finishJob(d.reward, d.tip, d.bonus); } return; }
    d.t += dt; d.needle = this.dynoNeedle(d.t);
    if (d.t >= d.dur || this.game.stations.focused !== this) { this.dyno = null; this.finishJob(d.reward, d.tip, 0); }
  }

  /** v0.8: İş Raporu kapandı → aracı teslim et */
  release() { this.hold = false; if (this.celebrate > 0) this.celebrate = Math.min(this.celebrate, 0.25); }

  /** Kayıt: bay'de yarım iş varsa tam ödülü (kayıp hissi olmasın). */
  pendingReward() {
    if (this.dyno) return this.dyno.reward + this.dyno.tip;
    if (!this.vehicle || !this.work || this.work.done) return 0;
    return this.game.economy.rewardFor(this.vehicle, this.work);
  }

  update(dt) {
    if (this.pulse > 0) this.pulse -= dt;
    this.work?.update(dt);
    if (this.dyno) this.updateDyno(dt);
    if (this.celebrate > 0) {
      this.celebrate = Math.max(this.hold ? 0.001 : -1, this.celebrate - dt);   // hold: teslim edilene kadar bekle
      if (this.celebrate <= 0) {
        const v = this.vehicle;
        this.vehicle = null; this.work = null;
        v?.leave();
        this.game.bus.emit('station:freed', { station: this });
      }
    }
  }
}
