# Köpük Usta — iOS Yayın Rehberi (v1.3)

Oyun kodu bağımsızdır: telefonda **gerçek** AdMob/Unity Ads ve RevenueCat, tarayıcıda **test** sağlayıcıları kendiliğinden kullanılır (`src/services/providers.js`). Eklentilere `window.Capacitor` üzerinden erişilir, paketleyici (bundler) gerekmez.

## 0. Gerekenler
- Mac + Xcode (güncel), CocoaPods (`sudo gem install cocoapods`), Node 20+
- Apple Developer hesabın (Account Holder) · AdMob hesabı · RevenueCat hesabı · Unity Ads hesabı

## 1. Projeyi kur
```bash
cd oto-yikama
npm install
npm run ios:add        # www/ oluşturur + ios/ klasörünü ekler (sadece ilk sefer)
npm run assets         # resources/icon.png + splash.png → tüm iOS/Android boyutları
```

## 2. Xcode ayarları (ios/App/App.xcworkspace)
1. **Signing & Capabilities**: Team = senin hesabın, Bundle ID = `com.ozsstudio.kopukusta`
   - `+ Capability` → **In-App Purchase** ve **Push Notifications** gerekmez (yerel bildirim yeterli).
2. **Info.plist**: `ios-config/Info.plist.additions.xml` içindekileri ekle (AdMob App ID, ATT metni, SKAdNetwork, dikey ekran).
3. **PrivacyInfo.xcprivacy**: `ios-config/PrivacyInfo.xcprivacy` dosyasını App hedefine ekle.
4. **Podfile**: `ios-config/Podfile.additions.txt` → `pod 'GoogleMobileAdsMediationUnity'` ekle, sonra `cd ios/App && pod install`.
5. General → Deployment Target: iOS 15 veya üstü · Device Orientation: sadece Portrait.

## 3. Kimlikleri gerçeklerle değiştir — `src/config/native.js`
| Alan | Nereden |
|---|---|
| `admob.ios.interstitial / rewarded` | AdMob → Uygulama (iOS) → Reklam birimleri |
| `admob.testing` | Yayında `false` |
| Info.plist `GADApplicationIdentifier` | AdMob → iOS uygulama kimliği (`~` içeren) |
| `revenuecat.iosApiKey` | RevenueCat → Project → API Keys (appl_…) |
| `privacyUrl`, `supportUrl` | Kendi sitenin adresleri (App Store zorunlu) |

**Unity Ads mediation**: AdMob → Mediation → yeni grup (iOS, Ödüllü + Geçiş) → Unity Ads ekle (Game ID + Placement ID). Unity panelinde aynı reklam yerleşimlerini oluştur.

## 4. App Store Connect ürünleri (Uygulama İçi Satın Alımlar)
Kimlikler `native.js > products` ile **birebir** aynı olmalı:

| Kimlik | Tür | Fiyat (TR) |
|---|---|---|
| com.ozsstudio.kopukusta.starter | Tüketilemez (Non-Consumable) | ₺69,99 |
| com.ozsstudio.kopukusta.premium | Tüketilemez | ₺199,99 |
| com.ozsstudio.kopukusta.usta | Tüketilemez | ₺129,99 |
| com.ozsstudio.kopukusta.patron | Tüketilemez | ₺349,99 |
| com.ozsstudio.kopukusta.showroom | Tüketilemez | ₺59,99 |
| com.ozsstudio.kopukusta.tokyo | Tüketilemez | ₺49,99 |
| com.ozsstudio.kopukusta.cash_s / cash_m / cash_l | Tüketilebilir (Consumable) | ₺29,99 / ₺79,99 / ₺199,99 |
| com.ozsstudio.kopukusta.keys_s / keys_m / keys_l | Tüketilebilir | ₺39,99 / ₺99,99 / ₺249,99 |
| com.ozsstudio.kopukusta.ustakart | Tüketilebilir (sezon kartı) | ₺149,99 |

RevenueCat'te: App Store uygulamasını bağla (App Store Connect API anahtarı + In-App Purchase anahtarı), ürünleri içe aktar. Abonelik yok, "entitlement" gerekmez; oyun satın alımı ürün kimliğinden tanır. Fiyatlar mağazadan yerelleştirilmiş gelir (`priceOf`).

## 5. Test
1. Xcode → gerçek iPhone'a çalıştır. Test reklamları ("Test Ad" etiketi) görünmeli; ATT ve rıza (UMP) penceresi ilk açılışta çıkar.
2. **Sandbox satın alma**: App Store Connect → Users and Access → Sandbox → test hesabı. iPhone: Ayarlar → App Store → Sandbox hesabı.
3. Kontrol listesi: paket al → reklamsız oldu mu · uygulamayı sil/kur → Ayarlar → *Satın alımları geri yükle* · Usta Kartı al · bildirim izni · uçak modunda açılış · kayıt kalıcı mı (uygulamayı kapat-aç).
4. TestFlight: Product → Archive → Distribute → App Store Connect → TestFlight'a dış test grubu ekle.

## 6. Yayın öncesi son kontroller
- [ ] `native.js` → `admob.testing: false`, gerçek reklam birimi kimlikleri
- [ ] Info.plist gerçek AdMob App ID, SKAdNetwork listesi güncel
- [ ] Gizlilik politikası adresi yayında
- [ ] App Store Connect → App Privacy formu (`APPSTORE.md` §Gizlilik)
- [ ] Ürünler "Ready to Submit", ilk sürümle birlikte incelemeye gönderilir
- [ ] Sürüm numarası: Xcode → General → Version 1.3.0, Build 1
