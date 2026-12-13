import { plugin } from './NativeBridge.js';
import { NATIVE } from '../config/native.js';

// Mağazadan doğrudan satın alma (@capgo/native-purchases · StoreKit 2 / Google Play Billing).
// RevenueCat anahtarı girilene kadar bu sağlayıcı kullanılır; arayüz RevenueCatProvider ile aynıdır.
const byStore = Object.fromEntries(Object.entries(NATIVE.products).map(([id, p]) => [p.store, id]));
const okTx = (t) => t && !t.revocationDate && (t.purchaseState === undefined || t.purchaseState === null || String(t.purchaseState) === '1');
export class StoreKitProvider {
  constructor() { this.P = plugin('NativePurchases'); this.products = {}; }

  async init() {
    const P = this.P; if (!P) return;
    try {
      const ids = Object.values(NATIVE.products).map((p) => p.store);
      const res = await P.getProducts({ productIdentifiers: ids, productType: 'inapp' });
      for (const pr of res?.products || []) this.products[pr.identifier] = pr;
    } catch { /* ürünler satın alırken tekrar denenir */ }
  }
  priceOf(gameId) { return this.products[NATIVE.products[gameId]?.store]?.priceString || null; }

  async purchase(gameId) {
    const P = this.P, map = NATIVE.products[gameId]; if (!P || !map) return { success: false };
    try {
      const t = await P.purchaseProduct({ productIdentifier: map.store, productType: 'inapp', quantity: 1 });
      return { success: okTx(t) };
    } catch (e) {
      const m = String(e?.message || e?.code || e).toLowerCase();
      return { success: false, cancelled: m.includes('cancel') };
    }
  }
  async restore() {
    const P = this.P; if (!P) return [];
    try { await P.restorePurchases(); } catch { /* yine de mevcut hakları oku */ }
    try {
      const r = await P.getPurchases({ productType: 'inapp', onlyCurrentEntitlements: true });
      return [...new Set((r?.purchases || []).filter(okTx).map((t) => byStore[t.productIdentifier])
        .filter((id) => id && NATIVE.products[id].type === 'non_consumable'))];
    } catch { return []; }
  }
}
