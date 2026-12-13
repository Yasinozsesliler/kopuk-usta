import { PROJECTS, PARTS, CONDITIONS, DEAL_RULES, PROJECT_RULES } from '../config/projects.js';
import { RARITY } from '../config/vehicles.js';
import { REPAIRS } from '../config/services.js';
import { KEYS } from '../config/keys.js';
import { fmtMoney } from '../utils/math.js';
import { carSvg } from './UIController.js';

// v1.1 Ekspertiz + pazarlık ekranları (vitrin modalı ile aynı premium dil).
//   openListing(lid) — ilan: ekspertiz (₺ / 🔑) → teklif (%70/80/90) → karşı teklif / kabul / satıcı küser
//   openSale(uid)    — biten proje: alıcının teklifi → +%10/+%20/+%35 iste / kabul et → ya da artırma / vitrin
// Her eylem modalı yeniden çizer; modal kapanınca telefon (açıksa) tazelenir.
export class DealUI {
  constructor(game) { this.g = game; }

  refreshPhone() { const P = this.g.phone; if (P && !P.el.root.classList.contains('hidden')) P.render(); }
  wire(map) {
    const card = this.g.ui.el.modalCard;
    for (const [sel, fn] of Object.entries(map)) card.querySelectorAll(sel).forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation(); if (b.disabled) return; this.g.audio.init(); this.g.audio.pop(); fn(b);
    }));
  }
  dots(n, max) { return `<span class="dl-dots">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`; }

  // ── İlan (satın alma) ──
  openListing(lid, flash = '') {
    const g = this.g, P = g.projects, l = P.listing(lid);
    if (!l) { this.refreshPhone(); return; }
    const d = PROJECTS[l.id], C = CONDITIONS[l.cond], R = DEAL_RULES;
    const baseVal = Math.round(d.value * g.mastery.mult('project') * g.districts.rewardMult());
    const condHtml = l.inspected >= 1
      ? `<div class="dl-cond ${l.cond}"><span>${C.icon}</span><div><small>EKSPERTİZ NOTU</small><b>${C.name}</b><em>${C.note}</em></div></div>`
      : `<div class="dl-cond unk"><span>?</span><div><small>DURUM</small><b>Bilinmiyor</b><em>Ekspertiz yapmadan alırsan sürprizlere hazır ol.</em></div></div>`;
    const deep = l.inspected >= 2
      ? `<div class="dl-deep"><small>DETAYLI RAPOR</small>${l.extra.length ? l.extra.map((x) => `<span>${REPAIRS[x].icon} ${REPAIRS[x].name}</span>`).join('') : '<span>✓ Gizli arıza yok</span>'}
          <b>Gerçek değer ≈ ${fmtMoney(Math.round(baseVal * C.valueMult))}</b></div>` : '';
    const valTxt = l.inspected >= 2 ? '' : `<span>Piyasa değeri ${fmtMoney(Math.round(baseVal * 0.85))}–${fmtMoney(Math.round(baseVal * 1.12))}</span>`;
    const lev = l.inspected >= 1 && l.cond === 'kotu' ? '<p class="vt-note ok">Raporu satıcıya gösterdin: taban fiyatı %10 düştü.</p>' : '';
    const hint = l.hint ? (() => { const [a, b] = P.hintRange(l); return `<p class="vt-note">🔑 İpucu: satıcı ${fmtMoney(a)}–${fmtMoney(b)} altına inmez.</p>`; })() : '';
    const insp = l.walked ? '' : `<div class="dl-acts">
        <button class="dl-b" data-ins="0" ${l.inspected >= 1 ? 'disabled' : ''}><small>Temel ekspertiz</small><b>${l.inspected >= 1 ? '✓ Yapıldı' : fmtMoney(P.inspectFee(l))}</b></button>
        <button class="dl-b key" data-ins="1" ${l.inspected >= 2 ? 'disabled' : ''}><small>Detaylı rapor</small><b>${l.inspected >= 2 ? '✓ Yapıldı' : `🔑 ${KEYS.cost.deepInspect}`}</b></button>
        <button class="dl-b key" data-hint ${l.hint ? 'disabled' : ''}><small>Satıcıyı oku</small><b>${l.hint ? '✓' : `🔑 ${KEYS.cost.hint}`}</b></button></div>`;
    const price = l.counter ?? l.ask;
    const offers = l.walked ? '' : `<div class="dl-offers"><small>TEKLİFİN</small>${R.offers.map((p) => `<button class="dl-o" data-off="${p}"><b>${fmtMoney(P.round50(l.ask * p))}</b><span>%${Math.round(p * 100)}</span></button>`).join('')}</div>`;
    const head = `<div class="vt-head"><span class="vt-ico"><svg><use href="#i-car"/></svg></span><div><small>İLAN · ${RARITY[d.rarity].name.toLocaleUpperCase('tr')}</small><b>${d.name}</b></div></div>`;
    const html = `${head}
      <div class="vt-car">${carSvg(d.color)}</div>
      <div class="dl-price"><div><small>${l.counter ? 'SATICININ SON SÖZÜ' : 'İSTEK FİYATI'}</small><b>${fmtMoney(price)}</b>${l.counter ? `<s>${fmtMoney(l.ask)}</s>` : ''}</div>
        <div><small>SABIR</small>${this.dots(l.patience, R.patience)}</div></div>
      ${valTxt ? `<div class="dl-val">${valTxt}${d.needs ? `<span>${PARTS[d.needs].icon} ${PARTS[d.needs].name} gerekir</span>` : ''}</div>` : ''}
      ${condHtml}${deep}${lev}${hint}
      ${flash ? `<p class="dl-flash ${flash.cls}">${flash.text}</p>` : ''}
      ${l.walked ? '<p class="vt-note warn">Satıcı küstü, telefonu kapattı. Yarın yeni ilanlar gelir.</p>' : `${insp}${offers}`}`;
    const btns = l.walked ? [{ label: 'Kapat', cls: 'primary', fn: () => this.refreshPhone() }]
      : [{ label: 'Vazgeç', fn: () => this.refreshPhone() },
        { label: `${l.counter ? 'Son sözü kabul et' : 'İstek fiyatına al'} · ${fmtMoney(price)}`, cls: g.economy.canAfford(price) ? 'primary' : '', fn: () => this.result(lid, P.buyAtAsk(lid)) }];
    g.ui.showModal(html, btns, 'vt dl');
    this.wire({
      '[data-ins]': (b) => { const deepB = b.dataset.ins === '1'; if (!P.inspect(lid, deepB)) { g.audio.deny(); return this.openListing(lid, { cls: 'bad', text: deepB ? '🔑 Anahtarın yetmiyor (Mağaza > Anahtar)' : 'Bakiye yetersiz' }); }
        this.openListing(lid, { cls: 'ok', text: deepB ? '📋 Detaylı rapor geldi' : `📋 Ekspertiz: ${CONDITIONS[l.cond].name}` }); },
      '[data-hint]': () => { if (!P.hint(lid)) { g.audio.deny(); return this.openListing(lid, { cls: 'bad', text: '🔑 Anahtarın yetmiyor' }); } this.openListing(lid); },
      '[data-off]': (b) => this.result(lid, P.offer(lid, Number(b.dataset.off)), true),
    });
  }

  result(lid, r, fromOffer = false) {
    const g = this.g;
    if (r.result === 'accept') { g.audio.chime(); g.haptics?.success?.(); this.closeTo(`🤝 Anlaştınız: ${fmtMoney(r.price)}! Projelerim'de seni bekliyor.`, 'mine'); return; }
    if (r.result === 'cash') { g.audio.deny(); this.openListing(lid, { cls: 'bad', text: `${fmtMoney(r.price - g.economy.cash)} eksik` }); return; }
    if (r.result === 'full') { g.audio.deny(); this.openListing(lid, { cls: 'bad', text: `En fazla ${PROJECT_RULES.maxOwned} proje. Önce birini bitir.` }); return; }
    if (r.result === 'counter') { this.openListing(lid, { cls: '', text: `"Olmaz usta, ${fmtMoney(r.price)} son sözüm."` }); return; }
    g.audio.deny(); this.openListing(lid, fromOffer ? { cls: 'bad', text: '"Sen benimle dalga mı geçiyorsun?" Satıcı gitti.' } : '');
  }
  closeTo(text, tab) {
    const g = this.g;
    g.ui.el.modal.classList.add('hidden');
    if (tab) g.phone.marketTab = tab;
    this.refreshPhone();
    g.ui.toast(text);
  }

  // ── Satış pazarlığı (proje bitti) ──
  openSale(uid, flash = '') {
    const g = this.g, P = g.projects, s = P.startSale(uid);
    if (!s) return;
    const p = P.owned.find((o) => o.uid === uid), d = PROJECTS[p.id], S = DEAL_RULES.sell;
    if (s.gone) {
      g.ui.showModal(`<div class="vt-head"><span class="vt-ico">🚶</span><div><small>ÖZEL ALICI</small><b>Alıcı vazgeçti</b></div></div>
        <p class="dl-flash bad">"Bu paraya Almanya'dan getiririm!" diyerek gitti.</p><p class="vt-note">Aracı açık artırmaya çıkarabilir ya da vitrine koyabilirsin.</p>`,
        [{ label: 'Diğer seçenekler', cls: 'primary', fn: () => g.ui.showProjectDecision(p, true) }], 'vt dl');
      return;
    }
    const html = `<div class="vt-head"><span class="vt-ico">🤝</span><div><small>ÖZEL ALICI · PAZARLIK</small><b>${d.name}</b></div></div>
      <div class="vt-car">${carSvg(d.color)}</div>
      <div class="dl-price"><div><small>ALICININ TEKLİFİ</small><b>${fmtMoney(s.offer)}</b>${s.last ? `<s>istediğin ${fmtMoney(s.last)}</s>` : ''}</div>
        <div><small>SABIR</small>${this.dots(s.patience, S.patience)}</div></div>
      <div class="dl-val"><span>Ekspertiz değeri ${fmtMoney(s.val)}</span><span>${CONDITIONS[p.cond]?.icon || ''} ${CONDITIONS[p.cond]?.name || ''}${p.perfect ? ' · Kusursuz işçilik' : ''}</span></div>
      ${flash ? `<p class="dl-flash ${flash.cls}">${flash.text}</p>` : ''}
      <div class="dl-offers"><small>İSTEDİĞİN</small>${S.asks.map((m) => `<button class="dl-o" data-ask="${m}"><b>${fmtMoney(P.round50(s.val * m))}</b><span>+%${Math.round((m - 1) * 100)}</span></button>`).join('')}</div>
      <p class="vt-note">Çok yüksek istersen alıcı gidebilir. Her ret sabrını azaltır.</p>`;
    g.ui.showModal(html, [
      { label: 'Geri', fn: () => g.ui.showProjectDecision(p) },
      { label: `Kabul · ${fmtMoney(s.offer)}`, cls: 'primary', fn: () => { const t = P.acceptSale(); if (t) { g.audio.chime(); g.ui.toast(t); } this.refreshPhone(); } },
    ], 'vt dl');
    this.wire({ '[data-ask]': (b) => {
      const r = P.askSale(Number(b.dataset.ask));
      if (r.result === 'accept') { g.audio.chime(); g.ui.el.modal.classList.add('hidden'); g.ui.toast(r.text); this.refreshPhone(); return; }
      if (r.result === 'counter') { this.openSale(uid, { cls: '', text: `"${fmtMoney(r.price)} verebilirim, daha fazla olmaz."` }); return; }
      g.audio.deny(); this.openSale(uid);
    } });
  }
}
