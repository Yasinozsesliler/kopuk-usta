import { BALANCE } from '../config/balance.js';
import { ZONES } from '../config/world.js';
import { RARITY } from '../config/vehicles.js';
import { getShape } from '../game/shapes.js';
import { clamp, fmtMoney, inRect } from '../utils/math.js';
import { ShopPainter } from './ShopPainter.js';
import { atmosphere, bayDetails, shelfProps } from './SceneDetails.js';
import { drawWheels, drawModsOver, drawNeon, drawDamage } from '../game/ModSystem.js';
import { REPAIRS, MODS, DYNO } from '../config/services.js';
import { REGULARS } from '../config/regulars.js';
import { PROJECTS } from '../config/projects.js';
import { drawWeather } from './WeatherFX.js';

// Dikey (portre) ekran düzeni:
//   ┌──────── HUD (DOM) ────────┐
//   │ Bahçe: Hurda satırı        │  ← dokun: bay seç / kilit aç / yığın topla
//   │ Bahçe: Yıkama satırı       │
//   ├────────────────────────────┤
//   │ Yakın plan (ASMR)          │  ← sürt: temizle
//   ├──── Yükselt düğmesi (DOM) ─┤  ← başparmak bölgesi
// v0.2: bay kademesi (T1–T3) ekipman çizimi, müşteri/nadirlik rozetleri, parça noktaları,
//       vitrin rafı (hurda yakın planı), Yoğun Saat çerçevesi, UV ↔ ekran dönüşümü.
// v0.3 adım 2: dükkan cephesi + iç mekân ShopPainter'da (önbellekli). Düzen ölçüleri TEK yerde: zoneLayout()
//       → çizim, araç hedefleri ve dokunma alanları aynı fonksiyondan okur (düzen değişince hepsi birlikte kayar).
const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",system-ui,sans-serif';
const TOOL_ICON = { hose: '🚿', foam: '🧴', grinder: '⚙️', spray: '🎨', polish: '🧽', wrench: '🔧' };
const S = BALANCE.surface;

export class Renderer {
  constructor(game, canvas) {
    this.g = game; this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.hits = []; this.t = 0; this.flash = 0; this.fade = 0;
    this.shop = new ShopPainter(game, this);
    this.probe = document.createElement('div');
    this.probe.style.cssText = 'position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)';
    document.body.appendChild(this.probe);
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const cs = getComputedStyle(this.probe);
    this.safeTop = parseFloat(cs.paddingTop) || 0;
    this.safeBottom = parseFloat(cs.paddingBottom) || 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.W = window.innerWidth; this.H = window.innerHeight;
    this.canvas.width = Math.round(this.W * this.dpr); this.canvas.height = Math.round(this.H * this.dpr);
    const top = 66 + this.safeTop, bottom = 96 + this.safeBottom;
    const yardH = Math.round(clamp((this.H - top - bottom) * 0.38, 180, 320));
    this.yard = { x: 0, y: top, w: this.W, h: yardH };
    this.rows = {
      scrap: { x: 0, y: top, w: this.W, h: yardH / 2 },
      wash: { x: 0, y: top + yardH / 2, w: this.W, h: yardH / 2 },
    };
    this.close = { x: 0, y: top + yardH, w: this.W, h: this.H - top - yardH };
    const avail = this.close.h - bottom - 60;
    this.carScale = Math.min((this.close.w * 0.94) / S.w, (avail * 1.05) / S.h);
    this.carOX = (this.close.w - S.w * this.carScale) / 2;
    this.carOY = this.close.y + 52 + (avail - S.h * this.carScale) * 0.35;
    this.coinFloorY = this.H - bottom - 14;
    this.shop?.invalidate();
  }

  // ── Koordinat dönüşümleri ─────────────────────────────────
  toCar(x, y) { return { x: (x - this.carOX) / this.carScale, y: (y - this.carOY) / this.carScale }; }
  toScreen(x, y) { return { x: this.carOX + x * this.carScale, y: this.carOY + y * this.carScale }; }
  /** Ekran → yüzey UV (0..1). Three.js'te bunun yerini raycast hit.uv alır. */
  toUV(x, y) { const p = this.toCar(x, y); return { u: p.x / S.w, v: p.y / S.h }; }
  uvToScreen(u, v) { return this.toScreen(u * S.w, v * S.h); }
  /** Odaktaki aracın merkezi (kasa tipine göre). */
  carScreen() { const b = (this.g.stations.focused?.work?.shape || getShape('sedan')).bbox; return this.toScreen(b.x + b.w / 2, b.y + b.h / 2); }

  /** Satır düzeni: cephe bandı (tabela+tente) üstte, sokak solda, bay garajları sağda. */
  zoneLayout(zone) {
    const r = this.rows[zone];
    const bx0 = Math.max(140, r.w * 0.38);
    const facadeH = Math.round(clamp(r.h * 0.2, 18, 26));
    return { row: r, facadeH, laneY: r.y + facadeH + (r.h - facadeH) * 0.52, bx0, bw: (r.w - 8 - bx0) / 3 };
  }
  /** Kuyruk 3 araca kadar tek sıra, fazlası iki sıra (dar ekranda üst üste binmesin). */
  queueSlot(zone, i) {
    const L = this.zoneLayout(zone);
    if (this.g.spawner.cap <= 3) return { x: L.bx0 - 26 - i * 36, y: L.laneY };
    return { x: L.bx0 - 26 - Math.floor(i / 2) * 38, y: L.laneY + (i % 2 ? 11 : -11) };
  }
  bayRect(id) {
    const st = this.g.stations.byId[id], L = this.zoneLayout(st.zone);
    return { x: L.bx0 + st.index * L.bw + 3, y: L.row.y + L.facadeH + 6, w: L.bw - 6, h: L.row.h - L.facadeH - 10 };
  }
  bayCenter(id) { const r = this.bayRect(id); return { x: r.x + r.w / 2, y: r.y + r.h / 2 + 4 }; }
  exitPoint(zone) { const L = this.zoneLayout(zone); return { x: this.W + 50, y: L.row.y + 6 }; }

  hit(rect, tap) { this.hits.push({ rect, tap }); }
  hitTest(x, y) {
    for (let i = this.hits.length - 1; i >= 0; i--) if (inRect(x, y, this.hits[i].rect)) return this.hits[i];
    return null;
  }

  // ── Çizim ─────────────────────────────────────────────────
  render(dt) {
    this.t += dt;
    const c = this.ctx;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, this.W, this.H);
    this.hits.length = 0;

    c.fillStyle = '#18212b'; c.fillRect(0, 0, this.W, this.yard.y);
    this.drawZone('scrap');
    this.drawZone('wash');
    this.drawVehicles();
    this.drawCloseup();
    drawWeather(c, this, this.g.ambient, this.t);   // v0.7 gece/akşam tonu, ışık parıltısı, yağmur
    this.g.fx.draw(c);
    this.g.coins.draw(c);

    // Yoğun Saat: ekran kenarında turuncu nabız
    if (this.g.rush.active) {
      const a = 0.35 + 0.25 * Math.sin(this.t * 8);
      c.strokeStyle = `rgba(255,146,43,${a})`; c.lineWidth = 8;
      c.strokeRect(4, this.yard.y + 4, this.W - 8, this.H - this.yard.y - 8);
    }

    // Semt geçişi: kısa karartma (eski sahne bir kare bile karışmasın)
    if (this.fade > 0) {
      this.fade = Math.max(0, this.fade - Math.max(dt, 1 / 60));
      c.fillStyle = `rgba(10,14,20,${Math.min(1, this.fade / 0.35)})`;
      c.fillRect(0, 0, this.W, this.H);
    }

    if (this.flash > 0) {
      this.flash -= dt;
      c.fillStyle = `rgba(255,255,255,${Math.max(0, this.flash) * 0.6})`;
      c.fillRect(this.close.x, this.close.y, this.close.w, this.close.h);
    }
  }

  drawZone(zone) {
    const c = this.ctx, r = this.rows[zone], SM = this.g.stations, L = this.zoneLayout(zone);
    // Cephe + sokak (önbellekli statik katman)
    this.shop.drawExterior(c, zone);

    if (!SM.zoneUnlocked(zone)) { this.drawLockedZone(zone, r); return; }

    // Kasa Asistanı varsa kulübede görünür (yıkama satırı)
    if (zone === 'wash' && this.g.workers.cashierLevel > 0) {
      c.font = `14px ${EMOJI_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('💼', 25, L.row.y + L.facadeH + 28 + Math.sin(this.t * 3) * 1.2);
    }

    // kuyruk yerleri
    const cap = this.g.spawner.cap;
    for (let i = 0; i < cap; i++) {
      const s = this.queueSlot(zone, i);
      c.strokeStyle = 'rgba(255,255,255,0.14)'; c.lineWidth = 1.5;
      roundRect(c, s.x - 16, s.y - 10, 32, 20, 5); c.stroke();
    }
    if (this.g.spawner.queueFull(zone)) {
      c.fillStyle = `rgba(255,107,107,${0.6 + 0.4 * Math.sin(this.t * 8)})`;
      c.font = `900 11px system-ui`; c.textAlign = 'left';
      c.fillText('DOLU', 8, L.row.y + L.facadeH - 8);
    }

    for (const st of SM.inZone(zone)) this.drawBay(st);
  }

  drawLockedZone(zone, r) {
    const c = this.ctx, SM = this.g.stations, z = ZONES[zone];
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(r.x, r.y, r.w, r.h);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    if (!SM.zoneRevealed(zone)) {
      c.font = `28px ${EMOJI_FONT}`; c.globalAlpha = 0.5;
      c.fillText('❓', r.w / 2, r.y + r.h / 2); c.globalAlpha = 1;
      return;
    }
    const zc = SM.zoneCost(zone), can = this.g.economy.canAfford(zc);
    const pulse = can ? 1 + 0.04 * Math.sin(this.t * 6) : 1;
    const bw = Math.min(260, r.w - 40), bh = r.h - 22, bx = (r.w - bw) / 2, by = r.y + 11;
    c.save(); c.translate(r.w / 2, r.y + r.h / 2); c.scale(pulse, pulse); c.translate(-r.w / 2, -(r.y + r.h / 2));
    c.fillStyle = can ? '#2f9e44' : '#4a4038'; roundRect(c, bx, by, bw, bh, 14); c.fill();
    c.strokeStyle = can ? '#8ce99a' : 'rgba(255,255,255,0.2)'; c.lineWidth = 2; c.stroke();
    c.font = `22px ${EMOJI_FONT}`; c.fillStyle = '#fff';
    c.fillText(`🔒 ${z.icon}`, r.w / 2, by + bh * 0.32);
    c.font = '900 16px system-ui'; c.fillText(fmtMoney(zc), r.w / 2, by + bh * 0.62);
    const p = clamp(this.g.economy.cash / Math.max(1, zc), 0, 1);
    c.fillStyle = 'rgba(0,0,0,0.3)'; roundRect(c, bx + 16, by + bh - 12, bw - 32, 6, 3); c.fill();
    c.fillStyle = '#ffd43b'; roundRect(c, bx + 16, by + bh - 12, (bw - 32) * p, 6, 3); c.fill();
    c.restore();
    this.hit({ x: bx, y: by, w: bw, h: bh }, () => SM.tryUnlockZone(zone));
  }

  drawBay(st) {
    const c = this.ctx, b = this.bayRect(st.id), SM = this.g.stations;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    if (!st.unlocked) {
      const can = this.g.economy.canAfford(st.cost);
      c.setLineDash([6, 5]); c.lineWidth = 2;
      c.strokeStyle = can ? `rgba(140,233,154,${0.6 + 0.4 * Math.sin(this.t * 6)})` : 'rgba(255,255,255,0.25)';
      roundRect(c, b.x, b.y, b.w, b.h, 10); c.stroke(); c.setLineDash([]);
      if (can) { c.fillStyle = 'rgba(47,158,68,0.25)'; roundRect(c, b.x, b.y, b.w, b.h, 10); c.fill(); }
      c.font = `16px ${EMOJI_FONT}`; c.fillStyle = '#fff'; c.fillText('🔒', b.x + b.w / 2, b.y + b.h * 0.38);
      c.font = '800 12px system-ui'; c.fillStyle = can ? '#b2f2bb' : 'rgba(255,255,255,0.7)';
      c.fillText(fmtMoney(st.cost), b.x + b.w / 2, b.y + b.h * 0.7);
      this.hit(b, () => SM.tryUnlockStation(st));
      return;
    }
    this.shop.drawBayFrame(c, st, b, this.t);
    bayDetails(c, st, b, this.t);   // v0.6: hortum/fırça silueti, su sisi / kıvılcım
    if (st === SM.focused) { c.strokeStyle = '#ffd43b'; c.lineWidth = 3; roundRect(c, b.x - 1, b.y - 1, b.w + 2, b.h + 2, 6); c.stroke(); }

    if (st.vehicle && st.vehicle.fsm.is('service')) {
      const cc = this.bayCenter(st.id);
      drawMiniCar(c, cc.x, cc.y, st.celebrate > 0 ? st.vehicle.color : (st.zone === 'scrap' ? '#7a5a44' : shadeMud(st)), st.celebrate > 0, getShape(st.vehicle.cls.shape).mini);
      const bd = st.vehicle.badge;
      if (bd) { c.font = `12px ${EMOJI_FONT}`; c.fillText(bd, cc.x - 14, cc.y - 13); }
      if (st.work) {
        c.fillStyle = 'rgba(0,0,0,0.35)'; roundRect(c, b.x + 6, b.y + b.h - 9, b.w - 12, 5, 2); c.fill();
        c.fillStyle = '#69db7c'; roundRect(c, b.x + 6, b.y + b.h - 9, (b.w - 12) * st.work.total, 5, 2); c.fill();
      }
    }
    if (st.worker) {
      c.font = `16px ${EMOJI_FONT}`;
      c.fillText(st.worker.role.icon, b.x + b.w - 11, b.y + 12 + Math.sin(st.worker.bob * 6) * 1.5);
    }
    this.hit(b, () => SM.focus(st));

    if (st.pile > 0) {
      const px = b.x + b.w / 2, py = b.y - 2, s = 1 + 0.06 * Math.sin(this.t * 7);
      const label = fmtMoney(st.pile), w = Math.max(48, label.length * 8 + 26);
      c.save(); c.translate(px, py); c.scale(s, s);
      c.fillStyle = '#ffd43b'; roundRect(c, -w / 2, -12, w, 24, 12); c.fill();
      c.strokeStyle = '#b8860b'; c.lineWidth = 2; c.stroke();
      c.fillStyle = '#3b2a00'; c.font = '900 12px system-ui'; c.fillText('💰' + label, 0, 1);
      c.restore();
      this.hit({ x: px - w / 2 - 6, y: py - 18, w: w + 12, h: 36 }, () => this.g.coins.collectPile(st));
    }
  }

  drawVehicles() {
    const c = this.ctx;
    for (const v of this.g.spawner.vehicles) {
      if (v.fsm.is('service')) continue;
      const clean = v.fsm.is('leave');
      drawMiniCar(c, v.pos.x, v.pos.y, clean ? v.color : (v.zone === 'scrap' ? '#7a5a44' : mudTint(v.color)), clean, getShape(v.cls.shape).mini);
      if (v.badge && !v.fsm.is('angry')) { c.font = `12px ${EMOJI_FONT}`; c.textAlign = 'center'; c.fillText(v.badge, v.pos.x - 13, v.pos.y - 12); }
      if (v.fsm.is('angry')) {
        c.font = `16px ${EMOJI_FONT}`; c.textAlign = 'center'; c.fillText('😠', v.pos.x, v.pos.y - 18);
      } else if (v.fsm.is('queued') && v.patienceRatio < 0.5) {
        const p = v.patienceRatio * 2;
        c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(v.pos.x - 14, v.pos.y - 17, 28, 4);
        c.fillStyle = p > 0.5 ? '#ffd43b' : '#ff6b6b'; c.fillRect(v.pos.x - 14, v.pos.y - 17, 28 * p, 4);
      }
    }
  }

  drawCloseup() {
    const c = this.ctx, r = this.close, st = this.g.stations.focused;
    const scrap = st?.zone === 'scrap';
    // İç mekân: semt duvarı/zemini + ışık + tezgah/kasa (önbellekli; semt × düzen × kademe)
    this.shop.drawInterior(c, st);
    if (st) this.drawBayEquipment(st);
    if (scrap) this.drawShowcaseShelf();
    atmosphere(c, st?.zone || 'wash', r, this.t, st?.tier || 1, this.shop.look().light.glow);   // v0.6 sis / toz / kaynak çakması

    const shape = st?.work?.shape || getShape('sedan');
    if (!st?.work) {
      c.save(); c.translate(this.carOX, this.carOY); c.scale(this.carScale, this.carScale);
      c.setLineDash([10, 8]); c.lineWidth = 3 / this.carScale * 1.2;
      c.strokeStyle = `rgba(0,0,0,${0.15 + 0.08 * Math.sin(this.t * 3)})`; c.stroke(shape.body);
      c.restore(); c.setLineDash([]);
      return;
    }

    const w = st.work, pulse = st.pulse > 0 ? 1 + 0.03 * Math.sin((st.pulse / 0.3) * Math.PI) : 1;
    const cx = S.w / 2, cy = S.h / 2;
    c.save();
    c.translate(this.carOX, this.carOY); c.scale(this.carScale, this.carScale);
    c.translate(cx, cy); c.scale(pulse, pulse); c.translate(-cx, -cy);
    c.fillStyle = 'rgba(0,0,0,0.22)'; c.beginPath(); c.ellipse(200, 172, 175, 12, 0, 0, Math.PI * 2); c.fill();
    c.drawImage(w.base, 0, 0, S.w, S.h);
    for (const k of w.layerKeys) c.drawImage(w.layers[k].getDisplay(), 0, 0, S.w, S.h);
    if (w.showParts) this.drawParts(w);
    // v0.5 — modifiye katmanları + onarım hasarları (ModSystem; Köpükgram fotoğrafı da aynısını çizer)
    const mods = w.visualMods;
    drawModsOver(c, shape, mods, st.vehicle.color, '#f8f9fa', this.t);
    if (w.showDamage) drawDamage(c, w.services.repair.spots, this.t);
    drawWheels(c, shape, { rim: mods.rims || null, flat: w.flatWheel, rusty: scrap && w.stageIndex < 3 });
    if (mods.neon) drawNeon(c, shape, mods.neon, this.t);
    if (w.isService) this.drawServiceSpots(w.service);
    if (w.isInspect) this.drawInspect(w);
    if (st.celebrate > 0) {
      const t = 1 - st.celebrate / BALANCE.celebrateSec, x0 = -120 + t * 640;
      c.save(); c.clip(shape.body); c.globalCompositeOperation = 'lighter';
      const sg = c.createLinearGradient(x0, 0, x0 + 90, 0);
      sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.55)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = sg; c.beginPath(); c.moveTo(x0, 160); c.lineTo(x0 + 60, 160); c.lineTo(x0 + 120, 40); c.lineTo(x0 + 60, 40); c.closePath(); c.fill();
      c.restore();
    }
    c.restore();

    this.drawStageChips(st);

    // "Burayı unuttun" ipucu: ilerleme yüksekken kalan lekeler nabız gibi parlar.
    if (st.canWork && w.progress >= BALANCE.hintFromProgress) {
      const a = 0.35 + 0.3 * Math.sin(this.t * 7);
      c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = 2.5;
      for (const sp of w.remainingSpots(5)) {
        const p = this.uvToScreen(sp.u, sp.v);
        c.beginPath(); c.arc(p.x, p.y, 12 + 3 * Math.sin(this.t * 7), 0, Math.PI * 2); c.stroke();
      }
    }

    this.drawJobTag(st);
    this.drawOrderCard(st);
    if (st.dyno) this.drawDyno(st);

    const wk = st.worker;
    if (wk?.active) {
      const p = this.uvToScreen(wk.u, wk.v);
      c.font = `26px ${EMOJI_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(w.isTap ? '🔧' : wk.role.id === 'detailer' ? '🖌️' : '🧽', p.x, p.y);
    }
    const ip = this.g.input.p;
    if (w.isInspect && st.canWork) {
      const sp = w.services.repair.spots, known = sp.filter((s) => !s.bonus), fk = known.filter((s) => s.found).length, fb = sp.filter((s) => s.bonus && s.found).length;
      const msg = `🔍 Hasar tespiti: büyüteçle arabanın üstünde gez · ${fk}/${known.length} bulundu${fb ? ` · ${fb} gizli arıza!` : ' · gizli arıza olabilir'}`;
      c.font = `700 12px system-ui, ${EMOJI_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      const tw = Math.min(this.W - 20, c.measureText(msg).width + 24), ty = r.y + r.h * 0.74;
      c.fillStyle = 'rgba(12,19,29,0.88)'; roundRect(c, this.W / 2 - tw / 2, ty - 14, tw, 28, 14); c.fill();
      c.strokeStyle = 'rgba(201,162,92,0.5)'; c.lineWidth = 1; c.stroke();
      c.fillStyle = '#eef1f5'; c.fillText(msg, this.W / 2, ty + 1, tw - 16);
      if (ip.active && ip.y > r.y) {   // büyüteç
        const mx = ip.x - 26, my = ip.y - 46, mr = 26;
        c.save(); c.beginPath(); c.arc(mx, my, mr, 0, Math.PI * 2); c.fillStyle = 'rgba(200,230,255,0.12)'; c.fill();
        c.strokeStyle = '#ced4da'; c.lineWidth = 4; c.stroke();
        c.strokeStyle = '#8d6e4f'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(mx + mr * 0.72, my + mr * 0.72); c.lineTo(mx + mr * 1.5, my + mr * 1.5); c.stroke();
        c.restore();
      }
    }
    if (ip.active && st.canWork && !w.isParts && !w.isInspect && ip.y > r.y && (!w.isService || w.service.hasRub)) {
      c.font = `34px ${EMOJI_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(w.isService ? (w.service.kind === 'repair' ? '🔥' : '🖌️') : TOOL_ICON[st.work.stage.tool] || '🚿', ip.x - 22, ip.y - 38);
    }
  }

  // ── v0.2 çizimleri ───────────────────────────────────────

  /** Yakın plan arka plan ekipmanı. T1: duvar hortumu. T2: üst fırça köprüsü + LED. T3: neon şerit, krom zemin, ikinci köprü. */
  drawBayEquipment(st) {
    const c = this.ctx, r = this.close, scrap = st.zone === 'scrap', T = st.tier;
    const wallY = r.y + 46, floorY = r.y + r.h * 0.62;
    // T1 — duvar hortum makarası / takım panosu
    c.fillStyle = scrap ? '#3a3d42' : '#8aa0b4';
    roundRect(c, 14, wallY + 20, 46, 70, 8); c.fill();
    c.strokeStyle = scrap ? '#c0c4c9' : '#2f6fb0'; c.lineWidth = 4;
    c.beginPath(); c.arc(37, wallY + 48, 14, 0, Math.PI * 2); c.stroke();
    if (T >= 2) {
      // Üst köprü + LED panel
      c.fillStyle = scrap ? '#2b2e33' : '#5c7083'; c.fillRect(0, wallY - 6, r.w, 12);
      for (let x = 30; x < r.w; x += 70) {
        c.fillStyle = `rgba(255,255,220,${0.65 + 0.2 * Math.sin(this.t * 2 + x)})`;
        roundRect(c, x, wallY + 6, 36, 6, 3); c.fill();
      }
      c.fillStyle = scrap ? '#555a60' : '#4a90d9';
      roundRect(c, r.w - 60, wallY + 20, 44, 80, 8); c.fill();   // ikinci makine
      c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(r.w - 52, wallY + 30, 28, 6);
    }
    if (T >= 3) {
      // Neon şerit + krom zemin parlaması
      const a = 0.55 + 0.25 * Math.sin(this.t * 3);
      c.fillStyle = scrap ? `rgba(255,146,43,${a})` : `rgba(77,171,247,${a})`;
      c.fillRect(0, floorY - 4, r.w, 4);
      const g = c.createLinearGradient(0, floorY, 0, floorY + 60);
      g.addColorStop(0, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, floorY, r.w, 60);
    }
  }

  /** Hurda yakın planında duvardaki vitrin rafı: slotlar + konan parçalar (mini araçlar). */
  drawShowcaseShelf() {
    const c = this.ctx, SC = this.g.showcase, r = this.close;
    const n = SC.slots, w = 40, gap = 8, total = n * w + (n - 1) * gap;
    const x0 = (r.w - total) / 2, y = r.y + 104;
    c.fillStyle = '#6b4f3a'; c.fillRect(x0 - 6, y + 12, total + 12, 5);
    shelfProps(c, x0, y, total, n, w, gap);   // v0.6: raf aralarında jant / far parçaları
    for (let i = 0; i < n; i++) {
      const x = x0 + i * (w + gap) + w / 2, it = SC.items[i];
      if (it) {
        drawMiniCar(c, x, y, it.color, true);
        c.font = `11px ${EMOJI_FONT}`; c.textAlign = 'center'; c.fillText(RARITY[it.rarity].badge, x, y - 13);
      } else {
        c.strokeStyle = 'rgba(255,255,255,0.25)'; c.setLineDash([4, 3]); c.lineWidth = 1.5;
        roundRect(c, x - 16, y - 9, 32, 18, 4); c.stroke(); c.setLineDash([]);
      }
    }
  }

  /** Hasarlı/sökülmüş/takılmış parça noktaları (araç uzayında, UV → piksel). */
  drawParts(w) {
    const c = this.ctx, active = w.isParts;
    for (const sp of w.parts.spots) {
      const x = sp.u * S.w, y = sp.v * S.h, r = sp.r * S.w, k = sp.anim;
      if (sp.state === 'damaged') {
        c.fillStyle = '#4b3a2e'; c.beginPath(); c.ellipse(x, y, r, r * 0.8, 0.3, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#1e140d'; c.lineWidth = 1.6; c.beginPath();
        c.moveTo(x - r * 0.7, y - r * 0.2); c.lineTo(x - r * 0.1, y + r * 0.1); c.lineTo(x + r * 0.3, y - r * 0.4); c.lineTo(x + r * 0.7, y + r * 0.3);
        c.moveTo(x - r * 0.1, y + r * 0.1); c.lineTo(x, y + r * 0.6); c.stroke();
      } else if (sp.state === 'removed') {
        c.fillStyle = '#16181b'; c.beginPath(); c.ellipse(x, y + k * 6, r * 0.95, r * 0.75, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#ff922b'; c.setLineDash([4, 3]); c.lineWidth = 1.5; c.stroke(); c.setLineDash([]);
      } else {
        const s = 1 + k * 0.4;
        c.fillStyle = '#c3c8ce'; c.beginPath(); c.ellipse(x, y, r * 0.9 * s, r * 0.72 * s, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.ellipse(x - r * 0.25, y - r * 0.2, r * 0.3, r * 0.15, -0.4, 0, Math.PI * 2); c.fill();
      }
      if (active && sp.state !== 'installed') {
        c.strokeStyle = sp.state === 'damaged' ? `rgba(255,107,107,${0.5 + 0.4 * Math.sin(this.t * 7)})` : `rgba(105,219,124,${0.5 + 0.4 * Math.sin(this.t * 7)})`;
        c.lineWidth = 3; c.beginPath(); c.arc(x, y, r * 1.35 + 2 * Math.sin(this.t * 7), 0, Math.PI * 2); c.stroke();
        c.font = `${Math.round(r * 0.9)}px ${EMOJI_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(sp.state === 'damaged' ? '🔧' : sp.icon, x, y - r * 1.7);
      }
    }
  }

  // ── v0.5 çizimleri ───────────────────────────────────────

  /** Aktif servis noktaları (araç uzayında): nabız halkası + ikon + dokunuş sayacı. Sürt noktaları kesikli çizgi. */
  drawServiceSpots(sv) {
    const c = this.ctx, k = 0.5 + 0.4 * Math.sin(this.t * 7);
    for (const sp of sv.spots) {
      if (sp.got >= sp.need) continue;
      const x = sp.u * S.w, y = sp.v * S.h, r = sp.r * S.w, col = sv.kind === 'repair' ? `rgba(255,146,43,${k})` : `rgba(77,171,247,${k})`;
      c.strokeStyle = col; c.lineWidth = 3;
      if (sp.rx) {   // uzun şerit noktası
        c.setLineDash([7, 5]); roundRect(c, x - sp.rx * S.w, y - r, sp.rx * S.w * 2, r * 2, r); c.stroke(); c.setLineDash([]);
        c.fillStyle = 'rgba(77,171,247,0.25)'; c.fillRect(x - sp.rx * S.w, y - r, sp.rx * S.w * 2 * (sp.got / sp.need), r * 2);
      } else {
        if (sp.input === 'rub') c.setLineDash([5, 4]);
        c.beginPath(); c.arc(x, y, r * 1.35 + 2 * Math.sin(this.t * 7) + sp.anim * 5, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
        // ilerleme yayı
        c.strokeStyle = '#69db7c'; c.lineWidth = 3;
        c.beginPath(); c.arc(x, y, r * 1.35 + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (sp.got / sp.need)); c.stroke();
      }
      c.font = `${Math.round(Math.max(14, r * 0.9))}px ${EMOJI_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(sp.def.icon, x, y - r * 1.35 - 12);
      if (sp.input === 'tap' && sp.need > 1) {
        c.font = '900 11px system-ui'; c.fillStyle = '#fff';
        c.fillText(`${Math.floor(sp.got)}/${sp.need}`, x, y + r * 1.35 + 11);
      }
    }
  }

  /** v1.0 Hasar tespiti: bulunan arızalarda "!" işareti, gizli arızalarda altın parıltı */
  drawInspect(w) {
    const c = this.ctx, k = 0.5 + 0.4 * Math.sin(this.t * 6);
    for (const s of w.services.repair.spots) {
      if (!s.found) continue;
      const x = s.u * S.w, y = s.v * S.h, r = s.r * S.w + 6 + s.anim * 8;
      c.strokeStyle = s.bonus ? `rgba(245,200,90,${k + 0.1})` : `rgba(255,146,43,${k})`; c.lineWidth = 3;
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
      c.fillStyle = s.bonus ? '#f5c85a' : '#ff922b'; c.beginPath(); c.arc(x, y - r - 10, 9, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#1b1208'; c.font = '900 12px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('!', x, y - r - 9);
    }
  }

  /** Sipariş kartı: aracın onarım + modifiye işleri ikon olarak; biten ✓. */
  drawOrderCard(st) {
    const w = st.work, o = w?.order;
    if (!o || (!o.repairs.length && !o.mods.length)) return;
    const items = [
      ...o.repairs.map((r) => ({ icon: REPAIRS[r.id].icon, done: w.services.repair.taskDone(r.id) })),
      ...o.mods.map((m) => ({ icon: MODS[m.id].icon, done: w.services.tune.taskDone(m.id), premium: MODS[m.id].options[m.option]?.premium })),
    ];
    const c = this.ctx, n = items.length, cw = n * 28 + 50, x0 = this.W / 2 - cw / 2;
    const y = this.close.y + (st.vehicle?.customer?.id !== 'standard' || st.vehicle?.rarity?.id !== 'standard' ? 84 : 60);
    c.fillStyle = 'rgba(14,26,44,0.82)'; roundRect(c, x0, y - 13, cw, 26, 13); c.fill();
    c.strokeStyle = 'rgba(214,175,90,0.7)'; c.lineWidth = 1.2; c.stroke();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '900 10px system-ui'; c.fillStyle = '#f5d68a'; c.fillText('SİPARİŞ', x0 + 25, y + 1);
    items.forEach((it, i) => {
      const x = x0 + 50 + i * 28 + 4;
      c.globalAlpha = it.done ? 0.45 : 1;
      c.font = `15px ${EMOJI_FONT}`; c.fillText(it.icon, x, y + 1);
      c.globalAlpha = 1;
      if (it.premium) { c.fillStyle = '#f5c85a'; c.beginPath(); c.arc(x + 9, y - 8, 3, 0, Math.PI * 2); c.fill(); }
      if (it.done) { c.font = '900 13px system-ui'; c.fillStyle = '#69db7c'; c.fillText('✓', x + 7, y + 6); }
    });
  }

  /** Dyno: yarım daire gösterge, yeşil bölge, sallanan ibre. */
  drawDyno(st) {
    const c = this.ctx, d = st.dyno, r = this.close;
    // Panel aracın üstünde (alt HUD butonlarıyla çakışmasın); iş bittiği için araç zaten hazır
    const car = this.carScreen(), R = Math.min(90, this.W * 0.24), cx = this.W / 2, cy = car.y + R * 0.45;
    this.dynoRect = { x: cx - R - 24, y: cy - R - 40, w: (R + 24) * 2, h: R + 84 };
    c.fillStyle = 'rgba(8,14,24,0.82)'; roundRect(c, cx - R - 24, cy - R - 40, (R + 24) * 2, R + 80, 16); c.fill();
    c.strokeStyle = 'rgba(214,175,90,0.8)'; c.lineWidth = 1.5; c.stroke();
    const ang = (x) => Math.PI + x * Math.PI;
    c.lineWidth = 14; c.lineCap = 'butt';
    c.strokeStyle = '#343a40'; c.beginPath(); c.arc(cx, cy, R, Math.PI, 2 * Math.PI); c.stroke();
    c.strokeStyle = '#40c057'; c.beginPath(); c.arc(cx, cy, R, ang(DYNO.zone[0]), ang(DYNO.zone[1])); c.stroke();
    c.strokeStyle = '#fa5252'; c.beginPath(); c.arc(cx, cy, R, ang(0.9), 2 * Math.PI); c.stroke();
    const n = d.result ? this.dynoFrozen ?? d.needle : d.needle, a = ang(n);
    if (!d.result) this.dynoFrozen = null; else this.dynoFrozen ??= d.needle;
    c.strokeStyle = '#fff'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * (R - 4), cy + Math.sin(a) * (R - 4)); c.stroke();
    c.fillStyle = '#f5d68a'; c.beginPath(); c.arc(cx, cy, 7, 0, Math.PI * 2); c.fill();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '900 15px system-ui'; c.fillStyle = '#f5d68a';
    c.fillText('📈 DYNO — yeşilde dokun!', cx, cy - R - 22);
    c.font = '800 12px system-ui'; c.fillStyle = '#ced4da';
    if (!d.result) {
      c.fillText(`Bahşiş +%${Math.round(DYNO.bonus * 100)} · ${Math.max(0, d.dur - d.t).toFixed(1)} sn`, cx, cy + 22);
      c.fillStyle = '#ffd43b'; c.fillRect(cx - R, cy + 34, 2 * R * (1 - d.t / d.dur), 4);
    } else {
      c.font = '900 16px system-ui'; c.fillStyle = d.result === 'win' ? '#8ce99a' : '#ced4da';
      c.fillText(d.result === 'win' ? `MÜKEMMEL AYAR! +${fmtMoney(d.bonus)}` : 'Kaçtı — sorun yok 👍', cx, cy + 24);
    }
  }

  /** Çiplerin altında müşteri tipi / nadirlik etiketi (Standart'ta gösterilmez). */
  drawJobTag(st) {
    const v = st.vehicle;
    if (!v) return;
    const parts = [];
    if (v.appointment) parts.push(`📅 Randevu: ${v.appointment.name}`);
    else if (v.celebrity) parts.push(`🌟 Ünlü müşteri: ${v.celebrity.name}`);
    else if (v.regular) { const d = REGULARS[v.regular.id]; parts.push(`${d.avatar} ${d.name} · ${v.regular.step + 1}/${d.steps.length}`); }
    else if (v.project) { const p = this.g.projects.owned.find((o) => o.uid === v.project); if (p) parts.push(`🛠️ Proje: ${PROJECTS[p.id].name}`); }
    else if (v.customer.id !== 'standard') parts.push(`${v.customer.icon} ${v.customer.name}`);
    if (v.rarity.id !== 'standard') parts.push(`${v.rarity.badge} ${v.rarity.name}`);
    if (!parts.length) return;
    const c = this.ctx, text = parts.join(' · ');
    c.font = `800 13px system-ui, ${EMOJI_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const w = c.measureText(text).width + 20, y = this.close.y + 58;
    c.fillStyle = v.regular ? 'rgba(201,140,40,0.92)' : v.project ? 'rgba(40,90,140,0.92)' : v.rarity.id === 'rare' ? 'rgba(212,175,55,0.9)' : v.customer.id === 'vip' ? 'rgba(112,72,232,0.9)' : 'rgba(0,0,0,0.55)';
    roundRect(c, this.W / 2 - w / 2, y - 11, w, 22, 11); c.fill();
    c.fillStyle = '#fff'; c.fillText(text, this.W / 2, y + 1);
  }

  /** Üstte adım çipleri: ✓ bitti, halka = aktif adımın cleanProgress'i. */
  drawStageChips(st) {
    const c = this.ctx, w = st.work, n = w.stages.length, gap = 40;
    const y = this.close.y + 28, x0 = this.W / 2 - ((n - 1) * gap) / 2;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i < n; i++) {
      const x = x0 + i * gap, done = i < w.stageIndex, cur = i === w.stageIndex;
      c.fillStyle = done ? '#2f9e44' : cur ? '#fff' : 'rgba(0,0,0,0.25)';
      c.beginPath(); c.arc(x, y, cur ? 16 : 13, 0, Math.PI * 2); c.fill();
      if (cur) {
        c.strokeStyle = '#2f9e44'; c.lineWidth = 4;
        c.beginPath(); c.arc(x, y, 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * w.progress); c.stroke();
      }
      c.globalAlpha = done || cur ? 1 : 0.55;
      c.font = `${cur ? 17 : 14}px ${EMOJI_FONT}`;
      c.fillStyle = '#fff';
      c.fillText(done ? '✓' : w.stages[i].icon, x, y + 1);
      c.globalAlpha = 1;
    }
  }
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

function mudTint() { return '#7d6449'; }
function shadeMud(st) {
  const t = st.work ? st.work.total : 0;
  return t > 0.5 ? st.vehicle.color : '#7d6449';
}

/** Bahçedeki kuş bakışı mini araç (sağa bakar). */
function drawMiniCar(c, x, y, color, shiny, size = { w: 32, h: 16 }) {
  const w = size.w, h = size.h, hw = w / 2, hh = h / 2;
  c.save(); c.translate(x, y);
  c.fillStyle = 'rgba(0,0,0,0.3)'; roundRect(c, -hw + 1, -hh + 1, w, h + 1, 5); c.fill();
  c.fillStyle = '#111';
  const wx = hw * 0.55;
  c.fillRect(-wx - 4, -hh - 2, 7, 3); c.fillRect(wx - 3, -hh - 2, 7, 3); c.fillRect(-wx - 4, hh - 1, 7, 3); c.fillRect(wx - 3, hh - 1, 7, 3);
  c.fillStyle = color; roundRect(c, -hw, -hh, w, h, 5); c.fill();
  c.fillStyle = 'rgba(0,0,0,0.25)'; roundRect(c, -hw * 0.4, -hh + 2, w * 0.45, h - 4, 3); c.fill();
  c.fillStyle = 'rgba(180,220,255,0.75)'; c.fillRect(hw * 0.38, -hh + 3, 3, h - 6);
  if (shiny) { c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(-hw + 4, -hh + 2, w * 0.6, 2); }
  c.restore();
}
