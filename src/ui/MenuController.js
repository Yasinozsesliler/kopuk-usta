import { DISTRICTS, SHOP_OPTIONS, SIDES, BRAND_NAME_MAX, CITIES, CITY_ORDER } from '../config/districts.js';
import { ShopTextures } from '../game/TextureFactory.js';
import { CUSTOMERS } from '../config/vehicles.js';
import { fmtMoney } from '../utils/math.js';
import { NATIVE } from '../config/native.js';
import { openUrl } from '../services/NativeBridge.js';

// Ana Menü · İstanbul Haritası · Ayarlar · Dükkan Düzeni (DOM ekranları, v0.4).
//
// Tasarım dili (styles.css "v0.4 — MENÜ & HARİTA"): lacivert gece + pirinç/altın tabela + ahşap.
//
// ANA MENÜ (sahne arkada canlı; vinyet + alt koyulaşma):
//   [semt çipi: rozet · ad · mod]                  [₺ bakiye]
//              (amblem) AHŞAP TABELA "OTO YIKAMA" + kurdele
//   [Vitrin bonusu | Açık semt | Burada yıkanan]   ← durum şeridi
//   [ ▶  OYNA / DEVAM ET · "<semt> dükkanına dön" ] ← birincil odak (altın, nabız)
//   [Harita] [Vitrin] / [Dükkan] [Ayarlar]          ← ikincil 2×2 kompakt kartlar
//   Geniş ekranda: tabela solda, aksiyonlar sağda.
//
// HARİTA (referans tasarım): ‹ · ✦İSTANBUL✦ levhası · ₺ hapı(+)
//   [Tümü | Avrupa | Anadolu] · illüstre harita + canlı DOM pinleri · semt kartı + altın aksiyon düğmesi
//   Pin konumları districts.js map{x,y} (resmin %'si); boyutlar --u = harita genişliği / 349 ile ölçeklenir.
const VEHICLE_ICON = { sedan: '🚗', taxi: '🚕', suv: '🚙', minibus: '🚐', scrap: '🛠️' };
const CUSTOMER_ICON = { muddy: '🟤', vip: '👑', special: '✨' };
const LOCK_SVG = '<svg viewBox="0 0 24 24"><path d="M7 10V7.5a5 5 0 0 1 10 0V10" fill="none" stroke="currentColor" stroke-width="2.6"/><rect x="4.5" y="10" width="15" height="11" rx="2.5" fill="currentColor"/><circle cx="12" cy="15.5" r="1.8" fill="#12263f"/></svg>';
const ART_W = 349; // harita resminin referans genişliği (pin ölçeği)

export class MenuController {
  constructor(game) {
    this.g = game;
    const $ = (id) => document.getElementById(id);
    this.el = {
      menu: $('menu'), district: $('menuDistrict'), cash: $('menuCash'),
      statShowcase: $('statShowcase'), statDistricts: $('statDistricts'), statServed: $('statServed'),
      play: $('mPlay'), playLabel: $('mPlayLabel'), playSub: $('mPlaySub'), modeBtn: $('mMode'), modeIco: $('mModeIco'), modeLabel: $('mModeLabel'), modeSub: $('mModeSub'),
      map: $('mMap'), mapSub: $('mMapSub'), story: $('mStory'), storySub: $('mStorySub'), passCard: $('mPass'), passSub: $('mPassSub'), showcase: $('mShowcase'), showcaseSub: $('mShowcaseSub'),
      shop: $('mShop'), shopSub: $('mShopSub'), settings: $('mSettings'),
      social: $('mSocial'), socialSub: $('mSocialSub'), socialPill: $('mSocialPill'),
      mapScreen: $('mapScreen'), mapBack: $('mapBack'), mapTabs: $('mapTabs'), mapCash: $('mapCash'), mapPlus: $('mapPlus'),
      mapArt: $('mapArt'), mapPins: $('mapPins'), mapCard: $('mapCard'),
      setScreen: $('settingsScreen'), setBack: $('setBack'), setList: $('setList'),
      brandScreen: $('brandScreen'), brandBack: $('brandBack'), brandPreview: $('brandPreview'), brandName: $('brandName'),
      brandCount: $('brandCount'), brandSuggest: $('brandSuggest'), brandOpts: $('brandOpts'),
      phoneCard: $('mPhone'), phoneSub: $('mPhoneSub'), phonePill: $('mPhonePill'), masteryCard: $('mMastery'), masterySub: $('mMasterySub'),
      hudMenu: $('menuBtn'), menuPlus: $('menuPlus'), menuGear: $('menuGear'),
      nameScreen: $('nameScreen'), nameInput: $('nameInput'), nameCount: $('nameCount'), nameSuggest: $('nameSuggest'),
      nameGo: $('nameGo'), nameBack: $('nameBack'), nameHint: $('nameHint'), namePreview: $('namePreview'),
    };
    this.selected = null;
    this.side = 'all';   // harita yaka filtresi: 'all' | 'Avrupa' | 'Anadolu'
    const tap = (el, fn) => el.addEventListener('click', (e) => { e.stopPropagation(); game.audio.init(); game.audio.pop(); fn(e); });
    tap(this.el.play, () => game.play());
    tap(this.el.map, () => this.openMap());
    tap(this.el.story, () => game.storyUI.openScreen());                 // v1.2
    tap(this.el.modeBtn, () => this.confirmMode());                      // v1.2b serbest ⇄ hikâye
    tap(this.el.passCard, () => { this.hideAll(); game.phone.open('menu', 'pass'); });
    tap(this.el.showcase, () => game.ui.openShowcase());
    tap(this.el.settings, () => this.openSettings());
    tap(this.el.shop, () => this.openShop());
    tap(this.el.social, () => game.openSocial('menu'));
    tap(this.el.mapBack, () => this.show());
    tap(this.el.mapPlus, () => { this.hideAll(); game.phone.storeTab = 'cash'; game.phone.open('menu', 'store'); });
    tap(this.el.setBack, () => this.show());
    tap(this.el.brandBack, () => { this.commitName(); this.show(); });
    tap(this.el.brandSuggest, () => { const n = game.districts.suggestName(); this.el.brandName.value = n; this.commitName(); });
    // İsim: yazarken önizleme anlık, kayıt yazma bitince (blur/Enter) — her tuşta localStorage yazılmaz
    this.el.brandName.addEventListener('input', () => { this.updateCount(); this.drawPreview(this.el.brandName.value); });
    this.el.brandName.addEventListener('change', () => this.commitName());
    this.el.brandName.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); this.el.brandName.blur(); } });
    tap(this.el.hudMenu, () => game.openMenu());
    tap(this.el.phoneCard, () => game.openPhone('menu'));
    tap(this.el.masteryCard, () => game.openPhone('menu', 'mastery'));
    tap(this.el.menuPlus, () => { this.hideAll(); game.phone.storeTab = 'cash'; game.phone.open('menu', 'store'); });
    tap(this.el.menuGear, () => this.openSettings());
    // v0.5b — Yeni oyun isim ekranı
    tap(this.el.nameSuggest, () => { this.el.nameInput.value = game.districts.suggestName(); this.onNameInput(); });
    tap(this.el.nameBack, () => this.show());
    tap(this.el.nameGo, () => this.confirmName());
    this.el.nameInput.addEventListener('input', () => this.onNameInput());
    this.el.nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); this.confirmName(); } });
    this.buildMap();
  }

  // ── Ana Menü ─────────────────────────────────────────────
  show() {
    const g = this.g, D = g.districts, d = D.active, mod = D.modInfo(), sh = D.shop();
    this.hideAll();
    this.el.menu.classList.remove('hidden');
    // Arma: semt adının baş harfi (pirinç, serif) — emoji yok; tam ad + oynanış modu
    this.el.district.innerHTML = `<span class="crest">${Array.from(d.name)[0]}</span><span class="dc-t"><b>${d.name.split(' / ')[0]}</b><small>${mod.name}</small></span>`;
    this.el.cash.textContent = fmtMoney(g.economy.cash).replace('₺', '');
    this.el.statShowcase.textContent = `+%${g.showcase.bonusPct()}`;
    this.el.statDistricts.textContent = `${D.unlocked.size}/${D.ordered().length}`;
    this.el.statServed.textContent = g.spawner.servedCount;
    this.el.playLabel.textContent = g.hasProgress ? 'DEVAM ET' : 'OYNA';
    this.el.playSub.textContent = g.hasProgress ? `${d.name} dükkanına dön` : `${d.name} dükkanını aç`;
    const next = D.ordered().find((id) => !D.isUnlocked(id));
    this.el.mapSub.textContent = `${D.city().name} · ${D.unlocked.size}/${D.ordered().length} semt${next ? '' : ' ✓'}`;   // v1.1 şehir adı
    this.el.showcaseSub.textContent = `${g.showcase.items.length}/${g.showcase.slots} · +%${g.showcase.bonusPct()} kazanç`;
    const S = g.social;
    const named = !!D.brandName();
    this.el.socialSub.textContent = named ? `@${S.username()} · ${S.posts.length} gönderi · ün +%${S.flowPct()}` : 'Dükkanına isim verince hesabın açılır';
    this.el.socialPill.textContent = `${S.followers} Takipçi`;
    const L = g.life.level, unread = g.inbox.unread;
    this.el.phoneSub.textContent = `${L.name} · prestij ${g.life.prestige}`;
    this.el.phonePill.textContent = unread ? `${unread} yeni mesaj` : 'Hayatını yaşa';
    this.el.masterySub.textContent = `${g.mastery.points} puan · ${g.mastery.identity()?.name.split(' ')[0] || 'yol seç'}`;
    this.el.shopSub.textContent = D.brandName() || `${SHOP_OPTIONS.sign[sh.sign].name} tabela`;
    if (!named) this.el.playSub.textContent = 'Önce dükkanına isim ver';
    // v1.2 hikâye + Usta Kartı
    const St = g.story, cur = St.current, nx = St.next(), P = g.pass;
    // v1.2b mod düğmesi: serbest oyunda "Hikâye Modu", hikâyede "Serbest Oyun"
    this.el.story.classList.toggle('hidden', !g.isStory);
    if (g.isStory) {
      this.el.modeIco.textContent = '🏁'; this.el.modeLabel.textContent = 'SERBEST OYUN'; this.el.modeSub.textContent = 'Kendi dükkanına dön · ayrı kayıt';
      if (named) this.el.playSub.textContent = cur ? `📖 ${cur.ch.title}` : nx ? `📖 Sıradaki: ${nx.title}` : '📖 Hikâye tamamlandı';
    } else {
      this.el.modeIco.textContent = '📖'; this.el.modeLabel.textContent = 'HİKÂYE MODU';
      this.el.modeSub.textContent = St.hasSave ? 'Kaldığın bölümden devam et' : 'Babamın Dükkanı · ayrı kayıt';
    }
    this.el.storySub.textContent = cur ? `${cur.ch.title} · ${St.ready ? 'bitir ★' : `${St.doneCount()}/${cur.ch.goals.length}`}` : nx ? `Sıradaki: ${nx.title}` : St.progressText();
    const pc = P.claimableCount();
    this.el.passSub.textContent = pc ? `${pc} ödül hazır` : `Sv.${P.tier} · ${P.daysLeft()} gün`;
    this.el.passCard.classList.toggle('hot', pc > 0); this.el.story.classList.toggle('hot', St.ready || (!cur && !!nx));
    // v1.1: oyuna başlamadan (isim yok ya da henüz hiç kazanç yok) sadece Haritalar görünür
    this.el.map.parentElement.classList.toggle('fresh', !named || !g.hasProgress);
  }

  /** v1.2b mod değişimi: kısa açıklama + onay */
  confirmMode() {
    const g = this.g, toStory = !g.isStory;
    g.ui.showModal(toStory ? `
      <div class="vt-head"><span class="vt-ico">📖</span><div><small>HİKÂYE MODU</small><b>Babamın Dükkanı</b></div></div>
      <p class="dy-desc">Babandan kalan borçlu dükkanı ayağa kaldır: Usta Remzi, Necdet Bey, Aylin ve ParlakPro seni bekliyor.</p>
      <ul class="fr-list"><li><span>Ayrı kayıt</span><b>Serbest oyunun etkilenmez</b></li><li><span>4 hikâye · seçimli diyalog</span><b>21 bölüm</b></li><li><span>Satın alımların</span><b>Burada da geçerli</b></li></ul>`
      : `<div class="vt-head"><span class="vt-ico">🏁</span><div><small>SERBEST OYUN</small><b>Kendi dükkanına dön</b></div></div>
      <p class="dy-desc">Hikâye ilerlemen kaydedildi. İstediğin zaman ana menüden geri dönebilirsin.</p>`,
      [{ label: 'Vazgeç' }, { label: toStory ? '📖 Hikâyeye geç' : '🏁 Serbest oyuna geç', cls: 'primary', fn: () => g.switchMode(toStory ? 'story' : 'free') }], 'vt');
  }

  hideAll() {
    for (const k of ['menu', 'mapScreen', 'setScreen', 'brandScreen', 'nameScreen']) this.el[k].classList.add('hidden');
    this.g.storyUI?.hideScreen();
  }

  // ── Yeni oyun: dükkan adı (v0.5b) ───────────────────────
  // Otomatik ad YOK: brandName() boşsa OYNA bu ekranı açar. Onaylanan ad = marka (tüm semtlerin varsayılanı)
  // + aktif semtin tabelası. Ad DistrictManager.cleanName ile temizlenir (kontrol karakteri / <> yok, en çok 22).
  openNaming() {
    this.hideAll();
    this.el.nameScreen.classList.remove('hidden');
    this.el.nameInput.value = this.g.districts.brand || '';
    this.onNameInput();
    setTimeout(() => { try { this.el.nameInput.focus({ preventScroll: true }); } catch (_) {} }, 60);
  }

  nameValid(v) { return Array.from(v.trim()).length >= 2; }

  onNameInput() {
    const v = this.el.nameInput.value, ok = this.nameValid(v);
    this.el.nameCount.textContent = `${Array.from(v).length}/${BRAND_NAME_MAX}`;
    this.el.nameGo.disabled = !ok;
    this.el.nameHint.textContent = ok ? `@${this.previewHandle(v)} hesabı da açılacak` : 'En az 2 karakter';
    this.el.nameHint.classList.toggle('ok', ok);
    this.drawPreview(v, this.el.namePreview);
  }

  previewHandle(v) {
    return v.toLocaleLowerCase('tr').replace(/[çğıöşü]/g, (ch) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' })[ch])
      .replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24) || 'oto_yikama';
  }

  confirmName() {
    const g = this.g, D = g.districts, v = this.el.nameInput.value;
    if (!this.nameValid(v) || !D.setBrand(v)) { g.audio.deny(); this.el.nameInput.focus(); return; }
    D.setName(D.brand);                       // ilk dükkanın tabelası da bu ad
    g.audio.chime(); g.haptics.success();
    this.el.nameInput.blur();
    g.play();
  }

  // ── İstanbul Haritası ────────────────────────────────────
  buildMap() { this.buildTabs(SIDES); const fit = () => { const a = this.el.mapArt, wide = a.classList.contains('wide'), k = this.g.districts.city().pinScale || 1; a.style.setProperty('--u', `${(a.clientWidth / ART_W) * k}px`); };
    if (window.ResizeObserver) new ResizeObserver(fit).observe(this.el.mapArt);
    window.addEventListener('resize', fit);
    this.fitMap = fit;
  }

  /** v1.1: sekmeler şehre göre (İstanbul: Avrupa/Anadolu · İzmir: Körfez/Yarımada) */
  buildTabs(sides) {
    this.tabSides = sides.join('|');
    const lbl = { Avrupa: '🌉 Avrupa', Anadolu: '🌅 Anadolu', 'Körfez': '⛴️ Körfez', 'Yarımada': '🏖️ Yarımada', Merkez: '🏛️ Merkez', Sanayi: '🏭 Sanayi' };
    this.el.mapTabs.innerHTML = ['all', ...sides].map((k) =>
      `<button class="btn tab" data-side="${k}">${k === 'all' ? 'Tümü' : lbl[k] || k}</button>`).join('');
    this.el.mapTabs.querySelectorAll('[data-side]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation(); this.g.audio.pop();
      this.side = b.dataset.side;
      if (this.side !== 'all' && DISTRICTS[this.selected]?.side !== this.side) {
        this.selected = this.g.districts.ordered().find((id) => DISTRICTS[id].side === this.side);
      }
      this.renderMap();
    }));
  }

  openMap() {
    this.hideAll();
    this.el.mapScreen.classList.remove('hidden');
    this.viewCity = this.g.districts.city().id;   // v1.1: önce bulunduğun şehir
    this.selected = this.g.districts.activeId;
    this.fitMap();
    this.renderMap();
    this.centerOn(this.selected);
  }

  /** v1.1 geniş harita: semti ortala */
  centerOn(id) {
    const wrap = this.el.mapArt.parentElement, d = DISTRICTS[id];
    if (wrap.classList.contains('scroll') && d) requestAnimationFrame(() => { wrap.scrollLeft = d.map.x * this.el.mapArt.clientWidth - wrap.clientWidth / 2; });
  }

  /** v1.1 şehir seçici: diğer şehirlere göz at (geçiş sadece franchise ile) */
  renderCityBar() {
    const g = this.g, F = g.franchise, cur = g.districts.city().id;
    let bar = this.el.mapScreen.querySelector('#mapCities');
    if (!bar) {
      bar = document.createElement('nav'); bar.id = 'mapCities'; bar.className = 'map-cities';
      this.el.mapTabs.before(bar);
      bar.addEventListener('click', (e) => {
        const b = e.target.closest('[data-city]'); if (!b) return;
        e.stopPropagation(); g.audio.pop();
        this.viewCity = b.dataset.city; this.side = 'all';
        const C = CITIES[this.viewCity];
        this.selected = C.id === cur ? g.districts.activeId : C.start;
        this.renderMap(); this.centerOn(this.selected);
      });
    }
    bar.innerHTML = CITY_ORDER.map((id) => {
      const C = CITIES[id], sold = F.sold.some((x) => x.city === id) && id !== cur;
      const tag = id === cur ? '📍' : sold ? '🏢' : '🔒';
      return `<button class="mc ${id === this.viewCity ? 'on' : ''} ${id === cur ? 'cur' : ''}" data-city="${id}"><span>${C.icon}</span><b>${C.name}</b><i>${tag}</i></button>`;
    }).join('');
  }

  renderMap() {
    const g = this.g, D = g.districts, F = g.franchise;
    const C = CITIES[this.viewCity] || D.city(), here = C.id === D.city().id;   // v1.1: görüntülenen şehir
    this.renderCityBar();
    // v1.1 şehir: görsel, başlık, yaka sekmeleri, etiketler, franchise şeridi
    if (!C.districts.includes(this.selected)) this.selected = here ? D.activeId : C.start;
    if (!C.sides) this.side = 'all';
    else if (this.tabSides !== C.sides.join('|')) { this.buildTabs(C.sides); this.side = 'all'; }
    this.el.mapArt.style.backgroundImage = `url('${C.art}')`;
    const wide = (C.aspect || 1) > 1.2, wasWide = this.el.mapArt.classList.contains('wide');
    this.el.mapArt.classList.toggle('wide', wide);
    this.el.mapArt.style.aspectRatio = wide ? String(C.aspect) : '';
    if (wide !== wasWide) { this.fitMap(); }
    this.el.mapScreen.querySelector('.title-plate b').textContent = `${C.name.toLocaleUpperCase('tr')}${F.season > 1 ? ` · ${F.season}. SEZON` : ''}`;
    this.el.mapTabs.classList.toggle('hidden', !C.sides);
    document.getElementById('mapLabels')?.classList.toggle('hidden', C.id !== 'istanbul');
    let strip = this.el.mapScreen.querySelector('#mapFr');
    if (!strip) { strip = document.createElement('button'); strip.id = 'mapFr'; strip.className = 'btn map-fr'; this.el.mapTabs.after(strip);
      strip.addEventListener('click', (e) => { e.stopPropagation(); g.audio.pop(); this.hideAll(); g.phone.open('menu', 'holding'); }); }
    const ready = F.canFranchise();
    strip.classList.toggle('ready', ready);
    strip.innerHTML = `<span>${C.icon} ${C.name}</span><b>⭐ ${F.stars} · kazanç +%${Math.round((F.incomeMult() - 1) * 100)}</b><em>${ready ? 'Franchise hazır →' : 'Holding →'}</em>`;
    this.el.mapCash.textContent = fmtMoney(g.economy.cash).replace('₺', '');
    this.el.mapTabs.querySelectorAll('[data-side]').forEach((b) => b.classList.toggle('on', b.dataset.side === this.side));
    this.el.mapArt.classList.toggle('dim-eu', C.id === 'istanbul' && this.side === 'Anadolu');
    this.el.mapArt.classList.toggle('dim-asia', C.id === 'istanbul' && this.side === 'Avrupa');
    this.el.mapPins.innerHTML = C.districts.map((id) => {
      const d = DISTRICTS[id];
      const state = !here ? 'locked' : id === D.activeId ? 'active' : D.isUnlocked(id) ? 'open' : 'locked';
      const cls = ['mpin', state, id === this.selected ? 'sel' : '', this.side !== 'all' && this.side !== d.side ? 'dim' : ''].join(' ');
      const icon = state === 'locked' ? LOCK_SVG : d.icon;
      return `<button class="${cls}" data-id="${id}" style="left:${d.map.x * 100}%;top:${d.map.y * 100}%" aria-label="${d.name}">
        <span class="head">${icon}</span><span class="lbl">${d.name.split(/[ /]/)[0]}</span><span class="here">📍 Buradasın</span></button>`;
    }).join('');
    this.el.mapPins.querySelectorAll('.mpin').forEach((p) => p.addEventListener('click', (e) => {
      e.stopPropagation(); this.g.audio.pop(); this.selected = p.dataset.id; this.renderMap();
    }));
    this.renderCard(this.selected);
  }

  /** Seçili semt kartı: rozet, ad, yaka · bölge · durum, oynanış modu, araçlar, çarpan çipleri, altın aksiyon. */
  renderCard(id) {
    const g = this.g, D = g.districts, d = DISTRICTS[id];
    if (!d) { this.el.mapCard.innerHTML = ''; return; }
    const mod = D.modInfo(id);
    const active = id === D.activeId, open = D.isUnlocked(id), uc = D.unlockCost(id), can = g.economy.canAfford(uc);
    const elsewhere = d.city !== D.city().id;   // v1.1: başka şehrin semtine göz atılıyor
    const vw = Object.entries(d.vehicles.wash).sort((a, b) => b[1] - a[1]).map(([k]) => VEHICLE_ICON[k] || '🚗').join(' ');
    const hot = Object.entries(d.customers).filter(([k, v]) => k !== 'standard' && v >= 1.5).map(([k]) => `${CUSTOMER_ICON[k]} ${CUSTOMERS[k].name}`);
    if (d.rarity.rare >= 2) hot.push('💎 Nadir bol');
    const num = (v) => String(v).replace('.', ',');
    const sum = D.summary(id);
    const status = elsewhere ? `👀 Önizleme${uc ? ` · açılış ${fmtMoney(uc)}` : ' · ilk dükkan'}` : active ? '📍 Buradasın'
      : open ? (sum ? `${sum.bays} bay · ${sum.workers} işçi${sum.piles ? ` · 💰${fmtMoney(sum.piles)}` : ''}` : 'Açık')
      : `🔒 ${fmtMoney(uc)}`;
    const chips = [
      `<span class="hl">Ödül x${num(+(d.rewardMult * D.season()).toFixed(2))}</span>`, `<span>Fiyat x${num(+(d.costMult * D.season()).toFixed(2))}</span>`,
      `<span>🔧 ${d.zones.scrap.open ? 'Hurda açık' : `Hurda ${fmtMoney(d.zones.scrap.unlockCost)}`}</span>`,
      ...hot.map((h) => `<span>${h}</span>`),
    ].join('');
    const sold = elsewhere && g.franchise.sold.some((x) => x.city === d.city);
    const btn = elsewhere ? { cls: 'locked small', label: sold ? '🏢 Devredildi' : '🔒 Franchise ile açılır', dis: false }
      : active ? { cls: '', label: '📍 Buradasın', dis: true }
      : open ? { cls: '', label: '🚗 Git', dis: false }
      : { cls: can ? '' : 'locked', label: `🔓 Kilidi Aç ${fmtMoney(uc)}`, dis: false };
    this.el.mapCard.innerHTML = `
      <div class="dc-head"><span class="dc-badge">${d.icon}</span>
        <div><b>${d.name}</b><small>${d.city === 'istanbul' ? `${d.side} Yakası` : CITIES[d.city].name} • ${d.region} • ${status}</small></div></div>
      <div class="dc-mod"><b>${mod.icon} ${mod.name}</b>${mod.lines.map((l) => `<span>${l}</span>`).join('')}</div>
      <div class="dc-row">Araçlar: <span>${vw}</span></div>
      <div class="chips">${chips}</div>
      <button class="btn go ${btn.cls}" id="dcGo" ${btn.dis ? 'disabled' : ''}>${btn.label}</button>`;
    this.el.mapCard.querySelector('#dcGo').addEventListener('click', (e) => {
      e.stopPropagation(); g.audio.init();
      if (elsewhere) { g.audio.pop(); this.hideAll(); g.phone.open('menu', 'holding'); return; }   // v1.1 → Holding
      if (active) return;
      if (!open) {
        if (D.unlock(id)) { g.audio.chime(); g.haptics.success(); this.renderMap(); }
        else { g.audio.deny(); g.ui.toast(`${fmtMoney(uc - g.economy.cash)} eksik`); }
        return;
      }
      g.travel(id);
    });
  }

  // ── Dükkan / Marka düzenleyici (aktif semt) ─────────────
  // Önizleme, oyundaki cepheyle AYNI çizim fonksiyonunu kullanır (ShopPainter.drawBrandFacade) → ne görürsen sahnede o.
  // Seçenek değişince: DistrictManager.setShop → kayıt + ShopPainter önbelleği yenilenir (anahtar = tüm düzen JSON'u).
  openShop() {
    const g = this.g, sh = g.districts.shop();
    this.hideAll();
    this.el.brandScreen.classList.remove('hidden');
    this.el.brandName.value = sh.name;
    this.el.brandName.placeholder = g.districts.brand || 'Dükkanının adı';
    this.updateCount();
    this.renderBrandOpts();
    requestAnimationFrame(() => this.drawPreview());
  }

  updateCount() {
    this.el.brandCount.textContent = `${Array.from(this.el.brandName.value).length}/${BRAND_NAME_MAX}`;
  }

  commitName() {
    const D = this.g.districts;
    if (this.el.brandScreen.classList.contains('hidden')) return;
    D.setName(this.el.brandName.value);
    this.el.brandName.value = D.shop().name;       // temizlenmiş hâli göster
    this.updateCount();
    this.drawPreview();
  }

  renderBrandOpts() {
    const g = this.g, sh = g.districts.shop();
    const keys = (f) => Object.keys(SHOP_OPTIONS[f]).filter((k) => k !== 'label');
    const group = (f, kind) => `<section class="bsec"><label>${SHOP_OPTIONS[f].label}</label><div class="opts ${kind}">${keys(f).map((k) => {
      const o = SHOP_OPTIONS[f][k], lk = g.store.locked(f, k), on = (sh[f] === k ? ' on' : '') + (lk ? ' locked' : '');
      if (kind === 'sw') return `<button class="btn o sw${on}" data-f="${f}" data-v="${k}" style="--c:${o.hex}" aria-label="${o.name}">${lk ? '<i class="lk">🔒</i>' : ''}</button>`;
      if (kind === 'ico') return `<button class="btn o ico${on}" data-f="${f}" data-v="${k}" aria-label="${o.name}">${o.icon}<small>${o.name}</small></button>`;
      if (kind === 'pat') return `<button class="btn o pat${on}" data-f="${f}" data-v="${k}"><canvas width="56" height="24"></canvas><small>${lk ? '🔒 ' : ''}${o.name}</small></button>`;
      return `<button class="btn o chip${on}" data-f="${f}" data-v="${k}">${lk ? '🔒 ' : ''}${o.name}</button>`;
    }).join('')}</div></section>`;
    this.el.brandOpts.innerHTML = group('sign', 'chip') + group('emblem', 'ico') + group('primary', 'sw') + group('accent', 'sw')
      + group('pattern', 'pat') + group('awning', 'chip') + group('wall', 'chip') + group('floor', 'chip') + group('light', 'chip');
    // Desen küçük önizlemeleri (aynı ShopTextures.pattern)
    const P = SHOP_OPTIONS.primary[sh.primary].hex, A = SHOP_OPTIONS.accent[sh.accent].hex;
    this.el.brandOpts.querySelectorAll('.pat canvas').forEach((cv) => {
      ShopTextures.pattern(cv.getContext('2d'), cv.parentElement.dataset.v, 0, 0, 56, 24, P, A);
    });
    this.el.brandOpts.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation(); g.audio.pop();
      if (g.store.locked(b.dataset.f, b.dataset.v)) { g.ui.toast('🔒 Bu seçenek bir kozmetik temayla açılır — Mağaza'); g.openPhone('menu', 'store'); return; }
      if (g.districts.setShop(b.dataset.f, b.dataset.v)) { this.renderBrandOpts(); this.drawPreview(); }
    }));
  }

  /** Önizleme: cephe (desenli alın + tabela + tente) ve altında iç mekân marka bandı. nameOverride: yazarken anlık. */
  drawPreview(nameOverride, canvas = this.el.brandPreview) {
    const cv = canvas, g = this.g, sp = g.renderer.shop;
    const w = cv.clientWidth || 360, h = cv.clientHeight || 120, dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const look = sp.look();
    if (nameOverride !== undefined) look.name = g.districts.constructor.cleanName(nameOverride) || g.districts.brand || '';
    // arka: duvar + garaj kapıları silueti
    ShopTextures.wall(c, look.s.wall, g.districts.active.palette, 0, 0, w, h, false);
    const fh = Math.round(h * 0.42);
    c.fillStyle = 'rgba(0,0,0,.45)';
    for (let k = 0; k < 3; k++) c.fillRect(12 + k * (w - 24) / 3 + 4, fh + 12, (w - 24) / 3 - 8, h - fh - 12);
    sp.drawBrandFacade(c, 10, w - 20, fh, w, false, look);
    ShopTextures.pattern(c, look.s.pattern, 0, h - 10, w, 10, look.primary, look.accent);
  }

  // ── Ayarlar ──────────────────────────────────────────────
  openSettings() {
    this.hideAll();
    this.el.setScreen.classList.remove('hidden');
    this.renderSettings();
  }

  renderSettings() {
    const g = this.g, S = g.settings;
    const rows = [
      { key: 'sound', label: '🔊 Ses' },
      { key: 'haptics', label: '📳 Titreşim' },
      { key: 'notifications', label: '🔔 Bildirimler' },
    ];
    this.el.setList.innerHTML = rows.map((r) =>
      `<button class="btn setrow" data-k="${r.key}">${r.label}<span class="tog ${(r.key === 'notifications' ? S.notifications && g.notify.granted : S[r.key]) ? 'on' : ''}"></span></button>`).join('')
      + `<button class="btn setrow" id="setRestore">🛍️ Satın alımları geri yükle</button>
         <button class="btn setrow" id="setPrivacy">🛡️ Gizlilik ve reklam tercihleri</button>
         <button class="btn setrow" id="setPolicy">📄 Gizlilik politikası</button>
         <button class="btn setrow" id="setSupport">✉️ Destek</button>
         <button class="btn setrow danger" id="setReset">🗑️ Kaydı sıfırla</button>
         <p class="ver">Sürüm 1.0.1 · ${g.mode === 'story' ? 'Hikâye modu' : 'Serbest oyun'}</p>`;
    this.el.setList.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => {
      S[b.dataset.k] = b.dataset.k === 'notifications' && !g.notify.granted ? true : !S[b.dataset.k]; g.applySettings(); g.save();
      if (b.dataset.k === 'notifications' && S.notifications && !g.notify.granted) { g.notify.asked = true; g.notify.enable().then(() => this.renderSettings()); }
      this.renderSettings();
    }));
    const q = (id) => this.el.setList.querySelector(id);
    q('#setRestore').addEventListener('click', () => g.monetization.restore().then((r) => g.ui.toast(r.granted ? `✓ ${r.granted} satın alım geri yüklendi` : r.found ? 'Satın alımların zaten yüklü' : 'Geri yüklenecek satın alım bulunamadı')));
    q('#setPrivacy').addEventListener('click', async () => { const ok = await g.monetization.ads.privacyOptions?.(); if (!ok) g.ui.toast('Gizlilik tercihleri telefon sürümünde açılır'); });
    q('#setPolicy').addEventListener('click', () => openUrl(NATIVE.privacyUrl));
    q('#setSupport').addEventListener('click', () => openUrl(NATIVE.supportUrl));
    this.el.setList.querySelector('#setReset').addEventListener('click', () => {
      g.ui.showModal('<div class="big">🗑️</div><p>Tüm semtler, nakit ve vitrin silinsin mi?</p><p class="sub">Satın alımlar mağazadan geri yüklenebilir.</p>', [
        { label: 'Vazgeç' },
        { label: 'Sil', cls: 'danger', fn: () => g.resetAll() },
      ]);
    });
  }
}
