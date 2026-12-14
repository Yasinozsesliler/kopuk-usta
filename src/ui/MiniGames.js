// Tamir mini oyunları (v0.9b) — her onarım türünün kendi oyunu var. Oyuncu onarım noktasına dokununca açılır;
// işçiler eskisi gibi kendiliğinden yapar. Yakın plan alanının üstünde açılır, oyun akmaya devam eder.
//   pump    · Patlak lastik  : pompala, ibreyi yeşil bölgede tut (fazla şişirme!)
//   screws  · Kırık far      : vidaları sırayla sök → yeni far gelir → ters sırayla tak
//   hammer  · Göçük          : daralan halka hedefe oturduğu an vur (4 isabet)
//   weld    · Çatlak kaynağı : parmağınla çatlak boyunca dikiş çek (yoldan çıkma)
//   battery · Akü/filtre     : kırmızı maşa → (+), siyah maşa → (−), sonra marş
//   (Pas lekesi: taşlama — aracın üstünde sürterek, kendi oyunu zaten sürtme)
// Sonuç: skor 0..1 (hata sayısına göre). ≥0,8 "Usta işi" · <0,5 → bu iş kusursuz sayılmaz.

const GOLD = '#e6cf98', BRASS = '#c9a25c', INK = '#eef1f5', DIM = '#6f7d90', GREEN = '#69db7c', RED = '#ff8787';

export class MiniGameHost {
  constructor(game) {
    this.g = game;
    this.cur = null;
    const el = document.createElement('div');
    el.id = 'miniGame'; el.className = 'hidden';
    el.innerHTML = `<div class="mn-head"><div><small id="mnKind"></small><b id="mnTitle"></b></div><button id="mnClose" aria-label="Vazgeç">✕</button></div>
      <canvas id="mnCanvas"></canvas><p id="mnHint"></p>`;
    document.getElementById('ui').appendChild(el);
    this.el = el; this.cv = el.querySelector('#mnCanvas'); this.c = this.cv.getContext('2d');
    el.querySelector('#mnClose').addEventListener('click', (e) => { e.stopPropagation(); game.audio.pop(); this.close(false); });
    const pt = (e) => { const r = this.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    this.cv.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); game.audio.init(); this.cur?.down?.(pt(e)); this.cv.setPointerCapture?.(e.pointerId); });
    this.cv.addEventListener('pointermove', (e) => { e.preventDefault(); this.cur?.move?.(pt(e)); });
    this.cv.addEventListener('pointerup', (e) => { e.preventDefault(); this.cur?.up?.(pt(e)); });
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  get active() { return !!this.cur; }

  open(kind, ctx) {
    const G = GAMES[kind]; if (!G) return false;
    const r = this.g.renderer.close;
    Object.assign(this.el.style, { left: `${r.x + 10}px`, top: `${r.y + 8}px`, width: `${r.w - 20}px`, height: `${Math.min(r.h - 96, 440)}px` });
    this.el.classList.remove('hidden');
    const w = this.cv.clientWidth, h = this.cv.clientHeight, dpr = Math.min(2.5, window.devicePixelRatio || 1);
    this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
    this.c.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx = ctx; this.w = w; this.h = h;
    this.cur = new G(this, w, h); this.kind = kind; this.waiting = false;
    this.el.querySelector('#mnRetry')?.remove();
    this.el.querySelector('#mnKind').textContent = 'TAMİR · ' + G.kind;
    this.el.querySelector('#mnTitle').textContent = G.title;
    this.hint(G.hint);
    this.g.input.cancel();
    return true;
  }

  hint(t, cls = '') { const p = this.el.querySelector('#mnHint'); p.textContent = t; p.className = cls; }
  sfx(name) { const a = this.g.audio; a[name]?.call(a); }

  /** ok: başarı → skor ile tamamla · false: vazgeç (nokta tamir edilmemiş kalır) */
  close(ok, score = 1) {
    const ctx = this.ctx, game = this.cur;
    this.waiting = false; this.el.querySelector('#mnRetry')?.remove();
    this.cur = null; this.ctx = null;
    this.el.classList.add('hidden');
    if (ok && ctx) ctx.onDone(Math.max(0, Math.min(1, score)), game?.mistakes || 0);
  }

  update(dt) {
    if (!this.cur) return;
    // Bay değişti / iş bitti / nokta başkası tarafından tamamlandı → kapat
    const { station, spot } = this.ctx;
    if (this.g.stations.focused !== station || !station.work?.isService || spot.got >= spot.need) { this.close(false); return; }
    if (this.waiting) return;
    this.cur.update(dt);
    const c = this.c; c.clearRect(0, 0, this.w, this.h);
    this.cur.draw(c, this.w, this.h);
    if (this.cur.finished && (this.cur.endT = (this.cur.endT || 0) + dt) > 0.6) {
      // v1.1 ödüllü "Usta işi": zayıf skorda bir kez tekrar deneme teklifi
      const m = this.g.monetization;
      if (this.cur.score < 0.6 && !this.cur.offered && m.canReward('mini_retry')) { this.cur.offered = true; this.offerRetry(); return; }
      this.close(true, this.cur.score);
    }
  }

  offerRetry() {
    const m = this.g.monetization, score = this.cur.score;
    this.waiting = true;
    this.hint(`Skor %${Math.round(score * 100)} — kusursuzluk kaçtı.`, 'bad');
    const box = document.createElement('div'); box.id = 'mnRetry';
    box.innerHTML = `<button class="mn-rt ad">${m.rewardIcon()} Usta işi: tekrar dene</button><button class="mn-rt">Böyle kalsın</button>`;
    this.el.appendChild(box);
    const [again, keep] = box.querySelectorAll('button');
    again.addEventListener('click', async (e) => {
      e.stopPropagation(); box.remove();
      const ctx = this.ctx, kind = this.kind;
      if (ctx && await m.rewarded('mini_retry')) { this.cur = null; this.open(kind, ctx); this.cur.offered = true; }
      else this.close(true, score);
    });
    keep.addEventListener('click', (e) => { e.stopPropagation(); box.remove(); this.close(true, score); });
  }
}

// ── yardımcılar ──
const lerp = (a, b, t) => a + (b - a) * t;
function circle(c, x, y, r, fill, stroke, lw = 2) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } }
function text(c, t, x, y, size = 14, color = INK, weight = 700, align = 'center') { c.font = `${weight} ${size}px Rubik, system-ui, sans-serif`; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(t, x, y); }
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
const scoreOf = (m, k = 0.2) => Math.max(0.2, 1 - m * k);

// ── 1. Lastik şişir ──
class Pump {
  static title = 'Lastiği şişir'; static kind = 'PATLAK LASTİK'; static hint = 'Pompaya dokun. İbreyi yeşil bölgede 1,5 sn tut — fazla şişirme!';
  constructor(host, w, h) { this.host = host; this.p = 0.05; this.hold = 0; this.mistakes = 0; this.push = 0; this.zone = [0.64, 0.8]; }
  down() { if (this.finished) return; this.p += 0.075; this.push = 1; this.host.sfx('click'); if (this.p > 0.97) { this.p = 0.45; this.mistakes++; this.host.hint('Fazla şişti! Hava bırakıldı, tekrar dene.', 'bad'); this.host.sfx('angry'); } }
  update(dt) {
    if (this.finished) return;
    this.p = Math.max(0, this.p - dt * 0.07); this.push = Math.max(0, this.push - dt * 4);
    const ok = this.p >= this.zone[0] && this.p <= this.zone[1];
    if (ok) { this.hold += dt; if (this.hold >= 1.5) { this.finished = true; this.score = scoreOf(this.mistakes, 0.25); this.host.hint('Basınç tamam!', 'good'); this.host.sfx('install'); } }
    else this.hold = Math.max(0, this.hold - dt * 0.5);
  }
  draw(c, w, h) {
    const cx = w * 0.32, cy = h * 0.52, r = Math.min(w * 0.22, h * 0.36);
    // lastik
    const sq = 1 - this.p * 0.22;
    c.save(); c.translate(cx, cy); c.scale(1, 0.78 + this.p * 0.22);
    circle(c, 0, 0, r, '#17191c'); circle(c, 0, 0, r * 0.55, '#8d949c'); circle(c, 0, 0, r * 0.18, '#3a3f45');
    c.restore();
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(cx, cy + r * sq + 6, r * 1.05, 6, 0, 0, Math.PI * 2); c.fill();
    // gösterge (dikey)
    const gx = w * 0.7, gy = h * 0.14, gh = h * 0.72, gw = 26;
    rr(c, gx, gy, gw, gh, 8); c.fillStyle = '#0c131d'; c.fill(); c.strokeStyle = 'rgba(201,162,92,.5)'; c.lineWidth = 1; c.stroke();
    const z0 = gy + gh * (1 - this.zone[1]), z1 = gy + gh * (1 - this.zone[0]);
    c.fillStyle = 'rgba(105,219,124,.28)'; c.fillRect(gx + 2, z0, gw - 4, z1 - z0);
    c.fillStyle = 'rgba(255,135,135,.25)'; c.fillRect(gx + 2, gy + 2, gw - 4, gh * 0.06);
    const py = gy + gh * (1 - this.p);
    c.fillStyle = this.p >= this.zone[0] && this.p <= this.zone[1] ? GREEN : this.p > this.zone[1] ? RED : GOLD;
    rr(c, gx + 3, py, gw - 6, gy + gh - py - 3, 5); c.fill();
    text(c, `${Math.round(this.p * 45)} psi`, gx + gw / 2, gy + gh + 16, 12, DIM);
    // pompa düğmesi
    const bx = w * 0.88, by = h * 0.6, br = 26 + this.push * 4;
    circle(c, bx, by, br, BRASS, '#5e4519', 1.5); text(c, 'POMPA', bx, by, 10, '#23180a', 800);
    // tutma çubuğu
    rr(c, w * 0.12, h * 0.9, w * 0.4, 6, 3); c.fillStyle = '#1b2533'; c.fill();
    rr(c, w * 0.12, h * 0.9, w * 0.4 * Math.min(1, this.hold / 1.5), 6, 3); c.fillStyle = GREEN; c.fill();
  }
}

// ── 2. Far değişimi (vida sırası) ──
class Screws {
  static title = 'Farı değiştir'; static kind = 'KIRIK FAR'; static hint = 'Vidaları numara sırasıyla sök (1→4).';
  constructor(host, w, h) {
    this.host = host; this.mistakes = 0; this.phase = 0; this.next = 0; this.anim = 0; this.swap = 0;
    const cx = w / 2, cy = h * 0.5, dx = Math.min(w * 0.26, 110), dy = Math.min(h * 0.26, 80);
    this.pos = [[cx - dx, cy - dy], [cx + dx, cy - dy], [cx + dx, cy + dy], [cx - dx, cy + dy]];
    this.order = [0, 2, 1, 3].sort(() => Math.random() - 0.5);
    this.state = [0, 0, 0, 0];   // 0 takılı · 1 sökülü
    this.spin = [0, 0, 0, 0];
  }
  down(p) {
    if (this.finished || this.swap > 0) return;
    const i = this.pos.findIndex(([x, y]) => Math.hypot(p.x - x, p.y - y) < 46);
    if (i < 0) return;
    const want = this.phase === 0 ? this.order[this.next] : this.order[3 - this.next];
    if (i !== want) { this.mistakes++; this.host.hint('Yanlış vida! Sıraya dikkat.', 'bad'); this.host.sfx('deny'); return; }
    this.state[i] = this.phase === 0 ? 1 : 0; this.spin[i] = 1; this.host.sfx('click'); this.next++;
    if (this.next >= 4) {
      if (this.phase === 0) { this.phase = 1; this.next = 0; this.swap = 1; this.host.sfx('glass'); this.host.hint('Yeni far yerinde. Şimdi ters sırayla tak (4→1).'); }
      else { this.finished = true; this.score = scoreOf(this.mistakes); this.host.hint('Far ışıl ışıl!', 'good'); this.host.sfx('install'); }
    }
  }
  update(dt) { this.spin = this.spin.map((s) => Math.max(0, s - dt * 3)); this.swap = Math.max(0, this.swap - dt * 1.2); this.anim += dt; }
  draw(c, w, h) {
    const [a, , b2] = [this.pos[0], 0, this.pos[2]];
    const x0 = a[0] - 18, y0 = a[1] - 18, ww = b2[0] - a[0] + 36, hh = b2[1] - a[1] + 36;
    rr(c, x0, y0, ww, hh, 18); c.fillStyle = '#1b2533'; c.fill(); c.strokeStyle = 'rgba(201,162,92,.4)'; c.lineWidth = 1; c.stroke();
    // far camı: eski (çatlak) → yeni (parlak); geçişte kayarak gelir
    const off = this.phase === 1 ? this.swap * ww : 0;
    c.save(); c.beginPath(); c.rect(x0, y0, ww, hh); c.clip();
    const lx = w / 2 + off, ly = (a[1] + b2[1]) / 2, lr = Math.min(ww, hh) * 0.32;
    circle(c, lx, ly, lr, this.phase === 1 ? '#fff3bf' : '#3d4249', 'rgba(255,255,255,.4)', 1.5);
    if (this.phase === 0) { c.strokeStyle = '#e9ecef'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(lx - lr * 0.6, ly - lr * 0.2); c.lineTo(lx, ly + lr * 0.1); c.lineTo(lx + lr * 0.5, ly - lr * 0.5); c.moveTo(lx, ly + lr * 0.1); c.lineTo(lx + lr * 0.1, ly + lr * 0.7); c.stroke(); }
    else { const g = c.createRadialGradient(lx, ly, 2, lx, ly, lr * 1.6); g.addColorStop(0, 'rgba(255,240,180,.6)'); g.addColorStop(1, 'rgba(255,240,180,0)'); c.fillStyle = g; c.beginPath(); c.arc(lx, ly, lr * 1.6, 0, 7); c.fill(); }
    c.restore();
    this.pos.forEach(([x, y], i) => {
      const loose = this.state[i] === 1, rot = this.spin[i] * 6 + (loose ? 0.6 : 0);
      circle(c, x, y, 17, loose ? '#2b3443' : '#adb5bd', '#495057', 1.5);
      c.save(); c.translate(x, y); c.rotate(rot); c.strokeStyle = loose ? '#6c757d' : '#343a40'; c.lineWidth = 3; c.beginPath(); c.moveTo(-8, 0); c.lineTo(8, 0); c.moveTo(0, -8); c.lineTo(0, 8); c.stroke(); c.restore();
      const k = this.phase === 0 ? this.order.indexOf(i) + 1 : 4 - this.order.indexOf(i);
      const want = this.phase === 0 ? this.order[this.next] : this.order[3 - this.next];
      circle(c, x + 18, y - 18, 10, i === want && !this.finished ? BRASS : '#0c131d', BRASS, 1);
      text(c, String(k), x + 18, y - 18, 11, i === want && !this.finished ? '#23180a' : GOLD, 800);
    });
  }
}

// ── 3. Göçük (çekiç zamanlaması) ──
class Hammer {
  static title = 'Göçüğü düzelt'; static kind = 'KAPORTA GÖÇÜĞÜ'; static hint = 'Daralan halka içteki pirinç çembere oturunca vur! (4 isabet)';
  constructor(host, w, h) { this.host = host; this.mistakes = 0; this.hits = 0; this.need = 4; this.t = 0; this.speed = 0.75; this.flash = 0; this.depth = 1; }
  get ring() { return 1 - (this.t % 1); }   // 1 → 0
  down() {
    if (this.finished) return;
    const r = this.ring;
    if (r > 0.27 && r < 0.43) { this.hits++; this.flash = 1; this.depth = 1 - this.hits / this.need; this.host.sfx('thud'); this.speed += 0.12; this.t = Math.floor(this.t) + 0.02;
      if (this.hits >= this.need) { this.finished = true; this.score = scoreOf(this.mistakes, 0.15); this.host.hint('Kaporta dümdüz!', 'good'); this.host.sfx('install'); } }
    else { this.mistakes++; this.flash = -1; this.host.sfx('deny'); this.host.hint(r >= 0.43 ? 'Erken vurdun!' : 'Geç kaldın!', 'bad'); }
  }
  update(dt) { if (!this.finished) this.t += dt * this.speed; this.flash *= Math.pow(0.02, dt); }
  draw(c, w, h) {
    const cx = w / 2, cy = h * 0.5, R = Math.min(w, h) * 0.38;
    // sac panel + göçük gölgesi
    rr(c, cx - R * 1.2, cy - R * 0.9, R * 2.4, R * 1.8, 14); c.fillStyle = '#4b5a6b'; c.fill();
    const g = c.createRadialGradient(cx - 6, cy - 6, 2, cx, cy, R * 0.55);
    g.addColorStop(0, `rgba(0,0,0,${0.55 * this.depth})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.beginPath(); c.ellipse(cx, cy, R * 0.55, R * 0.42, 0, 0, 7); c.fill();
    // hedef + daralan halka
    circle(c, cx, cy, R * 0.35, null, BRASS, 3);
    circle(c, cx, cy, R * 0.27, null, 'rgba(201,162,92,.25)', 1); circle(c, cx, cy, R * 0.43, null, 'rgba(201,162,92,.25)', 1);
    if (!this.finished) circle(c, cx, cy, Math.max(2, R * this.ring), null, this.flash < -0.2 ? RED : INK, 2.5);
    if (this.flash > 0.2) circle(c, cx, cy, R * 0.35 * (1 + (1 - this.flash) * 0.4), null, `rgba(105,219,124,${this.flash})`, 4);
    for (let i = 0; i < this.need; i++) circle(c, cx - 30 + i * 20, cy + R * 0.75, 6, i < this.hits ? GREEN : '#1b2533', BRASS, 1);
  }
}

// ── 4. Kaynak dikişi (yol izleme) ──
class Weld {
  static title = 'Kaynak dikişi çek'; static kind = 'ÇATLAK KAYNAĞI'; static hint = 'Parmağını soldaki uçtan koy ve çatlak boyunca sağa sürükle.';
  constructor(host, w, h) {
    this.host = host; this.mistakes = 0; this.prog = 0; this.on = false; this.off = 0; this.sparks = [];
    const n = 7; this.path = Array.from({ length: n }, (_, i) => [w * 0.1 + (w * 0.8 * i) / (n - 1), h * 0.5 + (i % 2 ? -1 : 1) * h * (0.08 + Math.random() * 0.12) * (i && i < n - 1 ? 1 : 0)]);
    this.len = this.path.reduce((a, p, i) => i ? a + Math.hypot(p[0] - this.path[i - 1][0], p[1] - this.path[i - 1][1]) : 0, 0);
  }
  at(d) { let acc = 0; for (let i = 1; i < this.path.length; i++) { const a = this.path[i - 1], b = this.path[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (acc + L >= d) { const t = (d - acc) / L; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; } acc += L; } return this.path[this.path.length - 1]; }
  down(p) { const [x, y] = this.at(this.prog); if (Math.hypot(p.x - x, p.y - y) < 48) { this.on = true; this.host.hint('Yoldan çıkma…'); } }
  move(p) {
    if (!this.on || this.finished) return;
    // ilerleme: imleç, yolun bir sonraki bölümüne yakınsa ilerler
    let best = this.prog;
    for (let d = this.prog; d <= Math.min(this.len, this.prog + 40); d += 2) { const [x, y] = this.at(d); if (Math.hypot(p.x - x, p.y - y) < 22) best = d; }
    const [cx, cy] = this.at(this.prog), dist = Math.hypot(p.x - cx, p.y - cy);
    if (best > this.prog) { this.prog = best; this.off = 0; if (Math.random() < 0.5) this.host.sfx('weld'); for (let k = 0; k < 2; k++) this.sparks.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 160, vy: -Math.random() * 160, t: 0.5 }); }
    else if (dist > 52) { this.on = false; this.mistakes++; this.host.hint('Yoldan çıktın! Kaldığın yerden devam et.', 'bad'); this.host.sfx('deny'); }
    if (this.prog >= this.len - 3) { this.finished = true; this.on = false; this.score = scoreOf(this.mistakes); this.host.hint('Dikiş sapasağlam!', 'good'); this.host.sfx('install'); }
  }
  up() { this.on = false; }
  update(dt) { for (const s of this.sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 400 * dt; s.t -= dt; } this.sparks = this.sparks.filter((s) => s.t > 0); }
  draw(c, w, h) {
    rr(c, w * 0.04, h * 0.2, w * 0.92, h * 0.6, 12); c.fillStyle = '#3a4350'; c.fill();
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = '#11151a'; c.lineWidth = 5; c.beginPath(); this.path.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
    c.setLineDash([3, 5]); c.strokeStyle = 'rgba(230,207,152,.55)'; c.lineWidth = 2; c.stroke(); c.setLineDash([]);
    // dikiş
    c.strokeStyle = '#ffd8a8'; c.lineWidth = 7; c.beginPath();
    for (let d = 0; d <= this.prog; d += 3) { const [x, y] = this.at(d); d ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
    c.strokeStyle = '#c47a2c'; c.lineWidth = 3; c.stroke();
    const [hx, hy] = this.at(this.prog);
    circle(c, hx, hy, this.on ? 13 : 16, this.on ? 'rgba(190,230,255,.85)' : 'rgba(201,162,92,.35)', BRASS, 2);
    for (const s of this.sparks) { c.fillStyle = `rgba(255,200,120,${s.t * 2})`; c.fillRect(s.x, s.y, 2, 2); }
    c.lineCap = 'butt';
    text(c, `%${Math.round((this.prog / this.len) * 100)}`, w * 0.5, h * 0.88, 12, DIM);
  }
}

// ── 5. Akü bağlantısı (eşleştir) ──
class Battery {
  static title = 'Aküyü bağla'; static kind = 'AKÜ / FİLTRE'; static hint = 'Önce maşaya, sonra doğru kutba dokun: kırmızı → (+), siyah → (−).';
  constructor(host, w, h) {
    this.host = host; this.mistakes = 0; this.sel = null; this.done = { red: false, black: false }; this.start = 0;
    this.clamps = { red: [w * 0.15, h * 0.78], black: [w * 0.85, h * 0.78] };
    this.terms = { '+': [w * 0.38, h * 0.36], '−': [w * 0.62, h * 0.36] };
  }
  down(p) {
    if (this.finished) return;
    if (this.done.red && this.done.black) { const [bx, by] = [this.host.w / 2, this.host.h * 0.6]; if (Math.hypot(p.x - bx, p.y - by) < 50) { this.finished = true; this.score = scoreOf(this.mistakes, 0.25); this.host.sfx('rev'); this.host.hint('Motor çalıştı!', 'good'); } return; }
    for (const k of ['red', 'black']) if (!this.done[k] && Math.hypot(p.x - this.clamps[k][0], p.y - this.clamps[k][1]) < 46) { this.sel = k; this.host.sfx('click'); return; }
    if (!this.sel) return;
    for (const t of ['+', '−']) if (Math.hypot(p.x - this.terms[t][0], p.y - this.terms[t][1]) < 46) {
      const ok = (this.sel === 'red' && t === '+') || (this.sel === 'black' && t === '−');
      if (ok) { this.done[this.sel] = true; this.sel = null; this.host.sfx('install'); if (this.done.red && this.done.black) this.host.hint('Bağlantı tamam — MARŞ\'a bas!'); }
      else { this.mistakes++; this.spark = 1; this.sel = null; this.host.sfx('angry'); this.host.hint('Kıvılcım! Ters kutup.', 'bad'); }
    }
  }
  update(dt) { this.spark = Math.max(0, (this.spark || 0) - dt * 3); this.start += dt; }
  draw(c, w, h) {
    // akü gövdesi
    rr(c, w * 0.28, h * 0.3, w * 0.44, h * 0.38, 8); c.fillStyle = '#212529'; c.fill(); c.strokeStyle = '#495057'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = BRASS; c.fillRect(w * 0.3, h * 0.55, w * 0.4, 5);
    for (const [t, [x, y]] of Object.entries(this.terms)) { circle(c, x, y, 13, '#adb5bd', '#495057', 1.5); text(c, t, x, y - 26, 18, t === '+' ? RED : INK, 800); }
    // kablolar
    for (const k of ['red', 'black']) {
      const [x, y] = this.done[k] ? this.terms[k === 'red' ? '+' : '−'] : this.clamps[k], col = k === 'red' ? '#e03131' : '#111';
      c.strokeStyle = col; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(k === 'red' ? 0 : w, h * 0.95); c.quadraticCurveTo(k === 'red' ? w * 0.1 : w * 0.9, h * 0.6, x, y + 10); c.stroke();
      rr(c, x - 12, y - 4, 24, 18, 4); c.fillStyle = col; c.fill(); c.strokeStyle = this.sel === k ? GOLD : '#495057'; c.lineWidth = this.sel === k ? 3 : 1.5; c.stroke();
    }
    c.lineCap = 'butt';
    if (this.spark > 0) { c.fillStyle = `rgba(255,230,150,${this.spark})`; c.beginPath(); c.arc(w / 2, h * 0.36, 30 * this.spark + 6, 0, 7); c.fill(); }
    if (this.done.red && this.done.black) { const bx = w / 2, by = h * 0.6, k = 1 + 0.06 * Math.sin(this.start * 8); circle(c, bx, by, 30 * k, this.finished ? GREEN : BRASS, '#5e4519', 1.5); text(c, 'MARŞ', bx, by, 11, '#23180a', 800); }
  }
}

const GAMES = { pump: Pump, screws: Screws, hammer: Hammer, weld: Weld, battery: Battery };
