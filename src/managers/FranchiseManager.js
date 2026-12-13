import { CITIES, CITY_ORDER } from '../config/districts.js';
import { REPUTATION } from '../config/business.js';
import { KEYS } from '../config/keys.js';
import { fmtMoney } from '../utils/math.js';

// v1.1 FRANCHISE & ŞEHİRLER (GLOBAL prestij katmanı)
//   Bir şehirde yeterince büyüyünce (semt sayısı + en iyi itibar + şehir kazancı) dükkanlar franchise'a devredilir:
//   • kalıcı ⭐ Franchise Yıldızı (her biri tüm kazanca +%8)  • eski şehir her oyun günü telif yollar
//   • +5 🔑  • nakdin %10'u devir payı olarak kalır, yeni şehir başlangıç sermayesi eklenir
//   Silinen: o şehrin semtleri, bay'leri, işçileri, yükseltmeleri, depo/fatura/itibar.
//   Kalan: anahtarlar, vitrin, projeler/parçalar, ustalık, yaşam, Köpükgram, temalar, satın alımlar.
//   Son şehirden sonra İstanbul'a "yeni sezon" olarak dönülür (ödül/fiyat × sezon çarpanı).
export const FRANCHISE = { starBonus: 0.08, royaltyRate: 0.006, keepCash: 0.1, seasonStep: 0.6 };

export class FranchiseManager {
  constructor(game) {
    this.g = game;
    this.city = 'istanbul'; this.season = 1; this.stars = 0; this.sold = []; this.cityEarned = 0;
    game.bus.on('cash:changed', ({ delta, source }) => {
      if (delta > 0 && !['iap', 'ad_topup', 'ad_day', 'gift', 'franchise', 'offline', 'transition'].includes(source)) this.cityEarned += delta;
    });
  }

  get def() { return CITIES[this.city]; }
  nextCityId() { const i = CITY_ORDER.indexOf(this.city); return CITY_ORDER[(i + 1) % CITY_ORDER.length]; }
  /** Sezon çarpanı: 2. İstanbul turunda ödül ve fiyatlar ×1,6 … */
  seasonMult() { return 1 + FRANCHISE.seasonStep * (this.season - 1); }
  incomeMult() { return 1 + FRANCHISE.starBonus * this.stars; }
  royaltyPerDay() { return this.sold.reduce((a, s) => a + s.royalty, 0); }
  minEarned() { return Math.round(this.def.franchise.minEarned * this.seasonMult()); }

  levelOf(rep) { const L = REPUTATION.levels; let i = 0; while (i + 1 < L.length && rep >= L[i + 1]) i++; return i + 1; }
  /** Şehirdeki en iyi itibar seviyesi (aktif semt canlı, diğerleri kayıttan) */
  bestRep() {
    const D = this.g.districts;
    let best = this.g.business.repLevel;
    for (const id of D.ordered()) if (id !== D.activeId && D.store[id]?.biz) best = Math.max(best, this.levelOf(D.store[id].biz.rep || 0));
    return best;
  }
  requirements() {
    const F = this.def.franchise, D = this.g.districts;
    const n = D.ordered().filter((id) => D.isUnlocked(id)).length, rep = this.bestRep(), earned = this.cityEarned, need = this.minEarned();
    return [
      { label: `${F.minDistricts} semtte dükkan`, ok: n >= F.minDistricts, cur: `${n}/${F.minDistricts}`, pct: Math.min(1, n / F.minDistricts) },
      { label: `İtibar Sv.${F.minRep} (herhangi bir semtte)`, ok: rep >= F.minRep, cur: `Sv.${rep}`, pct: Math.min(1, rep / F.minRep) },
      { label: `Şehir kazancı ${fmtMoney(need)}`, ok: earned >= need, cur: fmtMoney(earned), pct: Math.min(1, earned / need) },
    ];
  }
  canFranchise() { return this.requirements().every((r) => r.ok); }
  starsFor() { return Math.max(1, Math.floor(2 * Math.sqrt(this.cityEarned / this.minEarned())) - 1); }
  royaltyFor() { return Math.round(this.cityEarned * FRANCHISE.royaltyRate); }

  /** Devret ve sonraki şehre geç. Başarılıysa sonuç nesnesi döner. */
  execute() {
    if (!this.canFranchise()) return null;
    const g = this.g, from = this.def, gained = this.starsFor(), royalty = this.royaltyFor(), next = this.nextCityId();
    this.sold.push({ city: this.city, season: this.season, earned: Math.round(this.cityEarned), royalty });
    this.stars += gained;
    if (next === CITY_ORDER[0]) this.season++;
    this.city = next;
    this.cityEarned = 0;
    // Nakit: %10 devir payı + yeni şehir sermayesi
    const keep = Math.round(g.economy.cash * FRANCHISE.keepCash), start = Math.round(this.def.startCash * this.seasonMult());
    g.districts.resetForCity(this.def);
    g.economy.cash = keep + start;
    g.economy.streak = 0;
    g.keys.add(KEYS.earn.franchise, 'Franchise devri');
    const res = { from, to: this.def, gained, royalty, keep, start, season: this.season };
    g.inbox.push('Holding', '🏢', `${from.name} franchise'a devredildi: +${gained} ⭐, günlük telif ${fmtMoney(royalty)}. Yeni durak: ${this.def.name}!`, 'project');
    g.bus.emit('franchise:done', res);
    g.save();
    return res;
  }

  /** Gün başında telif geliri (DayManager.nextDay çağırır) */
  payRoyalty() {
    const r = Math.round(this.royaltyPerDay());
    if (r > 0) this.g.economy.add(r, 'franchise');
    return r;
  }

  serialize() { return { city: this.city, season: this.season, stars: this.stars, sold: this.sold, cityEarned: Math.round(this.cityEarned) }; }
  apply(d = {}) {
    const n = (v, f = 0) => (Number.isFinite(v) && v >= 0 ? v : f);
    this.city = CITIES[d.city] ? d.city : 'istanbul';
    this.season = Math.max(1, Math.floor(n(d.season, 1)));
    this.stars = Math.floor(n(d.stars));
    this.sold = (Array.isArray(d.sold) ? d.sold : []).filter((s) => s && CITIES[s.city]).slice(-30)
      .map((s) => ({ city: s.city, season: Math.max(1, s.season | 0), earned: n(s.earned), royalty: n(s.royalty) }));
    this.cityEarned = n(d.cityEarned);
  }
}

