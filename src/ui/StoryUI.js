import { ARCS, CAST } from '../config/story.js';
import { fmtMoney } from '../utils/math.js';

// v1.2 Hikâye arayüzü:
//   • Diyalog sahnesi (#dialog): portre + isim + daktilo metin; dokun → hızlandır/ilerle; "Atla"
//   • Hikâye ekranı (#storyScreen, ana menüden): arklar → bölümler (durum, görevler, başla/devam/bitir)
//   • Oyun içi çip (#storyChip): aktif bölümün ilerlemesi; dokun → bölüm kartı
const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

export class StoryUI {
  constructor(game) {
    this.g = game; this.S = game.story;
    const ui = document.getElementById('ui');
    // Diyalog
    const d = document.createElement('div');
    d.id = 'dialog'; d.className = 'hidden';
    d.innerHTML = `<div class="dg-dim"></div><button class="dg-skip" id="dgSkip">Atla ›</button>
      <div class="dg-box"><div class="dg-por"><span id="dgAva"></span></div>
        <div class="dg-body"><div class="dg-name"><b id="dgName"></b><small id="dgRole"></small></div><p id="dgText"></p><div class="dg-choices" id="dgChoices"></div><i class="dg-next">▼</i></div></div>`;
    ui.appendChild(d);
    this.dg = { root: d, ava: d.querySelector('#dgAva'), name: d.querySelector('#dgName'), role: d.querySelector('#dgRole'), text: d.querySelector('#dgText'), choices: d.querySelector('#dgChoices') };
    d.addEventListener('click', (e) => {
      e.stopPropagation();
      const c = e.target.closest('[data-pick]');
      if (c) { game.audio.pop(); this.pick(Number(c.dataset.pick)); return; }
      if (this.choosing) return;                       // seçim bekleniyor: dokunmak geçmez
      if (e.target.id === 'dgSkip') { game.audio.pop(); this.skip(); } else this.advance();
    });
    d.addEventListener('pointerdown', (e) => e.stopPropagation());
    // Hikâye ekranı
    const s = document.createElement('div');
    s.id = 'storyScreen'; s.className = 'screen hidden';
    s.innerHTML = `<header class="mhead"><button class="btn round-btn" id="stBack" aria-label="Geri"><svg viewBox="0 0 24 24"><path d="M15 5 8 12l7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      <div class="title-plate"><span class="orn">✦</span><b>HİKÂYE</b><span class="orn">✦</span></div><span class="st-prog" id="stProg"></span></header>
      <div class="st-list" id="stList"></div>`;
    ui.appendChild(s);
    this.scr = s; this.list = s.querySelector('#stList');
    s.querySelector('#stBack').addEventListener('click', (e) => { e.stopPropagation(); game.audio.pop(); this.hideScreen(); game.menu.show(); });
    this.list.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ch]'); if (!b || b.disabled) return;
      e.stopPropagation(); game.audio.init(); game.audio.pop(); this.openChapter(b.dataset.ch, 'menu');
    });
    // Oyun içi çip
    const c = document.createElement('button');
    c.id = 'storyChip'; c.className = 'btn hidden';
    ui.appendChild(c);
    c.addEventListener('click', (e) => { e.stopPropagation(); game.audio.init(); game.audio.pop(); const id = this.S.active?.id || this.S.next()?.id; if (id) this.openChapter(id, 'game'); });
    this.chip = c; this.chipT = 0;
  }

  // ── Diyalog ──
  /** key: seçim kimliklerinin ön eki (bölüm id + giriş/kapanış) · replay: daha önce verilen cevaplar tekrar sorulmaz */
  play(lines, onDone, key = 'x', replay = false) {
    if (!lines?.length) { onDone?.(); return; }
    this.lines = [...lines]; this.li = -1; this.onDone = onDone; this.key = key; this.replay = replay; this.choosing = null;
    this.pausedGame = this.g.fsm.is('playing');
    if (this.pausedGame) { this.g.input.cancel(); this.g.pauseForAd(true); }
    this.dg.root.classList.remove('hidden');
    this.advance();
  }
  advance() {
    if (this.typing) { clearInterval(this.typing); this.typing = null; this.dg.text.textContent = this.full; return; }
    this.li++;
    if (this.li >= this.lines.length) { this.endDialog(); return; }
    const L = this.lines[this.li];
    if (L.choose) { this.ask(L); return; }
    this.say(L);
  }
  say(L) {
    const who = CAST[L.c] || CAST.me, me = L.c === 'me';
    this.dg.choices.innerHTML = ''; this.dg.root.classList.remove('choosing');
    const brand = this.g.districts.brandName();
    this.dg.root.classList.toggle('me', me);
    this.dg.root.style.setProperty('--dg', who.color);
    this.dg.ava.textContent = who.avatar;
    this.dg.name.textContent = me ? (brand ? `Sen · ${brand}` : 'Sen') : who.name;
    this.dg.role.textContent = me ? '' : who.role || '';
    this.full = this.S.fill(L.t);
    this.dg.text.textContent = '';
    let k = 0; const chars = Array.from(this.full);
    this.g.audio.tick?.();
    this.typing = setInterval(() => {
      k += 2; this.dg.text.textContent = chars.slice(0, k).join('');
      if (k >= chars.length) { clearInterval(this.typing); this.typing = null; }
    }, 22);
  }
  /** Seçim satırı: cevaplar düğme olarak çıkar; tekrar izlemede önceki cevap kendiliğinden söylenir */
  ask(L) {
    const k = `${this.key}:${this.li}`, prev = this.S.picks[k];
    if (this.replay && prev != null && L.choose[prev]) { const c = L.choose[prev]; this.lines.splice(this.li + 1, 0, ...(c.then || [])); this.say({ c: 'me', t: c.t }); return; }
    this.choosing = { L, k };
    const who = CAST.me, brand = this.g.districts.brandName();
    this.dg.root.classList.add('me', 'choosing');
    this.dg.root.style.setProperty('--dg', who.color);
    this.dg.ava.textContent = who.avatar;
    this.dg.name.textContent = brand ? `Sen · ${brand}` : 'Sen';
    this.dg.role.textContent = 'Ne diyeceksin?';
    this.dg.text.textContent = '';
    this.dg.choices.innerHTML = L.choose.map((c, i) => `<button class="dg-ch" data-pick="${i}"><i>${i + 1}</i><span>${esc(this.S.fill(c.t))}</span></button>`).join('');
  }
  pick(i) {
    const ch = this.choosing; if (!ch) return;
    const c = ch.L.choose[i]; if (!c) return;
    this.choosing = null;
    const notes = this.replay ? [] : this.S.choose(ch.k, i, c);
    for (const n of notes) this.g.ui.toast(`💬 ${n}`);
    this.lines.splice(this.li + 1, 0, ...(c.then || []));
    this.say({ c: 'me', t: c.t });
  }
  /** Atla: kalan satırlardaki ilk seçime kadar atlar (seçimler atlanamaz) */
  skip() {
    if (this.typing) { clearInterval(this.typing); this.typing = null; }
    const j = this.lines.findIndex((L, idx) => idx > this.li && L.choose);
    if (j < 0) { this.endDialog(); return; }
    this.li = j - 1; this.advance();
  }

  endDialog() {
    if (this.typing) { clearInterval(this.typing); this.typing = null; }
    this.dg.root.classList.add('hidden');
    if (this.pausedGame) { this.pausedGame = false; this.g.pauseForAd(false); }
    const f = this.onDone; this.onDone = null; f?.();
  }
  get dialogOpen() { return !this.dg.root.classList.contains('hidden'); }

  // ── Hikâye ekranı ──
  openScreen() {
    this.g.menu.hideAll();
    this.scr.classList.remove('hidden');
    this.renderScreen();
  }
  hideScreen() { this.scr.classList.add('hidden'); }
  renderScreen() {
    const S = this.S;
    this.scr.querySelector('#stProg').textContent = S.progressText();
    const met = Object.keys(S.rel).filter((k) => CAST[k]);
    const rel = met.length ? `<article class="st-rel"><small>İLİŞKİLER · seçimlerin hatırlanıyor</small><div>${met.map((k) => { const v = S.rel[k];
      return `<span style="--dg:${CAST[k].color}"><i>${CAST[k].avatar}</i><b>${esc(CAST[k].name)}</b><em class="${v > 0 ? 'up' : v < 0 ? 'down' : ''}">${v > 0 ? '❤'.repeat(Math.min(3, v)) : v < 0 ? '💢'.repeat(Math.min(3, -v)) : '·'}</em></span>`; }).join('')}</div></article>` : '';
    this.list.innerHTML = rel + ARCS.map((a) => {
      const lock = S.arcLock(a), done = S.arcDone(a);
      const chs = a.chapters.map((c, i) => {
        const isDone = S.done.includes(c.id), act = S.active?.id === c.id, nxt = !lock && !isDone && !act && S.next()?.id === c.id && !S.active;
        const st = isDone ? '✓' : act ? (S.ready ? '!' : `${S.doneCount()}/${c.goals.length}`) : nxt ? '▶' : '🔒';
        return `<button class="st-ch ${isDone ? 'done' : act ? 'act' : nxt ? 'next' : 'lock'}" data-ch="${c.id}" ${isDone || act || nxt ? '' : 'disabled'}>
          <i>${i + 1}</i><span>${esc(c.title)}</span><em>${st}</em></button>`;
      }).join('');
      return `<article class="st-arc ${lock ? 'locked' : ''} ${done ? 'done' : ''}">
        <div class="st-ah"><span class="st-ai">${a.icon}</span><div><small>${a.no}. HİKÂYE · ${esc(a.place)}</small><b>${esc(a.title)}</b></div>${done ? '<em class="st-badge">TAMAM</em>' : ''}</div>
        <p>${esc(a.blurb)}</p>
        ${lock ? `<div class="st-lock">🔒 ${esc(lock)}</div>` : `<div class="st-chs">${chs}</div>`}
      </article>`;
    }).join('');
  }

  // ── Bölüm kartı ──
  openChapter(id, from = 'game') {
    const g = this.g, S = this.S, info = S.chapter(id);
    if (!info) return;
    const { arc, ch, idx } = info, isActive = S.active?.id === id;
    const cast = [...new Set([...ch.intro, ...(ch.outro || [])].map((l) => l.c).filter((c) => c !== 'me'))].map((c) => CAST[c]);
    const goals = isActive ? S.goals() : ch.goals.map((gl, i) => ({ ...S.resolve(gl), i, v: 0, done: false }));
    const rw = S.reward(ch), rwText = [rw.cash && `💵 ${fmtMoney(Math.round(rw.cash * g.districts.rewardMult()))}`, rw.keys && `🔑 ${rw.keys}`, rw.up && `⭐ ${rw.up} UP`,
      rw.freeWorkers && `👷 ${rw.freeWorkers}`, rw.theme && '🎨 Tema', rw.title && `🏅 ${rw.title}`].filter(Boolean).join(' · ');
    const goalHtml = goals.map((x) => {
      const pay = x.type === 'pay' && isActive && !x.done;
      const pct = Math.round((x.v / x.n) * 100);
      return `<li class="${x.done ? 'ok' : ''}"><i>${x.done ? '✓' : ''}</i><div><b>${esc(x.text)}</b>
        ${x.type === 'pay' ? `<small>${fmtMoney(x.n)}</small>` : x.n > 1 ? `<div class="dy-bar"><i style="width:${pct}%"></i></div><small>${x.type === 'earn' ? `${fmtMoney(x.v)} / ${fmtMoney(x.n)}` : `${x.v}/${x.n}`}</small>` : ''}</div>
        ${pay ? `<button class="sg-pay ${g.economy.canAfford(x.n) ? 'afford' : ''}" data-pay="${x.i}">Öde</button>` : ''}</li>`;
    }).join('');
    const ready = isActive && S.ready;
    const btns = !isActive
      ? [{ label: 'Sonra' }, { label: '▶ Bölümü başlat', cls: 'primary', fn: () => this.begin(id, from) }]
      : ready ? [{ label: 'Sonra' }, { label: '★ Bölümü bitir', cls: 'primary', fn: () => this.finish(from) }]
      : [{ label: 'Diyaloğu tekrar izle', fn: () => this.play(ch.intro, () => this.reopen(id, from), `${id}:in`, true) }, { label: 'Tamam', cls: 'primary', fn: () => this.afterClose(from) }];
    g.ui.showModal(`
      <div class="vt-head"><span class="vt-ico">${arc.icon}</span><div><small>${esc(arc.title.toLocaleUpperCase('tr'))} · BÖLÜM ${idx + 1}/${arc.chapters.length}</small><b>${esc(ch.title)}</b></div></div>
      <div class="sg-cast">${cast.map((c) => `<span style="--dg:${c.color}"><i>${c.avatar}</i>${esc(c.name)}</span>`).join('')}</div>
      <ul class="sg-goals">${goalHtml}</ul>
      <p class="vt-note">Ödül: ${rwText} · 🎫 +80 Kart Puanı</p>
      ${isActive && !ready ? '<p class="vt-note">Görevler oyunu oynarken kendiliğinden ilerler.</p>' : ''}`, btns, 'vt sg');
    g.ui.el.modalCard.querySelectorAll('[data-pay]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      if (S.pay(Number(b.dataset.pay))) { g.audio.chime(); g.ui.toast('💸 Taksit ödendi'); } else { g.audio.deny(); g.ui.toast('Bakiye yetersiz'); }
      this.openChapter(id, from);
    }));
  }
  reopen(id, from) { setTimeout(() => this.openChapter(id, from), 60); }
  afterClose(from) { if (from === 'menu') this.renderScreen(); }

  begin(id, from) {
    const info = this.S.chapter(id);
    if (!this.S.start(id)) return;
    this.play(info.ch.intro, () => { this.g.ui.toast(`📖 ${info.ch.title} başladı`); this.reopen(id, from); this.refreshChip(); }, `${id}:in`);
  }
  finish(from) {
    const cur = this.S.current; if (!cur) return;
    const { ch, arc } = cur;
    this.play(ch.outro, () => {
      const out = this.S.complete(); if (!out) return;
      this.g.audio.chime(); this.g.haptics?.success?.();
      const nxt = this.S.next(), arcDone = this.S.arcDone(arc);
      this.g.ui.showModal(`<div class="vt-head"><span class="vt-ico">🏆</span><div><small>${arcDone ? 'HİKÂYE TAMAMLANDI' : 'BÖLÜM TAMAMLANDI'}</small><b>${esc(ch.title)}</b></div></div>
        <ul class="fr-list">${out.map((x) => `<li><span>${x}</span><b>✓</b></li>`).join('')}<li><span>🎫 Kart Puanı</span><b>+80</b></li></ul>
        ${nxt ? `<p class="vt-note">Sıradaki: <b>${esc(nxt.title)}</b></p>` : '<p class="vt-note">Yeni bölümler için itibarını büyüt ve yeni şehirlere açıl.</p>'}`,
        [...(nxt ? [{ label: 'Sonra', fn: () => this.afterClose(from) }, { label: '▶ Sıradaki bölüm', cls: 'primary', fn: () => this.openChapter(nxt.id, from) }]
          : [{ label: 'Harika', cls: 'primary', fn: () => this.afterClose(from) }])], 'vt');
      this.refreshChip();
    }, `${ch.id}:out`);
  }

  /** v1.2b Hikâye modunda ilk giriş: 1. bölüm kendiliğinden başlar (Usta Remzi karşılar) */
  autoStart() {
    const S = this.S;
    if (!this.g.isStory || S.active || S.done.length || !this.g.districts.brandName()) return;
    const first = S.next(); if (!first) return;
    setTimeout(() => { if (this.g.fsm.is('playing') && !S.active) this.begin(first.id, 'game'); }, 700);
  }

  // ── Çip (oyun içi, 4 Hz) ──
  update(dt) {
    if ((this.chipT -= dt) > 0) return; this.chipT = 0.25;
    this.refreshChip();
  }
  refreshChip() {
    const g = this.g, S = this.S, c = this.chip;
    const show = g.isStory && !!g.districts.brandName() && !this.dialogOpen && (S.active || S.next());   // v1.2b sadece hikâye modunda
    c.classList.toggle('hidden', !show);
    if (!show) return;
    if (S.active) {
      const cur = S.current, r = S.ready;
      c.classList.toggle('ready', r); c.classList.remove('new');
      c.innerHTML = `📖 <b>${esc(cur.ch.title)}</b> <em>${r ? 'Bitir ★' : `${S.doneCount()}/${cur.ch.goals.length}`}</em>`;
    } else {
      c.classList.remove('ready'); c.classList.add('new');
      c.innerHTML = `📖 <b>Yeni bölüm</b> <em>${esc(S.next().title)}</em>`;
    }
  }
}
