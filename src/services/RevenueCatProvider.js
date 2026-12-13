import { plugin, platform } from './NativeBridge.js';
import { NATIVE } from '../config/native.js';

// v1.3 Gerçek satın alma: @revenuecat/purchases-capacitor (App Store / Google Play).
// IAPProvider arayüzü MockIAPProvider ile aynı: init · purchase(id) → { success } · restore() → [oyun ürün id'leri]
// Kalıcı (non-consumable) ürünler restore ile geri gelir; tüketilebilirler (nakit, anahtar, Usta Kartı) gelmez.
const byStore = Object.fromEntries(Object.entries(NATIVE.products).map(([id, p]) => [p.store, id]));
export class RevenueCatProvider {
  constructor() { this.P = plugin('Purchases'); this.products = {}; }

  async init() {
    const P = this.P; if (!P) return;
    const apiKey = platform() === 'android' ? NATIVE.revenuecat.androidApiKey : NATIVE.revenuecat.iosApiKey;
    try { await P.configure({ apiKey }); } catch { this.P = null; return; }
    try {
      const ids = Object.values(NATIVE.products).map((p) => p.store);
      const res = await P.getProducts({ productIdentifiers: ids, type: 'NON_SUBSCRIPTION' });
      for (const pr of res?.products || []) this.products[pr.identifier] = pr;
    } catch { /* ürünler sonra tekrar denenir */ }
  }
  /** Mağazanın yerelleştirilmiş fiyatı (₺149,99 gibi) — yoksa null (UI sabit fiyatı gösterir) */
  priceOf(gameId) { return this.products[NATIVE.products[gameId]?.store]?.priceString || null; }

  async purchase(gameId) {
    const P = this.P, map = NATIVE.products[gameId]; if (!P || !map) return { success: false };
    let product = this.products[map.store];
    try {
      if (!product) { const r = await P.getProducts({ productIdentifiers: [map.store], type: 'NON_SUBSCRIPTION' }); product = r?.products?.[0]; }
      if (!product) return { success: false };
      await P.purchaseStoreProduct({ product });
      return { success: true };
    } catch (e) {
      return { success: false, cancelled: !!e?.userCancelled || e?.code === '1' };
    }
  }
  async restore() {
    const P = this.P; if (!P) return [];
    try {
      const { customerInfo } = await P.restorePurchases();
      const tx = customerInfo?.nonSubscriptionTransactions || [];
      return [...new Set(tx.map((t) => byStore[t.productIdentifier]).filter((id) => id && NATIVE.products[id].type === 'non_consumable'))];
    } catch { return []; }
  }
}
