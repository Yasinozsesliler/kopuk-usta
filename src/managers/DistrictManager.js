import { DISTRICTS, CITIES, START_DISTRICT, SHOP_OPTIONS, SHOP_FIELDS, SHOP_VERSION, GAMEPLAY_MODS, resolveMod, BRAND_NAME_MAX, NAME_BANK } from '../config/districts.js';

// İstanbul semtleri: kilit, açma, semtler arası geçiş ve semt bazlı ilerleme deposu.
//
//  store[id] = o semtin "anlık görüntüsü" (GameLoopManager.serializeDistrict çıktısı):
//              yükseltmeler, bölgeler, bay'ler, kademeler, işçiler, yığınlar, yarım işler, dükkan düzeni.
//  Aktif semt canlı yöneticilerde yaşar; store'daki kopyası sadece geçişte ve kayıtta yazılır.
//
// v0.3 adım 2 — DÜKKAN DÜZENİ (store.<semt>.shop):
//   { v, sign, wall, floor, light, awning } — normalizeShop() her alanı SHOP_OPTIONS'a göre doğrular,
//   eksik/bozuk alanı semt varsayılanıyla doldurur. Aktif semtin düzeni game.shopLayout'ta canlı durur.
//
// Geçiş kuralı (travel): aktif semtin bay'lerindeki yarım işler "pending" kuralıyla tamamlanmış sayılır
// (tam ödül → o semtin para yığını); kuyruktaki araçlar düşer. Dönüşte yığınlar seni bekler.
export class DistrictManager {
  constructor(game) {
    this.g = game;
    this.activeId = START_DISTRICT;
    this.unlocked = new Set([START_DISTRICT]);
    this.store = {};
    this.brand = '';      // v0.5b: oyuncunun seçtiği marka adı (yeni oyunda boş → isim ekranı)
  }

  get active() { return DISTRICTS[this.activeId]; }
  /** Aktif semtin oynanış modu (çözülmüş parametreler; semt değişince yeniden hesaplanır). */
  mod() {
    if (this._modFor !== this.activeId) { this._mod = resolveMod(this.activeId); this._modFor = this.activeId; }
    return this._mod;
  }
  modInfo(id = this.activeId) { return GAMEPLAY_MODS[DISTRICTS[id]?.gameplayMod] || GAMEPLAY_MODS.balanced; }
  /** Harita sırası; kayıtta bilinmeyen semt varsa zaten SaveSystem.validate atmıştır. */
  /** v1.1: yalnızca aktif şehrin semtleri (franchise) */
  city() { return CITIES[this.g.franchise?.city] || CITIES.istanbul; }
  ordered() { return this.city().districts.filter((id) => DISTRICTS[id]); }
  def(id) { return DISTRICTS[id]; }
  isUnlocked(id) { return this.unlocked.has(id); }
  season() { return this.g.franchise?.seasonMult() || 1; }
  costMult() { return (this.active.costMult || 1) * this.season(); }
  rewardMult() { return (this.active.rewardMult || 1) * this.season(); }
  unlockCost(id) { return Math.round((DISTRICTS[id]?.unlockCost || 0) * this.season()); }

  /** v1.1 Franchise: şehrin tüm dükkanları devredildi → yeni şehrin başlangıç semtiyle sıfırdan */
  resetForCity(cityDef) {
    this.g.beginTransition();
    this.store = {};
    this.unlocked = new Set([cityDef.start]);
    this.activeId = cityDef.start;
    this.g.loadDistrict(null);
    this.g.bus.emit('district:changed', { id: this.activeId });
  }

  // ── Dükkan düzeni ────────────────────────────────────────
  /** Ham (kayıttan gelen) düzeni güvenli hâle getir. */
  normalizeShop(id, raw) {
    const def = DISTRICTS[id]?.shop || DISTRICTS[START_DISTRICT].shop;
    const out = { v: SHOP_VERSION, name: DistrictManager.cleanName(raw?.name) };
    for (const f of SHOP_FIELDS) {
      const v = raw && typeof raw === 'object' ? raw[f] : undefined;
      out[f] = typeof v === 'string' && v !== 'label' && SHOP_OPTIONS[f][v] ? v : def[f];
    }
    return out;
  }

  /**
   * Dükkan adı temizliği: string değilse '', kontrol karakterleri ve <> atılır, boşluklar sadeleşir,
   * BRAND_NAME_MAX karakterde kesilir (kod noktası bazında — Türkçe harfler/emoji bölünmez).
   */
  static cleanName(v) {
    if (typeof v !== 'string') return '';
    const t = v.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim();
    return Array.from(t).slice(0, BRAND_NAME_MAX).join('').trim();
  }

  /**
   * Tabelada görünen ad: semte özel ad → yoksa oyuncunun marka adı (this.brand) → yoksa ''.
   * v0.5b: otomatik semt adı ("Karaköy Oto Yıkama") YOK; boşsa oyun başlamadan isim ekranı açılır.
   */
  brandName(id = this.activeId) {
    const n = id === this.activeId ? this.shop().name : this.normalizeShop(id, this.store[id]?.shop).name;
    return n || this.brand || '';
  }

  /** Eski kayıtlar: herhangi bir semtte oyuncunun verdiği ilk ad. */
  firstCustomName() {
    const own = this.g.shopLayout?.name;
    if (own) return DistrictManager.cleanName(own);
    for (const id of this.ordered()) { const n = DistrictManager.cleanName(this.store[id]?.shop?.name); if (n) return n; }
    return '';
  }

  /** İsim ekranı: marka adını belirle (min 2 karakter). Aktif semtin özel adı varsa korunur. */
  setBrand(v) {
    const n = DistrictManager.cleanName(v);
    if (Array.from(n).length < 2) return false;
    this.brand = n;
    this.g.renderer.shop.invalidate();
    this.g.bus.emit('shop:changed', { field: 'brand', value: n });
    this.g.save();
    return true;
  }

  /** "Öner": semte özgü ön ek × son ek; mevcut adla aynıysa bir kez daha dener. */
  suggestName(id = this.activeId) {
    const bank = NAME_BANK[id] || NAME_BANK[START_DISTRICT];
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    let name = '';
    const sign = DISTRICTS[id]?.palette.sign;   // semt varsayılanını önerme
    for (let i = 0; i < 8 && (!name || name === this.brandName(id) || name === sign); i++) name = DistrictManager.cleanName(`${pick(bank.pre)} ${pick(bank.suf)}`);
    return name;
  }

  setName(v) {
    const n = DistrictManager.cleanName(v);
    if (n === this.shop().name) return false;
    this.shop().name = n;
    this.g.renderer.shop.invalidate();
    this.g.bus.emit('shop:changed', { field: 'name', value: n });
    this.g.save();
    return true;
  }

  /** Aktif semtin geçerli düzeni. */
  shop() {
    if (!this.g.shopLayout || this.g.shopLayout.v !== SHOP_VERSION) this.g.shopLayout = this.normalizeShop(this.activeId, this.g.shopLayout);
    return this.g.shopLayout;
  }

  /** Bir düzen alanını değiştir (Dükkan ekranı). Geçersiz değer reddedilir. */
  setShop(field, value) {
    if (field === 'name') return this.setName(value);
    if (!SHOP_FIELDS.includes(field) || value === 'label' || !SHOP_OPTIONS[field][value]) return false;
    if (this.g.store?.locked(field, value)) return false;   // v1.0 kozmetik kilidi
    this.shop()[field] = value;
    this.g.renderer.shop.invalidate();
    this.g.bus.emit('shop:changed', { field, value });
    this.g.save();
    return true;
  }

  /** Sıradaki seçeneğe geç (döngüsel). */
  cycleShop(field) {
    const keys = Object.keys(SHOP_OPTIONS[field]).filter((k) => k !== 'label');
    const i = keys.indexOf(this.shop()[field]);
    return this.setShop(field, keys[(i + 1) % keys.length]);
  }

  unlock(id) {
    const d = DISTRICTS[id];
    if (!d || this.unlocked.has(id)) return true;
    if (!this.city().districts.includes(id) || !this.g.economy.spend(this.unlockCost(id))) return false;
    this.unlocked.add(id);
    this.g.bus.emit('district:unlocked', { id });
    this.g.save();
    return true;
  }

  travel(id) {
    if (!this.unlocked.has(id) || !DISTRICTS[id] || !this.city().districts.includes(id)) return false;
    if (id === this.activeId) return true;
    // 1) Canlı durumu dondur: girdi, ses, bekleyen reklam/kutlama, zamanlayıcılar (GameLoopManager)
    this.g.beginTransition();
    // 2) Aktif semti depola (yarım işler → pending), hedefi yükle (pending → pile)
    this.store[this.activeId] = this.g.serializeDistrict();
    this.activeId = id;
    this.g.loadDistrict(this.store[id] || null);
    delete this.store[id];                       // aktif semt canlı yöneticilerde yaşar, kopya tutulmaz
    this.g.bus.emit('district:changed', { id });
    this.g.save();
    return true;
  }

  /** Semt kartındaki özet (UI için): toplam yığın, bay sayısı, işçi sayısı. */
  summary(id) {
    const snap = id === this.activeId ? this.g.serializeDistrict() : this.store[id];
    if (!snap) return null;
    const piles = Object.values(snap.piles || {}).reduce((a, b) => a + b, 0) + Object.values(snap.pending || {}).reduce((a, b) => a + b, 0);
    return { bays: (snap.stations || []).length, workers: Object.keys(snap.workers || {}).length, piles };
  }

  serialize() {
    return {
      active: this.activeId,
      unlocked: [...this.unlocked],
      store: { ...this.store, [this.activeId]: this.g.serializeDistrict() },
    };
  }

  apply(d) {
    // v0.3 kayıtları (4 semt) aynen yüklenir; yeni semtler (Beşiktaş, Üsküdar) kilitli başlar.
    // v1.1: şehir franchise'dan gelir (GameLoopManager franchise'ı önce uygular); başka şehrin semtleri atılır
    const c = this.city(), inCity = (id) => DISTRICTS[id] && c.districts.includes(id);
    this.unlocked = new Set([c.start, ...((d?.unlocked || []).filter(inCity))]);
    this.store = Object.fromEntries(Object.entries(d?.store || {}).filter(([id]) => inCity(id)));
    this.activeId = d?.active && inCity(d.active) && this.unlocked.has(d.active) ? d.active : c.start;
  }
}
