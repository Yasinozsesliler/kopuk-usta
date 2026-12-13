import { UPGRADES } from '../config/upgrades.js';
import { MONETIZATION } from '../config/monetization.js';
import { RARITY } from '../config/vehicles.js';
import { fmtMoney } from '../utils/math.js';
import { PROJECTS, PROJECT_RULES } from '../config/projects.js';
import { SUPPLIES, BILL_TYPES, PRICING } from '../config/business.js';
import { GOALS } from '../config/days.js';
import { KEYS } from '../config/keys.js';

// DOM katmanı: HUD, yükseltme kartları, işe alma, modallar, öğretici eli.
// Ekran ilkesi: üstte bilgi, altta eylem (başparmak bölgesi).
// v0.2: Yoğun Saat bandı, vitrin hapı + teklif modalı, rol seçici, bay kademesi düğmesi,
//       reklamsızda ödüllü düğmeler "⚡" (anında) olarak etiketlenir.
export class UIController {
  constructor(game) {
    this.g = game;
    const $ = (id) => document.getElementById(id);
    this.el = {
      cash: $('cash'), cashVal: $('cashVal'), goal: $('goal'), goalIco: $('goalIco'), goalFill: $('goalFill'),
      boost: $('boostBtn'), shop: $('shopBtn'), showcase: $('showcasePill'), rush: $('rushBanner'), rushLeft: $('rushLeft'),
      bayBar: $('bayBar'), tierBar: $('tierBar'), hire: $('hireBtn'), hireCost: $('hireCost'), tier: $('tierBtn'),
      upg: $('upgradeBtn'), badge: $('upgradeBadge'), sheet: $('sheet'), cards: $('cards'), sheetClose: $('sheetClose'),
      modal: $('modal'), modalCard: $('modalCard'), toasts: $('toasts'), hand: $('hand'),
      bill: $('billChip'), billVal: $('billVal'), amb: $('ambientChip'), ambIco: $('ambIco'), ambClock: $('ambClock'), ambGoals: $('ambGoals'), ambEvent: $('ambEvent'), phone: $('phoneBtn'), phoneBadge: $('phoneBadge'),
      keys: $('keysPill'), keysVal: $('keysVal'), wait: $('waitBtn'), waitIco: $('waitIco'),
    };
    this.tick = 0;
    this.cardEls = new Map();

    const tap = (el, fn) => el.addEventListener('click', (e) => { e.stopPropagation(); game.audio.init(); fn(e); });
    tap(this.el.upg, () => this.toggleSheet());
    tap(this.el.sheetClose, () => this.toggleSheet(false));
    tap(this.el.hire, () => this.onHire());
    tap(this.el.tier, () => this.onTier());
    tap(this.el.boost, () => game.monetization.startBoost());
    tap(this.el.shop, () => game.openPhone('hud', 'store'));   // v1.0: mağaza telefonda
    tap(this.el.showcase, () => this.openShowcase());
    tap(this.el.phone, () => game.openPhone('hud'));
    tap(this.el.bill, () => this.openManage('bill'));
    tap(this.el.amb, () => this.showToday());
    tap(this.el.keys, () => { game.phone.storeTab = 'keys'; game.openPhone('hud', 'store'); });   // v1.1
    tap(this.el.wait, () => this.onWait());   // v0.9: Bugün kartı (tema, sözleşme, hedefler)

    const unlock = () => game.audio.init();
    window.addEventListener('pointerup', unlock); window.addEventListener('touchend', unlock);

    game.bus.on('cash:changed', ({ delta }) => { if (delta > 0) this.punch(this.el.cash); });
    game.bus.on('customer:lost', () => this.punch(this.el.hire, 'shake'));
    game.bus.on('keys:changed', ({ delta }) => { if (delta > 0) this.punch(this.el.keys); });
    game.bus.on('rush:start', () => { this.punch(this.el.rush); this.refresh(); });
    game.bus.on('showcase:changed', () => this.punch(this.el.showcase));
  }

  get sheetOpen() { return this.el.sheet.classList.contains('open'); }
  get modalOpen() { return !this.el.modal.classList.contains('hidden'); }

  update(dt) {
    this.tick -= dt;
    if (this.tick > 0) return;
    this.tick = 0.1;
    this.refresh();
  }

  refresh() {
    const g = this.g, e = this.el, eco = g.economy, m = g.monetization, icon = m.rewardIcon();
    e.cashVal.textContent = fmtMoney(eco.cash);
    e.keysVal.textContent = g.keys.count;
    // v1.1 ödüllü "müşteriler +20 sn": kuyrukta sabrı %35'in altına düşen müşteri varsa
    const waiting = this.waitingVehicles(), showWait = waiting.some((v) => v.patienceRatio < 0.35) && m.canReward('customer_wait') && g.days.isOpen && !g.tutorial.active;
    e.wait.classList.toggle('hidden', !showWait);
    if (showWait) e.waitIco.textContent = `${icon} +${MONETIZATION.placements.customer_wait.sec} sn`;

    // v0.7 — saat/hava/olay çipi + telefon rozeti
    const A = g.ambient;
    e.ambIco.textContent = A.raining ? '🌧️' : A.weather.id === 'cloudy' ? '☁️' : A.phase.icon;
    const Dy = g.days, gd = Dy.goals.filter((x) => x.done).length;
    e.ambClock.textContent = `${Dy.day + 1}. gün ${A.clock}`;
    e.ambGoals.textContent = Dy.state === 'open' ? `🎯 ${gd}/${Dy.goals.length}` : Dy.state === 'closing' ? '🔒 Kapanış' : '🌙';
    e.ambEvent.classList.toggle('hidden', !A.event);
    if (A.event) e.ambEvent.textContent = `${A.event.def.icon} ${Math.ceil(A.event.left)}`;
    const Bz = g.business, due = Bz.unpaidTotal;   // v0.8 fatura çipi
    e.bill.classList.toggle('hidden', due <= 0);
    if (due > 0) { e.billVal.textContent = fmtMoney(due); e.bill.classList.toggle('late', Bz.overdue); }
    const pn = g.phone.badgeCount();
    e.phoneBadge.textContent = pn; e.phoneBadge.classList.toggle('hidden', pn === 0);

    const n = g.upgrades.affordableCount() + g.business.lowCount() + g.business.unpaid.length;   // v0.8: yönetim rozeti
    e.badge.textContent = n;
    e.badge.classList.toggle('hidden', n === 0);
    e.upg.classList.toggle('ready', n > 0);

    // Ödüllü x2 — Yoğun Saat'te vurgulanır (çarpanlar üst üste biner).
    if (m.boostLeft > 0) {
      e.boost.classList.remove('hidden'); e.boost.disabled = true;
      e.boost.innerHTML = `⚡x2 <small>${Math.ceil(m.boostLeft)}</small>`;
    } else if (m.canBoost()) {
      e.boost.classList.remove('hidden'); e.boost.disabled = false; e.boost.innerHTML = `${icon} x2`;
    } else e.boost.classList.add('hidden');
    e.boost.classList.toggle('hot', g.rush.active && m.boostLeft <= 0);

    // Yoğun Saat bandı
    e.rush.classList.toggle('hidden', !g.rush.active);
    if (g.rush.active) e.rushLeft.textContent = Math.ceil(g.rush.left);

    e.shop.classList.toggle('hidden', !m.shopVisible());

    // Vitrin hapı (ilk klasik/nadir parça ya da hurda açılınca)
    // v0.3: Vitrin Ana Menü'de; HUD hapı sadece geniş ekranda (dar telefonda HUD kalabalıklaşmasın)
    const sc = g.showcase, showSc = window.innerWidth >= 430 && (sc.items.length > 0 || g.stations.zoneUnlocked('scrap'));
    e.showcase.classList.toggle('hidden', !showSc);
    if (showSc) e.showcase.textContent = `🏆 +%${sc.bonusPct()}`;

    // Bay çubuğu: işe al (sağ) + kademe (sol)
    const st = g.stations.focused;
    const showHire = st && st.unlocked && !st.worker && g.workers.hireUnlocked();
    e.hire.classList.toggle('hidden', !showHire);
    if (showHire) {
      const cost = g.workers.nextHireCost();
      e.hireCost.textContent = cost === 0 ? 'BEDAVA' : fmtMoney(cost);
      e.hire.classList.toggle('afford', eco.canAfford(cost));
    }
    const showTier = st && st.unlocked && !st.maxTier && (g.stations.unlockedCount('wash') >= 2 || st.zone === 'scrap');
    e.tier.classList.toggle('hidden', !showTier);
    if (showTier) {
      e.tier.innerHTML = `${'★'.repeat(st.tier)}→${st.tier + 1} <b>${fmtMoney(st.tierCost())}</b>`;
      e.tier.classList.toggle('afford', eco.canAfford(st.tierCost()));
    }
    e.bayBar.style.top = e.tierBar.style.top = `${g.renderer.close.y + 8}px`;

    const goal = g.stations.nextGoal();
    e.goal.classList.toggle('hidden', !goal);
    if (goal) {
      e.goalIco.textContent = goal.icon;
      e.goalFill.style.width = `${Math.min(1, eco.cash / goal.cost) * 100}%`;
      e.goal.classList.toggle('done', eco.cash >= goal.cost);
    }

    if (this.sheetOpen) this.refreshCards();
  }

  // ── v0.8 DÜKKAN YÖNETİMİ (alt panel, 3 sekme) ──────────────
  //   Geliştir: yükseltmeler (grup başlıkları, seviye çubuğu, şimdiki → sonraki etki, pirinç fiyat düğmesi)
  //   Depo    : sarf malzemeleri (stok çubuğu, gelen kargo, normal / ekspres sipariş, otomatik tedarik)
  //   Giderler: kesilen faturalar (öde / hepsini öde / otomatik ödeme), canlı dönem tahmini, müşteri puanı
  toggleSheet(force) {
    const open = force ?? !this.sheetOpen;
    this.el.sheet.classList.toggle('open', open);
    if (!open && this.afterSheet) { const f = this.afterSheet; this.afterSheet = null; setTimeout(f, 220); }   // v0.9b: gün sonu raporuna dön
    if (open) { this.sheetTab ||= 'upg'; this.buildCards(); }
    this.g.audio.pop();
  }

  openManage(tab) { this.sheetTab = tab; if (this.sheetOpen) this.buildCards(); else this.toggleSheet(true); }

  buildCards() {
    const g = this.g, B = g.business, tab = this.sheetTab || 'upg';
    const head = this.el.sheet.querySelector('.sheet-head span');
    const badge = { upg: g.upgrades.affordableCount(), dep: B.lowCount(), bill: B.unpaid.length };
    head.innerHTML = `<b class="mg-title">Dükkan Yönetimi</b><nav class="mg-tabs">${[['upg', 'Geliştir'], ['price', 'Fiyat'], ['dep', 'Depo'], ['bill', 'Giderler']]
      .map(([k, n]) => `<button class="mg-tab ${tab === k ? 'on' : ''}" data-tab="${k}">${n}${badge[k] ? `<i>${badge[k]}</i>` : ''}</button>`).join('')}</nav>`;
    head.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); this.g.audio.pop(); this.sheetTab = b.dataset.tab; this.buildCards(); }));
    this.el.cards.innerHTML = '';
    this.cardEls.clear();
    if (tab === 'dep') return this.buildDepot();
    if (tab === 'bill') return this.buildBills();
    if (tab === 'price') return this.buildPrice();
    let group = null;
    for (const d of UPGRADES) {
      if (!this.g.upgrades.isVisible(d.id)) continue;
      if (d.group !== group) {
        group = d.group;
        const h = document.createElement('div'); h.className = 'mg-group'; h.textContent = group;
        this.el.cards.appendChild(h);
      }
      const card = document.createElement('div');
      card.className = 'mg-card';
      card.innerHTML = `<div class="mg-ico">${d.icon}</div>
        <div class="mg-info"><b>${d.name} <span class="mg-lvl"></span></b><small class="mg-eff"></small><div class="mg-pips"></div></div>
        <button class="btn ad hidden"></button><button class="mg-buy"></button>`;
      const buy = card.querySelector('.mg-buy'), ad = card.querySelector('.ad');
      buy.addEventListener('click', () => this.buy(d.id));
      ad.addEventListener('click', () => this.g.monetization.topUpAndRun(this.g.upgrades.cost(d.id), () => this.buy(d.id)));
      this.el.cards.appendChild(card);
      this.cardEls.set(d.id, { card, buy, ad, lvl: card.querySelector('.mg-lvl'), eff: card.querySelector('.mg-eff'), pips: card.querySelector('.mg-pips') });
    }
    this.refreshCards();
  }

  /** "şimdi → sonraki" etki metni */
  effText(d, L) {
    const v = (l) => d.kind === 'mult' ? `+%${Math.round(d.perLevel * l * 100)}` : d.kind === 'add' ? `+${d.perLevel * l}` : '';
    if (d.kind === 'flag') return d.desc;
    return L >= d.max ? `${d.desc.split(' +')[0]} ${v(L)} · tam seviye` : `${d.desc.split(' +')[0]}: ${v(L)} → <em>${v(L + 1)}</em>`;
  }

  refreshCards() {
    if (this.sheetTab === 'price') return;
    if ((this.sheetTab || 'upg') !== 'upg') { if (this.sheetOpen && this.g.playTime - (this.mgT || 0) > 1) { this.mgT = this.g.playTime; this.liveRefresh(); } return; }
    const u = this.g.upgrades, eco = this.g.economy, m = this.g.monetization;
    for (const [id, c] of this.cardEls) {
      const max = u.isMax(id), cost = u.cost(id), d = u.def(id), L = u.level(id);
      c.lvl.textContent = d.kind === 'flag' ? (max ? '✓ Alındı' : '') : `${L}/${d.max}`;
      const key = `${L}`;
      if (c.eff.dataset.k !== key) {
        c.eff.dataset.k = key; c.eff.innerHTML = this.effText(d, L);
        const n = Math.min(d.max, 12);
        c.pips.innerHTML = d.kind === 'flag' ? '' : Array.from({ length: n }, (_, i) => `<i class="${i < Math.round((L / d.max) * n) ? 'on' : ''}"></i>`).join('');
      }
      c.buy.textContent = max ? 'TAM' : fmtMoney(cost);
      c.buy.disabled = max;
      c.buy.classList.toggle('afford', !max && eco.canAfford(cost));
      c.ad.textContent = m.rewardIcon();
      c.ad.classList.toggle('hidden', max || !m.topUpMissing(cost));
    }
  }

  /** Depo/Giderler sekmesinde sayılar akarken (kargo geri sayımı, sayaçlar) yeniden çiz */
  liveRefresh() { const y = this.el.cards.scrollTop; this.buildCards(); this.el.cards.scrollTop = y; }

  /** v1.0 Fiyat seviyesi: kim gelir, ne öder, ne bekler */
  buildPrice() {
    const g = this.g, B = g.business, cur = B.priceTier;
    const x = (v) => `${v >= 1 ? '+' : '−'}%${Math.round(Math.abs(v - 1) * 100)}`;
    this.el.cards.innerHTML = `<p class="mg-note">Fiyatın, dükkana kimin geldiğini belirler. İtibarın arttıkça üst seviyeler açılır. Şu an: <b>İtibar Sv.${B.repLevel}</b>.</p>` +
      Object.values(PRICING).map((p) => {
        const on = p.id === cur, can = B.canPrice(p.id);
        return `<div class="mg-card pr ${on ? 'on' : ''} ${can ? '' : 'locked'}">
          <div class="mg-ico">${p.icon}</div>
          <div class="mg-info"><b>${p.name} <span class="mg-lvl">${p.tag}</span></b><small>${p.desc}</small>
            <div class="pr-chips"><span>Ücret ${x(p.reward)}</span><span>Müşteri ${x(p.spawn)}</span><span>VIP ${x(p.vip)}</span><span>Lüks araç ${x(p.lux)}</span></div></div>
          <button class="mg-buy ${on ? '' : can ? 'afford' : ''}" data-price="${p.id}" ${on || !can ? 'disabled' : ''}>${on ? 'Seçili' : can ? 'Seç' : `İtibar Sv.${p.needRep}`}</button></div>`;
      }).join('');
    this.el.cards.querySelectorAll('[data-price]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation(); if (B.setPrice(b.dataset.price)) { g.audio.chime(); this.toast(`Fiyat: ${PRICING[b.dataset.price].name}`); } this.buildCards();
    }));
  }

  buildDepot() {
    const g = this.g, B = g.business, cap = B.capacity();
    const rows = Object.values(SUPPLIES).map((s) => {
      const st = B.stock[s.id], inc = B.incoming(s.id), pct = Math.min(100, (st / cap) * 100), low = st <= Math.max(2, cap * 0.15);
      const eta = B.orders.filter((o) => o.item === s.id).map((o) => Math.ceil(o.eta));
      const full = !B.canOrder(s.id);
      return `<div class="mg-card sup ${st <= 0 ? 'empty' : low ? 'low' : ''}">
        <div class="mg-ico">${s.icon}</div>
        <div class="mg-info"><b>${s.name} <span class="mg-lvl">${st}/${cap}</span></b>
          <div class="mg-stock"><i style="width:${pct}%"></i>${inc ? `<u style="left:${pct}%;width:${Math.min(100 - pct, (inc / cap) * 100)}%"></u>` : ''}</div>
          <small>${s.note}${eta.length ? ` · 🚚 ${inc} ${s.unit} yolda (${eta.join(', ')} sn)` : ''}${st <= 0 ? ' · <em class="bad">TÜKENDİ</em>' : ''}</small></div>
        <div class="mg-ord"><button class="mg-buy ${g.economy.canAfford(B.orderCost(s.id)) && !full ? 'afford' : ''}" data-ord="${s.id}" ${full ? 'disabled' : ''}>+${s.pack.qty} · ${fmtMoney(B.orderCost(s.id))}</button>
          <button class="mg-exp" data-exp="${s.id}" ${full ? 'disabled' : ''}>Ekspres ${fmtMoney(B.orderCost(s.id, true))}</button>
          ${!full && g.monetization.canReward('express_cargo') ? `<button class="mg-exp ad" data-adx="${s.id}">${g.monetization.rewardIcon()} Bedava ekspres</button>` : ''}
          ${st < cap ? `<button class="mg-exp key" data-kf="${s.id}">🔑${KEYS.cost.cargo} Doldur</button>` : ''}</div></div>`;
    }).join('');
    this.el.cards.innerHTML = `<p class="mg-note">Her işte malzeme harcanır. Biterse o adım çok yavaşlar, bahşiş çıkmaz ve puan düşer. Normal kargo 20-35 sn, ekspres anında.
      ${g.upgrades.has('autoOrder') ? '<b>Otomatik tedarik açık.</b>' : ''}</p>${rows}`;
    this.el.cards.querySelectorAll('[data-ord],[data-exp]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = b.dataset.ord || b.dataset.exp, r = B.order(id, !!b.dataset.exp);
      if (r === 'ok') this.g.audio.pop(); else { this.g.audio.deny(); this.toast(r === 'full' ? 'Depo dolu' : 'Bakiye yetersiz'); }
      this.liveRefresh();
    }));
    // v1.1: ödüllü bedava ekspres · 🔑 ile depoyu doldur
    this.el.cards.querySelectorAll('[data-adx]').forEach((b) => b.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (await g.monetization.rewarded('express_cargo')) { B.freeExpress(b.dataset.adx); this.g.audio.chime(); this.toast('🚚 Bedava ekspres teslim edildi'); }
      this.buildDepot();
    }));
    this.el.cards.querySelectorAll('[data-kf]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      if (B.keyFill(b.dataset.kf)) { this.g.audio.chime(); this.toast('🔑 Depo rafı dolduruldu'); } else { this.g.audio.deny(); this.toast('🔑 Anahtarın yetmiyor'); }
      this.buildDepot();
    }));
  }

  buildBills() {
    const g = this.g, B = g.business, est = B.estimate(), unpaid = B.unpaid;
    const next = (() => { const h = g.ambient.hour; const left = ((9 - h + 24) % 24 || 24) / 24 * 480; return Math.ceil(left); })();
    const r = B.rating;
    const billRow = (b) => `<div class="mg-bill ${b.paid ? 'paid' : B.day > b.due ? 'late' : ''}"><span>${BILL_TYPES[b.type].icon}</span>
      <div><b>${BILL_TYPES[b.type].name}</b><small>${b.day}. gün${b.late ? ' · gecikme +%10' : ''}${!b.paid ? (B.day > b.due ? ' · VADESİ GEÇTİ' : ' · vade yarın 09:00') : ' · ödendi'}</small></div>
      <em>${fmtMoney(b.amount)}</em>${b.paid ? '<i>✓</i>' : `<button class="mg-buy ${g.economy.canAfford(b.amount) ? 'afford' : ''}" data-pay="${b.id}">Öde</button>`}</div>`;
    this.el.cards.innerHTML = `
      <div class="mg-summary">
        <div><small>Ödenmemiş</small><b class="${B.overdue ? 'bad' : ''}">${fmtMoney(B.unpaidTotal)}</b></div>
        <div><small>Müşteri puanı</small><b>${r ? r.toFixed(1) : '—'} ★</b></div>
        <div><small>Sonraki fatura</small><b>${next} sn</b></div>
      </div>
      ${B.overdue ? '<p class="mg-note warn">Vadesi geçmiş fatura var: elektrik kısıtlı (bay gücü ×0,6) ve müşteri akışı −%25. Ödeyince düzelir.</p>' : ''}
      <div class="mg-row2"><button class="mg-buy ${unpaid.length && g.economy.canAfford(B.unpaidTotal) ? 'afford' : ''}" data-payall ${unpaid.length ? '' : 'disabled'}>Hepsini öde</button>
        <label class="mg-toggle"><input type="checkbox" data-auto ${B.autopay ? 'checked' : ''}><span>Otomatik ödeme</span></label></div>
      <div class="mg-group">Bu dönem (canlı sayaç)</div>
      <div class="mg-est">${Object.entries(est).map(([k, v]) => `<div><span>${BILL_TYPES[k].icon} ${BILL_TYPES[k].name}</span><b>${fmtMoney(v)}</b></div>`).join('')}
        <div class="tot"><span>Tahmini toplam</span><b>${fmtMoney(Object.values(est).reduce((a, b) => a + b, 0))}</b></div></div>
      <div class="mg-group">Faturalar</div>
      ${B.bills.length ? [...B.bills].reverse().map(billRow).join('') : '<p class="mg-note">Henüz fatura kesilmedi. Her gün 09:00\'da kira, su, elektrik ve vergi gelir.</p>'}
      <p class="mg-note">Su: yıkama adımı başına · Elektrik: adım × bay kademesi + açık bay · Vergi: günlük hasılatın %12'si · Kira: ${fmtMoney(B.rentPerDay())}/gün (${g.districts.active.name.split(' / ')[0]}).</p>`;
    const C = this.el.cards;
    C.querySelectorAll('[data-pay]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); if (!B.pay(Number(b.dataset.pay))) { g.audio.deny(); this.toast('Bakiye yetersiz'); } else g.audio.coin?.(); this.liveRefresh(); }));
    C.querySelector('[data-payall]')?.addEventListener('click', (e) => { e.stopPropagation(); if (!B.payAll()) { g.audio.deny(); this.toast('Bakiye bazı faturalara yetmedi'); } this.liveRefresh(); });
    C.querySelector('[data-auto]')?.addEventListener('change', (e) => { B.autopay = e.target.checked; if (B.autopay) B.payAll(true); this.liveRefresh(); });
  }

  buy(id) {
    const c = this.cardEls.get(id);
    if (this.g.upgrades.buy(id)) { this.refreshCards(); if (c) this.punch(c.card); }
    else { this.g.audio.deny(); if (c) this.punch(c.buy, 'shake'); }
  }

  firstAffordableCardBtn() {
    for (const [id, c] of this.cardEls) {
      if (!this.g.upgrades.isMax(id) && this.g.economy.canAfford(this.g.upgrades.cost(id))) return this.centerOf(c.buy);
    }
    return null;
  }

  // ── İşe alma (rol seçici) / bay kademesi / eksik bakiye ──
  onHire() {
    const g = this.g, st = g.stations.focused, roles = g.workers.availableRoles();
    if (roles.length === 1) {
      const cost = g.workers.nextHireCost('apprentice');
      if (!g.workers.hire(st, 'apprentice')) this.offerTopUp(cost, () => g.workers.hire(st, 'apprentice'));
      return;
    }
    const html = `<p>Bu bay'e kimi alalım?</p><div class="roles">${roles.map((r) =>
      `<div class="role"><div class="big">${r.icon}</div><b>${r.name}</b><small>${r.desc}</small></div>`).join('')}</div>`;
    this.showModal(html, [
      { label: 'Vazgeç' },
      ...roles.map((r) => {
        const cost = g.workers.nextHireCost(r.id);
        return {
          label: `${r.icon} ${cost === 0 ? 'BEDAVA' : fmtMoney(cost)}`,
          cls: g.economy.canAfford(cost) ? 'primary' : '',
          fn: () => { if (!g.workers.hire(st, r.id)) this.offerTopUp(cost, () => g.workers.hire(st, r.id)); },
        };
      }),
    ]);
  }

  onTier() {
    const st = this.g.stations.focused;
    if (!st || st.maxTier) return;
    const cost = st.tierCost();
    if (!st.upgradeTier()) this.offerTopUp(cost, () => st.upgradeTier());
  }

  waitingVehicles() { const S = this.g.spawner; return [...S.queues.wash, ...S.queues.scrap].filter((v) => !v.project && v.maxPatience < 1e8); }
  async onWait() {
    const g = this.g, sec = MONETIZATION.placements.customer_wait.sec;
    if (!(await g.monetization.rewarded('customer_wait'))) return;
    for (const v of this.waitingVehicles()) v.patience = Math.min(v.maxPatience, v.patience + sec);
    this.toast(`⏳ Çay ikram ettin: müşteriler +${sec} sn bekler`);
    this.refresh();
  }

  offerTopUp(cost, action) {
    const g = this.g, m = g.monetization, miss = m.topUpMissing(cost);
    g.audio.deny();
    if (!miss) { this.toast(`${fmtMoney(cost - g.economy.cash)} eksik`); return; }
    if (m.ent.noAds) { m.topUpAndRun(cost, action); return; } // reklamsız: sorma, anında tamamla
    this.showModal(`<div class="big">📺</div><p>${fmtMoney(miss)} eksik</p><p class="sub">Kısa bir reklam izle, tamamlayalım</p>`, [
      { label: 'Vazgeç' },
      { label: '📺 İzle', cls: 'ad', fn: () => m.topUpAndRun(cost, action) },
    ]);
  }

  // ── Vitrin (v0.5d — premium) ─────────────────────────────
  // Mantık (oyuncuya ekranda 3 adımda anlatılır):
  //   1) Hurda alanına bazen KLASİK ya da NADİR araç gelir (rozetli).
  //   2) Yenileme bitince karar: Vitrine koy (kalıcı bonus) ya da Sat (anında nakit = iş ödülü kadar ek).
  //   3) Vitrindeki her araç TÜM kazancı kalıcı artırır: Klasik +%6 · Nadir +%15. Vitrin doluysa yeni araç en zayıfın yerine geçer.
  showShowcaseOffer(c) {
    const sc = this.g.showcase, R = RARITY[c.rarity], pct = Math.round(R.showcaseBonus * 100);
    const canPlace = sc.canPlace(c), replace = sc.free <= 0 && canPlace;
    this.g.audio.chime();
    const note = !canPlace ? 'Vitrin dolu ve içindekiler daha değerli. Yeni yer açarsan bir dahakine koyabilirsin.'
      : replace ? 'Vitrin dolu: bu araç en zayıf aracın yerine geçer.' : `Vitrinde ${sc.free} boş yer var.`;
    this.showModal(`
      <div class="vt-head"><span class="vt-ico"><svg><use href="#i-trophy"/></svg></span><div><small>YENİLEME TAMAM</small><b>${R.name} araç</b></div></div>
      <div class="vt-car big">${carSvg(c.color)}<span class="vt-rar ${c.rarity}">${R.name.toLocaleUpperCase('tr')}</span></div>
      <div class="vt-choices">
        <div class="vt-ch ${canPlace ? 'on' : 'off'}"><small>VİTRİNE KOY</small><b>+%${pct}</b><span>tüm kazanç, kalıcı</span></div>
        <div class="vt-ch"><small>SAT</small><b>${fmtMoney(c.reward)}</b><span>şimdi, tek sefer</span></div>
      </div>
      <p class="vt-note">${note}</p>`, [
      { label: 'Sat', fn: () => sc.sell(c) },
      ...(canPlace ? [{ label: 'Vitrine Koy', cls: 'primary', fn: () => sc.place(c) }] : []),
    ], 'vt');
  }

  openShowcase() {
    const g = this.g, sc = g.showcase, cost = sc.nextSlotCost();
    const bonus = (r) => Math.round(RARITY[r].showcaseBonus * 100);
    const slots = Array.from({ length: sc.slots }, (_, i) => {
      const it = sc.items[i];
      return it
        ? `<div class="vt-slot full">${carSvg(it.color)}<span class="vt-rar ${it.rarity}">${RARITY[it.rarity].name.toLocaleUpperCase('tr')}</span><b>+%${bonus(it.rarity)}</b></div>`
        : `<div class="vt-slot empty"><span class="vt-plus"><svg><use href="#i-car"/></svg></span><b>Boş yer</b><small>Klasik / Nadir araç bekliyor</small></div>`;
    }).join('') + (cost != null
      ? `<button class="vt-slot buy ${g.economy.canAfford(cost) ? 'afford' : ''}" id="vtBuy"><span class="vt-plus"><svg><use href="#i-plus"/></svg></span><b>Yeni yer aç</b><small>${fmtMoney(cost)}</small></button>` : '');
    const scrapOpen = g.stations.zoneUnlocked('scrap');
    this.showModal(`
      <div class="vt-head"><span class="vt-ico"><svg><use href="#i-trophy"/></svg></span><div><small>VİTRİN · ${sc.items.length}/${sc.slots} DOLU</small><b>Tüm kazanç +%${sc.bonusPct()}</b></div></div>
      <div class="vt-slots">${slots}</div>
      <ol class="vt-steps">
        <li><i>1</i><span>Hurda alanına bazen <em class="c">Klasik</em> ya da <em class="r">Nadir</em> araç gelir.</span></li>
        <li><i>2</i><span>Yenilemeyi bitirince seçersin: <b>vitrine koy</b> ya da <b>sat</b> (anında nakit).</span></li>
        <li><i>3</i><span>Vitrindeki her araç tüm kazancını kalıcı artırır: Klasik <b>+%${bonus('classic')}</b>, Nadir <b>+%${bonus('rare')}</b>.</span></li>
      </ol>
      ${scrapOpen ? '' : `<p class="vt-note warn">Önce bahçeden <b>Hurda Alanı</b>'nı aç (${fmtMoney(g.stations.zoneCost('scrap'))}).</p>`}`,
      [{ label: 'Kapat', cls: 'primary' }], 'vt');
    const buy = this.el.modalCard.querySelector('#vtBuy');
    buy?.addEventListener('click', () => {
      if (sc.buySlot()) this.openShowcase();
      else { this.el.modal.classList.add('hidden'); this.offerTopUp(cost, () => sc.buySlot()); }
    });
  }

  // ── v0.7 Proje aracı karar ekranı (vitrin ile aynı premium dil) ──
  showProjectDecision(p, buyerGone = false) {
    const g = this.g, P = g.projects, d = PROJECTS[p.id], val = P.value(p), A = PROJECT_RULES.auction, m = g.monetization;
    const canShow = g.showcase.canPlace({ rarity: d.rarity }), pct = Math.round(RARITY[d.rarity].showcaseBonus * 100);
    const gone = buyerGone || P.sale?.uid === p.uid && P.sale.gone;
    const adBid = m.canReward('auction_bid');
    g.audio.chime();
    this.showModal(`
      <div class="vt-head"><span class="vt-ico"><svg><use href="#i-car"/></svg></span><div><small>PROJE TAMAMLANDI${p.perfect ? ' · KUSURSUZ' : ''}</small><b>${d.name}</b></div></div>
      <div class="vt-car big">${carSvg(d.color)}<span class="vt-rar ${d.rarity}">${RARITY[d.rarity].name.toLocaleUpperCase('tr')}</span></div>
      <div class="vt-choices three">
        <div class="vt-ch ${canShow ? 'on' : 'off'}"><small>VİTRİN</small><b>+%${pct}</b><span>kalıcı kazanç</span></div>
        <div class="vt-ch"><small>AÇIK ARTIRMA</small><b>${fmtMoney(Math.round(val * A.min))}–${fmtMoney(Math.round(val * A.max))}</b><span>${A.bidders} teklif, riskli</span></div>
        <div class="vt-ch ${gone ? 'off' : 'on'}"><small>ÖZEL ALICI</small><b>${gone ? 'Gitti' : `≈ ${fmtMoney(val)}`}</b><span>${gone ? 'pazarlık bozuldu' : 'pazarlık et'}</span></div>
      </div>
      ${adBid ? `<p class="vt-note">${m.rewardIcon()} Artırmada +1 teklifçi için kısa reklam izleyebilirsin.</p>` : ''}`, [
      ...(canShow ? [{ label: 'Vitrin', fn: () => this.toast(P.decide(p.uid, 'showcase')) }] : []),
      { label: 'Artırma', fn: () => { this.toast(P.decide(p.uid, 'auction')); g.phone.render?.(); } },
      ...(adBid ? [{ label: `${m.rewardIcon()} +1 teklif`, cls: 'ad', fn: async () => { const ok = await m.rewarded('auction_bid'); this.toast(P.decide(p.uid, 'auction', { extraBid: ok })); } }] : []),
      ...(gone ? [] : [{ label: 'Pazarlık', cls: 'primary', fn: () => g.deal.openSale(p.uid) }]),
    ], 'vt');
  }

  /** v1.1 — her 3. geçiş reklamından sonra (günde 1): reklamsız içeren paket */
  showUpsell() {
    const g = this.g, m = g.monetization, P = MONETIZATION.products;
    if (m.ent.noAds || this.modalOpen) return;
    const pk = P.patron_pack;
    this.showModal(`
      <div class="vt-head"><span class="vt-ico">${pk.icon}</span><div><small>REKLAMSIZ OYNA</small><b>${pk.title}</b></div></div>
      <ul class="st-lines up-lines">${pk.lines.map((l) => `<li>${l}</li>`).join('')}</ul>
      <p class="vt-note">Reklamsızlıkta ödüllü bonuslar reklam izlemeden, anında gelir.</p>`,
      [{ label: 'Şimdi değil' }, { label: 'Diğer paketler', fn: () => g.openPhone('hud', 'store') },
       { label: pk.price, cls: 'primary', fn: () => m.purchase(pk.id).then((ok) => ok && this.toast('Teşekkürler! Reklamlar kapandı.')) }], 'vt');
  }

  // ── v0.9 GÜN DÖNGÜSÜ ekranları (vitrin ile aynı premium dil) ──
  goalsHtml() {
    const D = this.g.days;
    const C = D.contract;
    return `<div class="dy-contract ${C?.done ? 'done' : ''}"><small>GÜNÜN SÖZLEŞMESİ · ${D.theme.icon} ${D.theme.name}</small>
        <b>${C ? C.desc : '—'}</b><div class="dy-bar"><i style="width:${C ? Math.min(100, (C.progress / C.target) * 100) : 0}%"></i></div>
        <span>${C ? `${Math.min(C.progress, C.target)}/${C.target}` : ''} · Ödül ${C ? fmtMoney(C.reward) : ''}${C?.up ? ` + ${C.up} UP` : ''}${C?.done ? ' · ✓ TAMAM' : ''}</span></div>
      <ul class="dy-goals">${D.goals.map((x) => { const d = GOALS[x.id]; return `<li class="${x.done ? 'done' : ''}"><i>${d.icon}</i><div><b>${d.desc(x.target)}</b>
        <div class="dy-bar"><i style="width:${Math.min(100, (x.progress / x.target) * 100)}%"></i></div></div><em>${x.done ? '✓' : `${Math.min(x.progress, x.target)}/${x.target}`}</em></li>`; }).join('')}</ul>
      <p class="vt-note">Her hedef ${fmtMoney(D.goalReward)} · üçü birden +1 Ustalık Puanı</p>`;
  }

  repHtml() {
    const B = this.g.business;
    return `<div class="dy-rep"><div><small>İTİBAR · SV.${B.repLevel}</small><b>${B.repName}</b></div><em>Müşteri akışı ×${B.repFlow().toFixed(2)}</em>
      <div class="dy-bar"><i style="width:${Math.round(B.repProgress * 100)}%"></i></div></div>`;
  }

  showMorning() {
    if (this.modalOpen) { setTimeout(() => this.showMorning(), 1500); return; }
    const g = this.g, D = g.days, A = g.ambient;
    this.showModal(`
      <div class="vt-head"><span class="vt-ico dy-sun">${D.theme.icon}</span><div><small>GÜNAYDIN · ${D.day + 1}. GÜN · ${A.clock}</small><b>${D.theme.name}</b></div></div>
      <p class="dy-desc">${D.theme.desc}</p>
      ${this.repHtml()}
      ${this.goalsHtml()}
      <p class="vt-note">Dükkan 07:00-23:00 açık. 22:30'da son müşteri, 23:00'te kapanış ve gün sonu raporu.${A.raining ? ' Bugün yağmur var: çamurlu müşteri bol.' : ''}</p>`,
      [{ label: 'Dükkanı aç', cls: 'primary' }], 'vt');
  }

  showToday() {
    const g = this.g, D = g.days, A = g.ambient;
    this.showModal(`
      <div class="vt-head"><span class="vt-ico dy-sun">${D.theme.icon}</span><div><small>${D.day + 1}. GÜN · ${A.clock} · ${A.phase.name} · ${A.weather.name}</small><b>Bugün</b></div></div>
      ${this.repHtml()}
      ${this.goalsHtml()}
      ${A.event ? `<p class="vt-note warn">${A.event.def.icon} ${A.event.def.name}: ${A.event.def.desc} (${Math.ceil(A.event.left)} sn)</p>` : ''}`,
      [{ label: 'Hava & olaylar', fn: () => g.openPhone('hud', 'weather') }, { label: 'Kapat', cls: 'primary' }], 'vt');
  }

  /**
   * v0.9a Gün Sonu = Vardiya Raporu (sade atölye fişi).
   * Yerleşim: başlık (vardiya · gün · saat/semt + gün mührü) → 3'lü özet şeridi (Teslim | Kazanç | Kaçan)
   *   → Günün İşi (pirinç rozet + araç adı, sağda kazanç) → kalem listesi (tek tip çizgi ikon · sol etiket · sağ değer)
   *   → not → eşit yükseklikte iki düğme (Faturalar · Yeni güne başla).
   */
  showDaySummary(sum) {
    const g = this.g, open = () => {
      if (this.modalOpen) { setTimeout(open, 800); return; }
      const goalsDone = sum.goals.filter((x) => x.done).length;
      const grade = sum.avg >= 4.5 ? 'Muhteşem bir gün!' : sum.avg >= 3.8 ? 'Güzel bir gün.' : sum.served ? 'Yarın daha iyi olacak.' : 'Sakin bir gün.';
      const ic = (id) => `<svg class="dr-i"><use href="#${id}"/></svg>`;
      const row = (icon, label, value, cls = '', sub = '') =>
        `<li class="${cls}">${ic(icon)}<span>${label}${sub ? `<small>${sub}</small>` : ''}</span><b>${value}</b></li>`;
      const C = sum.contract;
      const rows = [
        sum.rep ? row('i-trophy', `İtibar Sv.${sum.rep.level}`, `${sum.rep.today >= 0 ? '+' : ''}${sum.rep.today}`, sum.rep.today > 0 ? 'ok' : sum.rep.today < 0 ? 'bad' : '', sum.rep.name) : '',
        row('i-star', 'Müşteri puanı', sum.avg ? `${sum.avg.toFixed(1)} / 5` : '—'),
        row('i-check', 'Kusursuz iş', `${sum.perfect}`),
        row('i-people', 'Yeni takipçi', `+${Math.max(0, sum.followers)}`),
        row('i-doc', 'Günün sözleşmesi', C?.done ? `+${fmtMoney(C.reward)}` : `${C?.progress || 0}/${C?.target || 0}`, C?.done ? 'ok' : 'muted', C?.desc || ''),
        row('i-target', 'Günlük hedefler', `${goalsDone}/${sum.goals.length}`, goalsDone === sum.goals.length ? 'ok' : ''),
        row('i-receipt', 'Bugünün faturaları', sum.bills ? fmtMoney(sum.bills) : '—'),
        sum.unpaid ? row('i-alert', 'Ödenmemiş fatura', fmtMoney(sum.unpaid), 'bad') : '',
        sum.night ? row('i-hat', 'Gece vardiyası', `+${fmtMoney(sum.night)}`, 'ok') : '',
        sum.royalty ? row('i-doc', 'Franchise telifi (yarın)', `+${fmtMoney(sum.royalty)}`, 'ok') : '',
        sum.up ? row('i-trophy', 'Ustalık puanı', `+${sum.up}`, 'ok') : '',
      ].join('');
      const best = sum.best ? `<section class="dr-best">
          <span class="dr-seal" style="--car:${/^#[0-9a-f]{3,8}$/i.test(sum.best.color) ? sum.best.color : '#8a8f96'}">${ic('i-wrench')}<i></i></span>
          <div><small>Günün işi</small><b>${sum.best.name}</b></div><em>${fmtMoney(sum.best.value)}</em></section>` : '';
      this.showModal(`
        <header class="dr-head">
          <div><small>Vardiya raporu · ${g.ambient.clock} · ${g.districts.active.name.split(' / ')[0]}</small><h3>${grade}</h3></div>
          <span class="dr-day"><small>Gün</small><b>${sum.day + 1}</b></span>
        </header>
        <section class="dr-strip">
          <div><small>Teslim</small><b>${sum.served}</b></div>
          <div><small>Kazanç</small><b>${fmtMoney(sum.earned)}</b></div>
          <div><small>Kaçan</small><b class="${sum.lost ? 'bad' : ''}">${sum.lost}</b></div>
        </section>
        ${best}
        <ul class="dr-list">${rows}</ul>
        <p class="dr-note">Gece dükkan kapalı. Yarın yeni bir tema, sözleşme ve hedefler seni bekliyor.</p>`,
        // Faturalar: rapor kapanır, Giderler sekmesi açılır; panel KAPANINCA rapor geri gelir (üst üste binmez)
        [...(sum.unpaid ? [{ label: 'Faturalar', fn: () => { this.afterSheet = () => { sum.unpaid = g.business.unpaidTotal; open(); }; this.openManage('bill'); } }] : []),
         ...(sum.earned > 0 && g.monetization.canReward('day_end_x2') && !sum.doubled ? [{ label: `${g.monetization.rewardIcon()} Kazanç x2`, cls: 'ad', fn: async () => {
           if (await g.monetization.rewarded('day_end_x2')) { g.economy.add(sum.earned, 'ad_day'); sum.doubled = true; this.toast(`Günün kazancı ikiye katlandı: +${fmtMoney(sum.earned)}`); }
           open(); } }] : []),
         { label: 'Yeni güne başla', cls: 'primary', fn: () => g.days.nextDay(sum.night) }], 'vt dr');
    };
    open();
  }


  // ── Modallar ─────────────────────────────────────────────
  showModal(html, buttons, variant = '') {
    const { modal, modalCard } = this.el;
    modalCard.className = `modal-card ${variant}`;
    modalCard.innerHTML = `${html}<div class="modal-btns"></div>`;
    const row = modalCard.querySelector('.modal-btns');
    for (const b of buttons) {
      const btn = document.createElement('button');
      btn.className = `btn ${b.cls || ''}`; btn.innerHTML = b.label;
      btn.addEventListener('click', () => { modal.classList.add('hidden'); b.fn?.(); });
      row.appendChild(btn);
    }
    modal.classList.remove('hidden');
  }

  showOffline(amount, pendingTotal = 0) {
    const g = this.g, icon = g.monetization.rewardIcon();
    const extra = pendingTotal > 0 ? `<p class="sub">Yarım kalan işler tamamlandı: ${fmtMoney(pendingTotal)} bay'lerde seni bekliyor 💰</p>` : '';
    this.showModal(`<div class="big">💤</div><p>Sen yokken işçiler çalıştı</p><h2>${fmtMoney(amount)}</h2>${extra}`, [
      { label: 'Topla', cls: 'primary', fn: () => g.economy.add(amount, 'offline') },
      { label: `${icon} x2`, cls: 'ad', fn: async () => g.economy.add((await g.monetization.rewarded('offline_x2')) ? amount * 2 : amount, 'offline') },
    ]);
  }

  openShop() {
    const m = this.g.monetization;
    const items = Object.values(MONETIZATION.products).filter((p) => !m.ent[p.id]);
    const html = items.map((p) => `<div class="shop-item"><div class="big">${p.icon}</div><b>${p.title}</b><ul>${p.lines.map((l) => `<li>${l}</li>`).join('')}</ul></div>`).join('');
    this.showModal(`<div class="shop">${html}</div>`, [
      { label: 'Kapat' },
      ...items.map((p) => ({ label: p.price, cls: 'primary', fn: () => m.purchase(p.id) })),
    ]);
  }

  toast(text) {
    const t = document.createElement('div');
    t.className = 'toast'; t.textContent = text;
    while (this.el.toasts.children.length >= 2) this.el.toasts.firstChild.remove(); // en çok 2 bildirim üst üste
    this.el.toasts.appendChild(t);
    setTimeout(() => t.remove(), 1600);
  }

  // ── Öğretici eli (sıfır metin) ───────────────────────────
  showHand(x, y, mode) {
    const h = this.el.hand;
    h.style.left = `${x}px`; h.style.top = `${y}px`;
    h.className = mode;
  }
  hideHand() { this.el.hand.className = 'hidden'; }

  // ── Yardımcılar ──────────────────────────────────────────
  centerOf(el) {
    if (!el || el.classList.contains('hidden')) return null;
    const r = el.getBoundingClientRect();
    if (!r.width) return null;
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  center(id) { return this.centerOf(document.getElementById(id)); }
  cashAnchor() { return this.centerOf(this.el.cash) || { x: 60, y: 30 }; }

  punch(el, cls = 'punch') {
    if (!el) return;
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
  }
}

/** Vitrin aracı: yan silüet (renkli gövde, koyu camlar, krom jant) — emoji yerine tutarlı çizim. */
export function carSvg(color) {
  const c = /^#[0-9a-f]{3,8}$/i.test(color) ? color : '#8a8f96';
  return `<svg class="vt-carsvg" viewBox="0 0 120 52" aria-hidden="true">
    <ellipse cx="60" cy="47" rx="52" ry="3.2" fill="rgba(0,0,0,.45)"/>
    <path d="M8 36c0-6 3-9 9-10l14-3 13-10c3-2 6-3 10-3h20c5 0 8 1 11 4l9 9 12 2c4 1 6 4 6 8v4c0 2-1 3-3 3H11c-2 0-3-1-3-3Z" fill="${c}" stroke="rgba(0,0,0,.45)" stroke-width="1"/>
    <path d="M42 22l9-8c2-1 4-2 7-2h7v10ZM70 12h11c3 0 5 1 7 3l7 7H70Z" fill="#1b2533" opacity=".85"/>
    <path d="M12 30h96" stroke="rgba(255,255,255,.28)" stroke-width="1.2"/>
    <g fill="#14181e"><circle cx="31" cy="40" r="8"/><circle cx="91" cy="40" r="8"/></g>
    <g fill="#c9ced6"><circle cx="31" cy="40" r="4.2"/><circle cx="91" cy="40" r="4.2"/></g>
  </svg>`;
}

