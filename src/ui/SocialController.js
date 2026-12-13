import { SOCIAL } from '../config/social.js';
import { SHOP_OPTIONS } from '../config/districts.js';
import { renderPhoto } from '../game/PhotoRenderer.js';
import { ShopTextures } from '../game/TextureFactory.js';
import { fmtMoney } from '../utils/math.js';

// Köpükgram arayüzü (Instagram benzeri, oyunun lacivert/altın dilinde).
//
//   ┌ ‹  Köpükgram                         ❤️ n ┐
//   │ (amblem)  @kullanici ✓   Gönderi | Takipçi | Takip
//   │ Bio · Ün bonusu: müşteri +%x · sıradaki eşik çubuğu
//   │ [Yeni paylaşım] ○ ○ ○  ← son bitirilen araçlar (hikâye halkaları)
//   │ ▦ ▦ ▦  gönderi ızgarası (kare fotoğraflar, beğeni sayısı)
//   └ Paylaşım ekranı: büyük önizleme · filtre çipleri · açıklama önerileri · Tahmini erişim · [PAYLAŞ]
//     Gönderi detayı: başlık, fotoğraf, ❤️ beğeni, açıklama, yorumlar
//
// HUD: sol altta 📸 düğmesi (yeni beğeni rozeti) + araç bitince "📸 Paylaş!" balonu.
const esc = (t) => String(t).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

export class SocialController {
  constructor(game) {
    this.g = game;
    this.from = 'hud';
    this.build();
    game.bus.on('social:shot', () => this.refreshHud(true));
    game.bus.on('social:milestone', ({ m }) => { game.ui.toast(`🎉 ${m.label} · +${fmtMoney(m.cash)}`); game.audio.chime(); game.haptics.success(); });
  }

  build() {
    const ui = document.getElementById('ui');
    ui.insertAdjacentHTML('beforeend', `
      <button id="socialBtn" class="btn" aria-label="${SOCIAL.appName}">
        <svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.3" cy="6.7" r="1.3" fill="currentColor"/></svg>
        <span id="socialBadge" class="badge hidden">0</span>
      </button>
      <button id="shotBubble" class="btn hidden">📸 Paylaş!</button>
      <div id="socialScreen" class="screen hidden">
        <header class="kg-head">
          <button id="kgBack" class="btn round-btn" aria-label="Geri"><svg viewBox="0 0 24 24"><path d="M15 5 8 12l7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
          <b class="kg-logo">${SOCIAL.appName}</b>
          <span class="kg-heart">❤️ <span id="kgHeart">0</span></span>
        </header>
        <div class="kg-body" id="kgBody"></div>
        <div id="kgSheet" class="kg-sheet hidden"></div>
      </div>`);
    const $ = (id) => document.getElementById(id);
    this.el = { btn: $('socialBtn'), badge: $('socialBadge'), bubble: $('shotBubble'), screen: $('socialScreen'), back: $('kgBack'),
      heart: $('kgHeart'), body: $('kgBody'), sheet: $('kgSheet') };
    const tap = (el, fn) => el.addEventListener('click', (e) => { e.stopPropagation(); this.g.audio.init(); this.g.audio.pop(); fn(e); });
    tap(this.el.btn, () => this.g.openSocial('hud'));
    tap(this.el.bubble, () => this.g.openSocial('hud', this.g.social.shot?.job));
    tap(this.el.back, () => this.close());
  }

  // ── HUD ──────────────────────────────────────────────────
  refreshHud(pop) {
    const S = this.g.social;
    this.el.badge.textContent = S.unseen > 999 ? '999+' : S.unseen;
    this.el.badge.classList.toggle('hidden', S.unseen <= 0);
    const show = !!S.shot && this.g.fsm.is('playing') && !this.g.report?.open;   // v0.8: İş Raporu açıkken paylaşım oradan
    this.el.bubble.classList.toggle('hidden', !show);
    if (pop && show) this.g.ui.punch(this.el.bubble);
  }

  // ── Ekran ────────────────────────────────────────────────
  open(from = 'hud', job = null) {
    this.from = from;
    this.direct = !!job;   // v0.8a: İş Raporu / balondan doğrudan paylaşım → paylaşınca oyuna dön
    this.el.screen.classList.remove('hidden');
    this.g.social.unseen = 0;
    this.render();
    if (job) this.compose(job);
  }

  hide() { this.el.screen.classList.add('hidden'); this.el.sheet.classList.add('hidden'); }

  close() {
    this.hide();
    if (this.from === 'phone') this.g.phone.open(this.g.phone.from);   // v0.7: telefondan açıldıysa telefona dön
    else if (this.from === 'menu') this.g.menu.show(); else this.g.play();
  }

  avatar(size) {
    const D = this.g.districts, sh = D.shop();
    const cv = document.createElement('canvas'), dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = cv.height = size * dpr; cv.style.width = cv.style.height = `${size}px`;
    const c = cv.getContext('2d'); c.scale(dpr, dpr);
    const P = SHOP_OPTIONS.primary[sh.primary].hex, A = SHOP_OPTIONS.accent[sh.accent].hex;
    c.save(); c.beginPath(); c.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); c.clip();
    ShopTextures.pattern(c, sh.pattern, 0, 0, size, size, P, A);
    c.restore();
    ShopTextures.emblem(c, sh.emblem, size / 2, size / 2, size * 0.3, A);
    return cv;
  }

  render() {
    const g = this.g, S = g.social, D = g.districts, nm = S.nextMilestone();
    const prev = [...SOCIAL.milestones].reverse().find((m) => S.followers >= m.f)?.f || 0;
    const pct = nm ? Math.min(100, ((S.followers - prev) / (nm.f - prev)) * 100) : 100;
    const k = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace('.', ',')}Mn` : n >= 1e4 ? `${Math.round(n / 1e3)}B` : n >= 1e3 ? `${(n / 1e3).toFixed(1).replace('.', ',')}B` : `${n}`);
    this.el.heart.textContent = k(S.posts.reduce((a, p) => a + p.likes, 0));
    const recent = S.recent.filter((j) => !S.posts.some((p) => p.job === j.id));
    this.el.body.innerHTML = `
      <section class="kg-profile">
        <div class="kg-ava" id="kgAva"></div>
        <div class="kg-stats">
          <div><b>${S.posts.length}</b><small>Gönderi</small></div>
          <div><b>${k(S.followers)}</b><small>Takipçi</small></div>
          <div><b>128</b><small>Takip</small></div>
        </div>
      </section>
      <div class="kg-user">@${esc(S.username())}${S.verified ? ' <span class="tick">✓</span>' : ''}</div>
      <div class="kg-bio">${esc(D.brandName())} · ${D.active.icon} ${esc(D.active.name)}<br>🧽 Kusursuz işçilik · 🔧 hurda yenileme · randevu DM</div>
      <div class="kg-fame"><span>⭐ Ün bonusu: müşteri <b>+%${S.flowPct()}</b></span>
        <span>${nm ? `${k(S.followers)}/${k(nm.f)} → ${esc(nm.label)}` : 'Tüm eşikler tamam'}</span>
        <i style="width:${pct}%"></i></div>
      <section class="kg-new">
        <b>Yeni paylaşım</b>
        <div class="kg-stories">${recent.length ? recent.map((j) => `<button class="btn story" data-job="${j.id}"><canvas></canvas><small>${j.perfect ? '💯' : j.rarity === 'rare' ? '💎' : '📸'}</small></button>`).join('')
          : '<p class="kg-empty">Bir araç bitir, fotoğrafı burada çıksın 📸</p>'}</div>
      </section>
      <section class="kg-grid">${S.posts.map((p) => `<button class="btn cell" data-post="${p.id}"><canvas></canvas><span>❤️ ${k(p.likes)}</span></button>`).join('')
        || '<p class="kg-empty">Henüz gönderi yok. İlk paylaşımın takipçi getirir!</p>'}</section>`;
    this.el.body.querySelector('#kgAva').appendChild(this.avatar(78));
    const brand = D.brandName(), shop = D.shop();
    this.el.body.querySelectorAll('.story').forEach((b) => {
      const job = S.recent.find((j) => j.id === +b.dataset.job);
      this.paint(b.querySelector('canvas'), { ...job, filter: 'normal' }, 64, brand, shop);
      b.addEventListener('click', (e) => { e.stopPropagation(); g.audio.pop(); this.compose(job); });
    });
    this.el.body.querySelectorAll('.cell').forEach((b) => {
      const post = S.posts.find((p) => p.id === b.dataset.post);
      this.paint(b.querySelector('canvas'), post, 120, brand, shop);
      b.addEventListener('click', (e) => { e.stopPropagation(); g.audio.pop(); this.detail(post); });
    });
  }

  paint(cv, post, size, brand, shop) {
    const img = renderPhoto(post, size, brand, shop);
    cv.width = img.width; cv.height = img.height;
    cv.getContext('2d').drawImage(img, 0, 0);
  }

  // ── Paylaşım ekranı ──────────────────────────────────────
  compose(job) {
    const g = this.g, S = g.social;
    let caps = S.captionsFor(job);   // v0.9: her açılışta farklı; "Başka öner" ile yenilenir
    const st = { filter: 'normal', caption: caps[0] };
    const draw = () => {
      const big = this.el.sheet.querySelector('#kgPreview');
      this.paint(big, { ...job, filter: st.filter }, 320, g.districts.brandName(), g.districts.shop());
      this.el.sheet.querySelectorAll('[data-filter]').forEach((b) => b.classList.toggle('on', b.dataset.filter === st.filter));
      this.el.sheet.querySelectorAll('[data-cap]').forEach((b) => b.classList.toggle('on', +b.dataset.cap === caps.indexOf(st.caption)));
      this.el.sheet.querySelector('#kgReach').textContent = `~${S.estimate(job, st)} beğeni · ~${Math.round(S.estimate(job, st) * SOCIAL.base.followerConv)} takipçi`;
      this.el.sheet.querySelector('#kgFresh').classList.toggle('hidden', S.freshness() >= 1);
    };
    this.el.sheet.innerHTML = `
      <div class="kg-card">
        <div class="kg-sheet-head"><b>Yeni gönderi</b><button class="btn x" id="kgClose">✕</button></div>
        <canvas id="kgPreview" class="kg-photo"></canvas>
        <div class="kg-row">${Object.entries(SOCIAL.filters).map(([k, f]) => `<button class="btn fchip" data-filter="${k}">${f.name}</button>`).join('')}</div>
        <div class="kg-caps" id="kgCaps"></div>
        <button class="btn kg-reroll" id="kgReroll">🎲 Başka açıklama öner</button>
        <div class="kg-reach">Tahmini erişim: <b id="kgReach"></b> <small id="kgFresh" class="hidden">· az önce paylaştın, erişim düşük</small></div>
        <button class="btn gold-btn" id="kgShare">PAYLAŞ</button>
      </div>`;
    this.el.sheet.classList.remove('hidden');
    this.el.sheet.querySelector('#kgClose').addEventListener('click', (e) => { e.stopPropagation(); this.el.sheet.classList.add('hidden'); });
    this.el.sheet.querySelectorAll('[data-filter]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); g.audio.pop(); st.filter = b.dataset.filter; draw(); }));
    const renderCaps = () => {
      const box = this.el.sheet.querySelector('#kgCaps');
      box.innerHTML = caps.map((c, i) => `<button class="btn cap" data-cap="${i}">${esc(c)}</button>`).join('');
      box.querySelectorAll('[data-cap]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); g.audio.pop(); st.caption = caps[+b.dataset.cap]; draw(); }));
    };
    renderCaps();
    this.el.sheet.querySelector('#kgReroll').addEventListener('click', (e) => { e.stopPropagation(); g.audio.pop(); caps = S.captionsFor(job); st.caption = caps[0]; renderCaps(); draw(); });
    this.el.sheet.querySelector('#kgShare').addEventListener('click', (e) => {
      e.stopPropagation();
      const post = S.share(job, st);
      if (!post) { g.audio.deny(); g.ui.toast('Bu araç zaten paylaşıldı'); return; }
      g.audio.chime(); g.haptics.success();
      this.el.sheet.classList.add('hidden');
      g.ui.toast('📸 Paylaşıldı! Beğeniler geliyor…');
      if (this.direct) { this.direct = false; this.close(); return; }   // doğrudan paylaşım: oyuna / teslim kartına dön
      this.render();
    });
    requestAnimationFrame(draw);
  }

  // ── Gönderi detayı ───────────────────────────────────────
  detail(post) {
    const g = this.g, S = g.social;
    const upd = () => {
      const k = this.el.sheet.querySelector('#kgLikes');
      if (!k || this.el.sheet.classList.contains('hidden')) return;
      k.textContent = post.likes;
      const cs = S.commentsFor(post), total = post.cCount || cs.length;
      this.el.sheet.querySelector('#kgComments').innerHTML = (total > cs.length ? `<small class="kg-more">${total} yorumun en yenileri</small>` : '')
        + cs.map((c) => `<p class="${c.brand ? 'brand' : ''}"><b>${esc(c.u)}</b> ${esc(c.t)}</p>`).join('');
      setTimeout(upd, 1000);
    };
    const ago = Math.max(1, Math.round((Date.now() - post.at) / 60000));
    this.el.sheet.innerHTML = `
      <div class="kg-card">
        <div class="kg-sheet-head"><span class="kg-mini" id="kgMini"></span><b>@${esc(S.username())}${S.verified ? ' <span class="tick">✓</span>' : ''}<small>${esc(S.districtName(post.district))}</small></b><button class="btn x" id="kgClose">✕</button></div>
        <canvas id="kgPhoto" class="kg-photo"></canvas>
        <div class="kg-likes">❤️ <b id="kgLikes">${post.likes}</b> beğeni · <small>${ago < 60 ? `${ago} dk önce` : `${Math.round(ago / 60)} sa önce`}</small></div>
        <p class="kg-cap"><b>@${esc(S.username())}</b> ${esc(post.caption)}</p>
        <div class="kg-comments" id="kgComments"></div>
      </div>`;
    this.el.sheet.querySelector('#kgMini').appendChild(this.avatar(30));
    this.paint(this.el.sheet.querySelector('#kgPhoto'), post, 320, g.districts.brandName(), g.districts.shop());
    this.el.sheet.classList.remove('hidden');
    this.el.sheet.querySelector('#kgClose').addEventListener('click', (e) => { e.stopPropagation(); this.el.sheet.classList.add('hidden'); this.render(); });
    upd();
  }
}
