// ─────────────────────────────────────────────────────────────
// AdProvider ARAYÜZÜ (gerçek SDK bu imzaları uygulamalı):
//   init(): Promise<void>
//   isRewardedReady(): boolean
//   showRewarded(placement: string): Promise<{ rewarded: boolean }>
//   isInterstitialReady(): boolean
//   showInterstitial(trigger: string): Promise<void>
//
// Gerçek kullanım (Capacitor): AdMobProvider / UnityAdsProvider yazıp
// GameLoopManager'da `new MockAdProvider()` yerine ver. Oyun kodu değişmez.
// ─────────────────────────────────────────────────────────────
export class MockAdProvider {
  async init() {}
  isRewardedReady() { return true; }
  isInterstitialReady() { return true; }
  showRewarded(placement) { return showMock(`📺 Ödüllü reklam (TEST)<br><small>${placement}</small>`, 2).then(() => ({ rewarded: true })); }
  showInterstitial(trigger) { return showMock(`Geçiş reklamı (TEST)<br><small>${trigger}</small>`, 2); }
}

function showMock(html, sec) {
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;inset:0;z-index:99;background:#000;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;font:800 22px system-ui;text-align:center;gap:18px';
    el.innerHTML = `<div>${html}</div><div class="c" style="font-size:40px">${sec}</div>`;
    document.body.appendChild(el);
    let left = sec;
    const iv = setInterval(() => {
      left--;
      el.querySelector('.c').textContent = left > 0 ? left : '✕';
      if (left <= 0) {
        clearInterval(iv);
        el.style.cursor = 'pointer';
        el.addEventListener('pointerup', () => { el.remove(); resolve(); }, { once: true });
      }
    }, 1000);
  });
}
