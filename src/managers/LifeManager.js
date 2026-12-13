import { LIFE_ITEMS, LIFE_CATS, LIFE_DEFAULTS, LIFE_LEVELS } from '../config/life.js';

// Hayat (v0.7, GLOBAL): dükkan sahibinin kendi yaşamı — ev, araç, kıyafet, saat, tatil.
//   owned: satın alınan eşyalar · equipped: kategori → takılı eşya · buff: { id, income, left } tatil etkisi (oyun süresiyle akar)
export class LifeManager {
  constructor(game) {
    this.g = game;
    this.owned = new Set(Object.values(LIFE_DEFAULTS));
    this.equipped = { ...LIFE_DEFAULTS };
    this.buff = null;
    this.trips = 0;
  }

  item(id) { return LIFE_ITEMS[id]; }
  itemsOf(cat) { return Object.entries(LIFE_ITEMS).filter(([, it]) => it.cat === cat).map(([id, it]) => ({ id, ...it })); }
  isOwned(id) { return this.owned.has(id); }

  /** Satın al (kalıcı eşya: alınır + takılır · tatil: buff başlar). Yetersiz bakiye → false */
  buy(id) {
    const it = LIFE_ITEMS[id];
    if (!it) return false;
    if (it.cat !== 'trip' && this.owned.has(id)) { this.equip(id); return true; }
    if (!this.g.economy.spend(it.price)) return false;
    if (it.cat === 'trip') {
      this.buff = { id, income: it.buff.income, left: it.buff.sec };
      this.trips++;
    } else {
      this.owned.add(id); this.equipped[it.cat] = id;
    }
    // Hayat tarzı Köpükgram'a yansır: prestij × takipçi
    if (it.prestige) this.g.social.followers += Math.round(it.prestige * 3);
    this.g.bus.emit('life:bought', { id, item: it });
    this.g.save();
    return true;
  }
  equip(id) {
    const it = LIFE_ITEMS[id];
    if (!it || it.cat === 'trip' || !this.owned.has(id)) return false;
    this.equipped[it.cat] = id;
    this.g.save();
    return true;
  }

  /** Toplam prestij: takılı eşyalar tam, sahip olunan diğerleri yarım + tatil sayısı */
  get prestige() {
    let p = 0;
    for (const id of this.owned) { const it = LIFE_ITEMS[id]; if (!it) continue; p += Object.values(this.equipped).includes(id) ? it.prestige : it.prestige * 0.5; }
    return Math.round(p + this.trips * 2);
  }
  get level() { const p = this.prestige; let L = LIFE_LEVELS[0], i = 0; LIFE_LEVELS.forEach((l, k) => { if (p >= l.min) { L = l; i = k; } }); return { ...L, index: i, next: LIFE_LEVELS[i + 1] || null }; }

  /** Takılı eşyaların etkileri (eklemeli) */
  effect(key) {
    let v = 0;
    for (const id of Object.values(this.equipped)) v += LIFE_ITEMS[id]?.effect?.[key] || 0;
    if (key === 'social') v += this.prestige / 200;          // yaşam tarzı = içerik
    if (key === 'vipWeight') v += this.prestige / 300;       // ünün VIP çeker
    return v;
  }
  mult(key) { return 1 + this.effect(key); }
  incomeMult() { return this.buff ? 1 + this.buff.income : 1; }

  update(dt) {
    if (this.buff) { this.buff.left -= dt; if (this.buff.left <= 0) { this.g.bus.emit('life:buffEnd', { id: this.buff.id }); this.buff = null; } }
  }

  serialize() { return { owned: [...this.owned], equipped: { ...this.equipped }, buff: this.buff, trips: this.trips }; }
  apply(d = {}) {
    this.owned = new Set([...Object.values(LIFE_DEFAULTS), ...(Array.isArray(d.owned) ? d.owned : []).filter((id) => LIFE_ITEMS[id] && LIFE_ITEMS[id].cat !== 'trip')]);
    this.equipped = { ...LIFE_DEFAULTS };
    for (const [cat, id] of Object.entries(d.equipped || {})) if (LIFE_CATS[cat]?.slot && LIFE_ITEMS[id]?.cat === cat && this.owned.has(id)) this.equipped[cat] = id;
    const b = d.buff;
    this.buff = b && LIFE_ITEMS[b.id]?.cat === 'trip' && Number.isFinite(b.left) && b.left > 0 ? { id: b.id, income: LIFE_ITEMS[b.id].buff.income, left: Math.min(b.left, LIFE_ITEMS[b.id].buff.sec) } : null;
    this.trips = Number.isFinite(d.trips) ? Math.max(0, Math.floor(d.trips)) : 0;
  }
}
