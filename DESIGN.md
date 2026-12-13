# Köpük Usta: Oto Yıkama — Sistem Tasarımı

> v0.2 eklemeleri en altta, **§7**'de. v0.1 bölümleri (1–6) geçerliliğini koruyor;
> tek fark, fırça koordinatlarının artık normalize UV (0..1) olması.

**Motor:** HTML5 Canvas 2D + saf JavaScript (ES modülleri, sıfır bağımlılık).
Android/iOS'a **Capacitor** ile paketlenir, web portallarında (Poki vb.) olduğu gibi çalışır.
3D'ye geçmek istersen sadece `ui/Renderer.js` + `game/TextureFactory.js` değişir; oyun mantığı aynı kalır (bkz. §6).

---

## 1. Çekirdek döngü

```
Araç gelir → kuyruk → bay'e girer
   → [adım 1: çamuru sil 💦] → [adım 2: köpük sür 🫧] → [adım 3: durula 🚿] → (cila ✨ yükseltmeyle)
   → parlama süpürmesi + paralar saçılır → parmakla topla → kasaya uçar
   → Yükselt / 2. bay aç / işçi al → daha fazla araç → yeni bölge (Hurda Atölyesi)
```

Hurda Atölyesi aynı motoru kullanır: **pas taşla ⚙️ → boya 🎨 → cila ✨**, araç başı ₺150.

### İlk 5 dakika (gerçek zaman, `balance.js` ile ayarlı)

| Zaman | Ne olur | Nasıl sağlanıyor |
|---|---|---|
| 00:00–00:20 | Kırmızı, çamurlu araç direkt bay'de. 👆 el "sürt" animasyonu yapar. Tek adım (çamur). ~5 sn'de biter → ilk ₺15 | `VEHICLES.tutorial` tek adımlı; ilk araç bitmeden ikinci araç gelmez |
| 00:20–01:00 | El paralara gider → topla. İkinci araç hemen gelir (3 adımlı). Yükselt düğmesi zıplar, el oraya gider | `TutorialManager` adım: collect → upgrade |
| 01:00–02:30 | Basınç ₺15, Bekleme Alanı ₺30, Geniş Başlık ₺35. ~1:20'de 2. bay (₺60) yeşil yanıp söner → el gösterir | Bay kilit kartı parlıyor + HUD hedef çubuğu |
| 02:30–04:00 | Gelme sıklığı artar (`rampPerMin`), 2 bay'i tek parmakla yetiştirmek zorlaşır → kuyruk DOLU, kızgın müşteri 😠 korna çalıp gider, seri bonusu sıfırlanır. 👷 İşçi Al (₺50) yeşil parlar, el gösterir | `VehicleSpawner` + `customer:lost` olayı |
| 04:00–05:00 | Üstteki "❓" kilitli satır **🔒🔧 Hurda Atölyesi ₺600** kartına dönüşür, ilerleme çubuğu dolar, el 5 sn gösterir | `ZONES.scrap.revealAt` (4. dk ya da ₺600 kazanç) |

Botla yapılan simülasyonda (kusursuz oyuncu): 1. araç 0:03, 2. bay 1:19, ilk kızgın müşteri ~4:00, ilk işçi ~4:10.
Gerçek oyuncu bottan yavaş olduğu için darboğaz **~2:45–3:30**'a denk gelir. Kaydırmak için: `spawn.wash.interval` / `rampPerMin`.

---

## 2. Görsel tatmin (ASMR) sistemi

**Katman yığını** (alttan üste): taban boya → pas → boya → çamur → köpük → cila.
Her katman = `SurfaceLayer`:

- `full`: katmanın tam uygulanmış hâli (prosedürel; istersen PNG ile değiştir)
- `mask`: nerede var olduğu. Fırça `destination-out` (sil) veya `source-over` (sür) ile maskeyi değiştirir
- `values`: 40×20 mantık ızgarası → **cleanProgress 0.0 → 1.0** = hücre ortalaması

**Tamamlanma kuralı (piksel avcılığı yok):**
- `cleanProgress ≥ 0.93` → adım biter, katman "snap" ile kesin temizlenir/dolar
- `≥ 0.85` ve 0,8 sn artış yoksa → yine biter
- `≥ 0.70`'ten sonra kalan lekeler nabız gibi parlayan halkayla gösterilir

**Geri bildirim** (`FeedbackDirector` — tüm "juice" tek dosyada):

| An | Görsel | Ses | Dokunsal |
|---|---|---|---|
| Sürterken | alete özel parçacık (damla / baloncuk / kıvılcım / boya buğusu / pırıltı) + düşen çamur/pas | alete özel gürültü, parmak hızıyla açılır | hafif tık (≤11/sn) |
| Adım bitti | adım çipine ✓, araç %3 zıplar, pırıltı patlaması | iki tonlu "ding" | tık |
| Araç bitti | çapraz parlama süpürmesi, beyaz flaş, paralar saçılır | arpej | başarı titreşimi |
| Para toplandı | kasaya kavisli uçuş, sayaç "punch" | perdesi giderek yükselen bozuk para | tık |
| Kızgın müşteri | 😠 + korna, İşçi düğmesi sallanır | alçak korna | — |

**Mobil arayüz:** üstte sadece bilgi (bakiye, hedef çubuğu, ⚡x2, 🛒), altta tek büyük **Yükselt** düğmesi (başparmak bölgesi, 64 px).
Tüm dokunma hedefleri ≥ 44 px. Kartlar: ikon + ad + tek satır etki + fiyat düğmesi.

---

## 3. Ekonomi, yükseltme, otomasyon

**Formüller**
- Yükseltme maliyeti: `round(base × growth^seviye)`
- Etki: `mult` → `1 + perLevel × seviye`; `add` → `perLevel × seviye`; `flag` → açık/kapalı
- Araç kazancı: `reward × şampuan × (reklam x2) × (Premium x1,5) × (1 + seri bonusu) × (cila varsa 1,5)`
- Seri bonusu: kaçırılmayan her müşteri +%5 (en fazla +%50); kızgın müşteri sıfırlar
- Müşteri aralığı: `max(min, interval × (1 − ramp × dakika)) / tabela çarpanı`
- İşçi: `50 × 3^(işçi sayısı)` → 50, 150, 450…

| Yükseltme | Base | Growth | Etki |
|---|---|---|---|
| 💦 Basınç | 15 | 1,55 | temizlik gücü +%20 |
| 🅿️ Bekleme Alanı | 30 | 2,2 | kuyruk +1 (en çok +4) |
| 🔫 Geniş Başlık | 35 | 1,7 | fırça çapı +%8 |
| 🧴 Premium Şampuan | 45 | 1,6 | kazanç +%15 |
| 🪧 Reklam Tabelası | 60 | 1,65 | müşteri sıklığı +%20 (2. bay'den sonra görünür) |
| ✨ Cila Makinesi | 180 | — | yeni adım, kazanç +%50 |
| 🎓 İşçi Eğitimi | 120 | 1,7 | işçi hızı +%25 (ilk işçiden sonra) |

**İşçi / otomasyon:** İşçi, bay'de zikzak çizen bir "sanal parmak"tır ve oyuncuyla **aynı fırça API'sini** kullanır, bu yüzden temizliği görsel olarak da yapar.
Oyuncunun %70 gücündedir. Oyuncu işçili bay'e odaklanıp sürterse iki güç toplanır ve araç çok daha hızlı biter.
İşçili bay'lerin kazancı bahçede **💰 yığını** olarak birikir; dokununca toplanır. Böylece otomasyon tempo kazandırır ama oyuncunun "topla" rolü sürer.
Odak otomatiktir: baktığın bay boşalırsa işçisiz, işi olan bay'e geçer.

**Gelir kancaları** (`MonetizationManager` → `AdProvider` / `IAPProvider` arayüzleri):

| Kanca | Tür | Kural |
|---|---|---|
| 📺 x2 (HUD) | ödüllü | 75. sn'den sonra; 3 dk x2 kazanç; 1 dk bekleme |
| 📺 Eksik bakiyeyi tamamla | ödüllü | eksik ≤ maliyetin %35'i ise kartta/kilitte çıkar |
| 💤 Çevrimdışı x2 | ödüllü | dönüşte kazanç modalında |
| Geçiş reklamı | interstitial | ilk 3,5 dk yok; öğretici bitmeden yok; 5 araçta bir; 150 sn bekleme; sadece doğal molada (paralar toplandı + parmak kalktı + yakın planda iş yok) |
| 🎁 Başlangıç Paketi | IAP | ₺1.500 + 1 bedava işçi (reklamlar kalkmaz) |
| 👑 Premium | IAP | kalıcı x1,5 + ₺5.000 + reklamsız |

Reklamsız tek başına satılmıyor, sadece paketlerin içinde. Fiyatlar yer tutucudur.

---

## 4. Kod mimarisi

```
src/
  main.js                     giriş
  config/                     ◀ TÜM AYARLAR (kod değil veri)
    balance.js                tempo, fırça, eşikler, spawn, işçi, çevrimdışı
    vehicles.js               araç sınıfları + adımlar (STAGES) + katman sırası
    upgrades.js               yükseltme tablosu
    world.js                  bölgeler + bay'ler
    monetization.js           reklam/IAP kuralları ve ürünler
  core/
    GameLoopManager.js        kompozisyon kökü + döngü + durum makinesi (boot/playing/paused/ad) + kayıt
    StateMachine.js           genel FSM (oyun döngüsü ve araçlar kullanır)
    EventBus.js               olaylar (liste dosyanın başında)
    InputController.js        tek parmak: bahçede dokun, yakın planda sürt
    SaveSystem.js
  managers/
    EconomyManager.js         para tek kapıdan girer/çıkar
    UpgradeManager.js         maliyet/etki formülleri
    StationManager.js         bay'ler, kilitler, odak
    WorkerManager.js          işe alma, hız, çevrimdışı kazanç
    VehicleSpawner.js         müşteri akışı, kuyruk, atama, darboğaz
    MonetizationManager.js    reklam/IAP kancaları (SDK bilmez)
    TutorialManager.js        sıfır metin, durum tabanlı el
  entities/
    Vehicle.js                FSM: arrive → queued → toBay → service → leave / angry
    Station.js                StationController: fırça API'si, adım tamamlama
    Worker.js                 sanal parmak
  game/
    WorkPiece.js              bir aracın iş emri (adımlar + katmanlar)
    SurfaceLayer.js           maske + cleanProgress ızgarası
    TextureFactory.js         prosedürel kir/pas/köpük/boya/cila
    shapes.js                 araç silüetleri
  fx/                         AudioManager (sentez), Haptics, ParticleSystem, CoinSystem, FeedbackDirector
  ui/                         Renderer (canvas), UIController (DOM)
  services/                   MockAdProvider, MockIAPProvider (gerçek SDK'larla değiştir)
```

**Veri akışı (bir araç):**
```
VehicleSpawner.spawn → Vehicle(arrive) → queued → StationManager.freeStations → Vehicle(toBay)
 → Station.receive → new WorkPiece → [Input / Worker] → Station.stampLine → SurfaceLayer.stamp
 → Station.check → stage:complete → … → vehicle:serviced {reward}
     ├─ FeedbackDirector → CoinSystem.burst (odaktaysa) | station.pile += reward (değilse)
     ├─ EconomyManager.onServiced (seri)
     └─ MonetizationManager (geçiş reklamı sayacı)
 → CoinSystem (kasaya ulaşınca) → EconomyManager.add → cash:changed → UI
```

**Güncelleme sırası** (`simulate`): girdi → spawner → işçiler → bay'ler → parçacık → para → gelir → öğretici → (5 sn'de bir) kayıt.

---

## 5. Nerede ne özelleştirilir

| İstek | Dosya |
|---|---|
| Daha hızlı/yavaş temizlik | `balance.js → brush.stampK, basePower` |
| Darboğaz daha erken/geç | `balance.js → spawn.wash.interval, rampPerMin, patienceSec` |
| Yeni araç (SUV, taksi, kamyonet) | `vehicles.js → VEHICLES` (+ yeni kasa ise `shapes.js`) |
| Yeni adım (jant fırçası, iç temizlik) | `vehicles.js → STAGES` + `TextureFactory` katmanı + `LAYER_ORDER` |
| Hurda **parça** yenileme (jant, kapı) | yeni `shapes.js` silüeti + `zone:'scrap'` araç sınıfı; `WorkPiece` aynı |
| El çizimi grafikler | `TextureFactory` fonksiyonları canvas/Image döndürür; PNG yükle, aynı imza |
| Gerçek reklam | `services/` altına `AdMobProvider` / `UnityAdsProvider` yaz, `GameLoopManager`'da değiştir |
| Gerçek IAP | `RevenueCatProvider` (purchase/restore) yaz |
| Ses dosyaları | `AudioManager` metod adlarını koru, içini `AudioBuffer` ile doldur |
| Bölge fiyatı / açılma zamanı | `world.js → ZONES.scrap` |

---

## 6. Bilinen sınırlar / sonraki adımlar

- Bay'deki yarım iş ve kuyruk kaydedilmez; kayıtta para, yükseltme, bay, işçi, yığınlar, öğretici durumu tutulur.
- Tek kasa (sedan). Kamyonet/minibüs için `shapes.js`'e silüet ekle.
- 3D istenirse: `Renderer` yerine Three.js sahnesi; `SurfaceLayer.display` canvas'ı `CanvasTexture` olarak araç mesh'ine verilir, girdi için raycast UV → `stamp(u*400, v*200)`. Mantık katmanı değişmez.
- Analitik: `EventBus`'a tek dinleyici (Firebase `logEvent`) yeterli. Önerilen huni: `vehicle:serviced#1`, `upgrade:bought#1`, `station:unlocked w2`, `worker:hired#1`, `zone:unlocked scrap`.


---

## 7. v0.2 — Yeni sistemler

### 7.1 Güncel dosya yapısı (yeni ★, değişen ✎)

```
src/config/
  balance.js      ✎ UV fırça ölçüleri, perfect, rush, bayTier, cashier
  vehicles.js     ✎ STAGES (+parts), CUSTOMERS, RARITY, hurda: grind→parts→spray→buff
  world.js        ✎ SHOWCASE slotları, PART_SPOTS (UV)
  workers.js      ★ ROLES: Çırak, Detay & Boya Uzmanı
  upgrades.js     ✎ group (İşletme/Personel), +Kasa Asistanı
  monetization.js ✎ Premium +1 vitrin slotu, "anında ödül" metinleri
src/managers/
  RushHourManager.js  ★ periyodik 30 sn dalga
  ShowcaseManager.js  ★ vitrin slotları, pasif çarpan, teklif kuyruğu
  VehicleSpawner.js   ✎ müşteri tipi + nadirlik seçimi, rush çarpanı
  EconomyManager.js   ✎ yeni kazanç formülü
  WorkerManager.js    ✎ roller, Kasa Asistanı (otomatik toplama + sabır)
  MonetizationManager ✎ reklamsızda anında ödül
src/game/
  PartsStage.js   ★ dokun-yerleştir (sök → tak)
  WorkPiece.js    ✎ zorunlu adım, inatçılık, parça adımı, kusursuzluk bayrakları
  SurfaceLayer.js ✎ stamp(u, v, …) UV API
src/entities/
  Station.js      ✎ tier, tapAt, kusursuz takibi, pendingReward
  Worker.js       ✎ rol, UV zikzak, parça dokunuşu
  Vehicle.js      ✎ customer, rarity, rozet, sabır çarpanı
src/core/
  GameLoopManager.js ✎ yeni yöneticiler, kayıt v2 (tiers, roller, vitrin, pending)
  InputController.js ✎ ekran→UV, parça dokunuşu
src/ui/ ✎ Renderer (tier ekipmanı, rozetler, parçalar, vitrin rafı, rush çerçevesi), UIController (rush bandı, vitrin, rol seçici, tier düğmesi)
src/fx/ ✎ CoinSystem (yeşil bahşiş parası), FeedbackDirector, AudioManager (perfect/clank/click/rush)
```

### 7.2 Veri akışı (v0.2)

```
VehicleSpawner.spawn
  ├─ pickCustomer()  (unlockSec'i geçmiş tiplerden ağırlıklı)
  ├─ pickRarity()    (sadece hurda)
  └─ new Vehicle(cls, customer, rarity) → maxPatience = taban × müşteri × KasaAsistanı
       ↓ (kuyruk / bay)
Station.receive → WorkPiece(customer: forceStages, resistance, heavy mud, extraParts)
  Input (ekran→UV) / Worker (UV zikzak, rol çarpanı)
    ├─ sürtme  → Station.stampLine(u0,v0,u1,v1, güç × tier ÷ inatçılık) → SurfaceLayer.stamp(u,v)
    └─ dokunma → Station.tapAt(u,v) → PartsStage.act (damaged→removed→installed)
  Station.completeStage → adım süresi > par × inatçılık ise perfect = false
  bitti → vehicle:serviced { reward, tip }
     ├─ FeedbackDirector → altın paralar (+ yeşil bahşiş paraları, "KUSURSUZ!")
     ├─ ShowcaseManager  → nadirlik > 0 ise teklif kuyruğu → modal: Vitrine Koy / Sat
     └─ MonetizationManager → geçiş reklamı sayacı (reklamsızda yok)
RushHourManager → rush:warn/start/end → spawner aralığı ÷ 2,2, kazanç × 1,25, HUD bandı + x2 vurgusu
WorkerManager (Kasa Asistanı) → her N sn CoinSystem.collectPile(tüm bay'ler)
Kayıt → pending { bayId: tam ödül } → açılışta station.pile += ödül
```

### 7.3 Müşteri tipleri, bahşiş, Yoğun Saat

| Tip | Açılır | Ödül | Sabır | Özel |
|---|---|---|---|---|
| Standart | 0 sn | x1 | x1 | — |
| 🟤 Çamur Batkını | 45 sn | x1,3 | x1 | yoğun kir dokusu, fırça gücü ÷1,5, par süresi ×1,5 |
| 👑 Aceleci VIP | 100 sn | x2 | x0,75 | gelişte "ding" |
| ✨ Özel Talep | 150 sn | x1,6 | x1 | yıkamada cila zorunlu (makine alınmamış olsa da), hurdada +1 parça |

**Kazanç:** `reward × müşteri × nadirlik × şampuan × (x2 reklam) × (Premium 1,5) × (1+seri) × YoğunSaat × vitrin × (cila 1,5)`

**Kusursuz İşçilik:** Her adım `3,2 sn × inatçılık` içinde bitmeli ve oyuncu araca bizzat dokunmuş olmalı. O zaman ödülün %30'u (en az ₺3) yeşil bahşiş paraları olarak saçılır ve "KUSURSUZ!" yazısı çıkar.
İşçili ve odakta olmayan bay'de bahşiş yığına eklenir.

**Yoğun Saat:** İlk dalga 100. sn'de, sonra 150 sn'de bir, her biri 30 sn. 3 sn önce uyarı gelir. Öğretici bitmeden başlamaz.
Dalga sırasında: müşteri gelişi ×2,2, kazanç +%25, turuncu ekran çerçevesi, üstte geri sayım bandı ve "x2" ödüllü düğmesi nabız atar (ikisi üst üste biner).

### 7.4 Hurda Atölyesi & Vitrin

Adımlar: **⚙️ Pas taşla → 🔩 Hasarlı parçayı sök / yenisini tak → 🎨 Boya → ✨ Parlat**

- Parça adımı: aracın üstünde 2 (Özel Talep'te 3) kırmızı halkalı hasarlı nokta var. Dokununca parça sökülür (metal sesi, pas pulu, turuncu kesikli yuva). Tekrar dokununca yeni parça takılır (tık sesi, pırıltı). İşçi sıradaki parçaya `partsSec` saniyede bir dokunur.
- Nadirlik: Standart %75 · Klasik %20 (ödül x2,2) · 💎 Nadir %5 (ödül x5). Klasik ve Nadir'in kendi renk paletleri var.
- Vitrin: Klasik/Nadir iş bitince modal açılır: **Vitrine Koy** (tüm istasyonlara Klasik +%6, Nadir +%15 kalıcı) ya da **Sat** (ödül kadar ek nakit).
  - 2 slotla başlıyor; ₺1.500 ve ₺5.000'e +1'er slot alınabiliyor, Premium +1 slot veriyor.
  - Vitrin doluysa yeni parça en zayıfın yerine geçer.
  - HUD'daki 🏆 düğmesi slotları gösterir. Hurda yakın planında duvardaki rafta duruyorlar.

### 7.5 Uzman roller & bay kademesi

| Rol | İşe alma | Güç | Özel |
|---|---|---|---|
| 👷 Çırak | taban | x1 | her adım |
| 🧑‍🎨 Detay & Boya Uzmanı | taban × 1,8 | x0,9 | taşlama/boya/cila adımlarında ×2,2. Hurda açılınca ya da ₺500 kazanınca seçilebilir |
| 💼 Kasa Asistanı | yükseltme (₺220 × 2,4ⁿ, en çok 5 seviye) | — | yığınları 10 → 2,5 sn'de bir otomatik toplar; tüm müşterilerin sabrı seviye başına +%15 |

**Bay kademesi (T1 → T3):** Bay çubuğunun solundaki ★ düğmesiyle alınır.
- Maliyet: yıkama ₺150 / ₺600, hurda ₺2.500 / ₺8.000.
- Güç çarpanı x1 / x1,3 / x1,65; bay'deki herkese (oyuncu + işçi) uygulanır.
- Görseller:
  - T1: duvar hortum makarası
  - T2: üst köprü, LED paneller, ikinci makine
  - T3: neon zemin şeridi, krom parlama, bahçedeki kutuda altın çerçeve ve ★★★

### 7.6 Kayıt, monetizasyon, 3D hazırlığı

- **Yarım iş:** Her kayıtta bay'deki yarım işin tam ödülü `pending`'e yazılır. Açılışta `station.pile`'a eklenir ve oyuncuya modal ya da bildirimle haber verilir. Kayıt v1 → v2 geriye uyumlu.
- **Reklamsız:** Premium (veya Patron Paketi) alınınca — Başlangıç Paketi reklamları kaldırmaz:
  - geçiş reklamı hiç çıkmaz
  - `rewarded()` reklam açmadan anında `true` döner
  - ödüllü düğmeler 📺 yerine ⚡ gösterir
  - eksik bakiye "izle?" diye sormadan anında tamamlanır
- **UV:** Tüm fırça ve dokunma çağrıları `stamp(u, v, radius, power, op)` imzasıyla gidiyor (`u, v ∈ 0..1`, `radius` = genişliğin oranı). Three.js'e geçişte:
  1. `display` canvas'larını `CanvasTexture` yap
  2. araç mesh'ine giydir
  3. `raycaster.intersectObject(mesh)[0].uv` → `station.stampLine(prev.u, prev.v, uv.x, 1 - uv.y, …)`
  4. Parça noktaları (`PART_SPOTS`) zaten UV'de.

---

## 8. v0.3 — Adım 1: İstanbul, 5 kasa, menü/harita, kayıt v3

### 8.1 Dosyalar (yeni ★, değişen ✎)

```
src/config/districts.js      ★ 4 semt: kilit, fiyat/ödül çarpanı, bölgeler, araç/müşteri/nadirlik ağırlıkları, palet, harita konumu
src/config/vehicles.js       ✎ 5 kasa sınıfı (sedan, taxi, suv, minibus, scrap) + resistance/workMult profilleri
src/game/shapes.js           ✎ 5 silüet (sedan, taxi, suv, minibus, scrapBox) — far/stop/kol/kemer/süs/kir profili/mini boyut/parça noktaları
src/game/TextureFactory.js   ✎ kasa-güdümlü çizim; kir profilleri: bottom / even / offroad / roof
src/managers/DistrictManager.js ★ semt kilidi, geçiş, semt deposu (store), özet
src/ui/MenuController.js     ★ Ana Menü, İstanbul Haritası (SVG), Ayarlar
src/core/SaveSystem.js       ✎ kayıt v3 + v1/v2 → v3 göçü
src/core/GameLoopManager.js  ✎ menu durumu, global/semt kapsamı, serializeDistrict/loadDistrict
✎ StationManager.reset · UpgradeManager.reset · VehicleSpawner.reset/classWeights · Economy/Worker/Station semt çarpanları
✎ WorkPiece (kasa × müşteri inatçılığı, kasa parça noktaları) · Renderer (semt paleti, kasa boyutlu mini araç)
```

### 8.2 Akış

```
boot → [Ana Menü] ─ Oyna/Devam Et → playing ─ ☰ → [Ana Menü]
                  ├ İstanbul Haritası → pin → kart → Kilidi Aç (global nakit) / Git → travel(id) → playing
                  ├ Vitrin  → vitrin modalı
                  └ Ayarlar → Ses / Titreşim / Kaydı sıfırla
travel(id): store[aktif] = serializeDistrict()  (yarım işler → pending)
            → aktif = id → loadDistrict(store[id])  (reset + uygula; pending → pile)
```

### 8.3 Kapsam

| Global (tüm şehir) | Semt (her dükkân ayrı) |
|---|---|
| nakit, toplam kazanç, oyun süresi, öğretici, satın alımlar, vitrin, bedava işçi, ayarlar | yükseltmeler, bölgeler, bay'ler + kademe + işçi + yığın + yarım iş, servis sayacı, dükkan düzeni (`shop`, adım 2) |

### 8.4 Semtler

| Semt | Açma | Ödül | Fiyat | Karakter |
|---|---|---|---|---|
| ⚓ Karaköy | başlangıç | x1 | x1 | sedan + taksi, dengeli |
| 🏙️ Şişli | ₺2.500 | x1,5 | x1,6 | VIP x2,5, SUV bol |
| 🏗️ İkitelli Hurda Sahası | ₺4.000 | x1,3 | x1,4 | hurda açık başlar, Nadir x2,2, Çamur Batkını x2,2, minibüs |
| ⛴️ Kadıköy | ₺9.000 | x2 | x2,2 | minibüs/panelvan, Özel Talep x2,5 |

### 8.5 Kasalar

| Kasa | Ödül | İnatçılık | İşçi hızı | Kir dağılımı |
|---|---|---|---|---|
| 🚗 Klasik Sedan | 12 | 1 | 1 | alt gövde yoğun |
| 🚕 Sarı Taksi | 15 | 0,85 | 1 | ince eşit şehir tozu; damalı şerit + TAKSİ lambası |
| 🚙 SUV / Arazi | 26 | 1,35 | 0,85 | çok yoğun alt yarı + teker arkası sıçrama |
| 🚐 Minibüs / Panelvan | 32 | 1,15 | 0,75 | alt bant + tavandan akan toz izleri; yan şerit |
| 🛠️ Hurda Kasa | 150 | 1 | 0,6 | köşeli 70'ler kasası, kendi parça noktaları |

### 8.6 Kayıt v3

```
{ v:3, savedAt,
  global:    { cash, totalEarned, playTime, tutorialStep, ent, showcase, freeHires, settings },
  districts: { active, unlocked:[…], store:{ <semt>: { upgrades, zones, zoneUnlockedAt, stations, tiers, workers, piles, pending, served, shop } } } }
```
v1/v2 düz kayıtlar `SaveSystem.migrate` ile Karaköy semtine taşınır (test edildi: nakit, kademe, Detay Uzmanı, yarım iş, vitrin korunuyor).

### 8.7 Sıradaki adım (2): dükkan görselleri
Dış cephe (tabela, giriş/kuyruk alanı, T1–T3), iç düzen (istasyonlar, kasa/para noktası, hurda tezgahı, vitrin rafı, zemin/ışık), semt × kademe atmosferi; `shop` alanı bu düzen verisini taşıyacak.

---

## 9. v0.3 — Adım 2: Dükkan görselleri & shop düzeni

### 9.1 Dosyalar
```
src/config/districts.js     ✎ her semte `shop` varsayılanı + SHOP_OPTIONS (tabela/duvar/zemin/ışık/tente), SHOP_FIELDS, SHOP_VERSION
src/game/TextureFactory.js  ✎ ShopTextures: wall(brick|glass|corrugated|tiles), floor(tile|epoxy|concrete|checker, perspektif), sign(wood|classic|metal|neon)
src/ui/ShopPainter.js       ★ dış cephe + iç mekân çizimi, ÖNBELLEKLİ (semt|bölge|düzen|kademe|boyut|dpr anahtarı, en çok 12)
src/ui/Renderer.js          ✎ zoneLayout: facadeH; bayRect cephe altından başlar; drawExterior/drawBayFrame/drawInterior; geçiş karartması
src/managers/DistrictManager.js ✎ normalizeShop / shop / setShop / cycleShop; travel → beginTransition
src/core/SaveSystem.js      ✎ validate(): v3 alanlarının tip temizliği, bilinmeyen semt verisini atar
src/core/GameLoopManager.js ✎ beginTransition(); serializeDistrict.shop; loadDistrict normalize
src/ui/MenuController.js    ✎ "🎨 Dükkan Düzeni" ekranı (alan başına dokun-döngü, canlı önizleme)
```

### 9.2 Bahçe satırı düzeni (tek kaynak: `Renderer.zoneLayout`)
```
┌──────────── cephe bandı (facadeH = satır × 0,2, 18–26 px): duvar + TABELA ────────────┐
│ sokak (0..bx0): kaldırım, asfalt, şerit, GİRİŞ ▶   │ tente ▽▽▽▽▽▽▽▽▽▽▽▽▽▽▽▽▽▽▽▽▽▽ │
│ yıkama: KASA kulübesi (+💼 asistan)                 │ [bay 1]  [bay 2]  [bay 3🔒]       │
│ hurda: lastik/sac yığını      kuyruk ▢▢▢           │ garaj: kepenk, ışık konisi, ★     │
└────────────────────────────────────────────────────┴───────────────────────────────────┘
```
Çizim, araç hedefleri (`queueSlot`, `bayCenter`) ve dokunma alanları (`hit()`) her karede aynı fonksiyondan hesaplanır → düzen/ekran boyutu değişince dokunma alanları kaymaz (testte kilitli 3. bay gerçek dokunuşla açıldı).

### 9.3 Kademe görselleri
| | Bahçe (garaj) | İç mekân |
|---|---|---|
| T1 | kepenk + kasa çerçevesi + ★ | 2 tavan armatürü, duvar hortum makarası |
| T2 | + ışık renginde LED şerit, ★★ | 3 armatür, üst köprü + LED panel + ikinci makine |
| T3 | + nabız atan neon çerçeve, altın plaka, ★★★ | 4 armatür, neon zemin şeridi, krom parlama |

### 9.4 Semt atmosferleri (varsayılan düzen)
| Semt | Tabela | Duvar | Zemin | Işık | Tente |
|---|---|---|---|---|---|
| Karaköy | Ahşap | Tuğla | Fayans | Sıcak | Kırmızı |
| Şişli | Neon | Cam panel | Epoksi | Soğuk | Lacivert |
| İkitelli | Sac (perçinli) | Oluklu sac + pas akıntısı | Beton (çatlak) | Sıcak | Turuncu |
| Kadıköy | Neon | Çini | Dama | Neon | Mor |
Hurda iç mekânı her semtte beton zemin + takım panosu + tezgah; yıkama iç mekânında kasa tezgahı, şampuan rafı, ıslak zemin yansıması.

### 9.5 `districts.store.<semt>.shop`
```
{ v: 1, sign: 'wood'|'classic'|'metal'|'neon', wall: 'brick'|'glass'|'corrugated'|'tiles',
  floor: 'tile'|'epoxy'|'concrete'|'checker', light: 'warm'|'cool'|'neon', awning: 'red'|'navy'|'orange'|'purple'|'green' }
```
Yüklemede `normalizeShop` her alanı doğrular; eksik/bozuk alan → semt varsayılanı. Eski v3 kayıtlarındaki boş `shop: {}` otomatik varsayılanla dolar.

### 9.6 Semt geçişi güvenliği (`beginTransition`)
Sıra: girdi/ses/el/sayfa kapat → **havadaki ve yerdeki paralar kasaya eklenir** (kayıp yok) → bekleyen geçiş reklamı iptal → asistan ve kayıt sayaçları sıfır → 0,35 sn karartma + önbellek yenileme → aktif semt depolanır (yarım iş → pending) → hedef yüklenir (pending → pile).
Yoğun Saat ve oyun süresi global olduğu için bilerek korunur.

---

## 10. v0.4 — 6 semt & semte özel oynanış modları

### 10.1 Dosyalar
```
src/config/districts.js        ✎ 6 semt (side + region), GAMEPLAY_MODS, MOD_DEFAULTS, resolveMod(), SIDES, DISTRICT_ORDER
src/managers/DistrictManager.js ✎ mod() (önbellekli çözülmüş mod), modInfo(id), ordered(); apply(): eski kayıtlarla uyum
src/entities/Vehicle.js        ✎ sabır × mod.patienceMult
src/managers/VehicleSpawner.js ✎ geliş aralığı ÷ mod.spawnMult[bölge]
src/managers/RushHourManager.js✎ gap() = everySec × rushEveryMult · incomeMult + rushIncomeBonus
src/entities/Station.js        ✎ par × parMult · bahşiş × tipRatioMult
src/managers/EconomyManager.js ✎ streakBonus (step/tavan), onLost (streakKeep), showcaseMult, VIP ×, kademe ödülü
src/ui/MenuController.js       ✎ 6 pin, Tümü/Avrupa/Anadolu sekmesi, yaka renkleri, köprü, oynanış kartı
```

### 10.2 Semtler
| Semt | Yaka · bölge | Açma | Ödül | Fiyat | Mod | Ağırlıklar |
|---|---|---|---|---|---|---|
| ⚓ Karaköy | Avrupa · Kıyı | başlangıç | x1 | x1 | ⚖️ balanced | sedan, taksi |
| 🏙️ Şişli | Avrupa · Merkez | ₺2.500 | x1,5 | x1,6 | 👑 rush_vip | taksi, SUV; VIP ×3 |
| 🏗️ İkitelli | Avrupa · Sanayi | ₺4.000 | x1,3 | x1,4 | 💎 scrap_showcase | hurda açık; minibüs; Nadir ×2,5, Çamur ×2,5 |
| 🌉 Beşiktaş / Ortaköy | Avrupa · Boğaz | ₺6.500 | x1,75 | x1,85 | 🔥 combo_tip | SUV, sedan, taksi |
| 🏡 Üsküdar / Kuzguncuk | Anadolu · Mahalle | ₺8.000 | x1,85 | x1,9 | 🧘 steady_streak | sedan, minibüs; Standart ×1,3, Özel ×1,8 |
| ⛴️ Kadıköy | Anadolu · Sahil & Çarşı | ₺11.000 | x2,2 | x2,2 | ⭐ high_tier | minibüs, SUV, hurda; Özel ×2,5, VIP ×2 |

### 10.3 Modlar (ölçülen etkiler, test edildi)
| Mod | Parametreler | Test |
|---|---|---|
| balanced | — | sabır 26 sn |
| rush_vip | sabır ×0,8 · VIP ödülü ×1,15 | sabır 20,8 sn; VIP/standart = 2,3 (2 × 1,15) |
| scrap_showcase | hurda geliş ×1,35 · vitrin etkisi ×1,5 | — |
| combo_tip | Yoğun Saat aralığı ×0,7 (150→105 sn) · dalga kazancı +%15 (1,25→1,4) · bahşiş ×1,6 · par ×1,2 | 105 sn / 1,4 |
| steady_streak | geliş ×0,85 · sabır ×1,15 · seri adımı ×1,5, tavan %75 · kızgın müşteride seri %50 korunur | aralık 3,41→4,01 sn; sabır 29,9; seri 10→5 (Karaköy 10→0) |
| high_tier | işi yapan bay'in kademe başına +%12 | ₺100 taban: T1 220 → T3 273 |

Mod parametreleri `MOD_DEFAULTS` + mod birleşimi olarak çözülür; tanımsız alan etkisizdir. Yeni mod = `GAMEPLAY_MODS`'a bir nesne.

### 10.4 Kayıt uyumu
Kayıt sürümü v3'te kalır (yapı değişmedi). v0.3 kayıtları (4 semt) olduğu gibi yüklenir; Beşiktaş ve Üsküdar kilitli başlar. Bilinmeyen semt kimlikleri (`validate`) atılır; başlangıç semti her zaman açık.

---

## 11. v0.4 — İllüstre İstanbul haritası, yeni ana menü, marka, Köpükgram

### 11.1 Harita (referans tasarıma birebir)
- `assets/istanbul-map.jpg`: oyuncunun verdiği illüstrasyondan kırpıldı. Gömülü pinler, etiketler ve "Buradasın" etiketi temizlendi, resim 3x büyütüldü.
- Pinler canlı DOM öğeleri. Konumlar `districts.js map{x,y}` içinde resmin yüzdesi olarak tutuluyor; boyut harita genişliğine göre ölçekleniyor (`--u = genişlik / 349`).
- Kilitli pin: lacivert damla + altın kilit. Açık pin: semt simgesi. Aktif pin: altın gövde, ışıma ve "📍 Buradasın".
- Başlık "✦İSTANBUL✦" levhası, ₺ hapı (+ mağaza), Tümü/Avrupa/Anadolu sekmeleri (diğer yaka karartılır), lacivert/altın semt kartı ve altın aksiyon düğmesi.
- Not: kaynak görsel düşük çözünürlüklü (≈350 px). Mağaza sürümü için aynı çizimin yüksek çözünürlüklü hâli `assets/istanbul-map.jpg` ile değiştirilmeli; kod değişmez.

### 11.2 Ana menü
- Oyun sahnesi arkada canlı kalır: kenarlarda vinyet ve alt kısımda koyulaşma var, bulanıklaştırma yok. Menü açıkken oyun HUD'u gizlenir (`body.menu-open`).
- Yerleşim:
  - Üstte semt çipi (rozet, ad, mod) ve ₺ bakiye.
  - Ortada amblem ve ahşap/pirinç tabela "OTO YIKAMA" + kırmızı kurdele.
  - Altında durum şeridi: vitrin bonusu, açık semt sayısı, bu semtte yıkanan araç.
  - Birincil altın **OYNA / DEVAM ET** düğmesi (nabız atıyor).
  - İkincil kompakt kartlar: Köpükgram (tam genişlik), Harita, Vitrin, Dükkan, Ayarlar.
- Geniş ekranda tabela solda, aksiyonlar sağda durur.
- Fontlar: Cinzel (başlık) ve Rubik (arayüz) Google Fonts'tan gelir; yüklenemezse sistem yazı tipleri kullanılır.

### 11.3 Marka (store.<semt>.shop, SHOP_VERSION 2)
`{ v, name, sign, emblem, primary, accent, pattern, wall, floor, light, awning }`
- **name:** en çok 22 karakter. Kontrol karakterleri ve `<>` atılır, boşluklar sadeleşir. Boş bırakılırsa semtin varsayılan tabelası kullanılır. "🎲 Öner" semte özgü isim bankasından (`NAME_BANK`) rastgele isim seçer.
- **emblem:** yıkama · anahtar · cila · çapa · alev · dişli (vektör, `ShopTextures.emblem`).
- **primary / accent:** 7 ana renk, 6 vurgu rengi. **pattern:** düz · çizgili · baklava · sanayi (tamamen geometrik ve deterministik).
- Tabela yazısı otomatik küçülür (en az 7 px); yine sığmazsa sonu "…" ile kısaltılır.
- Önizleme ile oyundaki cephe aynı fonksiyonu kullanır (`ShopPainter.drawBrandFacade`). Önbellek anahtarı düzenin tamamının JSON'u olduğu için yeni alanları kendiliğinden kapsar.
- Eski v1 düzenler `normalizeShop` ile v2'ye tamamlanır.

### 11.4 Köpükgram (global.social)
- **Akış:** Araç bitince `recent[]` listesine eklenir. Odaktaki bay'de bitirdiysen HUD'da 10 sn boyunca "📸 Paylaş!" balonu çıkar. Paylaşım ekranında filtre (Normal / Gün batımı / Siyah-beyaz / Neon), 3 açıklama önerisi ve tahmini erişim görünür; **PAYLAŞ** ile gönderi yayınlanır.
- **Beğeni:** hedef = (8 + takipçi × 0,12) × kalite × tazelik × (0,85–1,15)
  - kalite: Nadir +2,5, Klasik +0,8, hurda +0,7, kusursuz +0,6, VIP +0,5, kademe başına +0,3, filtre +0,15, açıklama +0,1
  - tazelik: 45 sn içinde tekrar paylaşırsan düşer (en az 0,25)
  - Beğeniler gerçek zamanla hedefe yaklaşır: `hedef × (1 − e^(−t/12 sn))`. Uygulama kapalıyken de birikir.
- **Takipçi:** beğenilerin yaklaşık %35'i (Nadir gönderiye +15). **Ün bonusu:** yıkamaya gelen müşteri en çok +%25 (log ölçek).
- **Eşikler:** 50 / 250 / 1.000 (mavi tik) / 5.000 / 20.000 takipçi → nakit ödül.
- **Kayıt:** fotoğraf saklanmaz, sadece meta tutulur (en çok 60 gönderi). `PhotoRenderer` aynı tohumdan aynı fotoğrafı yeniden çizer.
- **Arayüz:** profil (amblemden üretilen avatar, @kullanıcı adı, ✓), bio, ün çubuğu, son işler halkaları, 3'lü ızgara, gönderi detayı (beğeni, açıklama, yorumlar).

## 12. Mekanik Onarım & Modifiye (v0.5)

**Akış:** yıkama/hurda adımları → 🛠️ Onarım (cila/boya adımından hemen önce) → 🏁 Modifiye (en sonda) → 📈 Dyno (opsiyonel).
Sipariş araç gelirken üretilir (`config/services.js → rollOrder`), sipariş kartı yakın planda ikonlarla görünür; bahçede mini araç rozeti 🛠️/🏁.

| Dosya | Rol |
|---|---|
| `config/services.js` | REPAIRS (lastik, far/stop, göçük, kaynak, akü/filtre), MODS (jant, rüzgarlık, şerit/kaplama, neon), SERVICE_RULES, DYNO, rollOrder / orderValue / orderIcons |
| `game/ServiceStage.js` | PartsStage ile aynı arayüz + `rub()`; noktalar kasa bağlantılarından (teker, far, kaput, modAnchors) UV'de |
| `game/ModSystem.js` | drawWheels / drawSpoiler / drawWrap / drawNeon / drawDamage — Renderer ve Köpükgram fotoğrafı ortak |
| `game/shapes.js` | `mod` bağlantı noktaları (spoiler, stripeY, hood, underY) her kasa için |
| `entities/Station.js` | tapService / rubService, servis gücü = Tamir Takımı × kademe, Dyno durumu ve `finishJob` |

**Kurallar:** servis ilerlemesi = Σ min(got, need) / Σ need → aynı 0.93 snap / 0.85 + 0.8 sn duraklama kuralı; 0.70'ten itibaren kalan noktalar nabız halkası.
Dokunuş noktaları (lastik ×3, far ×2, göçük ×4, akü ×2, jant, rüzgarlık ×2, neon) · sürtme noktaları (kaynak, şerit/alev kaplama).
İşçiler servis noktalarına sırayla dokunur (parça süresinin %45'i aralıkla), Dyno'yu atlar.

**Ekonomi:** ödül tabanı = sınıf ödülü + sipariş değeri × Modifiye Ustalığı; sonra tüm eski çarpanlar (müşteri, nadirlik, semt, kademe…).
Dyno: 3 sn, ibre üçgen dalga, yeşil bölge 0.64–0.80 → ödülün %25'i bahşiş. Iskalarsan ceza yok.
Servisli müşteri iş başına +%12 sabırlı.

**Semt ağırlıkları (`districts.js → services`):** İkitelli onarım %55 (ağır %60) · Kadıköy mod %55 · Beşiktaş mod %45 · Şişli mod %30 · Üsküdar onarım %30 · Karaköy dengeli.
Onarım 60. sn'den, modifiye 140. sn'den sonra gelir (öğretici sade kalır). Hurdada modifiye yok.

**Yükseltmeler (Atölye):** Tamir Takımı (+%25 hız), Modifiye Ustalığı (+%20 kazanç), Premium Mod Paketi (krom/altın jant, kanat, alev, renkli neon).

**Köpükgram:** gönderi `mods` + `repaired` taşır; fotoğrafta aynı katmanlar çizilir. Kalite: mod başına +0.3, premium +0.2, onarım +0.15.

**Kayıt:** sürüm değişmedi (v3). Eski kayıtlarda yeni yükseltmeler 0; bilinmeyen/bozuk yükseltme değerleri atılır; eski gönderilerde mods = {}.
Bay'deki yarım iş ve Dyno bekleyen iş tam ödülle yığına eklenir.

## 13. Ana Menü (referans) & Dükkan Adı (v0.5b)
- Menü: `assets/menu/hero.jpg` (garaj sahnesi + logo) + üstte asılı semt rozeti, ₺ hapı (+ mağaza), çark (ayarlar);
  3 durum kartı, büyük altın OYNA, Köpükgram geniş kart, 2×2 kart. İkonlar `assets/menu/*.png` (referanstan).
- Otomatik dükkan adı yok. `DistrictManager.brand` (kayıt: `global.brand`) boşsa OYNA → "Dükkanına isim ver" ekranı
  (önizleme, Öner, en az 2 karakter, @hesap önizlemesi). Onaylanan ad = marka + ilk dükkanın tabelası.
- Yeni açılan semtler kendi adı yoksa marka adını kullanır; Dükkan Düzeni'nden semte özel ad verilebilir.
- Eski kayıt: `global.brand` yoksa oyuncunun herhangi bir semtte verdiği ilk ad benimsenir; hiç yoksa bir kez isim sorulur.

## 14. Premium menü tasarım dili (v0.5c)
Grafit/gece laciverti mat yüzey · 1px pirinç kılçizgi · iç gölgeyle derinlik (cam parlaması yok) · tek çizgi ikon seti
(index.html SVG sembolleri `#i-*`, 24 ızgara, 1.6 çizgi) 40px kare rozette · radius 12 / padding 14 / gap 12 her kartta aynı ·
OYNA = fırçalanmış mat pirinç, oyulmuş harf aralıklı yazı · Köpükgram takipçi rozeti pirinç kontur (pembe gradyan yok) ·
semt rozeti = serif baş harf arması (emoji yok). Değişkenler `#menu { --br, --sf-*, --tx-* }`.

## 15. Sahne detayları & onarım derinliği (v0.6)
- `ui/SceneDetails.js`: exteriorDetails / interiorDetails (önbellekli; ShopPainter paint* içinden) · atmosphere / bayDetails / shelfProps (canlı).
  Dış: semt aksesuarı (Karaköy baba+halat, Şişli parkmetre+taksi levhası, İkitelli koni+varil, Beşiktaş fener, Üsküdar saksı, Kadıköy bisiklet),
  birikinti/yağ lekesi, A-tabela (marka rengi), hurda çiti+variller; T2 cephe LED · T3 spotlar / vinç kancası / krom jantlı lastik istifi.
  İç: alet panosu, havlu rafı, bidonlar, saat (yıkama) · pano, lastik istifi, varil, yağ lekesi (hurda); T2 LED/köpük jeneratörü · kaynak arabası/motor bloğu;
  T3 krom süpürgelik + premium raf · lift kolonları + zincirli vinç. Telefon yakın planında tek ölçek k = clamp(min(w/260, h/300), 1, 2).
  Canlı: yıkamada zemin sisi + damla, hurdada ışıkta toz + kaynak çakması (T2+); bay içinde hortum/fırça silueti, su sisi / kıvılcım; vitrin rafında jant/far.
  Dış önbellek anahtarına alanın en yüksek kademesi eklendi. Hiçbiri dokunma alanı üretmez → zoneLayout tek kaynak.
- Onarım: yeni `rust` (pas lekesi, taşlama-sürt) · far/stop SÖK-TAK (1. dokunuş söker → boş yuva, 2. yenisini takar).
- Dyno kusursuz → Köpükgram kalite +0.25 ve fotoğrafta "DYNO ✓" rozeti (`job.dyno`, gönderi `dyno`).

## 16. Hayat, müdavimler, projeler, hava ve ustalık (v0.7)
Yeni modüller: config/{regulars,projects,life,mastery,ambient}.js · managers/{Ambient,Mastery,Life,Inbox,Regulars,Project}Manager.js · ui/{PhoneController,WeatherFX}.js
- **Telefon** (HUD sağ alt + ana menü kartı): Köpükgram · Mesajlar · Müdavimler · Hurda Pazarı · Garaj · Ustalık · Hava · Emlak · Galeri · Butik · Tatil. Açıkken oyun durur (FSM menu rotası).
- **Müdavimler**: Remzi (taksici), Hasan Reis (balıkçı), Nermin Hanım (koleksiyoner, hurda), Berk (modifiyeci), Ahmet Abi (sanayi). 2-3 ziyaretlik seriler; gece/yağmur eğilimi;
  ziyaret başına sadakat bahşişi; seri sonu rozet + özel parça + 1 UP. Kuyruk dolu olsa da sıraya girer, %60 daha sabırlı.
- **Projeler**: Hurda Pazarı'ndan kasa al → (özel parça) → Atölyeye al (hurda kuyruğu başı, beklemez) → bitince Vitrin / Açık artırma (×0,8–1,55) / Özel alıcı (×1,12). En fazla 3 proje.
  Özel parçalar: semt tezgâhları (Karaköy far seti, Beşiktaş krom jant, İkitelli tampon & motor bloğu) ve müdavim hediyeleri (Turbo Kiti sadece Berk'ten).
- **Hava & saat**: 1 gün = 8 dk; sabah/gündüz/akşam/gece evreleri (gece: az ama cömert müşteri). Açık/Bulutlu/Yağmurlu (kıyıda yağmur sık): yağmurda çamurlu müşteri ×2,4, kir %10 inatçı.
  Görsel: akşam turuncu ton, gece karartma + bay/tabela parıltısı, yağmur çizgileri ve asfaltta halkalar.
- **Semt olayları** (40 sn, 2-4 dk arayla): Vapur yanaştı · Plaza çıkışı · Sanayi kazası · Maç günü · Cuma çıkışı · Çarşı kalabalığı. HUD çipinde sayaç, Mesajlar'a düşer.
- **Ustalık**: Hız & Seri · Restorasyon & Nadir · Görsel & Sosyal — 4'er düğüm; UP: 10 araç +1, seri +1, proje +2.
- **Hayat**: ev (çevrimdışı kazanç), araba (bahşiş/VIP/sosyal), kıyafet & saat (VIP/sabır/bahşiş), tatil (süreli gelir buff'ı). Prestij → yaşam seviyesi
  (Çırak Esnaf → İstanbul Efsanesi), Köpükgram kalitesi ve VIP ilgisi. Satın alma takipçi getirir.
- Kayıt: v3 korunur; global.{life, mastery, regulars, projects, inbox} eklendi (eksikse boş, her apply() ayrıca doğrular). Semt değişiminde atölyedeki proje bekler, parça iade.

## 17. İş Raporu, Dükkan Yönetimi, depo ve faturalar (v0.8)
- **İş Raporu** (`ui/JobReport.js`): oyuncunun bitirdiği araç gitmez (Station.hold); kart açılır: 1-5 yıldız (3 bitti · +1 kusursuz · +1 hızlı/Dyno · −1 eksik malzeme),
  müşteri yorumu, ücret/bahşiş/Dyno dökümü, dükkan puanı, "Köpükgram'da paylaş" (≈ beğeni) ve "Teslim et" (12 sn sonra otomatik). Yıldızlar gönderi kalitesine ve fotoğrafa yansır.
- **Dükkan Yönetimi** (alt panel, "🏪 Dükkan"): Geliştir (seviye çubuğu, şimdi → sonraki etki) · Depo · Giderler. Rozet = alınabilir yükseltme + biten malzeme + ödenmemiş fatura.
- **Depo** (`config/business.js` SUPPLIES): şampuan, cila, boya, taşlama diski, yedek parça; her adım tüketir. Biterse adım ×0,35 yavaş, bahşiş yok, puan −1.
  Normal sipariş 20-35 sn kargo, ekspres anında ×1,6. Yükseltmeler: Depo Rafları (kapasite), Otomatik Tedarik.
- **Faturalar**: her oyun günü 09:00'da kira (semt), su (yıkama adımı), elektrik (adım × kademe + bay), vergi (hasılatın %12'si). Vade 1 gün;
  gecikince +%10 ve kesinti (bay gücü ×0,6, müşteri −%25). Hepsini öde / otomatik ödeme. HUD'da 🧾 çipi.
- **Müşteri puanı**: son 20 iş ortalaması; ≥4,4 → müşteri +%10, ≤3,2 → −%10.
- Kayıt: semt kaydında `biz` (stok, kargo, sayaç, faturalar, puan); eski kayıtta başlangıç stoğu, geriye dönük fatura kesilmez.

## 18. Gün döngüsü, randevular, yeni kasalar, canlı Köpükgram (v0.9)
- **Gün** (`config/days.js`, `managers/DayManager.js`): 07:00 açılış → 22:30 son çağrı → 23:00 kapanış (kuyruk gönderilir, içerideki işler biter,
  en geç 01:00) → **Gün Sonu Raporu** (teslim, kazanç, ortalama yıldız, kusursuz, takipçi, kaçan, günün en iyi işi, sözleşme, hedefler, faturalar,
  gece vardiyası kazancı, UP) → "Yeni güne başla" (07:00'a atlanır) → **Günaydın** kartı.
- **Günün teması** (her gün farklı): Sıradan · Ralli dönüşü · Düğün sezonu · Taksi filosu · Klasik araba fuarı · Lodos · Plaza açılışı —
  müşteri/araç/servis/bahşiş ağırlıkları + bir **sözleşme** (ör. "6 taksiyi teslim et": nakit + UP).
- **Günlük hedefler**: havuzdan 3 (teslim, kusursuz, 5 yıldız, kazanç, paylaşım, servis, hurda, müdavim, seri); her biri nakit, üçü +1 UP.
  HUD çipi: "N. gün SS:DD · 🎯 x/3" (dokununca Bugün kartı).
- **Ünlü müşteri** (günde ~%45): 🌟, sabırlı VIP; paylaşım kalitesi +2,5.
- **Randevular** (`managers/AppointmentManager.js`): müşteriler Mesajlar'a yazar → "Gel, bekliyorum" (4-10 sn'de gelir, ödül +%30, sabır ×1,5) /
  "Bugün olmaz" / 60 sn cevapsız → gider. Müdavimler uygulamasında "📱 Ara: Gel, seni bekliyoruz" ile tanıdık müşteri çağrılır.
- **Yeni kasalar**: Şehir Hatchback, Esnaf Pikabı (açık kasa), Spor Coupé — semt havuzlarına eklendi, mod bağlantı noktaları tanımlı.
- **Köpükgram metinleri** (`config/socialText.js`): açıklamalar her paylaşımda bağlama göre yeniden üretilir (+ "Başka açıklama öner"),
  yorumlar beğeni aktıkça yeni yeni düşer (araç, renk, semt, mod, yıldız, gece/yağmur, ünlü), arada dükkan cevap verir; yorumlar kayıtta tutulur.

## 19. Tamir mini oyunları, itibar ve sakin akış (v0.9b)
- **Mini oyunlar** (`ui/MiniGames.js`): oyuncu onarım noktasına dokununca açılır (işçiler kendisi yapar):
  Patlak lastik → pompala, ibreyi yeşilde 1,5 sn tut (fazla şişirme sıfırlar) · Kırık far → vidaları sırayla sök, yeni far, ters sırayla tak ·
  Göçük → daralan halka pirinç çembere oturunca vur (4 isabet) · Kaynak → çatlak boyunca dikiş çek (yoldan çıkma) ·
  Akü → kırmızı maşa (+), siyah (−), MARŞ · Pas → aracın üstünde taşlama (sürtme). Skor hataya göre: ≥0,8 "Usta işi", <0,5 iş kusursuz sayılmaz.
- **Akış**: zamanla hızlanma kaldırıldı (yıkama 13 sn, hurda 26 sn taban); yoğun saat seyrek ve yumuşak (260 sn, ×1,6).
- **İtibar** (semt başına, `config/business.js` REPUTATION): yıldızlar (+6…−3), kaçan müşteri (−4), biten gün (+8), sözleşme (+15), 3/3 hedef (+10).
  10 seviye (Yeni dükkan → İstanbul'un en iyisi); müşteri akışı ×0,75 → ×1,65, VIP ilgisi seviye başına +%8. Günaydın/Bugün kartında ve Vardiya Raporu'nda görünür.
- Düzeltme: Vardiya Raporu'nda "Faturalar" → rapor kapanır, Giderler açılır; panel kapanınca rapor (güncel borçla) geri gelir.

## 20. Mağaza, fiyatlandırma, kozmetik, hasar tespiti, büyük & lüks araçlar (v1.0)
- **Telefon › Mağaza** (`config/store.js`, `managers/StoreManager.js`): Paketler (Patron Paketi ₺349,99 — "en iyi değer", Premium, Usta Paketi, Başlangıç;
  reklamsız sadece paket içinde) · Kozmetik temalar (Lüks Showroom, Neon Tokyo: gerçek para · Retro 80'ler, Krom Garaj: oyun parası) ·
  Nakit paketleri (tüketilebilir) + günlük hediye (ödüllü reklam, reklamsızda anında). HUD 🛒 artık mağazayı açar.
- **Kozmetik**: temalar tabela/ışık/tente/renk/desen önayarı uygular ve özel seçenekleri açar (altın varak, krom, retro, Neon Tokyo tabela;
  altın/gün batımı/siber ışık; karbon/zikzak/ızgara desen…). Kilitli seçenek Dükkan Düzeni'nde 🔒 — dokununca mağaza açılır. Oynanışa etkisi yok.
- **Fiyatlandırma** (Dükkan › Fiyat, `PRICING`): Ekonomik / Standart / Premium (itibar Sv.2) / Lüks (Sv.4) — ücret, müşteri akışı, VIP ve lüks araç ilgisi,
  sabır ve yıldız→itibar tablosu değişir (pahalı dükkanda vasat iş itibar kaybettirir).
- **Hasar tespiti** (yeni adım 🔍, onarımdan önce): büyüteçle arabanın üstünde gez; bildirilen arızaların yerini bul, 0-2 GİZLİ arıza da olabilir —
  bulursan işe eklenir (ek kazanç), 2,5 sn yeni bulgu yoksa adım biter. İşçi sadece bildirilenleri bulur.
- **Araçlar**: Büyük Panelvan, Kamyonet (çift arka teker), Midibüs · Lüks Sedan, Lüks SUV, Süper Spor, Limuzin. Büyükler sanayi/mahallede sık;
  lüksler itibar × fiyat seviyesiyle artar, sahipleri çoğunlukla VIP. Kasa çizimi yenilendi: metalik bant, marşpiyel gölgesi, davlumbazlar,
  tamponlar, ayna, cam yansıması, far ışıltısı; lüks araçlarda krom bel çıtası/ızgara/cam çerçevesi; stok jantlar (5 kollu alaşım · krom çok kollu · bijonlu çelik).

## 21. v1.1 — Derinlik paketi (rakip analizi sonrası)

**Franchise & şehirler** (`FranchiseManager`, `CITIES` districts.js): İstanbul (6) → Ankara (4: Kızılay, OSTİM, Çankaya, Bahçelievler) → İzmir (6: Alsancak, Konak, Karşıyaka, Bornova, Buca, Çeşme) → İstanbul 2. sezon (ödül/fiyat ×1,6…).
Devir şartı: semt sayısı + şehirdeki en iyi itibar + şehir kazancı. Kazanç: ⭐ Franchise Yıldızı (her biri tüm kazanç +%8), eski şehirden günlük telif (%0,6 × şehir kazancı), 🔑5, nakdin %10'u.
Sıfırlanan: o şehrin semtleri. Kalan: anahtar, vitrin, proje/parça, ustalık, yaşam, Köpükgram, tema, satın alım. Holding uygulaması + haritada franchise şeridi.
İzmir haritası oyuncunun illüstrasyonundan (gömülü pinler silindi, kendi pinlerimiz aynı noktada, `pinScale 1.4`, yatay kaydırmalı geniş harita). Ankara haritası geçici.

**🔑 Altın Anahtar** (`KeyManager`, keys.js): başlangıç 3. Kazanım: günün 3 hedefi +1, itibar seviyesi +2 (semt×seviye başına bir kez), franchise +5, Hurda Sahası, ödüllü (günde 1), paketler (Usta +10, Patron +40, 15/50/140'lık paketler).
Harcama: detaylı ekspertiz 1 · pazarlık ipucu 1 · ilan yenileme 2 · ekstra hurda turu 2 · depo rafı doldur 1 · VIP çağır 2 · ünlü çağır 5 · özel parça 4.

**Ekspertiz & pazarlık** (ProjectManager, `DealUI`): günde 3 ilan, gizli durum (Temiz ×1,12 / Orta +1 arıza / Yorgun ×0,85 +2 arıza). Temel ekspertiz ₺ (istek %4) durum gösterir; detaylı 🔑 arızaları + gerçek değeri. Teklif %70/80/90, satıcı tabanı istek×0,72–0,90, sabır 3, "Yorgun" raporu taban −%10.
Satış: Özel alıcı artık pazarlık (açılış değer×0,88–1,0, tavan ×1,12–1,38, sabır 2, +%10/20/35 iste). Alıcı giderse artırma/vitrin.

**Hurda Sahası** (`YardManager`, yard.js): oyun günü başına 1 bedava tur, 9 branda / 3 seçim; nakit, parça, Turbo Kiti, 🔑, ahır bulgusu (bedava proje: Köy Kamyoneti / 60'lar Spor). Ekstra tur: ödüllü 1/gün ya da 🔑2.

**Bildirimler** (`NotificationManager`, NotificationProviders.js): arka plana geçince plan kurulur, açılışta iptal. Kasa doldu, hurda turu/ilanlar, müdavim, telif, 26 sa / 74 sa geri çağırma. En çok 4, aralarında ≥4 sa, 22:00–09:30 sessiz → 10:00. İzin: 2. gün raporundan sonra yumuşak soru; Ayarlar'da aç/kapa. Capacitor `@capacitor/local-notifications` varsa otomatik kullanılır.

**Reklam düzeni**: geçiş yalnız doğal molada (gün sonu raporu kapanınca, semt yolculuğu, telefondan oyuna dönüş); ilk 10 dk yok, ≥4,5 dk arayla, oyun günü başına ≤2, ödüllüden sonraki 2 dk yok, her 3. geçişten sonra günde 1 Patron Paketi kartı.
Ödüllü yerleşimler (günlük limit): boost_x2 3 · day_end_x2 1 · customer_wait 5 (+20 sn) · express_cargo 2 · mini_retry 3 · auction_bid 2 · free_key 1 · yard_tour 1 · top_up 5. Limit dolunca / reklam hazır değilse düğme gizlenir; reklamsızda ⚡ anında (limit yine geçerli).

## 22. v1.2 — Usta Kartı + Hikâye modu

**Usta Kartı** (`PassManager`, pass.js): 30 günlük gerçek takvim sezonu (S1 "Kış Bakımı"), 30 seviye × 100 Kart Puanı. Tek ücretli seçenek: ₺149,99 (`usta_kart_s1`).
KP: teslim +2 (kusursuz +1), günlük hedef +15, sözleşme +25, proje +40, pazarlık +15, hurda turu +10, hikâye bölümü +80; kart görevleri günde 3 (+30) / haftada 5 (+80), gerçek gün/haftaya göre yenilenir.
Bedava yol: nakit, 🔑, depo, ustalık puanı. Usta yolu: Kış Bakımı teması (buz mavisi/kırağı renkleri), +1 vitrin yeri, bol 🔑/nakit, 30. seviyede "Kış Efsanesi: Buz Coupé" proje aracı + unvan. Seviye atlama 🔑5. Proje yeri doluysa araç bekler, yer açılınca gelir.

**Hikâye modu** (`StoryManager`, `StoryUI`, story.js): ana menüde "Hikâye", oyunda 📖 çipi (öğretici bitip 3 araç teslim edilince). Bölüm: portreli daktilo diyalog (Atla) → 2-3 görev (sayaç ya da durum; borç taksiti "Öde" düğmesi) → yarıda telefona karakter mesajı → kapanış diyaloğu → ödül.
Arklar: 1) Babamın Dükkanı (6 bölüm: Usta Remzi, Necdet Bey, Aylin; final "Babadan Kalma" teması) · 2) ParlakPro Geliyor (5 bölüm: Kaan Parlak, Deniz; final franchise'a köprü) · 3) Kayıp Klasik (Ankara) ve 4) Ege'nin Yıldızı (İzmir) — yakında, franchise ile açılır.

## 23. v1.2b — Hikâye Modu ayrı mod
Ana menüde OYNA'nın altında mod düğmesi: serbest oyunda "📖 Hikâye Modu", hikâyede "🏁 Serbest Oyun" (onaylı geçiş, sayfa o modun kaydıyla yeniden yüklenir).
Kayıtlar ayrı: serbest `oto_yikama_hurda_v1`, hikâye `oto_yikama_story_v1`; son mod `oto_mode`, URL `?mode=story|free`. Kalıcı satın alım bayrakları (reklamsız, Premium, Usta Kartı…) ortak: `oto_ent_v1` (nakit/anahtar gibi tüketilebilirler değil).
Hikâye modunda: ilk girişte 1. bölüm kendiliğinden başlar (Usta Remzi karşılar), 📖 çipi hep görünür, menüde "Bölümler" kartı ve kahraman görselinde "HİKÂYE MODU" etiketi. Serbest oyunda hikâye tamamen gizli (çip, kart, görev sayacı yok).

## 24. v1.2c — Hikâyede seçimler
Diyalogda `{ c:'me', choose:[{ t, fx, then }] }` satırları: oyuncu 2-3 cevaptan birini seçer (Atla seçimlere kadar atlar, seçim atlanamaz; "tekrar izle"de önceki cevap kendiliğinden söylenir).
fx: bayrak, ilişki (karakter ±, ekranda ❤/💢), nakit, anahtar, itibar → toast "X bunu sevdi / unutmayacak". goal.alt bayrağa göre görevi değiştirir, rewardIf ek ödül verir.
Örnekler: Necdet'e senet sor (₺1.800) / taksiti yarıya indir (₺750, ikinci taksit ₺4.750) · avukat (₺800 öde, taksit ₺3.000) ya da arabasını yıka (₺3.500) · Aylin'le Köpükgram dostluğu (paylaşım görevi azalır, 2. hikâyede destek) · sahte yorumla karşılık (daha zor görev, ilişkiler düşer) · fiyat savaşında premium ya da indirim yolu · Deniz'i baş usta yap ya da sırları sor · final: Kaan'la ortaklık ya da tek başına (iki farklı son ve unvan).

## 25. v1.3 — Yarım kalanlar + iOS hazırlığı
- **Hikâye 3–4:** "Kayıp Klasik" (Ankara: Hikmet Hoca, Ferit Usta, Kaan'ın dönüşü — Başkent 61 prototipi; final: müzeye bağış / koleksiyoncuya satış) ve "Ege'nin Yıldızı" (İzmir: Ege Kaptan, Defne, Barış/Mavi Köpük, Sevim Hanım — "Türkiye'nin En İyi Yıkamacısı"). Toplam 21 bölüm, hepsi seçimli. Kilit: önceki hikâye + franchise ile o şehre geçiş. Önceki seçimler etkiler (ör. Kaan'la ortaklık ihale görevini kolaylaştırır).
- **Logo:** "İSTANBUL · EST. 2026" → "TÜRKİYE · EST. 2026"; sağdaki klasik arabadaki gerçek marka amblemi kaldırıldı (App Store marka riski).
- **Usta Kartı sezonları:** 1 Aralık 2026'dan itibaren 30 günde bir: Kış Bakımı → Bahar Temizliği → Ege Yazı → Sonbahar Rallisi (4'lü döngü, her biri kendi teması ve efsane aracıyla). Tek ürün `usta_kart` TÜKETİLEBİLİR; o sezonun kartı ortak kayıtta `pass_sN`.
- **Telefon (Capacitor):** `NativeBridge` (eklentilere paket import etmeden erişim), `AdMobProvider` (UMP rıza → ATT → SDK → önyükleme), `RevenueCatProvider` (yerel fiyatlar, satın alma, geri yükleme), kalıcı kayıt Preferences yansıtması + açılışta geri yükleme, yerel haptik, Android geri tuşu, durum çubuğu/splash. Tarayıcıda test sağlayıcıları.
- **Mağaza uyumu:** Ayarlar'da Satın alımları geri yükle · Gizlilik ve reklam tercihleri · Gizlilik politikası · Destek; Mağaza'da geri yükleme; hurda sahası olasılık tablosu; Usta Kartı'nın sadece o sezon geçerli olduğu satın alma ekranında yazıyor.
- **Yazı tipleri gömülü** (Rubik, Cinzel — OFL): Google Fonts bağlantısı kalktı, çevrimdışı aynı görünüm.
- **Dosyalar:** `package.json`, `capacitor.config.json`, `scripts/build-www.mjs`, `ios-config/` (Info.plist ekleri, PrivacyInfo.xcprivacy, Podfile), `resources/` (ikon 1024, splash 2732), `src/config/native.js` (kimlikler), `README_IOS.md`, `APPSTORE.md`.
