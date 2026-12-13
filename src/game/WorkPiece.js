import { STAGES, LAYER_ORDER, PREFILLED, FINISH_STAGES } from '../config/vehicles.js';
import { PART_SPOTS } from '../config/world.js';
import { mulberry32 } from '../utils/math.js';
import { getShape } from './shapes.js';
import { Textures } from './TextureFactory.js';
import { SurfaceLayer } from './SurfaceLayer.js';
import { PartsStage } from './PartsStage.js';
import { ServiceStage } from './ServiceStage.js';
import { REPAIRS, orderIcons } from '../config/services.js';

// Bir aracın bay'deki "iş emri": adımlar, katmanlar, parça noktaları, kusursuzluk takibi.
// v0.2: müşteri tipi (zorunlu adım, inatçı kir, ekstra parça) ve 'parts' adımı.
export class WorkPiece {
  constructor(vehicle, game) {
    const cls = vehicle.cls, cust = vehicle.customer;
    this.shape = getShape(cls.shape);
    const rng = mulberry32(vehicle.seed);

    const forced = new Set(cust.forceStages?.[cls.zone] || []);
    this.stages = cls.stages.map((k) => STAGES[k]).filter((s) => !s.requires || game.upgrades.has(s.requires) || forced.has(s.id));
    // Cila bonusu sadece oyuncunun satın aldığı makineyle gelir (Özel Talep zaten kendi çarpanını taşır).
    this.hasPolishBonus = this.stages.some((s) => s.requires === 'polish') && game.upgrades.has('polish');
    this.resistance = (cust.resistance || 1) * (cls.resistance || 1) * (game.ambient?.resistanceMult() || 1); // müşteri × kasa × yağmur (v0.7)

    // v0.5 — Onarım (🛠️) cila/boya adımından önce, Modifiye (🏁) en sona.
    const order = vehicle.order || { repairs: [], mods: [] };
    this.order = order;
    this.services = {};
    this.installed = {};           // takılı modifiyeler { rims:'gold', ... } → Renderer & Köpükgram
    if (order.repairs.length) {
      const at = this.stages.findIndex((s) => FINISH_STAGES.includes(s.id));
      // v1.0 Hasar tespiti: onarımdan önce arızaların YERİ bulunur (büyüteçle tara). Müşterinin söylemediği 0-2 gizli arıza
      // da olabilir — bulursan işe eklenir (ek kazanç), bulamazsan kaybolur. Patlak lastik zaten görünür.
      const irng = mulberry32(vehicle.seed ^ 0x1a5c);
      const known = order.repairs.map((r) => r.id);
      const extra = Object.keys(REPAIRS).filter((id) => !known.includes(id) && id !== 'tire').sort(() => irng() - 0.5).slice(0, irng() < 0.35 ? 0 : irng() < 0.75 ? 1 : 2);
      const tasks = [...order.repairs, ...extra.map((id) => ({ id, bonus: true }))];
      this.stages.splice(at < 0 ? this.stages.length : at, 0, STAGES.inspect, STAGES.repair);
      this.services.repair = new ServiceStage('repair', tasks, this.shape, mulberry32(vehicle.seed ^ 0x2e9a));
      for (const sp of this.services.repair.spots) { sp.hidden = sp.task !== 'tire'; sp.found = !sp.hidden; }
      this.vehicle = vehicle;
      this.inspectLastFound = 0;
    }
    if (order.mods.length) {
      this.stages.push(STAGES.tune);
      this.services.tune = new ServiceStage('tune', order.mods, this.shape, mulberry32(vehicle.seed ^ 0x70e));
    }

    const used = new Set(this.stages.filter((s) => s.layer).map((s) => s.layer));
    this.layerKeys = LAYER_ORDER.filter((k) => used.has(k));

    const primer = cls.zone === 'scrap';
    this.base = Textures.base(this.shape, primer ? '#8f949a' : vehicle.color, rng, primer);
    this.layers = {};
    for (const k of this.layerKeys) {
      this.layers[k] = new SurfaceLayer(this.shape, Textures[k](this.shape, vehicle.color, rng, { heavy: cust.heavy }), PREFILLED.has(k));
    }

    if (this.stages.some((s) => s.kind === 'parts')) {
      const n = Math.min((this.shape.partSpots || PART_SPOTS).length, (cls.parts || 2) + (cust.extraParts?.[cls.zone] || 0));
      const pool = [...(this.shape.partSpots || PART_SPOTS)].sort(() => rng() - 0.5);
      this.parts = new PartsStage(pool.slice(0, n));
    }

    this.stageIndex = 0;
    this.progress = 0;     // aktif adımın cleanProgress'i (0..1)
    this.perfect = true;   // tüm adımlar par süresinde mi bitti?
    this.playerTouched = false;
  }

  get stage() { return this.stages[this.stageIndex] || null; }
  get isParts() { return this.stage?.kind === 'parts'; }
  get isService() { return this.stage?.kind === 'service'; }
  get isInspect() { return this.stage?.kind === 'inspect'; }
  /** v1.0 Hasar tespiti ilerlemesi: bulunan (müşterinin bildirdiği) arıza / toplam */
  get inspectProgress() { const m = this.services.repair.spots.filter((s) => !s.bonus); return m.length ? m.filter((s) => s.found).length / m.length : 1; }
  get inspectAllFound() { return this.services.repair.spots.every((s) => s.found); }
  /** Büyüteç (UV, yarıçap genişlik oranı) altında kalan gizli arızaları ortaya çıkar → bulunanlar */
  inspectAt(u, v, r) {
    const out = [];
    for (const s of this.services.repair.spots) {
      if (s.found) continue;
      if (Math.hypot((u - s.u) * 2, v - s.v) < r * 2 + s.r) { s.found = true; s.anim = 1; out.push(s); }
    }
    return out;
  }
  /** Aktif servis adımı (ServiceStage) */
  get service() { return this.isService ? this.services[this.stage.id] : null; }
  /** Dokunarak ilerleyen adım mı (parça veya servis)? */
  get isTap() { return this.isParts || this.isService; }
  /** Onarım adımı bitene kadar hasarlar görünür. */
  get showDamage() { return !!this.services.repair && this.stageIndex <= this.stages.findIndex((s) => s.id === 'repair'); }
  /** Görsel mod durumu: tune adımı sürerken biten görevler anında takılı görünür. */
  get visualMods() {
    const t = this.services.tune;
    if (!t) return this.installed;
    const out = { ...this.installed };
    for (const m of this.order.mods) if (t.taskDone(m.id)) out[m.id] = m.option;
    return out;
  }
  /** Patlak lastik (henüz onarılmadıysa) teker indeksi */
  get flatWheel() {
    const r = this.services.repair;
    const s = r && this.showDamage ? r.spots.find((x) => x.task === 'tire' && x.got < x.need) : null;
    return s ? s.wheel : -1;
  }
  get layer() { const s = this.stage; return s && s.layer ? this.layers[s.layer] : null; }
  get done() { return this.stageIndex >= this.stages.length; }
  get total() { return (this.stageIndex + (this.done ? 0 : this.progress)) / this.stages.length; }
  /** Parça adımı bitene kadar hasarlı parçalar araç üzerinde görünür. */
  get showParts() { return !!this.parts && this.stageIndex <= this.stages.findIndex((s) => s.kind === 'parts'); }

  refresh() {
    const s = this.stage;
    this.progress = !s ? 1 : s.kind === 'inspect' ? this.inspectProgress : s.kind === 'parts' ? this.parts.progress : s.kind === 'service' ? this.services[s.id].progress : this.layer.progress(s.op);
    return this.progress;
  }

  remainingSpots(n = 5) {
    const s = this.stage;
    if (s?.kind === 'inspect') return this.services.repair.spots.filter((x) => !x.found && !x.bonus).slice(0, n).map((x) => ({ u: x.u, v: x.v }));
    if (s?.kind === 'service') return this.services[s.id].spots.filter((x) => x.got < x.need).slice(0, n).map((x) => ({ u: x.u, v: x.v }));
    return s && s.layer ? this.layer.remainingSpots(s.op, n) : [];
  }

  completeStage() {
    const s = this.stage;
    if (s.layer) this.layer.snap(s.op);
    if (s.kind === 'inspect') {   // bildirilen arızalar görünür olur; bulunamayan gizli arızalar düşer, bulunanlar işe eklenir
      const sv = this.services.repair;
      for (const x of sv.spots) if (!x.bonus) x.found = true;
      sv.spots = sv.spots.filter((x) => !x.bonus || x.found);
      for (const x of sv.spots) if (x.bonus && !this.order.repairs.some((r) => r.id === x.task)) this.order.repairs.push({ id: x.task, found: true });
      if (this.vehicle) this.vehicle.orderIcons = orderIcons(this.order);
    }
    if (s.kind === 'service') {
      const sv = this.services[s.id];
      for (const x of sv.spots) if (x.got < x.need) { x.got = x.need; x.anim = 1; }   // 0.93 / 0.85 kuralının "snap"i
      if (s.id === 'tune') for (const m of this.order.mods) this.installed[m.id] = m.option;
    }
    this.stageIndex++;
    this.progress = 0;
    if (!this.done) this.refresh();
  }

  update(dt) { this.parts?.update(dt); this.services.repair?.update(dt); this.services.tune?.update(dt); }

  /** Köpükgram / ödül için servis özeti */
  get serviceSummary() { return { repairs: this.order.repairs.map((r) => r.id), mods: { ...this.installed } }; }
}
