import { BALANCE } from '../config/balance.js';
import { DISTRICTS, START_DISTRICT } from '../config/districts.js';
import { fmtMoney } from '../utils/math.js';
import { EventBus } from './EventBus.js';
import { StateMachine } from './StateMachine.js';
import { SaveSystem, SAVE_VERSION } from './SaveSystem.js';
import { InputController } from './InputController.js';
import { EconomyManager } from '../managers/EconomyManager.js';
import { UpgradeManager } from '../managers/UpgradeManager.js';
import { StationManager } from '../managers/StationManager.js';
import { WorkerManager } from '../managers/WorkerManager.js';
import { VehicleSpawner } from '../managers/VehicleSpawner.js';
import { MonetizationManager } from '../managers/MonetizationManager.js';
import { TutorialManager } from '../managers/TutorialManager.js';
import { RushHourManager } from '../managers/RushHourManager.js';
import { ShowcaseManager } from '../managers/ShowcaseManager.js';
import { DistrictManager } from '../managers/DistrictManager.js';
import { SocialManager } from '../managers/SocialManager.js';
import { AmbientManager } from '../managers/AmbientManager.js';
import { MasteryManager } from '../managers/MasteryManager.js';
import { LifeManager } from '../managers/LifeManager.js';
import { InboxManager } from '../managers/InboxManager.js';
import { RegularsManager } from '../managers/RegularsManager.js';
import { ProjectManager } from '../managers/ProjectManager.js';
import { PhoneController } from '../ui/PhoneController.js';
import { BusinessManager } from '../managers/BusinessManager.js';
import { JobReport } from '../ui/JobReport.js';
import { DayManager } from '../managers/DayManager.js';
import { MiniGameHost } from '../ui/MiniGames.js';
import { StoreManager } from '../managers/StoreManager.js';
import { AppointmentManager } from '../managers/AppointmentManager.js';
import { KeyManager } from '../managers/KeyManager.js';
import { FranchiseManager } from '../managers/FranchiseManager.js';
import { YardManager } from '../managers/YardManager.js';
import { NotificationManager } from '../managers/NotificationManager.js';
import { DealUI } from '../ui/DealUI.js';
import { PassManager } from '../managers/PassManager.js';
import { StoryManager } from '../managers/StoryManager.js';
import { StoryUI } from '../ui/StoryUI.js';
import { AudioManager } from '../fx/AudioManager.js';
import { Haptics } from '../fx/Haptics.js';
import { ParticleSystem } from '../fx/ParticleSystem.js';
import { CoinSystem } from '../fx/CoinSystem.js';
import { FeedbackDirector } from '../fx/FeedbackDirector.js';
import { Renderer } from '../ui/Renderer.js';
import { UIController } from '../ui/UIController.js';
import { MenuController } from '../ui/MenuController.js';
import { SocialController } from '../ui/SocialController.js';
import { pickAdProvider, pickIAPProvider } from '../services/providers.js';
import { maybeAskReview } from '../services/ReviewPrompt.js';

const SAVE_KEY = 'oto_yikama_hurda_v1'; // aynı anahtar; SaveSystem.migrate v1/v2 → v3 çevirir
// v1.2b — OYUN MODLARI: 'free' (serbest oyun) ve 'story' (hikâye modu) AYRI kayıtlarda yaşar.
//   Mod seçimi: ?mode=story|free → yoksa son oynanan mod (localStorage 'oto_mode') → 'free'.
//   Satın alımlar (reklamsız, Premium, Usta Kartı…) iki modda ortak: ENT_KEY.
const STORY_SAVE_KEY = 'oto_yikama_story_v1';
const MODE_KEY = 'oto_mode';
export const ENT_KEY = 'oto_ent_v1';
function pickMode() {
  try {
    const q = new URLSearchParams(location.search).get('mode');
    if (q === 'story' || q === 'free') { localStorage.setItem(MODE_KEY, q); return q; }
    return localStorage.getItem(MODE_KEY) === 'story' ? 'story' : 'free';
  } catch { return 'free'; }
}
SaveSystem.knownDistricts = Object.keys(DISTRICTS); // validate: bilinmeyen semt verisi atılır

// Kompozisyon kökü + ana döngü (v0.3).
// Durumlar: boot → menu ⇄ playing ⇄ paused (arka plan) / ad (reklam)
//   menu: simülasyon durur, sahne arkada çizilmeye devam eder (Ana Menü / Harita / Ayarlar DOM'da).
//
// Kapsam ayrımı:
//   GLOBAL  — nakit, toplam kazanç, oyun süresi, öğretici, satın alımlar, vitrin, bedava işçi hakkı, ayarlar
//   SEMT    — yükseltmeler, bölgeler, bay'ler (+kademe, işçi, yığın, yarım iş), sayaçlar, dükkan düzeni
// Semt verisi DistrictManager.store'da durur; aktif semt canlı yöneticilerde yaşar.
export class GameLoopManager {
  constructor(canvas) {
    this.bus = new EventBus();
    this.mode = pickMode();                       // v1.2b 'free' | 'story'
    document.body.classList.toggle('story-mode', this.mode === 'story');
    this.saveSys = new SaveSystem(this.mode === 'story' ? STORY_SAVE_KEY : SAVE_KEY);
    this.playTime = 0;
    this.zoneUnlockedAt = { wash: 0, scrap: null };
    this.settings = { sound: true, haptics: true, notifications: true };

    this.audio = new AudioManager();
    this.haptics = new Haptics();
    this.franchise = new FranchiseManager(this);  // v1.1 şehir + prestij (semtlerden ÖNCE: şehir listesi buradan)
    this.keys = new KeyManager(this);             // v1.1 🔑 Altın Anahtar
    this.districts = new DistrictManager(this);   // ilk: diğer yöneticiler semt çarpanlarını okur
    // v0.7 — global yaşam/ilerleme katmanları (çarpanları diğer yöneticiler okur → erken kurulur)
    this.inbox = new InboxManager(this);
    this.ambient = new AmbientManager(this);
    this.mastery = new MasteryManager(this);
    this.life = new LifeManager(this);
    this.days = new DayManager(this);
    this.store = new StoreManager(this);          // v1.0 kozmetik temalar + günlük hediye             // v0.9 gün döngüsü (tema, hedefler, kapanış, rapor)
    this.upgrades = new UpgradeManager(this);
    this.economy = new EconomyManager(this);
    this.stations = new StationManager(this);
    this.workers = new WorkerManager(this);
    this.renderer = new Renderer(this, canvas);
    this.spawner = new VehicleSpawner(this);
    this.rush = new RushHourManager(this);
    this.showcase = new ShowcaseManager(this);
    this.social = new SocialManager(this);        // Köpükgram (global hesap)
    this.business = new BusinessManager(this);    // v0.8 depo · faturalar · müşteri puanı (semt kapsamı)
    this.projects = new ProjectManager(this);     // v0.7 proje araçları + özel parçalar
    this.regulars = new RegularsManager(this);    // v0.7 müdavimler
    this.appts = new AppointmentManager(this);    // v0.9 telefondan randevu (gel/gelme)
    this.yard = new YardManager(this);            // v1.1 hurda sahası avı
    this.notify = new NotificationManager(this);  // v1.1 yerel bildirimler
    this.pass = new PassManager(this);            // v1.2 Usta Kartı
    this.story = new StoryManager(this);          // v1.2 hikâye modu
    this.fx = new ParticleSystem();
    this.coins = new CoinSystem(this);
    // ▼ Gerçek SDK'lar: new AdMobProvider(), new RevenueCatProvider()
    this.monetization = new MonetizationManager(this, pickAdProvider(), pickIAPProvider());   // v1.3 telefonda AdMob + RevenueCat
    this.input = new InputController(this, canvas);
    this.ui = new UIController(this);
    this.menu = new MenuController(this);
    this.socialUI = new SocialController(this);
    this.phone = new PhoneController(this);
    this.report = new JobReport(this);
    this.mini = new MiniGameHost(this);
    this.deal = new DealUI(this);                 // v1.1 ekspertiz + pazarlık ekranları
    this.storyUI = new StoryUI(this);             // v1.2 diyalog + hikâye ekranı + çip           // v0.9b tamir mini oyunları            // v0.8 İş Raporu (yıldız + paylaş + teslim)       // v0.7 telefon (uygulamalar)
    this.menuRoute = null;     // menü durumuna girerken açılacak ekran ({ social, from, job })
    this.socialT = 0;
    this.tutorial = new TutorialManager(this);
    // v1.3 değerlendirme: bölüm bitince ya da iyi geçen bir günün sonunda (sadece telefonda)
    this.bus.on('story:chapter', () => maybeAskReview(this, 'story'));
    this.bus.on('day:start', () => { if (this.days.day >= 3) maybeAskReview(this, 'day'); });
    this.feedback = new FeedbackDirector(this);
    this.saveTimer = 0;
    this.pendingWelcome = null; // menüden çıkınca gösterilecek çevrimdışı/yarım iş bildirimi

    this.fsm = new StateMachine(this, {
      boot: { enter() { this.boot(); this.fsm.change('menu'); } },
      menu: {
        enter() {
          this.input.cancel(); this.ui.hideHand(); document.body.classList.add('menu-open');
          const r = this.menuRoute; this.menuRoute = null;
          if (r?.social) { this.menu.hideAll(); this.socialUI.open(r.from, r.job); }
          else if (r?.phone) { this.menu.hideAll(); this.phone.open(r.from, r.app); }
          else this.menu.show();
        },
        exit() { this.menu.hideAll(); this.socialUI.hide(); this.phone.hide(); document.body.classList.remove('menu-open'); },
      },
      playing: {
        enter() { this.showWelcome(); this.storyUI?.autoStart(); },
        update(dt) { this.simulate(dt); },
      },
      paused: { enter() { this.input.cancel(); this.save(); } },
      ad: { enter() { this.input.cancel(); } },
    });
  }

  start() {
    this.fsm.change('boot');
    this.last = performance.now();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { if (this.fsm.is('playing')) this.fsm.change('paused'); else this.save(); this.notify.plan(); }
      else { this.notify.clear(); if (this.fsm.is('paused')) { this.last = performance.now(); this.fsm.change('playing'); } }
    });
    window.addEventListener('pagehide', () => { this.save(); this.notify.plan(); });
    this.notify.clear();   // açılış: bekleyen tüm bildirimler iptal
    requestAnimationFrame(this.frame);
  }

  frame = (t) => {
    const dt = Math.min(0.05, Math.max(0, (t - this.last) / 1000));
    this.last = t;
    this.fsm.update(dt);
    this.renderer.render(this.fsm.is('playing') ? dt : 0);
    this.ui.update(dt);
    // Köpükgram beğenileri gerçek zamanla akar (menüde/uygulamadayken de) — 4 Hz yeter
    this.socialT -= dt;
    if (this.socialT <= 0) { this.socialT = 0.25; this.social.update(); this.socialUI.refreshHud(); }
    requestAnimationFrame(this.frame);
  };

  /** Sabit güncelleme sırası: girdi → yoğun saat → akış → otomasyon → bay'ler → efektler → gelir → öğretici → vitrin */
  simulate(dt) {
    this.playTime += dt;
    this.input.update(dt);
    this.rush.update(dt);
    this.ambient.update(dt);     // v0.7 saat · hava · semt olayı
    this.days.update(dt);        // v0.9 açılış/kapanış, hedefler, ünlü müşteri
    this.regulars.update(dt);    // v0.7 müdavim ziyaretleri
    this.appts.update(dt);       // v0.9 randevu talepleri
    this.life.update(dt);        // v0.7 tatil buff'ı
    this.business.update(dt);    // v0.8 kargo, faturalar
    this.report.update(dt);
    this.mini.update(dt);        // v0.9b mini oyun      // v0.8 İş Raporu otomatik teslim sayacı
    this.spawner.update(dt);
    this.workers.update(dt);
    this.stations.update(dt);
    this.fx.update(dt);
    this.coins.update(dt);
    this.monetization.update(dt);
    this.tutorial.update(dt);
    this.showcase.update(dt);
    this.projects.update(dt);    // v0.7 proje karar modalı
    this.pass.update(dt);        // v1.2 bekleyen sezon aracı
    this.storyUI.update(dt);     // v1.2 hikâye çipi
    this.saveTimer += dt;
    if (this.saveTimer >= BALANCE.saveEverySec) { this.saveTimer = 0; this.save(); }
  }

  // ── Akış ─────────────────────────────────────────────────
  /** v0.5b: dükkan adı yoksa önce oyuncu adını seçer (otomatik "Karaköy Oto Yıkama" yok). */
  play() {
    if (!this.districts.brandName()) { this.menu.openNaming(); return; }
    if (!this.fsm.is('playing')) { this.last = performance.now(); this.fsm.change('playing'); }
  }
  openMenu() { if (this.fsm.is('playing')) { this.save(); this.fsm.change('menu'); } }
  get hasProgress() { return this.economy.totalEarned > 0 || this.spawner.servedCount > 0; }

  /** v0.7 Telefonu aç: HUD'dan (oyun durur) ya da menüden. app → doğrudan o uygulama. */
  openPhone(from = 'hud', app = null) {
    if (this.fsm.is('menu')) { this.menu.hideAll(); this.phone.open('menu', app); return; }
    if (!this.fsm.is('playing')) return;
    this.save();
    this.menuRoute = { phone: true, from, app };
    this.fsm.change('menu');
  }

  /** Köpükgram'ı aç: HUD'dan (oyun durur) ya da menüden. job → doğrudan paylaşım ekranı. */
  openSocial(from = 'hud', job = null) {
    if (this.fsm.is('menu')) { this.menu.hideAll(); this.socialUI.open('menu', job); return; }
    if (!this.fsm.is('playing')) return;
    this.save();
    this.menuRoute = { social: true, from, job };
    this.fsm.change('menu');
  }

  pauseForAd(on) {
    if (on) { if (this.fsm.is('playing')) this.fsm.change('ad'); }
    else if (this.fsm.is('ad')) { this.last = performance.now(); this.fsm.change('playing'); }
  }

  /** Semt değiştir (harita "Git"). Başarılıysa oyuna döner. */
  travel(id) {
    if (!this.districts.travel(id)) return false;
    this.ui.toast(`📍 ${DISTRICTS[id].name}`);
    this.play();
    this.monetization.requestInterstitial('travel');   // v1.1 doğal mola
    return true;
  }

  /**
   * Semt geçişinden ÖNCE canlı durumu güvenle dondurur (DistrictManager.travel çağırır):
   *  • parmak/fırça sesi/öğretici eli/yükseltme sayfası kapanır
   *  • havadaki ve yerdeki paralar kaybolmaz: değerleri hemen kasaya eklenir
   *  • bekleyen geçiş reklamı iptal, kasa asistanı ve kayıt sayaçları sıfırlanır
   *  • ekran kısa kararır, dükkan önbelleği yenilenir (yeni semt × düzen)
   * Global zamanlayıcılar (Yoğun Saat, oyun süresi) bilerek korunur.
   */
  beginTransition() {
    this.input.cancel();
    this.audio.stopBrush();
    this.ui.hideHand();
    this.report.hide();
    if (this.mini.active) this.mini.close(false);
    if (this.ui.sheetOpen) this.ui.toggleSheet(false);
    const inFlight = [...this.coins.loose, ...this.coins.flying].reduce((a, c) => a + c.value, 0);
    if (inFlight > 0) this.economy.add(inFlight, 'transition');
    this.coins.loose = []; this.coins.flying = [];
    this.monetization.pendingInter = null;
    this.workers.cashierT = 0;
    this.saveTimer = 0;
    this.renderer.flash = 0;
    this.renderer.fade = 0.35;
    this.renderer.shop.invalidate();
    this.projects.abortWorking();   // v0.7: atölyedeki proje semt değişince bekler (parça iade)
    this.ambient.reset();           // v0.7: yeni semtin havası/olayı
    this.appts.reset();             // v0.9: randevular semte özel
  }

  showWelcome() {
    const w = this.pendingWelcome;
    if (!w) return;
    this.pendingWelcome = null;
    if (w.offline > 0) setTimeout(() => this.ui.showOffline(w.offline, w.pending), 250);
    else if (w.pending > 0) setTimeout(() => this.ui.toast(`Yarım işler tamamlandı: ${fmtMoney(w.pending)} 💰`), 400);
  }

  applySettings() {
    this.audio.muted = !this.settings.sound;
    if (this.audio.muted) this.audio.stopBrush();
    this.haptics.enabled = this.settings.haptics;
  }

  // ── Semt kapsamı ─────────────────────────────────────────
  /** Aktif semtin anlık görüntüsü (DistrictManager.store'a girer). */
  serializeDistrict() {
    const S = this.stations;
    return {
      upgrades: { ...this.upgrades.levels },
      zones: { ...S.zones },
      zoneUnlockedAt: { ...this.zoneUnlockedAt },
      stations: S.list.filter((s) => s.unlocked).map((s) => s.id),
      tiers: Object.fromEntries(S.list.filter((s) => s.tier > 1).map((s) => [s.id, s.tier])),
      workers: this.workers.serialize(),                                   // { stationId: roleId }
      piles: Object.fromEntries(S.list.filter((s) => s.pile > 0).map((s) => [s.id, s.pile])),
      // Yarım işler: bir sonraki yüklemede tamamlanmış sayılır → station.pile
      pending: Object.fromEntries(S.list.map((s) => [s.id, s.pendingReward()]).filter(([, r]) => r > 0)),
      served: this.spawner.servedCount,
      shop: { ...this.districts.shop() },                                  // v0.3 adım 2: dükkan düzeni
      biz: this.business.serialize(),                                      // v0.8: depo, siparişler, faturalar, puan
    };
  }

  /** Semt kapsamındaki her şeyi sıfırla ve (varsa) anlık görüntüyü uygula. */
  loadDistrict(snap) {
    const d = this.districts.active;
    this.upgrades.reset();
    this.stations.reset();
    this.spawner.reset();
    this.coins.loose = []; this.coins.flying = [];
    this.fx.list = [];
    this.zoneUnlockedAt = { wash: this.playTime, scrap: d.zones?.scrap?.open ? this.playTime : null };
    this.shopLayout = this.districts.normalizeShop(this.districts.activeId, snap?.shop);
    this.business.apply(null);        // v0.8: yeni semt → başlangıç stoğu (kayıtlıysa aşağıda yüklenir)
    // Öğretici aracı sadece ilk kez, başlangıç semtinde gelir.
    this.spawner.tutorialSpawned = this.tutorial.step > 0 || this.districts.activeId !== START_DISTRICT;
    if (!snap) return 0;

    const S = this.stations;
    // v0.5: sadece bilinen yükseltmeler, tamsayı ve tavanla sınırlı (eski v3 kayıtlarında yeni Atölye kalemleri 0 başlar)
    for (const [id, lv] of Object.entries(snap.upgrades || {})) {
      const d = this.upgrades.def(id);
      if (d && Number.isFinite(lv)) this.upgrades.levels[id] = Math.max(0, Math.min(d.max, Math.floor(lv)));
    }
    Object.assign(S.zones, snap.zones || {});
    Object.assign(this.zoneUnlockedAt, snap.zoneUnlockedAt || {});
    for (const id of snap.stations || []) if (S.byId[id]) S.byId[id].unlocked = true;
    for (const [id, role] of Object.entries(snap.workers || {})) if (S.byId[id]) this.workers.attach(S.byId[id], role);
    for (const [id, t] of Object.entries(snap.tiers || {})) if (S.byId[id]) S.byId[id].tier = t;
    for (const [id, v] of Object.entries(snap.piles || {})) if (S.byId[id]) S.byId[id].pile = v;
    let pending = 0;
    for (const [id, v] of Object.entries(snap.pending || {})) if (S.byId[id]) { S.byId[id].pile += v; pending += v; }
    this.spawner.servedCount = snap.served || 0;
    this.spawner.tutorialSpawned ||= this.spawner.servedCount > 0;
    this.business.apply(snap.biz);    // v0.8: yükseltmelerden SONRA (depo kapasitesi doğru olsun)
    return pending;
  }

  // ── Kayıt (v3) ───────────────────────────────────────────
  boot() {
    if (new URLSearchParams(location.search).has('reset')) {
      this.saveSys.clear();
      try { history.replaceState(null, '', location.pathname); } catch { /* sandbox */ }
    }
    const d = this.saveSys.load();
    if (!d) { this.loadDistrict(null); this.applySettings(); this.days.sync(); this.monetization.loadShared(); return; }
    const pending = this.applySave(d);
    this.monetization.loadShared();   // v1.2b iki modda ortak satın alımlar
    this.days.sync();   // v0.9: kapalı saatte kaydedildiyse sabaha geç; yeni günse yeni tema/hedef
    const away = (Date.now() - (d.savedAt || Date.now())) / 1000;
    const offline = away > 60 ? this.workers.offlineEarnings(away) : 0;
    if (offline > 0 || pending > 0) this.pendingWelcome = { offline, pending };
  }

  serialize() {
    return {
      v: SAVE_VERSION, savedAt: Date.now(),
      global: {
        cash: this.economy.cash, totalEarned: this.economy.totalEarned, playTime: this.playTime,
        tutorialStep: this.tutorial.step, ent: { ...this.monetization.ent },
        showcase: this.showcase.serialize(), freeHires: this.workers.freeHires,
        settings: { ...this.settings },
        social: this.social.serialize(),
        brand: this.districts.brand,
        // v0.7 — hayat & ilerleme (hepsi GLOBAL)
        life: this.life.serialize(), mastery: this.mastery.serialize(), regulars: this.regulars.serialize(),
        projects: this.projects.serialize(), inbox: this.inbox.serialize(), days: this.days.serialize(), store: this.store.serialize(),
        // v1.1
        keys: this.keys.serialize(), franchise: this.franchise.serialize(), yard: this.yard.serialize(),
        notify: this.notify.serialize(), ads: this.monetization.serialize(),
        pass: this.pass.serialize(), story: this.story.serialize(),   // v1.2   // v0.5b: oyuncunun seçtiği marka adı (tüm semtlerin varsayılanı)
      },
      districts: this.districts.serialize(),
    };
  }

  /** v3 kaydını uygular; aktif semtin yarım işlerinin toplamını döndürür. */
  applySave(d) {
    const G = d.global || {};
    this.playTime = G.playTime || 0;
    this.economy.cash = G.cash || 0;
    this.economy.totalEarned = G.totalEarned || 0;
    this.tutorial.step = G.tutorialStep || 0;
    Object.assign(this.monetization.ent, G.ent || {});
    this.showcase.apply(G.showcase);
    this.workers.freeHires = G.freeHires || 0;
    Object.assign(this.settings, G.settings || {});
    this.social.apply(G.social);
    this.franchise.apply(G.franchise); this.keys.apply(G.keys); this.yard.apply(G.yard);   // v1.1 (franchise semtlerden önce)
    this.notify.apply(G.notify); this.monetization.apply(G.ads);
    this.pass.apply(G.pass); this.story.apply(G.story);   // v1.2
    this.life.apply(G.life); this.mastery.apply(G.mastery); this.regulars.apply(G.regulars);
    this.projects.apply(G.projects); this.inbox.apply(G.inbox); this.days.apply(G.days); this.store.apply_(G.store);
    this.applySettings();
    this.districts.apply(d.districts);
    // Marka: kayıtta yoksa (eski kayıt) oyuncunun daha önce verdiği bir dükkan adı varsa onu benimse
    this.districts.brand = DistrictManager.cleanName(G.brand) || this.districts.firstCustomName();
    const snap = this.districts.store[this.districts.activeId];
    delete this.districts.store[this.districts.activeId];   // aktif semt artık canlı yöneticilerde
    return this.loadDistrict(snap || null);
  }

  save() { this.saveSys.save(this.serialize()); }

  resetAll() { this.saveSys.clear(); location.href = `${location.pathname}?reset&mode=${this.mode}`; }

  /** v1.2b Mod değiştir: kaydet → diğer modun kendi kaydıyla yeniden yükle */
  switchMode(mode) {
    if (mode === this.mode) return;
    this.save();
    try { localStorage.setItem(MODE_KEY, mode); } catch { /* yoksay */ }
    location.href = `${location.pathname}?mode=${mode}`;
  }
  get isStory() { return this.mode === 'story'; }
}
