import { REGULARS } from '../config/regulars.js';
import { PROJECTS, PARTS, PROJECT_RULES } from '../config/projects.js';
import { LIFE_CATS, LIFE_LEVELS } from '../config/life.js';
import { MASTERY_PATHS, MASTERY_RULES } from '../config/mastery.js';
import { DISTRICT_EVENTS, PHASE_MODS } from '../config/ambient.js';
import { DISTRICTS } from '../config/districts.js';
import { fmtMoney } from '../utils/math.js';
import { carSvg } from './UIController.js';
import { MONETIZATION } from '../config/monetization.js';
import { THEMES, CASH_PACKS } from '../config/store.js';
import { KEYS, KEY_PACKS } from '../config/keys.js';
import { CONDITIONS, DEAL_RULES } from '../config/projects.js';
import { YARD } from '../config/yard.js';
import { CITIES, CITY_ORDER } from '../config/districts.js';
import { Vehicle } from '../entities/Vehicle.js';
import { CELEBRITIES } from '../config/days.js';
import { FRANCHISE } from '../managers/FranchiseManager.js';
import { PASS_RULES, PASS_XP } from '../config/pass.js';

// Telefon (v0.7) — Refmania / YOL'daki gibi: dükkan sahibinin kendi hayatı + oyunun yan sistemleri, her biri bir uygulama.
//   Ana ekran: durum çubuğu (oyun saati, hava) · profil kartı (yaşam seviyesi, prestij, bakiye, tatil etkisi) · uygulama ızgarası
//   Uygulamalar: Köpükgram · Mesajlar · Müdavimler · Hurda Pazarı · Garaj · Ustalık · Hava · Emlak · Galeri · Butik · Tatil
// Telefon açıkken oyun durur (FSM 'menu' rotası, Köpükgram ile aynı yol). Kapatınca geldiği yere döner (oyun / ana menü).
const APPS = [
  { id: 'pass',      name: 'Usta Kartı', icon: 'i-ticket', bg: 'linear-gradient(135deg,#74c0fc,#1c4f7c)' },
  { id: 'store',     name: 'Mağaza',    icon: 'i-bag',    bg: 'linear-gradient(135deg,#e3c785,#a8792f)' },
  { id: 'kopukgram', name: 'Köpükgram', icon: 'i-camera', bg: 'linear-gradient(135deg,#f58529,#dd2a7b 55%,#8134af)' },
  { id: 'messages',  name: 'Mesajlar',  icon: 'i-msg',    bg: 'linear-gradient(135deg,#40c057,#2b8a3e)' },
  { id: 'regulars',  name: 'Müdavimler', icon: 'i-people', bg: 'linear-gradient(135deg,#f59f00,#d9480f)' },
  { id: 'market',    name: 'Hurda Pazarı', icon: 'i-hammer', bg: 'linear-gradient(135deg,#868e96,#343a40)' },
  { id: 'yard',      name: 'Hurda Sahası', icon: 'i-tarp', bg: 'linear-gradient(135deg,#a0784a,#4a3520)' },
  { id: 'holding',   name: 'Holding',   icon: 'i-building', bg: 'linear-gradient(135deg,#364fc7,#1c2a6b)' },
  { id: 'garage',    name: 'Garaj',     icon: 'i-box',    bg: 'linear-gradient(135deg,#a9773a,#5c3d14)' },
  { id: 'mastery',   name: 'Ustalık',   icon: 'i-star',   bg: 'linear-gradient(135deg,#e3c785,#a8792f)' },
  { id: 'weather',   name: 'Hava',      icon: 'i-cloud',  bg: 'linear-gradient(135deg,#4dabf7,#1864ab)' },
  { id: 'home',      name: 'Emlak',     icon: 'i-home',   bg: 'linear-gradient(135deg,#20c997,#087f5b)', cat: 'home' },
  { id: 'car',       name: 'Galeri',    icon: 'i-car',    bg: 'linear-gradient(135deg,#e03131,#7a1414)', cat: 'car' },
  { id: 'butik',     name: 'Butik',     icon: 'i-shirt',  bg: 'linear-gradient(135deg,#7048e8,#3b1f9e)', cats: ['outfit', 'watch'] },
  { id: 'trip',      name: 'Tatil',     icon: 'i-plane',  bg: 'linear-gradient(135deg,#15aabf,#0b7285)', cat: 'trip' },
];
const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const ico = (id) => `<svg><use href="#${id}"/></svg>`;

export class PhoneController {
  constructor(game) {
    this.g = game;
    this.from = 'hud';
    this.app = null;
    this.marketTab = 'list';
    this.storeTab = 'packs';
    this.passTab = 'rewards';
    const root = document.createElement('div');
    root.id = 'phone'; root.className = 'screen hidden';
    root.innerHTML = `<div class="ph-frame"><div class="ph-notch"></div>
      <div class="ph-status"><b id="phClock">08:00</b><span id="phWx"></span><span class="ph-sig">▮▮▮ 5G</span></div>
      <div class="ph-topbar"><button class="ph-tb" id="phBack" aria-label="Geri"><svg><use href="#i-back"/></svg><span>Geri</span></button>
        <b id="phTitle">Telefon</b>
        <button class="ph-tb close" id="phClose" aria-label="Telefonu kapat"><span>Kapat</span><svg><use href="#i-close"/></svg></button></div>
      <div class="ph-body" id="phBody"></div>
      <button class="ph-homebar" id="phHome" aria-label="Kapat"></button></div>`;
    document.getElementById('ui').appendChild(root);
    this.el = { root, body: root.querySelector('#phBody'), clock: root.querySelector('#phClock'), wx: root.querySelector('#phWx') };
    // Her zaman görünen üst çubuk: Geri (uygulamadan ana ekrana; ana ekranda telefonu kapatır) + Kapat
    const back = () => (this.app ? this.go(null) : this.close());
    root.querySelector('#phHome').addEventListener('click', (e) => { e.stopPropagation(); game.audio.pop(); back(); });
    root.querySelector('#phBack').addEventListener('click', (e) => { e.stopPropagation(); game.audio.pop(); back(); });
    root.querySelector('#phClose').addEventListener('click', (e) => { e.stopPropagation(); game.audio.pop(); this.close(); });
    // Telefonun dışına (karartılmış alana) dokunmak da kapatır
    root.addEventListener('click', (e) => { if (e.target === root) { game.audio.pop(); this.close(); } });
    // Donanım / klavye geri tuşu
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !root.classList.contains('hidden')) back(); });
    // Tek dinleyici: data-act düğmeleri
    this.el.body.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
      e.stopPropagation(); game.audio.init(); game.audio.pop();
      this.act(b.dataset.act, b.dataset.v);
    });
  }

  badgeCount() {
    const g = this.g;
    return Math.max(g.inbox.unread, g.inbox.pendingActions) + (this.anyUnlockable() ? 1 : 0);
  }
  anyUnlockable() { return Object.values(MASTERY_PATHS).some((p) => p.nodes.some((n) => this.g.mastery.canUnlock(n.id))); }

  open(from = 'hud', app = null) {
    this.from = from === 'phone' ? this.from : from;
    this.el.root.classList.remove('hidden');
    this.go(app);
  }
  hide() { this.el.root.classList.add('hidden'); }
  close() {
    this.hide();
    if (this.from === 'menu') this.g.menu.show(); else { this.g.play(); this.g.monetization.requestInterstitial('phone_close'); }
  }

  go(app) {
    this.app = app;
    if (app === 'kopukgram') { this.hide(); this.g.socialUI.open('phone'); return; }
    if (app === 'messages') this.g.inbox.markAll();
    this.render();
    this.el.body.scrollTop = 0;
  }

  // ── Eylemler ──
  act(a, v) {
    const g = this.g;
    const fail = () => { g.audio.deny(); g.ui.toast('Bakiye yetersiz'); };
    switch (a) {
      case 'app': return this.go(v);
      case 'back': return this.go(null);
      case 'close': return this.close();
      case 'life': if (!g.life.buy(v)) fail(); break;
      case 'equip': g.life.equip(v); break;
      case 'mastery': if (!g.mastery.unlock(v)) g.audio.deny(); break;
      case 'tab': this.marketTab = v; break;
      case 'buyProject': if (!g.projects.buy(v)) (g.projects.full ? g.ui.toast('En fazla 3 proje') : fail()); else this.marketTab = 'mine'; break;
      case 'startProject': if (g.projects.start(Number(v))) { this.close(); return; } g.audio.deny(); break;
      case 'apptYes': if (!g.appts.accept(Number(v))) g.ui.toast('Bu talep artık geçerli değil'); break;
      case 'apptNo': g.appts.decline(Number(v)); break;
      case 'callRegular': if (!g.appts.callRegular(v)) { g.audio.deny(); g.ui.toast('Şu an çağrılamaz'); } else { this.close(); return; } break;
      case 'buyPart': if (!g.projects.buyPart(v)) fail(); break;
      // v1.0 Mağaza
      case 'stab': this.storeTab = v; break;
      case 'iap': g.monetization.purchase(v).then((ok) => { if (ok) { g.audio.chime(); g.ui.toast('Satın alındı, teşekkürler!'); } this.render(); }); return;
      case 'theme': if (!g.store.buyTheme(v)) fail(); else g.ui.toast(`${THEMES[v].icon} ${THEMES[v].name} açıldı ve uygulandı`); break;
      case 'applyTheme': g.store.apply(v); g.ui.toast(`${THEMES[v].icon} ${THEMES[v].name} uygulandı`); break;
      // v1.1
      case 'listing': g.deal.openListing(Number(v)); return;
      case 'relist': if (!g.projects.relist()) { g.audio.deny(); g.ui.toast('🔑 Anahtarın yetmiyor'); } break;
      case 'sell': { const o = g.projects.owned.find((x) => x.uid === Number(v)); if (o) g.ui.showProjectDecision(o); return; }
      case 'keyPart': if (!g.keys.spend(KEYS.cost.part)) { g.audio.deny(); g.ui.toast('🔑 Anahtarın yetmiyor'); } else { g.projects.addPart(v, 'Anahtarla'); g.audio.chime(); g.save(); } break;
      case 'yardStart': g.yard.start(v).then((ok) => { if (!ok) { g.audio.deny(); g.ui.toast(v === 'key' ? '🔑 Anahtarın yetmiyor' : 'Şu an olmaz'); } this.render(); }); return;
      case 'tarp': { const t = g.yard.pick(Number(v)); if (t) { g.audio.chime(); g.haptics?.success?.(); g.ui.toast(t); } break; }
      case 'yardDone': g.yard.close(); break;
      case 'restore': g.monetization.restore().then((r) => { g.ui.toast(r.granted ? `✓ ${r.granted} satın alım geri yüklendi` : r.found ? 'Satın alımların zaten yüklü' : 'Geri yüklenecek satın alım bulunamadı'); this.render(); }); return;
      case 'freeKey': g.keys.freeKey().then(() => this.render()); return;
      case 'callVip': case 'callCeleb': {
        const celeb = a === 'callCeleb', cost = celeb ? KEYS.cost.celebrity : KEYS.cost.vip;
        if (!g.days.isOpen || !g.stations.zoneUnlocked('wash')) { g.audio.deny(); g.ui.toast('Dükkan kapalıyken çağrılamaz'); break; }
        if (!g.keys.spend(cost)) { g.audio.deny(); g.ui.toast('🔑 Anahtarın yetmiyor'); break; }
        const who = CELEBRITIES[Math.floor(Math.random() * CELEBRITIES.length)];
        const cls = celeb ? (Math.random() < 0.5 ? 'lux' : 'supercar') : ['suv', 'lux', 'luxsuv'][Math.floor(Math.random() * 3)];
        g.spawner.enqueue(new Vehicle(g, cls, 'vip', 'standard', celeb ? { celebrity: who } : {}), true);
        if (celeb) g.bus.emit('celebrity:arrived', { who });
        g.ui.toast(celeb ? `🌟 ${who.name || 'Ünlü müşteri'} yola çıktı!` : '👑 VIP müşteri kapıda');
        this.close(); return;
      }
      case 'franchise': return this.confirmFranchise();
      // v1.2 Usta Kartı
      case 'ptab': this.passTab = v; break;
      case 'pclaim': { const [tr, t] = v.split(':'); const r = g.pass.claim(tr, Number(t)); if (r) { g.audio.chime(); g.ui.toast(`🎫 ${r}`); } break; }
      case 'pclaimAll': { const r = g.pass.claimAll(); if (r.length) { g.audio.chime(); g.ui.toast(`🎫 ${r.length} ödül toplandı`); } break; }
      case 'pbuy': g.pass.buyPremium().then((ok) => { if (ok) { g.audio.chime(); g.ui.toast('🎫 Usta Kartı aktif! Usta yolu açıldı'); } this.render(); }); return;
      case 'pskip': if (!g.pass.skipTier()) { g.audio.deny(); g.ui.toast('🔑 Anahtarın yetmiyor'); } break;
      case 'gift': g.store.claimGift().then((ok) => { if (ok) { g.audio.chime(); g.ui.toast(`🎁 Günlük hediye: +₺${g.store.giftAmount()}`); } this.render(); }); return;
    }
    this.render();
  }

  // ── Çizim ──
  render() {
    const g = this.g, A = g.ambient;
    this.el.clock.textContent = A.clock;
    this.el.wx.textContent = `${A.raining ? '🌧️' : A.weather.id === 'cloudy' ? '☁️' : A.phase.icon} ${A.weather.name}`;
    this.el.root.classList.toggle('night', A.darkness > 0.5);
    this.el.body.innerHTML = this.app ? this.appView(this.app) : this.homeView();
    const a = APPS.find((x) => x.id === this.app);
    this.el.root.querySelector('#phTitle').textContent = a ? '' : 'Telefon';   // uygulama adı zaten başlıkta
    this.el.root.querySelector('#phBack span').textContent = this.app ? 'Ana ekran' : 'Oyuna dön';
  }

  header(title, sub = '') {
    return `<header class="ph-head"><div><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</div><span class="ph-wallet"><span class="ph-keys">🔑 ${this.g.keys.count}</span><span class="ph-cash">${fmtMoney(this.g.economy.cash)}</span></span></header>`;
  }

  homeView() {
    const g = this.g, L = g.life, lv = L.level, P = L.prestige;
    const pct = lv.next ? Math.min(100, ((P - lv.min) / (lv.next.min - lv.min)) * 100) : 100;
    const brand = g.districts.brandName() || 'Dükkanın';
    const ident = g.mastery.identity();
    const buff = L.buff ? `<div class="ph-buff">${g.life.item(L.buff.id).icon} Tatil etkisi: gelir +%${Math.round(L.buff.income * 100)} · ${Math.ceil(L.buff.left)} sn</div>` : '';
    const badge = (id) => {
      const n = id === 'messages' ? g.inbox.unread : id === 'mastery' ? (this.anyUnlockable() ? g.mastery.points : 0)
        : id === 'market' ? g.projects.owned.filter((o) => !g.projects.blocker(o) || o.state === 'done').length
        : id === 'pass' ? g.pass.claimableCount()
        : id === 'yard' ? (g.yard.freeReady() || g.yard.active ? 1 : 0) : id === 'holding' ? (g.franchise.canFranchise() ? 1 : 0) : 0;
      return n ? `<i class="ph-dot">${n}</i>` : '';
    };
    return `<div class="ph-home">
      <section class="ph-profile">
        <div class="ph-ava">${esc(Array.from(brand)[0] || 'U').toLocaleUpperCase('tr')}</div>
        <div class="ph-pt"><small>${esc(brand)} sahibi</small><b>${lv.name}</b>
          <div class="ph-bar"><i style="width:${pct}%"></i></div>
          <span>Prestij ${P}${lv.next ? ` / ${lv.next.min}` : ''}${ident ? ` · ${ident.icon} ${ident.name}` : ''}</span></div>
        <div class="ph-money"><small>Bakiye</small><b>${fmtMoney(g.economy.cash)}</b></div>
      </section>
      ${buff}
      <section class="ph-life">
        ${['home', 'car', 'outfit', 'watch'].map((c) => { const it = L.item(L.equipped[c]); return `<div><span>${it.icon}</span><small>${LIFE_CATS[c].title}</small><b>${esc(it.name)}</b></div>`; }).join('')}
      </section>
      <section class="ph-grid">${APPS.map((a) => `<button class="ph-app" data-act="app" data-v="${a.id}"><span class="ph-ic" style="background:${a.bg}">${ico(a.icon)}${badge(a.id)}</span><small>${a.name}</small></button>`).join('')}</section>
    </div>`;
  }

  appView(id) {
    switch (id) {
      case 'messages': return this.messagesView();
      case 'regulars': return this.regularsView();
      case 'market': return this.marketView();
      case 'garage': return this.garageView();
      case 'mastery': return this.masteryView();
      case 'weather': return this.weatherView();
      case 'store': return this.storeView();
      case 'yard': return this.yardView();
      case 'pass': return this.passView();
      case 'holding': return this.holdingView();
      case 'butik': return this.lifeView('butik', ['outfit', 'watch']);
      default: { const a = APPS.find((x) => x.id === id); return a?.cat ? this.lifeView(id, [a.cat]) : this.homeView(); }
    }
  }

  messagesView() {
    const list = this.g.inbox.list;
    return `${this.header('Mesajlar', `${list.length} konuşma`)}<div class="ph-list">${list.length ? list.map((m) => `
      <div class="ph-msg ${m.tag}"><span class="ph-mava">${esc(m.avatar)}</span><div class="ph-grow"><b>${esc(m.from)}</b><p>${esc(m.text)}</p>
        ${m.act && !m.act.done ? `<div class="ph-reply"><button class="ph-buy" data-act="apptYes" data-v="${m.act.id}">Gel, bekliyorum</button><button class="ph-buy ghost" data-act="apptNo" data-v="${m.act.id}">Bugün olmaz</button></div>` : ''}
        ${m.act?.done ? `<p class="ph-myreply">${m.reply ? `Sen: ${esc(m.reply)}` : 'Cevapsız kaldı'}</p>` : ''}</div></div>`).join('')
      : '<p class="ph-empty">Henüz mesaj yok. Müdavimler ve semt olayları buraya yazar.</p>'}</div>`;
  }

  regularsView() {
    const g = this.g, R = g.regulars;
    const call = `<article class="ph-card hd-call"><div class="ph-row"><span class="ph-mava big">📇</span><div class="ph-grow"><b>Rehberden çağır</b><small>Kuyruğun başına girer, cömert öder</small></div></div>
      <div class="ph-reply"><button class="ph-buy" data-act="callVip">👑 VIP · 🔑 ${KEYS.cost.vip}</button><button class="ph-buy ghost" data-act="callCeleb">🌟 Ünlü · 🔑 ${KEYS.cost.celebrity}</button></div></article>`;
    return `${this.header('Müdavimler', 'Tanıdık yüzler · kademeli siparişler')}<div class="ph-list">${call}${R.all().map(({ d, s }) => {
      const here = d.districts.includes(g.districts.activeId);
      const dots = d.steps.map((_, i) => `<i class="${i < s.step ? 'on' : i === s.step && !s.done ? 'cur' : ''}"></i>`).join('');
      return `<article class="ph-card reg ${s.done ? 'done' : ''}">
        <div class="ph-row"><span class="ph-mava big">${d.avatar}</span><div class="ph-grow"><b>${esc(d.name)}</b><small>${esc(d.title)}</small></div>
          <span class="ph-steps">${dots}</span></div>
        <p>${esc(d.bio)}</p>
        <div class="ph-tags">${d.districts.map((x) => `<span class="${x === g.districts.activeId ? 'on' : ''}">${DISTRICTS[x].name.split(' / ')[0]}</span>`).join('')}</div>
        ${!s.done && here && !g.regulars.present(d.id) ? `<button class="ph-buy ghost" data-act="callRegular" data-v="${d.id}">📱 Ara: "Gel, seni bekliyoruz"</button>` : ''}
        <div class="ph-foot">${s.done ? `🏅 ${esc(d.reward.badge)} · ${PARTS[d.reward.part].icon} ${esc(PARTS[d.reward.part].name)} verdi`
          : `Seri ${s.step}/${d.steps.length} · Ödül: 🏅 ${esc(d.reward.badge)} + ${PARTS[d.reward.part].icon} ${esc(PARTS[d.reward.part].name)}${here ? '' : ' · <em>bu semtte gelmez</em>'}`}</div>
      </article>`;
    }).join('')}</div>`;
  }

  marketView() {
    const g = this.g, P = g.projects, t = this.marketTab;
    P.refreshListings();
    const tabs = `<nav class="ph-tabs">${[['list', 'İlanlar'], ['mine', `Projelerim ${P.owned.length}/${PROJECT_RULES.maxOwned}`], ['parts', 'Parça tezgâhı']]
      .map(([k, n]) => `<button data-act="tab" data-v="${k}" class="${t === k ? 'on' : ''}">${n}</button>`).join('')}</nav>`;
    let body = '';
    if (t === 'list') {
      body = `<p class="ph-note">Her gün 3 yeni ilan. Gizli kusurları <b>ekspertizle</b> gör, <b>pazarlıkla</b> fiyatı kır. Satıcının sabrı 3 teklif.</p>` +
        (P.listings.length ? P.listings.map((l) => {
          const d = PROJECTS[l.id], need = d.needs ? PARTS[d.needs] : null, C = CONDITIONS[l.cond];
          const cond = l.inspected >= 1 ? `<span class="dl-tag ${l.cond}">${C.icon} ${C.name}</span>` : '<span class="dl-tag unk">? Ekspertizsiz</span>';
          return `<article class="ph-card proj ${l.walked ? 'gone' : ''}"><div class="ph-car">${carSvg(d.color)}</div>
            <div class="ph-row"><div class="ph-grow"><b>${esc(d.name)}</b><small>${d.rarity === 'rare' ? 'NADİR' : 'KLASİK'} · istek ${fmtMoney(l.counter ?? l.ask)}</small></div>${cond}</div>
            <p>${esc(d.story)}</p>
            ${need ? `<div class="ph-need ${P.partCount(need.id) ? 'ok' : ''}">${need.icon} Gerekli parça: ${esc(need.name)} ${P.partCount(need.id) ? '✓' : ''}</div>` : ''}
            <button class="ph-buy" data-act="listing" data-v="${l.lid}" ${l.walked ? 'disabled' : ''}>${l.walked ? 'Satıcı küstü' : l.counter ? 'Pazarlığa dön' : 'İncele & pazarlık'}</button>
          </article>`;
        }).join('') : '<p class="ph-empty">Bugünün ilanları bitti. Yarın yenileri gelir.</p>') +
        `<button class="ph-buy ghost" data-act="relist">🔑 ${KEYS.cost.relist} · İlanları şimdi yenile</button>`;
    } else if (t === 'mine') {
      body = P.owned.length ? P.owned.map((o) => {
        const d = PROJECTS[o.id], block = P.blocker(o), C = CONDITIONS[o.cond] || CONDITIONS.orta;
        const btn = o.state === 'done' ? `<button class="ph-buy" data-act="sell" data-v="${o.uid}">Sat / vitrine koy</button>`
          : `<button class="ph-buy" data-act="startProject" data-v="${o.uid}" ${block ? 'disabled' : ''}>${block || 'Atölyeye al'}</button>`;
        return `<article class="ph-card proj"><div class="ph-car">${carSvg(d.color)}</div>
          <div class="ph-row"><div class="ph-grow"><b>${esc(d.name)}</b><small>Satış değeri ≈ ${fmtMoney(P.value(o))}${o.paid ? ` · aldığın ${fmtMoney(o.paid)}` : ' · bedava buldun'}</small></div><span class="dl-tag ${o.cond}">${C.icon} ${C.name}</span></div>
          <p>Adımlar: taşlama → parça → boya → cila · ${d.repairs.length + (o.extra?.length || 0)} onarım${o.extra?.length ? ` (${o.extra.length} gizli arıza)` : ''} · ${d.mods.length} modifiye</p>
          ${btn}</article>`;
      }).join('') : '<p class="ph-empty">Henüz projen yok. "İlanlar"dan bir kasa al ya da Hurda Sahası\'nı karıştır.</p>';
    } else {
      const parts = P.marketParts();
      body = `<p class="ph-note">Her semtin tezgâhında farklı özel parça bulunur. Bulamadığın parçayı 🔑 ${KEYS.cost.part} ile bağlantıdan getirtebilirsin.</p>` + (parts.length ? parts.map((p) => `
        <article class="ph-card"><div class="ph-row"><span class="ph-mava big">${p.icon}</span><div class="ph-grow"><b>${esc(p.name)}</b><small>${esc(p.desc)} · elinde ${P.partCount(p.id)}</small></div></div>
        <button class="ph-buy ${g.economy.canAfford(P.partPrice(p)) ? '' : 'dim'}" data-act="buyPart" data-v="${p.id}">Al · ${fmtMoney(P.partPrice(p))}</button></article>`).join('')
        : '<p class="ph-empty">Bu semtin tezgâhı boş.</p>') +
        `<h4 class="ph-h4">🔑 Bağlantıdan getirt</h4><div class="ph-grid2">${Object.values(PARTS).filter((p) => !parts.includes(p)).map((p) => `
          <button class="ph-part key" data-act="keyPart" data-v="${p.id}"><span>${p.icon}</span><b>${esc(p.name)}</b><small>elinde ${P.partCount(p.id)} · 🔑 ${KEYS.cost.part}</small></button>`).join('')}</div>`;
    }
    return `${this.header('Hurda Pazarı', 'İlan · Ekspertiz · Pazarlık')}${tabs}<div class="ph-list">${body}</div>`;
  }

  // ── v1.2 Usta Kartı: sezon başlığı · ödül yolu (Bedava | Usta) · kart görevleri ──
  passView() {
    const g = this.g, P = g.pass, t = this.passTab;
    P.rollSeason(); P.rollMissions();
    const SEASON = P.cfg, PASS_TIERS = P.tiers, tier = P.tier, can = P.claimableCount();
    const head = `<section class="ps-head"><div class="ps-season"><span>${SEASON.icon}</span><div><small>SEZON ${SEASON.no} · ${P.daysLeft()} GÜN KALDI</small><b>${SEASON.name}</b></div></div>
      <div class="ps-tier"><b>${tier}</b><small>/ ${PASS_RULES.tiers}</small></div>
      <div class="ps-bar"><i style="width:${Math.round(P.tierProgress * 100)}%"></i></div>
      <p>${tier >= PASS_RULES.tiers ? 'Sezonu tamamladın! 🏆' : `Sonraki seviye: ${Math.round(P.tierProgress * PASS_RULES.xpPerTier)}/${PASS_RULES.xpPerTier} KP`}</p>
      ${P.premium ? '<div class="ps-own">🎫 Usta Kartı aktif</div>' : `<button class="ph-buy ps-buy" data-act="pbuy">🎫 Usta Kartı al · ${g.monetization.priceOf('usta_kart', SEASON.price)}</button><small class="ps-note">Usta yolu: ${SEASON.name} teması, ${SEASON.title} proje aracı, bol 🔑 ve nakit · <b>yalnızca bu sezon (${P.daysLeft()} gün) geçerli</b></small>`}</section>`;
    const tabs = `<nav class="ph-tabs">${[['rewards', 'Ödüller'], ['missions', 'Kart görevleri']].map(([k, n]) => `<button data-act="ptab" data-v="${k}" class="${t === k ? 'on' : ''}">${n}</button>`).join('')}</nav>`;
    let body;
    if (t === 'rewards') {
      const cell = (tr, row) => {
        const r = row[tr], got = P.claimed[tr].includes(row.tier), ok = P.canClaim(tr, row.tier), locked = tr === 'prem' && !P.premium;
        return `<div class="ps-cell ${tr} ${got ? 'got' : ok ? 'ok' : ''} ${row.tier > tier ? 'far' : ''} ${locked ? 'lock' : ''} ${r.project || r.theme ? 'big' : ''}">
          <span>${P.label(r)}</span>${got ? '<i>✓</i>' : ok ? `<button data-act="pclaim" data-v="${tr}:${row.tier}">Al</button>` : locked ? '<i>🔒</i>' : ''}</div>`;
      };
      body = `${can ? `<button class="ph-buy" data-act="pclaimAll">${can} ödülü topla</button>` : ''}
        <div class="ps-cols"><span>Bedava</span><span></span><span>Usta 🎫</span></div>
        <div class="ps-track">${PASS_TIERS.map((row) => `<div class="ps-row ${row.tier <= tier ? 'reached' : ''} ${row.tier === tier + 1 ? 'nextup' : ''}">${cell('free', row)}<b class="ps-n">${row.tier}</b>${cell('prem', row)}</div>`).join('')}</div>
        ${tier < PASS_RULES.tiers ? `<button class="ph-buy ghost" data-act="pskip">🔑 ${PASS_RULES.skipKeys} · Bir seviye atla</button>` : ''}`;
    } else {
      const ms = (box, title, reset) => `<h4 class="ph-h4">${title} <small>${reset}</small></h4>` + box.list.map((m) => {
        const d = P.def(m.id), pct = Math.round((m.p / m.n) * 100);
        return `<article class="ph-card ps-m ${m.done ? 'done' : ''}"><div class="ph-row"><div class="ph-grow"><b>${d.desc(m.n)}</b>
          <div class="dy-bar"><i style="width:${pct}%"></i></div><small>${d.ev === 'earn' ? `${fmtMoney(m.p)} / ${fmtMoney(m.n)}` : `${m.p}/${m.n}`}</small></div><span class="ph-lv">${m.done ? '✓' : `+${d.xp}`}</span></div></article>`;
      }).join('');
      const hrs = Math.max(0, Math.ceil((new Date().setHours(24, 0, 0, 0) - Date.now()) / 36e5));
      body = ms(P.daily, 'Günlük', `· ${hrs} sa sonra yenilenir`) + ms(P.weekly, 'Haftalık', '· pazartesi yenilenir') +
        `<p class="ph-note">Kart Puanı ayrıca: araç teslimi +${PASS_XP.serve} (kusursuz +${PASS_XP.perfect}) · günlük hedef +${PASS_XP.goal} · sözleşme +${PASS_XP.contract} · proje +${PASS_XP.project} · pazarlık +${PASS_XP.deal} · hurda turu +${PASS_XP.yard} · hikâye bölümü +${PASS_XP.chapter}</p>`;
    }
    return `${this.header('Usta Kartı', `Sezon ${SEASON.no} · ${SEASON.name}`)}<div class="ph-list">${head}${tabs}${body}<p class="ph-note">Usta Kartı yalnızca bu sezon (${P.daysLeft()} gün) geçerlidir. Sezon bitince seviyeler ve alınmamış ödüller sıfırlanır; yeni sezonun kartı ayrıca alınır.</p></div>`;
  }

  // ── v1.1 Hurda Sahası: günlük tur, 9 branda, 3 seçim ──
  yardView() {
    const g = this.g, Y = g.yard, m = g.monetization, t = Y.tour;
    let body;
    if (t) {
      const done = t.picks <= 0;
      body = `<p class="ph-note">${done ? 'Tur bitti! Açmadıklarının altında ne vardı, bak.' : `Brandayı kaldırmak için dokun · <b>${t.picks}</b> hakkın kaldı`}</p>
        <div class="yd-grid">${t.slots.map((_, i) => { const L = Y.lootOf(i), open = t.open[i];
          return `<button class="yd-t ${open ? 'open' : ''} ${open && L.kind === 'barn' ? 'barn' : ''} ${open && done && !t.got.some((x) => x.includes(L.name)) ? 'miss' : ''}" data-act="tarp" data-v="${i}" ${open || done ? 'disabled' : ''}>
            ${open ? `<span>${L.icon}</span><small>${esc(L.name)}</small>` : '<i class="yd-cover"><svg><use href="#i-tarp"/></svg></i><small>?</small>'}</button>`; }).join('')}</div>
        ${t.got.length ? `<ul class="ph-ul yd-got">${t.got.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        ${done ? '<button class="ph-buy" data-act="yardDone">Sahadan çık</button>' : ''}`;
    } else {
      const free = Y.freeReady();
      body = `<section class="yd-hero"><span>🏚️</span><div><b>${free ? 'Bugünün turu hazır' : 'Bugünün turunu yaptın'}</b><small>9 brandalı kasa · 3 tanesini aç · nakit, parça, 🔑 ya da <em>ahır bulgusu</em> çıkabilir</small></div></section>
        ${free ? '<button class="ph-buy" data-act="yardStart" data-v="free">Bedava tur</button>' : ''}
        ${!free && m.canReward('yard_tour') ? `<button class="ph-buy ad" data-act="yardStart" data-v="ad">${m.rewardIcon()} Ekstra tur</button>` : ''}
        ${!free ? `<button class="ph-buy ghost" data-act="yardStart" data-v="key">🔑 ${KEYS.cost.yardTour} · Ekstra tur</button>` : ''}
        <h4 class="ph-h4">Sahada neler çıkar? <small>· her branda için olasılık</small></h4>
        <div class="yd-odds">${(() => { const tot = YARD.loot.reduce((a, x) => a + x.w, 0); return YARD.loot.map((L) => `<span><i>${L.icon}</i>${esc(L.name)}<b>%${((L.w / tot) * 100).toFixed(1).replace('.', ',')}</b></span>`).join(''); })()}</div>
        <p class="ph-note">Buldukların: ${Y.finds} · Ahır bulgusu: ${Y.barns}</p>`;
    }
    return `${this.header('Hurda Sahası', 'Her gün bir tur')}<div class="ph-list">${body}</div>`;
  }

  // ── v1.1 Holding: şehirler, Franchise Yıldızları, telif ──
  holdingView() {
    const g = this.g, F = g.franchise, C = F.def, req = F.requirements(), ready = F.canFranchise(), next = CITIES[F.nextCityId()];
    const cities = CITY_ORDER.map((id) => {
      const c = CITIES[id], sold = F.sold.filter((x) => x.city === id), cur = id === F.city;
      return `<div class="hd-city ${cur ? 'cur' : sold.length ? 'sold' : ''}"><span>${c.icon}</span><b>${c.name}</b><small>${cur ? 'Buradasın' : sold.length ? `Franchise · ${fmtMoney(sold.reduce((a, x) => a + x.royalty, 0))}/gün` : 'Kilitli'}</small></div>`;
    }).join('<i class="hd-arrow">›</i>');
    return `${this.header('Holding', `${C.icon} ${C.name}${F.season > 1 ? ` · ${F.season}. sezon` : ''}`)}<div class="ph-list">
      <section class="hd-stars"><div><small>FRANCHISE YILDIZI</small><b>⭐ ${F.stars}</b></div><div><small>KALICI KAZANÇ</small><b>+%${Math.round((F.incomeMult() - 1) * 100)}</b></div><div><small>GÜNLÜK TELİF</small><b>${fmtMoney(Math.round(F.royaltyPerDay()))}</b></div></section>
      <div class="hd-cities">${cities}</div>
      <article class="ph-card hd-req"><b>${C.name}'u franchise'a devret</b>
        <ul class="hd-list">${req.map((r) => `<li class="${r.ok ? 'ok' : ''}"><i>${r.ok ? '✓' : ''}</i><span>${r.label}</span><em>${r.cur}</em><div class="dy-bar"><i style="width:${Math.round(r.pct * 100)}%"></i></div></li>`).join('')}</ul>
        <p class="ph-note">Kazanacakların: <b>+${F.starsFor()} ⭐</b> (her biri tüm kazanca +%${Math.round(FRANCHISE.starBonus * 100)}) · günlük <b>${fmtMoney(F.royaltyFor())}</b> telif · 🔑 ${KEYS.earn.franchise} · sonraki durak: <b>${next.icon} ${next.name}</b>${F.nextCityId() === CITY_ORDER[0] ? ` (${F.season + 1}. sezon, ödüller ×${(1 + FRANCHISE.seasonStep * F.season).toFixed(1).replace('.', ',')})` : ''}</p>
        <button class="ph-buy ${ready ? '' : 'dim'}" data-act="franchise" ${ready ? '' : 'disabled'}>${ready ? `🏢 Devret ve ${next.name}'a taşın` : 'Şartlar henüz tamam değil'}</button></article>
      <p class="ph-note">Devirde ${C.name} semtleri, bay'leri, işçileri ve yükseltmeleri franchise'a geçer. Anahtarların, vitrin, projeler, parçalar, ustalık, yaşamın, Köpükgram ve temalar seninle gelir. Nakdinin %${Math.round(FRANCHISE.keepCash * 100)}'u devir payı olarak kalır.</p>
    </div>`;
  }

  confirmFranchise() {
    const g = this.g, F = g.franchise, next = CITIES[F.nextCityId()];
    if (!F.canFranchise()) { g.audio.deny(); return; }
    g.ui.showModal(`<div class="vt-head"><span class="vt-ico">🏢</span><div><small>FRANCHISE DEVRİ</small><b>${F.def.name} → ${next.name}</b></div></div>
      <div class="vt-choices"><div class="vt-ch on"><small>KAZANÇ</small><b>+${F.starsFor()} ⭐</b><span>kalıcı +%${Math.round(F.starsFor() * FRANCHISE.starBonus * 100)}</span></div>
        <div class="vt-ch on"><small>TELİF</small><b>${fmtMoney(F.royaltyFor())}</b><span>her gün</span></div></div>
      <p class="vt-note warn">${F.def.name}'daki tüm dükkanlar devredilir; ${next.name}'da tek dükkanla sıfırdan başlarsın. Bu işlem geri alınamaz.</p>`,
      [{ label: 'Vazgeç', fn: () => this.render() },
       { label: 'Devret', cls: 'primary', fn: () => {
         const r = F.execute(); if (!r) return;
         g.audio.chime(); g.haptics?.success?.();
         g.ui.showModal(`<div class="vt-head"><span class="vt-ico">${r.to.icon}</span><div><small>${r.season > 1 ? `${r.season}. SEZON · ` : ''}YENİ ŞEHİR</small><b>${r.to.name}'a hoş geldin!</b></div></div>
           <ul class="fr-list"><li><span>Franchise Yıldızı</span><b>+${r.gained} ⭐</b></li><li><span>${r.from.name} telifi</span><b>${fmtMoney(r.royalty)}/gün</b></li>
             <li><span>Devir payı + sermaye</span><b>${fmtMoney(r.keep + r.start)}</b></li><li><span>Altın Anahtar</span><b>+${KEYS.earn.franchise} 🔑</b></li></ul>
           <p class="vt-note">İlk dükkanın: ${g.districts.active.name}. Haritadan yeni semtleri aç.</p>`, [{ label: 'Dükkanı aç', cls: 'primary', fn: () => { this.hide(); g.play(); } }], 'vt');
       } }], 'vt');
  }

  garageView() {
    const g = this.g, P = g.projects, R = g.regulars;
    const parts = Object.values(PARTS);
    return `${this.header('Garaj', 'Özel parçalar & rozetler')}<div class="ph-list">
      <div class="ph-grid2">${parts.map((p) => { const n = P.partCount(p.id); return `<div class="ph-part ${n ? '' : 'none'}"><span>${p.icon}</span><b>${esc(p.name)}</b><small>${n ? `×${n}` : p.market ? `${DISTRICTS[p.market.district].name.split(' / ')[0]} tezgâhı` : 'Müdavim hediyesi'}</small></div>`; }).join('')}</div>
      <h4 class="ph-h4">Rozetler</h4>
      <div class="ph-tags big">${R.badges.length ? R.badges.map((b) => `<span class="on">🏅 ${esc(b)}</span>`).join('') : '<span>Müdavim serilerini tamamla</span>'}</div>
      <h4 class="ph-h4">İstatistik</h4>
      <p class="ph-note">Biten proje: ${P.finished} · Ustalık puanı toplam: ${g.mastery.earned} · Takipçi: ${g.social.followers}</p></div>`;
  }

  masteryView() {
    const g = this.g, M = g.mastery;
    return `${this.header('Ustalık', `${M.points} puan · her ${MASTERY_RULES.servedPerPoint} araçta +1`)}<div class="ph-list">
      <p class="ph-note">Puan: her ${MASTERY_RULES.servedPerPoint} araç +1 · müdavim serisi +${MASTERY_RULES.regularPoints} · proje araç +${MASTERY_RULES.projectPoints}. Bir yolda sıradaki düğüm öncekini ister.</p>
      ${Object.values(MASTERY_PATHS).map((p) => `<article class="ph-card path" style="--pc:${p.color}">
        <div class="ph-row"><span class="ph-mava big">${p.icon}</span><div class="ph-grow"><b>${p.name}</b><small>${p.desc}</small></div><span class="ph-lv">${M.pathLevel(p.id)}/4</span></div>
        <div class="ph-nodes">${p.nodes.map((n) => { const has = M.has(n.id), can = M.canUnlock(n.id);
          return `<button class="ph-node ${has ? 'has' : can ? 'can' : ''}" data-act="mastery" data-v="${n.id}" ${has || !can ? 'disabled' : ''}>
            <b>${n.name}</b><small>${n.desc}</small><i>${has ? '✓ Açık' : `${n.cost} puan`}</i></button>`; }).join('')}</div></article>`).join('')}
    </div>`;
  }

  weatherView() {
    const g = this.g, A = g.ambient, ev = A.event, P = PHASE_MODS[A.phase.id], d = DISTRICT_EVENTS[g.districts.activeId];
    const pct = (x) => `${x >= 1 ? '+' : ''}${Math.round((x - 1) * 100)}%`;
    return `${this.header('Hava', `${g.districts.active.name}`)}<div class="ph-list">
      <section class="ph-wx"><span>${A.raining ? '🌧️' : A.weather.id === 'cloudy' ? '☁️' : A.phase.icon}</span><div><b>${A.clock}</b><small>${A.phase.name} · ${A.weather.name}</small></div></section>
      <article class="ph-card"><b>Şu an etkiler</b><ul class="ph-ul">
        <li>Müşteri akışı ${pct(A.spawnMult())}</li><li>Bahşiş ${pct(A.tipMult())}</li>
        ${A.raining ? '<li>Yağmur: çamurlu müşteri çok, kir %10 daha inatçı</li>' : ''}
        ${A.phase.id === 'night' ? '<li>Gece: az ama cömert müşteri, Özel Talep artar</li>' : ''}
        ${A.phase.id === 'evening' ? '<li>Akşam: iş çıkışı yoğunluğu, VIP artar</li>' : ''}
      </ul></article>
      <article class="ph-card ev ${ev ? 'live' : ''}"><div class="ph-row"><span class="ph-mava big">${d?.icon || '📍'}</span><div class="ph-grow"><b>${d ? esc(d.name) : 'Semt olayı yok'}</b><small>${d ? esc(d.desc) : ''}</small></div>
        ${ev ? `<span class="ph-lv">${Math.ceil(ev.left)} sn</span>` : ''}</div>
        <p>${ev ? 'Olay sürüyor — fırsatı kaçırma!' : 'Bu semtin mikro olayı birkaç dakikada bir gerçekleşir.'}</p></article>
      <p class="ph-note">1 oyun günü 8 dakika sürer. Gece neon ve tabelalar parlar; yağmurda zemin ıslanır.</p></div>`;
  }

  // ── v1.0 Mağaza: Paketler · Kozmetik · Nakit (reklamsız sadece paket içinde) ──
  storeView() {
    const g = this.g, m = g.monetization, t = this.storeTab, P = MONETIZATION.products;
    const tabs = `<nav class="ph-tabs">${[['packs', 'Paketler'], ['keys', '🔑 Anahtar'], ['cosmetic', 'Kozmetik'], ['cash', 'Nakit']]
      .map(([k, n]) => `<button data-act="stab" data-v="${k}" class="${t === k ? 'on' : ''}">${n}</button>`).join('')}</nav>`;
    let body = '';
    if (t === 'packs') {
      body = ['patron_pack', 'premium', 'usta_pack', 'starter_pack'].map((id) => P[id]).map((p) => {
        const own = m.ent[p.id];
        return `<article class="ph-card st-pack ${p.badge ? 'hot' : ''} ${own ? 'own' : ''}">${p.badge ? `<span class="st-badge">${p.badge}</span>` : ''}
          <div class="ph-row"><span class="ph-mava big">${p.icon}</span><div class="ph-grow"><b>${p.title}</b><small>${own ? 'Sahipsin ✓' : 'Tek seferlik'}</small></div></div>
          <ul class="st-lines">${p.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
          <button class="ph-buy" data-act="iap" data-v="${p.id}" ${own ? 'disabled' : ''}>${own ? 'Satın alındı' : m.priceOf(p.id)}</button></article>`;
      }).join('') + '<p class="ph-note">Reklamsızlık tek başına satılmaz; yalnızca paketlerin içinde gelir.</p><button class="ph-buy ghost" data-act="restore">Satın alımları geri yükle</button>';
    } else if (t === 'keys') {
      const can = m.canReward('free_key');
      body = `<section class="yd-hero"><span>🔑</span><div><b>${g.keys.count} Altın Anahtar</b><small>Detaylı ekspertiz · ilan yenileme · ekstra hurda turu · anında kargo · VIP/ünlü çağırma · özel parça</small></div></section>
        <article class="ph-card st-gift"><div class="ph-row"><span class="ph-mava big">🎁</span><div class="ph-grow"><b>Günlük bedava anahtar</b><small>Günde 1 · ${m.ent.noAds ? 'anında' : 'kısa reklam'}</small></div></div>
          <button class="ph-buy ${can ? 'ad' : ''}" data-act="freeKey" ${can ? '' : 'disabled'}>${can ? `${m.rewardIcon()} +1 🔑` : 'Yarın tekrar'}</button></article>` +
        KEY_PACKS.map((k) => `<article class="ph-card"><div class="ph-row"><span class="ph-mava big">${k.icon}</span><div class="ph-grow"><b>${k.title}${k.tag ? ` <em class="st-tag">${k.tag}</em>` : ''}</b><small>${k.keys} Altın Anahtar</small></div></div>
          <button class="ph-buy" data-act="iap" data-v="${k.id}">${m.priceOf(k.id, k.price)}</button></article>`).join('') +
        `<p class="ph-note">Ayrıca kazanırsın: günün 3 hedefi +${KEYS.earn.allGoals} · itibar seviyesi +${KEYS.earn.repLevel} · franchise +${KEYS.earn.franchise} · Hurda Sahası.</p>`;
    } else if (t === 'cosmetic') {
      body = '<p class="ph-note">Temalar dükkanının tabelasını, ışığını, tentesini, renklerini ve desenini değiştirir; özel seçenekleri Dükkan Düzeni\'nde açar. Oynanışa etkisi yoktur.</p>' +
        Object.values(THEMES).map((th) => {
          const own = g.store.owns(th.id), pr = th.price.cash ? fmtMoney(th.price.cash) : th.price.iap ? m.priceOf(th.price.iap) : null;
          const sw = ['primary', 'accent'].map((f) => `<i style="background:${({ black: '#0f1115', magenta: '#7b1f5c', steel: '#3d4a57', midnight: '#141a3a', rosegold: '#e8b4a0', chrome: '#dee2e6', hotpink: '#ff2e88', sunny: '#ffe066', ice: '#2f5f86', frost: '#c5e6ff', blossom: '#8f2d56', mint: '#96f2d7', lagoon: '#0b7285', sand: '#ffe8a1', rust: '#8a3b12', amber: '#ffa94d', red: '#a61e1e', gold: '#f5c85a' })[th.preset[f]] || '#888'}"></i>`).join('');
          const btn = own ? `<button class="ph-buy ghost" data-act="applyTheme" data-v="${th.id}">Uygula</button>`
            : th.price.pass ? '<button class="ph-buy ghost" data-act="app" data-v="pass">🎫 Usta Kartı ödülü</button>'
            : th.price.story ? '<button class="ph-buy ghost" disabled>📖 Hikâye ödülü</button>'
            : th.price.cash ? `<button class="ph-buy ${g.economy.canAfford(th.price.cash) ? '' : 'dim'}" data-act="theme" data-v="${th.id}">Al · ${pr}</button>`
            : `<button class="ph-buy" data-act="iap" data-v="${th.price.iap}">${pr}</button>`;
          return `<article class="ph-card st-theme ${own ? 'own' : ''}"><div class="ph-row"><span class="ph-mava big">${th.icon}</span>
            <div class="ph-grow"><b>${th.name}</b><small>${th.desc}</small></div><span class="st-sw">${sw}</span></div>${btn}</article>`;
        }).join('');
    } else {
      const ready = g.store.giftReady();
      body = `<article class="ph-card st-gift"><div class="ph-row"><span class="ph-mava big">🎁</span><div class="ph-grow"><b>Günlük hediye</b><small>${m.ent.noAds ? 'Anında' : 'Kısa bir reklam izle'} · ₺${g.store.giftAmount().toLocaleString('tr-TR')}</small></div></div>
          <button class="ph-buy" data-act="gift" ${ready ? '' : 'disabled'}>${ready ? `${m.rewardIcon()} Al` : `${g.store.giftLeft()} sn sonra`}</button></article>` +
        CASH_PACKS.map((c) => `<article class="ph-card"><div class="ph-row"><span class="ph-mava big">${c.icon}</span><div class="ph-grow"><b>${c.title}${c.tag ? ` <em class="st-tag">${c.tag}</em>` : ''}</b><small>₺${c.cash.toLocaleString('tr-TR')} oyun parası</small></div></div>
          <button class="ph-buy" data-act="iap" data-v="${c.id}">${m.priceOf(c.id, c.price)}</button></article>`).join('') +
        '<button class="ph-buy ghost" data-act="restore">Satın alımları geri yükle</button>';
    }
    return `${this.header('Mağaza', 'Paketler · Kozmetik · Nakit')}${tabs}<div class="ph-list">${body}</div>`;
  }

  lifeView(appId, cats) {
    const g = this.g, L = g.life, a = APPS.find((x) => x.id === appId);
    const sub = appId === 'trip' ? 'Dinlen, geri dön, daha çok kazan' : 'Hayatını yaşa — prestij Köpükgram\'a ve VIP\'lere yansır';
    return `${this.header(a.name, sub)}<div class="ph-list">${cats.map((cat) => `
      ${cats.length > 1 ? `<h4 class="ph-h4">${LIFE_CATS[cat].title}</h4>` : ''}
      ${L.itemsOf(cat).filter((it) => cat !== 'trip' || it.price > 0).map((it) => {
        const own = L.isOwned(it.id), eq = L.equipped[cat] === it.id, afford = g.economy.canAfford(it.price);
        const btn = cat === 'trip' ? `<button class="ph-buy ${afford ? '' : 'dim'}" data-act="life" data-v="${it.id}">${L.buff?.id === it.id ? 'Tatildesin' : 'Git'} · ${fmtMoney(it.price)}</button>`
          : eq ? '<button class="ph-buy on" disabled>Kullanılıyor</button>'
          : own ? `<button class="ph-buy ghost" data-act="equip" data-v="${it.id}">Kullan</button>`
          : `<button class="ph-buy ${afford ? '' : 'dim'}" data-act="life" data-v="${it.id}">Satın al · ${fmtMoney(it.price)}</button>`;
        return `<article class="ph-card life ${eq ? 'eq' : ''}"><div class="ph-row"><span class="ph-mava big">${it.icon}</span><div class="ph-grow"><b>${esc(it.name)}</b><small>${esc(it.desc)}</small></div>
          ${it.prestige ? `<span class="ph-lv">+${it.prestige}</span>` : ''}</div>${btn}</article>`;
      }).join('')}`).join('')}
      <p class="ph-note">Yaşam seviyeleri: ${LIFE_LEVELS.map((l) => l.name).join(' → ')}</p></div>`;
  }
}
