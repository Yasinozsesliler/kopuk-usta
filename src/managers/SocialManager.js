import { MODS } from '../config/services.js';
import { CAPTIONS, COMMENTS, BRAND_REPLIES, COLOR_NAMES, MOD_NAMES } from '../config/socialText.js';
import { VEHICLES } from '../config/vehicles.js';
import { SOCIAL } from '../config/social.js';
import { DISTRICTS } from '../config/districts.js';
import { mulberry32 } from '../utils/math.js';

// Köpükgram mantığı (global — tüm semtlerin ortak hesabı).
//
// Akış:
//   vehicle:serviced → recent[] (paylaşılabilir son işler, kayda girmez)
//                     → odaktaki bay'de oyuncu bitirdiyse 'social:shot' (HUD'da "📸 Paylaş" balonu)
//   share(job, {filter, caption}) → gönderi: hedef beğeni/takipçi kalite × tazelik ile hesaplanır
//   update(): beğeniler GERÇEK ZAMANLA hedefe yaklaşır (uygulama kapalıyken de birikir),
//             takipçi beğeniyle orantılı eklenir, eşiklerde nakit ödül / mavi tik.
//   flowMult(): Ün bonusu → VehicleSpawner yıkama geliş sıklığı.
//
// Fotoğraf saklanmaz: gönderi sadece meta (kasa, renk, tohum, nadirlik…) tutar; PhotoRenderer aynı tohumdan
// aynı fotoğrafı yeniden çizer → kayıt küçük kalır, her açılışta aynı görünür.
// v0.8a: iş kimliği oturumlar arası BENZERSİZ olmalı (kayıtlı gönderiler job id tutar; 1'den başlarsa
// yeni işler eski gönderilerle çakışıp "zaten paylaşıldı" sanılıyordu)
let NEXT_JOB = Date.now();

export class SocialManager {
  constructor(game) {
    this.g = game;
    this.followers = 0;
    this.posts = [];
    this.recent = [];
    this.lastPostAt = 0;        // Date.now() ms
    this.milestones = [];       // ulaşılan eşikler (f değerleri)
    this.verified = false;
    this.unseen = 0;            // görülmemiş yeni beğeni (HUD rozeti)
    this.shot = null;           // { job, until } — HUD paylaş balonu
    game.bus.on('vehicle:serviced', (e) => this.onServiced(e));
  }

  onServiced({ station, vehicle, tip, dynoBonus = 0, stars = 3 }) {
    const job = {
      id: NEXT_JOB++, cls: vehicle.classId === 'tutorial' ? 'sedan' : vehicle.classId, color: vehicle.color, seed: vehicle.seed,
      customer: vehicle.customer.id, rarity: vehicle.rarity.id, tier: station.tier, perfect: tip > 0,
      district: this.g.districts.activeId,
      // v0.5: onarım/modifiye → fotoğraf katmanları + kalite puanı (dyno kazancı da ek puan)
      mods: station.work ? { ...station.work.installed } : {}, repairs: vehicle.order?.repairs.length || 0,
      premiumMods: (vehicle.order?.mods || []).filter((m) => MODS[m.id]?.options[m.option]?.premium).length,
      dyno: dynoBonus > 0,
      stars,                 // v0.8 müşteri puanı → kalite + fotoğrafta yıldız
      celebrity: vehicle.celebrity?.name || null,   // v0.9 ünlü müşteri: paylaşım patlar   // v0.6: Dyno'da kusursuz ayar → gönderi kalitesi + fotoğraf rozeti
    };
    this.recent.unshift(job);
    this.recent.length = Math.min(this.recent.length, SOCIAL.recentMax);
    if (station === this.g.stations.focused) {
      this.shot = { job, until: this.g.playTime + SOCIAL.shareWindowSec + 14 };   // v0.8: İş Raporu süresi kadar uzun
      this.g.bus.emit('social:shot', { job });
    }
  }

  // ── Paylaşım ─────────────────────────────────────────────
  qualityOf(job, opts = {}) {
    const Q = SOCIAL.quality;
    let q = 1 + (Q[job.rarity] || 0) + (job.perfect ? Q.perfect : 0) + (Q[job.customer] || 0)
      + (job.cls === 'scrap' ? Q.scrap : 0) + Q.perTier * (job.tier - 1);
    q += Q.perMod * Object.keys(job.mods || {}).length + Q.premiumMod * (job.premiumMods || 0) + (job.repairs ? Q.repaired : 0) + (job.dyno ? Q.dyno : 0) + ((job.stars || 3) - 3) * 0.2 + (job.celebrity ? 2.5 : 0);
    q += this.g.mastery.effect('social') + this.g.life.effect('social');   // v0.7 Fotojenik + yaşam tarzı
    if (opts.filter && opts.filter !== 'normal') q += Q.filter;
    if (opts.caption) q += Q.caption;
    return q;
  }

  freshness(now = Date.now()) {
    return Math.min(1, Math.max(0.25, (now - this.lastPostAt) / 1000 / SOCIAL.spamCooldownSec));
  }

  /** UI'daki "Tahmini erişim" ile aynı formül (rastgelelik hariç). */
  estimate(job, opts = {}) {
    const B = SOCIAL.base;
    return Math.round((B.likes + this.followers * B.perFollower) * this.qualityOf(job, opts) * this.freshness());
  }

  share(job, opts = {}) {
    if (!job || this.posts.some((p) => p.job === job.id)) return null;
    const rng = mulberry32(job.seed ^ 0x9e3779b9), B = SOCIAL.base, now = Date.now();
    const target = Math.max(3, Math.round(this.estimate(job, opts) * (0.85 + rng() * 0.3)));
    const post = {
      id: `${now.toString(36)}${job.id}`, job: job.id, at: now,
      cls: job.cls, color: job.color, seed: job.seed, customer: job.customer, rarity: job.rarity, tier: job.tier,
      perfect: job.perfect, district: job.district, mods: job.mods || {}, repaired: !!job.repairs, dyno: !!job.dyno, stars: job.stars || 0, celebrity: job.celebrity || null, filter: SOCIAL.filters[opts.filter] ? opts.filter : 'normal',
      caption: String(opts.caption || '').slice(0, 140),
      target, likes: 0, fTarget: Math.round(target * B.followerConv * this.g.mastery.mult('followers') * (0.8 + rng() * 0.4)) + (job.rarity === 'rare' ? 15 : 0), fGiven: 0,
    };
    this.posts.unshift(post);
    this.posts.length = Math.min(this.posts.length, SOCIAL.postsMax);
    this.lastPostAt = now;
    if (this.shot?.job.id === job.id) this.shot = null;
    this.g.bus.emit('social:posted', { post });
    this.g.save();
    return post;
  }

  // ── Zaman içinde etkileşim ───────────────────────────────
  update() {
    const now = Date.now();
    if (this.shot && this.g.playTime > this.shot.until) this.shot = null;
    let likeGain = 0;
    for (const p of this.posts) {
      if (p.likes >= p.target && p.fGiven >= p.fTarget) continue;
      const k = 1 - Math.exp(-(now - p.at) / 1000 / SOCIAL.likeTauSec);
      const likes = Math.min(p.target, Math.round(p.target * k));
      if (likes > p.likes) {
        likeGain += likes - p.likes; p.likes = likes;
        // v0.9: beğeni aktıkça yeni yorumlar düşer (her ~6-12 beğenide bir); arada dükkan cevap verir
        p.nextC ??= 3 + Math.floor(Math.random() * 5);
        while (p.likes >= p.nextC) {
          const c = this.makeComment(p); this.addComment(p, c);
          if (Math.random() < 0.18) this.addComment(p, { u: this.username(), t: BRAND_REPLIES[Math.floor(Math.random() * BRAND_REPLIES.length)], at: Date.now(), brand: true });
          p.nextC += 6 + Math.floor(Math.random() * 7);
        }
      }
      const fg = Math.min(p.fTarget, Math.round(p.fTarget * k));
      if (fg > p.fGiven) { this.followers += fg - p.fGiven; p.fGiven = fg; }
    }
    // v0.9: eski gönderilere de arada bir yeni yorum (canlı hesap hissi)
    this.cT = (this.cT || 0) + 1;
    if (this.cT % 120 === 0 && this.posts.length) { const p = this.posts[Math.floor(Math.random() * Math.min(8, this.posts.length))]; this.addComment(p, this.makeComment(p)); }
    if (likeGain) { this.unseen += likeGain; this.g.bus.emit('social:likes', { likes: likeGain }); }
    for (const m of SOCIAL.milestones) {
      if (this.followers >= m.f && !this.milestones.includes(m.f)) {
        this.milestones.push(m.f);
        if (m.verified) this.verified = true;
        this.g.economy.add(m.cash, 'social');
        this.g.bus.emit('social:milestone', { m });
      }
    }
  }

  /** Ün bonusu (yıkama müşteri sıklığı çarpanı). */
  flowMult() {
    const F = SOCIAL.flow;
    return 1 + Math.min(F.max, Math.log10(1 + this.followers) * F.perLog10);
  }
  flowPct() { return Math.round((this.flowMult() - 1) * 100); }

  nextMilestone() { return SOCIAL.milestones.find((m) => !this.milestones.includes(m.f)) || null; }

  // ── İçerik üreticileri (deterministik: aynı gönderi = aynı yorumlar) ──
  username() {
    const base = this.g.districts.brandName().toLocaleLowerCase('tr')
      .replace(/[çğıöşü]/g, (ch) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' })[ch])
      .replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24);
    return base || 'oto_yikama';
  }

  // ── v0.9 Değişken metinler ──
  /** Gönderinin bağlam etiketleri (açıklama/yorum havuzunu belirler) */
  tagsOf(j) {
    const A = this.g.ambient, t = ['generic', j.cls];
    if (j.perfect) t.push('perfect');
    if ((j.stars || 0) >= 5) t.push('stars5'); else if (j.stars && j.stars <= 2) t.push('stars_low');
    if (j.customer === 'vip') t.push('vip'); if (j.customer === 'muddy') t.push('muddy');
    if (j.rarity !== 'standard') t.push(j.rarity); if (j.cls === 'scrap') t.push('scrap');
    if (j.mods && Object.keys(j.mods).length) t.push('mods'); if (j.repairs) t.push('repair');
    if (j.dyno) t.push('dyno'); if (j.celebrity) t.push('celeb');
    if (A?.isNight) t.push('night'); if (A?.raining) t.push('rain');
    return t;
  }
  fill(text, j) {
    const mods = Object.keys(j.mods || {}), car = (VEHICLES[j.cls]?.name || 'araba').toLocaleLowerCase('tr');
    return text.replace(/\{araba\}/g, car).replace(/\{renk\}/g, COLOR_NAMES[j.color] || 'renk')
      .replace(/\{semt\}/g, (DISTRICTS[j.district]?.name || 'İstanbul').split(' / ')[0]).replace(/\{marka\}/g, this.username())
      .replace(/\{mod\}/g, MOD_NAMES[mods[Math.floor(Math.random() * mods.length)]] || 'modifiye');
  }
  /** Açıklama önerileri: her açılışta / "Başka öner"de yenilenir (bağlama özel olanlar öne) */
  captionsFor(job) {
    const tags = this.tagsOf(job), special = tags.slice(2).flatMap((t) => CAPTIONS[t] || []), pool = [...special, ...(CAPTIONS[job.cls] || []), ...CAPTIONS.generic];
    const pick = []; const used = new Set();
    for (let tries = 0; pick.length < 3 && tries < 40; tries++) {
      const src = pick.length === 0 && special.length ? special : pool;
      const c = src[Math.floor(Math.random() * src.length)];
      if (used.has(c)) continue; used.add(c); pick.push(c);
    }
    const H = SOCIAL.hashtags, list = [...(H[job.district] || []), ...(job.cls === 'scrap' ? H.scrap : []), ...H.common].sort(() => Math.random() - 0.5);
    return pick.map((c, i) => `${this.fill(c, job)} ${list.slice(0, 2 + i).join(' ')}`.trim());
  }
  /** Yeni yorum üret (kullanıcı adı + bağlama göre metin; arada marka cevabı) */
  makeComment(post) {
    const U = SOCIAL.users, tags = this.tagsOf(post);
    const ctx = tags.flatMap((t) => COMMENTS[t] || []), useCtx = ctx.length > COMMENTS.generic.length && Math.random() < 0.55;
    const pool = useCtx ? ctx.filter((x) => !COMMENTS.generic.includes(x)) : COMMENTS.generic;
    const recent = new Set((post.comments || []).slice(-6).map((c) => c.t));
    let t = pool[Math.floor(Math.random() * pool.length)];
    for (let k = 0; k < 4 && recent.has(t); k++) t = pool[Math.floor(Math.random() * pool.length)];
    const u = `${U.a[Math.floor(Math.random() * U.a.length)]}${U.b[Math.floor(Math.random() * U.b.length)]}`;
    return { u, t: this.fill(t, post), at: Date.now() };
  }
  addComment(post, c) {
    post.comments ||= [];
    post.comments.push(c);
    if (post.comments.length > 30) post.comments.splice(0, post.comments.length - 30);
    post.cCount = (post.cCount || 0) + 1;
  }
  /** Gösterilecek yorumlar: en yeniler önce (eski gönderilerde kayıtlı yorum yoksa tohumlu eski yöntem) */
  commentsFor(post) {
    if (post.comments?.length) return post.comments.slice(-6).reverse();
    const C = SOCIAL.comments, U = SOCIAL.users, rng = mulberry32(post.seed ^ 0x51ed);
    const pool = [...(C[post.rarity] || []), ...(post.perfect ? C.perfect : []), ...(C[post.customer] || []), ...(post.cls === 'scrap' ? C.scrap : []), ...C.generic];
    const n = Math.min(4, Math.floor(post.likes / 12)), out = [];
    for (let i = 0; i < n; i++) out.push({ u: `${U.a[Math.floor(rng() * U.a.length)]}${U.b[Math.floor(rng() * U.b.length)]}`, t: pool[Math.floor(rng() * pool.length)] });
    return out;
  }

  districtName(id) { return DISTRICTS[id]?.name || ''; }

  // ── Kayıt (global.social) ────────────────────────────────
  serialize() {
    return { followers: this.followers, posts: this.posts, lastPostAt: this.lastPostAt, milestones: this.milestones, verified: this.verified };
  }

  apply(d = {}) {
    this.followers = Number.isFinite(d.followers) ? Math.max(0, d.followers) : 0;
    this.posts = Array.isArray(d.posts) ? d.posts.filter((p) => p && typeof p === 'object' && Number.isFinite(p.seed) && p.cls).slice(0, SOCIAL.postsMax) : [];
    // v0.5: mod alanı yalnızca bilinen modifiye/seçenekler (eski gönderilerde yok → {})
    for (const p of this.posts) {
      const m = p.mods && typeof p.mods === 'object' ? p.mods : {};
      p.mods = Object.fromEntries(Object.entries(m).filter(([k, o]) => MODS[k]?.options[o]));
      // v0.9 yorumlar: sadece metin alanları, en fazla 30
      p.comments = (Array.isArray(p.comments) ? p.comments : []).filter((c) => c && typeof c.t === 'string' && typeof c.u === 'string').slice(-30)
        .map((c) => ({ u: c.u.slice(0, 30), t: c.t.slice(0, 140), at: Number(c.at) || 0, brand: !!c.brand }));
      p.cCount = Number.isFinite(p.cCount) ? p.cCount : p.comments.length;
    }
    this.lastPostAt = Number.isFinite(d.lastPostAt) ? d.lastPostAt : 0;
    this.milestones = Array.isArray(d.milestones) ? d.milestones.filter(Number.isFinite) : [];
    this.verified = !!d.verified;
  }
}
