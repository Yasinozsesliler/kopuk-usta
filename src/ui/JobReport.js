import { fmtMoney } from '../utils/math.js';
import { REGULARS } from '../config/regulars.js';

// İş Raporu (v0.8): oyuncunun bitirdiği araç hemen gitmez — teslim kartı açılır.
//   • 1-5 yıldız müşteri puanı (Station.stars) — sırayla dolar
//   • Ücret / bahşiş / Dyno / sadakat dökümü + müşterinin yorumu + dükkan ortalaması
//   • "Köpükgram'da paylaş" (fotoğraf + tahmini beğeni) ve "Teslim et" — araç ancak teslimde ayrılır
//   • Oyuncu dokunmazsa AUTO_SEC sonra kendiliğinden teslim (akış tıkanmaz; geri sayım düğmede görünür)
const AUTO_SEC = 12;
const COMMENTS = {
  1: ['Hiç memnun kalmadım.', 'Parasını verdim ama… olmamış.'],
  2: ['Eh işte, idare eder.', 'Biraz aceleye gelmiş gibi.'],
  3: ['Temiz iş, teşekkürler.', 'Fena değil usta, eline sağlık.'],
  4: ['Çok güzel olmuş! Yine gelirim.', 'Pırıl pırıl, tam istediğim gibi.'],
  5: ['Efsane! Herkese tavsiye edeceğim.', 'Usta sen bu işin sanatçısısın!', 'Araba fabrikadan yeni çıkmış gibi!'],
};

export class JobReport {
  constructor(game) {
    this.g = game;
    this.station = null; this.job = null; this.left = 0;
    const el = document.createElement('div');
    el.id = 'jobReport'; el.className = 'hidden';
    document.getElementById('ui').appendChild(el);
    this.el = el;
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      e.stopPropagation(); game.audio.init(); game.audio.pop();
      if (b.dataset.act === 'share') this.share();
      else this.deliver();
    });
    game.bus.on('vehicle:serviced', (e) => { if (e.station.hold) setTimeout(() => this.show(e), 450); });
  }

  get open() { return !this.el.classList.contains('hidden'); }

  show({ station, vehicle, reward, tip, dynoBonus = 0, stars }) {
    if (station.vehicle !== vehicle || !station.hold) return;
    const g = this.g;
    this.station = station; this.left = AUTO_SEC;
    this.job = g.social.shot?.job || null;
    const reg = vehicle.regular ? REGULARS[vehicle.regular.id] : null;
    const who = reg ? `${reg.avatar} ${reg.name}` : vehicle.customer.id !== 'standard' ? `${vehicle.customer.icon} ${vehicle.customer.name}` : 'Müşteri';
    const pool = COMMENTS[stars], comment = pool[Math.floor(Math.random() * pool.length)];
    const B = g.business, avg = B.rating;
    const est = this.job ? g.social.estimate(this.job) : 0;
    const lines = [['Ücret', reward], ['Bahşiş', tip - dynoBonus], ['Dyno ayarı', dynoBonus]].filter(([, v]) => v > 0);
    this.el.innerHTML = `<div class="jr-card">
      <div class="jr-head"><small>İŞ TESLİME HAZIR</small><b>${vehicle.cls.name}</b><span>${who}</span></div>
      <div class="jr-stars" aria-label="${stars} yıldız">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= stars ? 'on' : ''}" style="animation-delay:${0.1 + i * 0.12}s">★</i>`).join('')}</div>
      <p class="jr-quote">“${comment}”</p>
      <div class="jr-lines">${lines.map(([k, v]) => `<div><span>${k}</span><b>+${fmtMoney(v)}</b></div>`).join('')}
        <div class="jr-avg"><span>Dükkan puanı</span><b>${avg ? avg.toFixed(1) : '—'} ★ <small>(son ${B.ratings.length} iş)</small></b></div></div>
      ${station.work?.noSupply ? '<p class="jr-warn">Malzeme eksikti: puan −1, bahşiş yok. Depo\'dan sipariş ver.</p>' : ''}
      <div class="jr-btns">
        ${this.job ? `<button class="jr-share" data-act="share"><svg><use href="#i-camera"/></svg><span>Köpükgram'da paylaş<small>≈ ${est} beğeni</small></span></button>` : ''}
        <button class="jr-go" data-act="deliver">Teslim et <small id="jrLeft">${AUTO_SEC}</small></button>
      </div></div>`;
    this.el.classList.remove('hidden');
    g.ui.punch?.(this.el.firstElementChild);
    if (stars >= 4) g.audio.perfect?.();
  }

  share() {
    const job = this.job; if (!job) return;
    this.el.querySelector('.jr-share')?.setAttribute('disabled', '');
    this.g.openSocial('hud', job);   // oyun durur; geri dönünce kart açık kalır, teslim beklenir
  }

  deliver() {
    this.station?.release();
    this.hide();
  }

  hide() {
    this.el.classList.add('hidden');
    if (this.station) this.station.release();
    this.station = null; this.job = null;
  }

  /** Oyun akarken geri sayım (menü/telefon/Köpükgram açıkken durur) */
  update(dt) {
    if (!this.open) return;
    if (!this.station || !this.station.vehicle) { this.hide(); return; }
    if (this.job && this.g.social.posts.some((p) => p.job === this.job.id)) {
      const b = this.el.querySelector('.jr-share');
      if (b && !b.classList.contains('done')) { b.classList.add('done'); b.innerHTML = '<span>Paylaşıldı ✓</span>'; }
    }
    this.left -= dt;
    const n = this.el.querySelector('#jrLeft'); if (n) n.textContent = Math.max(0, Math.ceil(this.left));
    if (this.left <= 0) this.deliver();
  }
}
