import { plugin, platform } from './NativeBridge.js';
import { NATIVE } from '../config/native.js';

// v1.3 Gerçek reklam: @capacitor-community/admob (AdMob + Unity Ads mediation AdMob panelinde).
// Sıra (iOS): UMP rıza formu (GDPR/KVKK) → ATT izni (App Tracking Transparency) → SDK başlat → reklamları önceden yükle.
// AdProvider arayüzü MockAdProvider ile aynıdır; oyun kodu değişmez.
export class AdMobProvider {
  constructor() { this.A = plugin('AdMob'); this.ready = { inter: false, rew: false }; this.ids = NATIVE.admob[platform()] || NATIVE.admob.ios; }

  async init() {
    const A = this.A; if (!A) return;
    try {
      const info = await A.requestConsentInfo();                          // UMP
      if (info?.isConsentFormAvailable && info.status === 'REQUIRED') await A.showConsentForm();
    } catch { /* yoksay: rıza formu yoksa devam */ }
    try {
      if (platform() === 'ios') {
        const st = await A.trackingAuthorizationStatus();
        if (st?.status === 'notDetermined') await A.requestTrackingAuthorization();   // ATT
      }
    } catch { /* yoksay */ }
    try { await A.initialize({ initializeForTesting: NATIVE.admob.testing }); } catch { return; }
    A.addListener('interstitialAdLoaded', () => { this.ready.inter = true; });
    A.addListener('interstitialAdFailedToLoad', () => { this.ready.inter = false; setTimeout(() => this.loadInter(), 30000); });
    A.addListener('onRewardedVideoAdLoaded', () => { this.ready.rew = true; });
    A.addListener('onRewardedVideoAdFailedToLoad', () => { this.ready.rew = false; setTimeout(() => this.loadRew(), 30000); });
    this.loadInter(); this.loadRew();
  }
  loadInter() { this.A?.prepareInterstitial({ adId: this.ids.interstitial, isTesting: NATIVE.admob.testing }).catch(() => {}); }
  loadRew() { this.A?.prepareRewardVideoAd({ adId: this.ids.rewarded, isTesting: NATIVE.admob.testing }).catch(() => {}); }

  isRewardedReady() { return this.ready.rew; }
  isInterstitialReady() { return this.ready.inter; }

  /** Kapanana kadar bekler; ödül olayı geldiyse rewarded: true */
  showRewarded() {
    const A = this.A; if (!A || !this.ready.rew) return Promise.resolve({ rewarded: false });
    this.ready.rew = false;
    return new Promise((resolve) => {
      let got = false, done = false; const hs = [];
      const finish = () => { if (done) return; done = true; hs.forEach((h) => h?.remove?.()); this.loadRew(); resolve({ rewarded: got }); };
      Promise.all([
        A.addListener('onRewardedVideoAdReward', () => { got = true; }),
        A.addListener('onRewardedVideoAdDismissed', () => setTimeout(finish, 50)),
        A.addListener('onRewardedVideoAdFailedToShow', finish),
      ]).then((r) => hs.push(...r));
      A.showRewardVideoAd().then((item) => { if (item) got = true; }).catch(finish);
    });
  }
  showInterstitial() {
    const A = this.A; if (!A || !this.ready.inter) return Promise.resolve();
    this.ready.inter = false;
    return new Promise((resolve) => {
      let done = false; const hs = [];
      const finish = () => { if (done) return; done = true; hs.forEach((h) => h?.remove?.()); this.loadInter(); resolve(); };
      Promise.all([A.addListener('interstitialAdDismissed', finish), A.addListener('interstitialAdFailedToShow', finish)]).then((r) => hs.push(...r));
      A.showInterstitial().catch(finish);
      setTimeout(finish, 90000);   // emniyet: olay gelmezse oyun kilitlenmesin
    });
  }
  /** Ayarlar > Gizlilik tercihleri (UMP formunu yeniden açar) */
  async privacyOptions() { try { await this.A?.showPrivacyOptionsForm?.(); return true; } catch { try { await this.A?.showConsentForm(); return true; } catch { return false; } } }
}
