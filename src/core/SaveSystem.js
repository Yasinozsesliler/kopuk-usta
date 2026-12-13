// localStorage tabanlı kayıt + sürüm göçü.
// Capacitor'da @capacitor/preferences ile değiştirilebilir (aynı load/save arayüzü).
//
// v3 biçimi (v0.3):
// {
//   v: 3, savedAt,
//   global:    { cash, totalEarned, playTime, tutorialStep, ent, showcase, freeHires, settings, social },
//   (social = Köpükgram: followers, posts[meta], lastPostAt, milestones, verified — SocialManager.apply ayrıca doğrular)
//   districts: { active, unlocked: [...], store: { karakoy: {…semt anlık görüntüsü…}, sisli: {…} } }
// }
// Semt anlık görüntüsü: { upgrades, zones, zoneUnlockedAt, stations, tiers, workers, piles, pending, served, shop }
//
// Göç: v1 (workers dizi) ve v2 (workers {id:rol}, tiers, pending, showcase) düz kayıtları
// v3'e çevrilir; eski tek dükkan → Karaköy semti olur. Bozuk kayıt → null (yeni oyun).
export const SAVE_VERSION = 3;
// GameLoopManager açılışta doldurur (döngüsel import olmasın diye config'i burada okumuyoruz).

export class SaveSystem {
  static knownDistricts = null;

  constructor(key) { this.key = key; }

  load() {
    try {
      const raw = localStorage.getItem(this.key);
      return raw ? SaveSystem.validate(SaveSystem.migrate(JSON.parse(raw))) : null;
    } catch { return null; }
  }

  save(data) {
    try { localStorage.setItem(this.key, JSON.stringify(data)); } catch { /* gizli mod / kota */ }
  }

  clear() {
    try { localStorage.removeItem(this.key); } catch { /* yoksay */ }
  }

  /**
   * v3 yapısını savunmacı biçimde temizler (elle düzenlenmiş/yarım yazılmış kayıt oyunu çökertmesin):
   *  • global sayılar sayı değilse 0 · districts.unlocked yalnızca string, en az başlangıç semti
   *  • store anahtarları bilinmeyen semtse atılır · her semt verisinde alan tipleri düzeltilir
   *  • shop nesnesi olduğu gibi bırakılır; alan doğrulamasını DistrictManager.normalizeShop yapar
   * knownIds verilmezse (test/araç) semt kimliği kontrol edilmez.
   */
  static validate(d, knownIds = SaveSystem.knownDistricts) {
    if (!d || typeof d !== 'object' || !d.global || !d.districts) return null;
    const num = (v) => (Number.isFinite(v) ? v : 0);
    const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    const G = d.global;
    G.cash = Math.max(0, num(G.cash)); G.totalEarned = num(G.totalEarned); G.playTime = num(G.playTime);
    G.tutorialStep = num(G.tutorialStep); G.freeHires = num(G.freeHires);
    G.ent = obj(G.ent); G.showcase = obj(G.showcase); G.settings = obj(G.settings); G.social = obj(G.social);
    G.brand = typeof G.brand === 'string' ? G.brand : '';
    // v0.7: yaşam/ilerleme blokları — eksikse boş; içerik her yöneticinin apply()'ında ayrıca doğrulanır
    G.life = obj(G.life); G.mastery = obj(G.mastery); G.regulars = obj(G.regulars); G.projects = obj(G.projects);
    G.inbox = Array.isArray(G.inbox) ? G.inbox : [];
    G.days = obj(G.days); G.store = obj(G.store);
    G.keys = obj(G.keys); G.franchise = obj(G.franchise); G.yard = obj(G.yard); G.notify = obj(G.notify); G.ads = obj(G.ads);   // v1.1
    G.pass = obj(G.pass); G.story = obj(G.story);   // v1.2   // v1.0 mağaza/kozmetik   // v0.9 gün döngüsü (DayManager.apply ayrıca doğrular)
    const D = d.districts, ok = (id) => typeof id === 'string' && (!knownIds || knownIds.includes(id));
    D.unlocked = (Array.isArray(D.unlocked) ? D.unlocked : []).filter(ok);
    D.store = Object.fromEntries(Object.entries(obj(D.store)).filter(([id]) => ok(id)).map(([id, s]) => {
      s = obj(s);
      return [id, {
        upgrades: obj(s.upgrades), zones: obj(s.zones), zoneUnlockedAt: obj(s.zoneUnlockedAt),
        stations: Array.isArray(s.stations) ? s.stations.filter((x) => typeof x === 'string') : [],
        tiers: obj(s.tiers), workers: obj(s.workers), piles: obj(s.piles), pending: obj(s.pending),
        served: num(s.served), shop: obj(s.shop), biz: obj(s.biz),   // v0.8 işletme (BusinessManager.apply ayrıca doğrular)
      }];
    }));
    if (!ok(D.active)) D.active = D.unlocked[0];
    return d;
  }

  static migrate(d) {
    if (!d || typeof d !== 'object') return null;
    if (d.v >= 3 && d.global && d.districts) return d;

    // v1 / v2 → v3
    const workers = Array.isArray(d.workers)
      ? Object.fromEntries(d.workers.map((id) => [id, 'apprentice']))   // v1: hepsi çırak
      : (d.workers || {});
    const district = {
      upgrades: d.upgrades || {},
      zones: d.zones || { wash: true, scrap: false },
      zoneUnlockedAt: d.zoneUnlockedAt || { wash: 0, scrap: null },
      stations: d.stations || ['w1'],
      tiers: d.tiers || {},
      workers,
      piles: d.piles || {},
      pending: d.pending || {},
      served: d.served || 0,
      shop: {},
    };
    return {
      v: SAVE_VERSION,
      savedAt: d.savedAt || Date.now(),
      migratedFrom: d.v || 1,
      global: {
        cash: d.cash || 0,
        totalEarned: d.totalEarned || 0,
        playTime: d.playTime || 0,
        tutorialStep: d.tutorialStep || 0,
        ent: d.ent || {},
        showcase: d.showcase || {},
        freeHires: d.freeHires || 0,
        settings: {},
      },
      districts: { active: 'karakoy', unlocked: ['karakoy'], store: { karakoy: district } },
    };
  }
}
