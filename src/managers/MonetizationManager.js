import { MONETIZATION } from '../config/monetization.js';
const ENT_KEY = 'oto_ent_v1';   // v1.2b ortak satın alım bayrakları (serbest + hikâye modu)

// Tüm gelir mantığı burada; SDK'lar sadece provider arkasında.
// Oyun kodu asla doğrudan "AdMob" bilmez → sağlayıcı değiştirmek tek satır.
//
// Kancalar:
//   • startBoost()           → HUD "📺 x2" (ödüllü)
//   • topUpMissing/AndRun()  → "eksik bakiyeyi reklamla tamamla" (ödüllü)
//   • rewarded('offline')    → çevrimdışı kazancı x2 (ödüllü)
//   • maybeInterstitial()    → sadece doğal molada, öğretici bittikten ve 3,5 dk sonra
//   • purchase(id)           → Başlangıç Paketi / Premium (reklamsız sadece paket içinde)
//
// v0.2 — Reklamsız (ent.noAds) aktifken:
//   • geçiş reklamı hiç gösterilmez
//   • rewarded() reklam açmadan ANINDA true döner → tüm ödüllü düğmeler "⚡" ikonuyla anında bonus verir
//   • rewardIcon() UI'a hangi ikonun gösterileceğini söyler
export class MonetizationManager {
  constructor(game, ads, iap) {
    this.g = game; this.ads = ads; this.iap = iap;
    this.ent = { noAds: false, premium: false, starter_pack: false };
    this.boostLeft = 0;
    this.boostCooldown = 0;
    this.lastInterAt = -1e9;
    this.pendingInter = null; this.pendingT = 0;
    this.busy = false;
    // v1.1 — günlük limitler (oyun günü) + geçiş sayaçları
    this.used = {}; this.usedDay = -1;
    this.interToday = 0; this.interTotal = 0; this.lastRewardedAt = -1e9; this.upsellDay = -1;
    ads.init(); iap.init();
    game.bus.on('day:start', () => this.rollDay());
  }

  /** Oyun günü değişince yerleşim sayaçları ve günlük geçiş sayısı sıfırlanır. */
  rollDay() {
    const d = this.g.days?.day ?? 0;
    if (d !== this.usedDay) { this.usedDay = d; this.used = {}; this.interToday = 0; }
  }
  /** Bu yerleşim için bugün kalan ödüllü hak */
  rewardLeft(p) { this.rollDay(); const c = MONETIZATION.placements[p]?.cap ?? 99; return Math.max(0, c - (this.used[p] || 0)); }
  /** UI: düğme gösterilsin mi (hak var + reklam hazır ya da reklamsız) */
  canReward(p) { return !this.busy && this.rewardLeft(p) > 0 && this.rewardedReady(); }

  /** v1.1 — doğal mola bildirimi: 'day_end' | 'travel' | 'phone_close'. Reklam güvenli anda (birkaç sn içinde) gösterilir. */
  requestInterstitial(trigger) {
    if (!MONETIZATION.interstitial.triggers.includes(trigger) || this.ent.noAds) return;
    this.pendingInter = trigger; this.pendingT = 8;
  }

  update(dt) {
    if (this.boostLeft > 0) this.boostLeft = Math.max(0, this.boostLeft - dt);
    if (this.boostCooldown > 0) this.boostCooldown = Math.max(0, this.boostCooldown - dt);
    // Geçiş reklamı yalnızca: paralar toplandı + parmak kalktı + yakın planda iş yok
    if (this.pendingInter && (this.pendingT -= dt) <= 0) this.pendingInter = null;   // mola kaçtıysa iptal
    // Geçiş reklamı yalnızca: mola tetiklendi + parmak kalktı + paralar toplandı + mini oyun yok
    if (this.pendingInter && this.pendingT < 7.6 && !this.g.input.p.active && this.g.coins.idle && !this.g.mini.active) {
      const t = this.pendingInter; this.pendingInter = null;
      this.maybeInterstitial(t);
    }
  }

  incomeMult() {
    return (this.boostLeft > 0 ? MONETIZATION.rewarded.boost.mult : 1) * (this.ent.premium ? MONETIZATION.products.premium.grants.incomeMult : 1);
  }

  // ── Ödüllü ─────────────────────────────────────────────
  /** UI ikon: reklamsızda ⚡ (anında), değilse 📺 (reklam izle). */
  rewardIcon() { return this.ent.noAds ? '⚡' : '📺'; }
  rewardedReady() { return this.ent.noAds || this.ads.isRewardedReady(); }

  async rewarded(placement) {
    if (this.busy || this.rewardLeft(placement) <= 0) return false;
    if (this.ent.noAds) {                       // reklamsız: reklam yok, ödül anında (günlük limit yine geçerli)
      this.used[placement] = (this.used[placement] || 0) + 1;
      this.g.bus.emit('ad:rewarded', { placement, ok: true, skipped: true });
      return true;
    }
    if (!this.ads.isRewardedReady()) return false;
    this.used[placement] = (this.used[placement] || 0) + 1;
    this.lastRewardedAt = this.g.playTime;
    this.busy = true;
    this.g.pauseForAd(true);
    let ok = false;
    try { ok = (await this.ads.showRewarded(placement)).rewarded; } catch { ok = false; }
    this.g.pauseForAd(false);
    this.busy = false;
    this.g.bus.emit('ad:rewarded', { placement, ok });
    return ok;
  }

  canBoost() {
    const b = MONETIZATION.rewarded.boost;
    return this.g.playTime >= b.unlockAfterSec && this.boostLeft <= 0 && this.boostCooldown <= 0 && this.canReward('boost_x2');
  }

  async startBoost() {
    if (!this.canBoost()) return;
    if (await this.rewarded('boost_x2')) {
      const b = MONETIZATION.rewarded.boost;
      this.boostLeft = b.durationSec;
      this.boostCooldown = b.durationSec + b.cooldownSec;
    }
  }

  /** Eksik tutar (teklif edilebilirse), değilse 0. */
  topUpMissing(cost) {
    const miss = cost - this.g.economy.cash;
    return miss > 0 && miss <= cost * MONETIZATION.rewarded.topUp.maxMissingRatio && this.canReward('top_up') ? Math.ceil(miss) : 0;
  }

  async topUpAndRun(cost, action) {
    if (!this.topUpMissing(cost)) return;
    if (await this.rewarded('top_up')) {
      this.g.economy.add(cost - this.g.economy.cash, 'ad_topup');
      action();
    }
  }

  // ── Geçiş ──────────────────────────────────────────────
  /** Neden gösterilmez? (test/ayıklama) null → gösterilebilir */
  interBlock() {
    const c = MONETIZATION.interstitial, g = this.g;
    this.rollDay();
    if (this.ent.noAds) return 'noAds';
    if (this.busy) return 'busy';
    if (g.tutorial.active) return 'tutorial';
    if (g.playTime < c.minPlayTimeSec) return 'early';
    if (g.playTime - this.lastInterAt < c.cooldownSec) return 'cooldown';
    if (this.interToday >= c.maxPerDay) return 'dayCap';
    if (g.playTime - this.lastRewardedAt < c.afterRewardedSec) return 'afterRewarded';
    if (!this.ads.isInterstitialReady()) return 'notReady';
    return null;
  }

  async maybeInterstitial(trigger) {
    if (this.interBlock()) return false;
    this.busy = true;
    this.g.pauseForAd(true);
    try { await this.ads.showInterstitial(trigger); } catch { /* yoksay */ }
    this.g.pauseForAd(false);
    this.busy = false;
    this.lastInterAt = this.g.playTime;
    this.interToday++; this.interTotal++;
    this.g.bus.emit('ad:interstitial', { trigger });
    // Her 3. geçişten sonra, günde en çok 1 kez: reklamsız içeren paket kartı
    const day = this.g.days?.day ?? 0;
    if (this.interTotal % MONETIZATION.interstitial.upsellEvery === 0 && this.upsellDay !== day && !this.ent.patron_pack) {
      this.upsellDay = day;
      setTimeout(() => this.g.ui.showUpsell(), 400);
    }
    this.g.save();
    return true;
  }

  // ── Satın alma ─────────────────────────────────────────
  shopVisible() {
    return this.g.playTime >= 60;   // v1.0: mağaza (telefonda) hep açık; paketler + kozmetik + nakit
  }

  async purchase(productId) {
    if (this.busy) return false;
    this.busy = true;
    let res = { success: false };
    try { res = await this.iap.purchase(productId); } catch { /* yoksay */ }
    this.busy = false;
    if (res.success) { this.grant(productId); this.g.bus.emit('iap:purchased', { productId }); }
    return res.success;
  }

  grant(productId) {
    const p = MONETIZATION.products[productId];
    if (!p || (this.ent[productId] && !p.consumable)) return;
    if (!p.consumable) this.ent[productId] = true;
    const gr = p.grants;
    if (gr.cash) this.g.economy.add(gr.cash, 'iap');
    if (gr.keys) this.g.keys.add(gr.keys, 'Mağaza');
    if (gr.pass) this.g.pass.setPremium();   // v1.2 Usta Kartı
    if (gr.freeWorkers) this.g.workers.freeHires += gr.freeWorkers;
    if (gr.noAds) { this.ent.noAds = true; this.pendingInter = null; }
    if (gr.showcaseSlots) this.g.showcase.bonusSlots += gr.showcaseSlots;
    if (gr.incomeMult) this.ent.premium = true;
    // v1.0
    if (gr.masteryPoints) this.g.mastery.grant(gr.masteryPoints, 'Usta Paketi');
    if (gr.refillSupplies) { const B = this.g.business; for (const id of Object.keys(B.stock)) B.stock[id] = B.capacity(); }
    if (gr.cosmetics) for (const t of gr.cosmetics) this.g.store.unlock(t, true);
    this.saveShared();
    this.g.bus.emit('iap:granted', { productId });
    this.g.save();
  }

  serialize() { return { used: this.used, usedDay: this.usedDay, interToday: this.interToday, interTotal: this.interTotal, upsellDay: this.upsellDay, lastInterAt: this.lastInterAt }; }
  apply(d = {}) {
    const n = (v, f = 0) => (Number.isFinite(v) ? v : f);
    this.used = d.used && typeof d.used === 'object' ? Object.fromEntries(Object.entries(d.used).filter(([k, v]) => MONETIZATION.placements[k] && Number.isFinite(v))) : {};
    this.usedDay = n(d.usedDay, -1); this.interToday = n(d.interToday); this.interTotal = n(d.interTotal);
    this.upsellDay = n(d.upsellDay, -1); this.lastInterAt = n(d.lastInterAt, -1e9);
  }

  /** v1.2b Kalıcı satın alım bayrakları iki mod arasında paylaşılır (nakit gibi tüketilebilirler değil). */
  saveShared() {
    try { const old = JSON.parse(localStorage.getItem(ENT_KEY) || '{}'); localStorage.setItem(ENT_KEY, JSON.stringify({ ...old, ...this.ent })); } catch { /* yoksay */ }
  }
  loadShared() {
    let sh = {};
    try { sh = JSON.parse(localStorage.getItem(ENT_KEY) || '{}') || {}; } catch { sh = {}; }
    for (const [k, v] of Object.entries(sh)) if (v === true && k in this.ent || v === true && MONETIZATION.products[k] && !MONETIZATION.products[k].consumable) this.ent[k] = true;
    if (Object.values(MONETIZATION.products).some((p) => p.grants?.noAds && this.ent[p.id])) this.ent.noAds = true;
    for (const [k, v] of Object.entries(sh)) if (k.startsWith('pass_') && v === true) this.ent[k] = true;   // sezon kartları
    if (this.ent[`pass_${this.g.pass.cfg.id}`]) this.g.pass.premium = true;
    this.saveShared();
  }

  /** Mağazanın yerel fiyatı (RevenueCat) ya da yapılandırmadaki fiyat */
  priceOf(id, fallback = '') { return this.iap.priceOf?.(id) || MONETIZATION.products[id]?.price || fallback; }

  /** Satın alımları geri yükle (App Store zorunluluğu) → geri gelen ürün sayısı */
  async restore() {
    const ids = await this.iap.restore();
    let n = 0;
    for (const id of ids) if (!this.ent[id]) { this.grant(id); n++; }
    return { found: ids.length, granted: n };
  }
}
