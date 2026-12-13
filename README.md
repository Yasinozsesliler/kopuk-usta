# Köpük Usta: Oto Yıkama — OZS Studio

Hibrit-casual ASMR temizlik + idle işletme prototipi. Bağımlılık yok.

## Çalıştır
ES modülleri dosyadan (`file://`) açılmaz, küçük bir sunucu gerekir:

```bash
cd oto-yikama
npx serve .            # veya: python3 -m http.server 8080
```
Telefonda aç (aynı Wi-Fi): `http://BILGISAYAR_IP:8080`
Kaydı sıfırla: adrese `?reset` ekle. Konsol: `__game.economy.add(1000)`

## Mobil paket (Capacitor)
```bash
npm init -y && npm i @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios @capacitor/haptics
npx cap init "Köpük Usta" com.ozsstudio.kopukusta --web-dir .
npx cap add android && npx cap add ios
npx cap sync
```
(Üretimde `web-dir` olarak `dist/` kullanıp Vite ile paketlemek daha temiz.)

Reklam/IAP: `src/services/` altındaki Mock sağlayıcıları AdMob / Unity Ads / RevenueCat sürümleriyle değiştir.
Arayüzler dosyaların başında yazılı.

Tasarım ve tüm formüller: **DESIGN.md**
