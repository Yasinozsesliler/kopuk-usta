import { THEMES, DAILY_GIFT } from '../config/store.js';
import { SHOP_OPTIONS } from '../config/districts.js';

// Mağaza & kozmetik (v1.0, GLOBAL): sahip olunan temalar + günlük hediye zamanlayıcısı.
// Bir tema açılınca o temanın premium tabela/ışık/tente/renk/desen seçenekleri Dükkan Düzeni'nde kullanılabilir olur.
export class StoreManager {
  constructor(game) { this.g = game; this.themes = new Set(); this.giftAt = -1e9; }

  owns(themeId) { return this.themes.has(themeId); }
  /** Bir dükkan seçeneği kilitli mi (premium ve tema yoksa) */
  locked(field, value) { const o = SHOP_OPTIONS[field]?.[value]; return !!o?.premium && !this.owns(o.premium); }

  unlock(themeId, apply = false) {
    if (!THEMES[themeId] || this.owns(themeId)) return false;
    this.themes.add(themeId);
    this.g.bus.emit('theme:unlocked', { theme: THEMES[themeId] });
    if (apply) this.apply(themeId);
    this.g.save();
    return true;
  }
  /** Oyun parasıyla tema al */
  buyTheme(themeId) {
    const t = THEMES[themeId];
    if (!t || this.owns(themeId) || !t.price.cash || !this.g.economy.spend(t.price.cash)) return false;
    return this.unlock(themeId, true);
  }
  /** Temayı aktif dükkana uygula (marka adı korunur) */
  apply(themeId) {
    const t = THEMES[themeId]; if (!t || !this.owns(themeId)) return false;
    const D = this.g.districts, sh = D.shop();
    Object.assign(sh, t.preset);
    this.g.renderer.shop.invalidate();
    this.g.bus.emit('shop:changed', { field: 'theme', value: themeId });
    this.g.save();
    return true;
  }

  // ── günlük hediye ──
  giftReady() { return this.g.playTime - this.giftAt >= DAILY_GIFT.cooldownSec; }
  giftLeft() { return Math.max(0, Math.ceil(DAILY_GIFT.cooldownSec - (this.g.playTime - this.giftAt))); }
  giftAmount() { return DAILY_GIFT.cash(this.g.business.repLevel); }
  async claimGift() {
    if (!this.giftReady()) return false;
    const ok = await this.g.monetization.rewarded('daily_gift');
    if (!ok) return false;
    this.giftAt = this.g.playTime;
    this.g.economy.add(this.giftAmount(), 'gift');
    this.g.save();
    return true;
  }

  serialize() { return { themes: [...this.themes], giftAt: this.giftAt }; }
  apply_(d = {}) {
    this.themes = new Set((Array.isArray(d.themes) ? d.themes : []).filter((t) => THEMES[t]));
    this.giftAt = Number.isFinite(d.giftAt) ? d.giftAt : -1e9;
  }
}
