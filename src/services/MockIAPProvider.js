// ─────────────────────────────────────────────────────────────
// IAPProvider ARAYÜZÜ:
//   init(): Promise<void>
//   purchase(productId: string): Promise<{ success: boolean }>
//   restore(): Promise<string[]>   // sahip olunan ürün id'leri
//
// Gerçek kullanım: RevenueCat (@revenuecat/purchases-capacitor) ile
// RevenueCatProvider yaz; purchase() → Purchases.purchaseStoreProduct, restore() →
// Purchases.restorePurchases → entitlements'tan id listesi döndür.
// ─────────────────────────────────────────────────────────────
export class MockIAPProvider {
  async init() {}
  async restore() { return []; }

  purchase(productId) {
    return new Promise((resolve) => {
      const el = document.createElement('div');
      el.style.cssText = 'position:fixed;inset:0;z-index:99;background:rgba(0,0,0,.75);display:flex;align-items:center;justify-content:center;font:700 18px system-ui;color:#fff';
      el.innerHTML = `<div style="background:#212b38;padding:22px;border-radius:20px;text-align:center;width:280px">
        🧪 Test satın alma<br><b>${productId}</b>
        <div style="display:flex;gap:10px;margin-top:16px">
          <button data-r="0" style="flex:1;height:48px;border:0;border-radius:12px;background:#495057;color:#fff;font:inherit">İptal</button>
          <button data-r="1" style="flex:1;height:48px;border:0;border-radius:12px;background:#2f9e44;color:#fff;font:inherit">Satın al</button>
        </div></div>`;
      el.addEventListener('click', (e) => {
        const r = e.target.dataset?.r;
        if (r === undefined) return;
        el.remove();
        resolve({ success: r === '1' });
      });
      document.body.appendChild(el);
    });
  }
}
