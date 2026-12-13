import { SHOP_OPTIONS } from '../config/districts.js';
import { ShopTextures } from '../game/TextureFactory.js';
import { makeCanvas } from '../utils/math.js';
import { exteriorDetails, interiorDetails } from './SceneDetails.js';

// Dükkan görselleri (v0.3 adım 2).
// Statik katmanlar (cephe, sokak, iç duvar/zemin/armatür) ekran dışı canvas'a çizilip ÖNBELLEĞE alınır;
// her karede sadece drawImage edilir. Canlı/değişken şeyler (bay içi, araçlar, neon nabzı, kademe ekipmanı)
// Renderer'da çizilir. Böylece zengin görsel, mobilde kare süresini artırmaz.
//
// Önbellek anahtarı: semt | bölge | düzen (shop) | kademe | boyut | dpr  → düzen veya semt değişince otomatik yenilenir.
// v0.4 marka: düzen nesnesinin TAMAMI (name, emblem, primary, accent, pattern dahil) JSON olarak anahtara girer;
// yeni bir alan eklemek önbelleği kendiliğinden kapsar.
// invalidate(): semt geçişi, düzen değişimi ve yeniden boyutlandırmada çağrılır.
const MAX_CACHE = 12;

export class ShopPainter {
  constructor(game, renderer) {
    this.g = game; this.R = renderer;
    this.cache = new Map();
  }

  invalidate() { this.cache.clear(); }

  /** Aktif semtin geçerli düzeni (normalize edilmiş) + seçenek nesneleri. */
  look() {
    const s = this.g.districts.shop();
    return {
      s,
      sign: SHOP_OPTIONS.sign[s.sign], light: SHOP_OPTIONS.light[s.light], awning: SHOP_OPTIONS.awning[s.awning],
      primary: SHOP_OPTIONS.primary[s.primary].hex, accent: SHOP_OPTIONS.accent[s.accent].hex,
      name: this.g.districts.brandName(),
    };
  }

  /**
   * Marka cephesi: desenli alın bandı + tabela (amblem + ad) + tente.
   * Oyundaki cephe ve Dükkan ekranı önizlemesi BU fonksiyonu paylaşır → önizleme = oyun.
   *   (x0..x0+w) tabela alanı · fh bant yüksekliği · scrap → "· HURDA" eki
   */
  drawBrandFacade(c, x0, w, fh, totalW, scrap = false, look = this.look()) {
    const { s, sign, awning, primary, accent, name } = look;
    ShopTextures.pattern(c, s.pattern, 0, 0, totalW, fh, scrap ? '#2b2724' : primary, accent);
    const text = scrap ? `${name} · HURDA` : name;
    ShopTextures.sign(c, sign, text, x0, 3, w, fh - 7, { accent, emblem: s.emblem });
    const ay = fh, aw = w + 10, n = Math.max(6, Math.round(aw / 16)), sw = aw / n;
    for (let i = 0; i < n; i++) {
      c.fillStyle = i % 2 ? awning.b : awning.a;
      c.beginPath(); c.moveTo(x0 - 4 + i * sw, ay); c.lineTo(x0 - 4 + (i + 1) * sw, ay);
      c.lineTo(x0 - 4 + (i + 1) * sw, ay + 4); c.arc(x0 - 4 + (i + 0.5) * sw, ay + 4, sw / 2, 0, Math.PI); c.closePath(); c.fill();
    }
  }

  cached(key, w, h, draw) {
    const dpr = this.R.dpr, full = `${key}|${w}x${h}|${dpr}`;
    let cv = this.cache.get(full);
    if (!cv) {
      cv = makeCanvas(Math.max(1, Math.round(w * dpr)), Math.max(1, Math.round(h * dpr)));
      const c = cv.getContext('2d');
      c.scale(dpr, dpr);
      draw(c);
      if (this.cache.size >= MAX_CACHE) this.cache.delete(this.cache.keys().next().value);
      this.cache.set(full, cv);
    }
    return cv;
  }

  // ── DIŞ CEPHE (bahçe satırı) ─────────────────────────────
  /**
   * Satır düzeni (Renderer.zoneLayout ile AYNI ölçüler — dokunma alanları buna göre hesaplanır):
   *   [0 .. facadeH]          cephe duvarı + tabela + tente
   *   sol (0 .. bx0)          sokak: asfalt, şerit, GİRİŞ oku, kasa kulübesi (yıkama) / hurda yığını (hurda)
   *   sağ (bx0 .. W)          bay garaj açıklıkları (canlı çizilir)
   */
  drawExterior(c, zone) {
    const R = this.R, L = R.zoneLayout(zone), r = L.row, d = this.g.districts.active, { s } = this.look();
    // v0.6: alanın en yüksek bay kademesi dış detayları belirler → anahtara girer
    const tier = Math.max(1, ...this.g.stations.inZone(zone).filter((st) => st.unlocked).map((st) => st.tier));
    const key = `ext|${d.id}|${zone}|${tier}|${JSON.stringify(s)}`;
    const img = this.cached(key, r.w, r.h, (x) => this.paintExterior(x, zone, L, d, tier));
    c.drawImage(img, r.x, r.y, r.w, r.h);
  }

  paintExterior(c, zone, L, d, tier = 1) {
    const r = { x: 0, y: 0, w: L.row.w, h: L.row.h }, { s, sign, awning, light } = this.look();
    const fh = L.facadeH, bx0 = L.bx0, laneY = L.laneY - L.row.y, scrap = zone === 'scrap';

    // Bina gövdesi (bay arkası) + cephe bandı
    ShopTextures.wall(c, s.wall, d.palette, 0, 0, r.w, r.h, scrap);
    c.fillStyle = 'rgba(0,0,0,0.38)'; c.fillRect(bx0 - 4, fh, r.w - bx0 + 4, r.h - fh);

    // Sokak (kuyruk alanı)
    c.fillStyle = scrap ? '#33302c' : '#2f3740';
    c.fillRect(0, fh, bx0 - 4, r.h - fh);
    c.fillStyle = 'rgba(255,255,255,0.06)';
    for (let i = 0; i < 40; i++) c.fillRect((i * 37) % (bx0 - 4), fh + ((i * 53) % (r.h - fh)), 2, 2);
    c.fillStyle = '#8d9399'; c.fillRect(0, fh, bx0 - 4, 3);                     // kaldırım
    c.strokeStyle = 'rgba(255,255,255,0.18)'; c.setLineDash([8, 8]); c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, laneY + 16); c.lineTo(bx0 - 8, laneY + 16); c.stroke(); c.setLineDash([]);
    // GİRİŞ oku (asfalt boyası)
    c.fillStyle = 'rgba(255,255,255,0.28)';
    c.font = '900 9px system-ui'; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillText('GİRİŞ', 6, laneY + 27);
    c.beginPath(); c.moveTo(38, laneY + 24); c.lineTo(48, laneY + 27); c.lineTo(38, laneY + 30); c.closePath(); c.fill();

    if (!scrap) {
      // Kasa kulübesi (para noktası)
      const kx = 6, ky = fh + 5, kw = 38, kh = 22;
      c.fillStyle = '#e9ecef'; c.fillRect(kx, ky, kw, kh);
      c.fillStyle = this.look().primary; c.fillRect(kx, ky, kw, 6);
      c.fillStyle = '#4dabf7'; c.fillRect(kx + 4, ky + 9, kw - 8, 8);
      c.fillStyle = '#212529'; c.font = '900 7px system-ui'; c.textAlign = 'center';
      c.fillText('KASA', kx + kw / 2, ky + 3.4);
    } else {
      // Hurda yığını: lastikler + sac parçaları
      for (const [tx, ty] of [[10, fh + 18], [22, fh + 14], [16, fh + 8]]) {
        c.fillStyle = '#1b1c1f'; c.beginPath(); c.arc(tx, ty, 6, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#495057'; c.beginPath(); c.arc(tx, ty, 2.5, 0, Math.PI * 2); c.fill();
      }
      c.fillStyle = '#8a4a22'; c.save(); c.translate(36, fh + 12); c.rotate(-0.3); c.fillRect(-8, -3, 16, 6); c.restore();
    }

    // v0.6 sahne detayları (semt aksesuarı, birikinti/yağ, A-tabela, çit, variller, LED/spot) — satır yerel koordinatı
    exteriorDetails(c, zone, { facadeH: fh, bx0, w: r.w, h: r.h, laneY }, d, this.look(), tier);

    // Cephe bandı + tabela + tente (marka)
    this.drawBrandFacade(c, bx0, r.w - bx0 - 8, fh, r.w, scrap);
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(0, r.h - 2, r.w, 2);
  }

  /**
   * Bay garaj açıklığı (canlı): içerisi, yarım açık kepenk, kademe ekipmanı.
   *  T1: düz kasa + kepenk · T2: + LED şerit + fırça köprüsü simgesi · T3: + neon çerçeve (nabız) + altın plaka
   */
  drawBayFrame(c, st, b, t) {
    const { light } = this.look(), scrap = st.zone === 'scrap';
    // iç zemin
    const g = c.createLinearGradient(0, b.y, 0, b.y + b.h);
    g.addColorStop(0, scrap ? '#2a2623' : '#1f2933'); g.addColorStop(1, scrap ? '#4a3f37' : '#46586a');
    c.fillStyle = g; c.fillRect(b.x, b.y, b.w, b.h);
    // ışık konisi
    const cone = c.createRadialGradient(b.x + b.w / 2, b.y + 6, 2, b.x + b.w / 2, b.y + 6, b.h);
    cone.addColorStop(0, `${light.glow}${0.28 + 0.1 * (st.tier - 1)})`); cone.addColorStop(1, `${light.glow}0)`);
    c.fillStyle = cone; c.fillRect(b.x, b.y, b.w, b.h);
    // kepenk (üstte toplanmış)
    c.fillStyle = scrap ? '#6b6157' : '#8a96a3'; c.fillRect(b.x, b.y, b.w, 7);
    c.fillStyle = 'rgba(0,0,0,0.25)'; for (let k = 2; k < 7; k += 2) c.fillRect(b.x, b.y + k, b.w, 1);
    // kasa çerçevesi
    c.strokeStyle = scrap ? '#7a6a5c' : '#aab4bd'; c.lineWidth = 2;
    c.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
    if (st.tier >= 2) {
      c.fillStyle = light.color; c.globalAlpha = 0.85;
      for (let k = 6; k < b.w - 6; k += 9) c.fillRect(b.x + k, b.y + 8, 5, 2);
      c.globalAlpha = 1;
    }
    if (st.tier >= 3) {
      c.strokeStyle = light.color; c.globalAlpha = 0.55 + 0.35 * Math.sin(t * 3 + st.index);
      c.lineWidth = 2; c.strokeRect(b.x - 1, b.y - 1, b.w + 2, b.h + 2); c.globalAlpha = 1;
      c.fillStyle = '#d4af37'; c.fillRect(b.x + b.w / 2 - 12, b.y + b.h - 8, 24, 6);
    }
    c.font = '900 9px system-ui'; c.fillStyle = '#ffe066'; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillText('★'.repeat(st.tier), b.x + 4, b.y + 16);
  }

  // ── İÇ MEKÂN (yakın plan arka planı) ─────────────────────
  drawInterior(c, st) {
    const R = this.R, r = R.close, d = this.g.districts.active, { s } = this.look();
    const zone = st?.zone || 'wash', tier = st?.tier || 1;
    const key = `int|${d.id}|${zone}|${tier}|${JSON.stringify(s)}`;
    const img = this.cached(key, r.w, r.h, (x) => this.paintInterior(x, zone, tier, d, r));
    c.drawImage(img, r.x, r.y, r.w, r.h);
  }

  paintInterior(c, zone, tier, d, r) {
    const { s, light } = this.look(), scrap = zone === 'scrap';
    const fy = r.h * 0.62;
    ShopTextures.wall(c, scrap && s.wall === 'glass' ? 'corrugated' : s.wall, d.palette, 0, 0, r.w, fy, scrap);
    ShopTextures.floor(c, scrap ? 'concrete' : s.floor, d.palette, 0, fy, r.w, r.h - fy, scrap);
    // Marka bandı (duvar dibi lambri): ana renk + desen + vurgu çizgisi
    const L = this.look();
    ShopTextures.pattern(c, s.pattern, 0, fy - 16, r.w, 10, scrap ? '#2b2724' : L.primary, L.accent);
    c.fillStyle = L.accent; c.globalAlpha = 0.8; c.fillRect(0, fy - 17, r.w, 1.5); c.globalAlpha = 1;

    // Tavan armatürleri + ışık konileri (kademe arttıkça daha çok/parlak)
    const n = 1 + tier, alpha = 0.16 + tier * 0.05;
    for (let i = 0; i < n; i++) {
      const x = (r.w * (i + 1)) / (n + 1);
      c.fillStyle = '#2b2f36'; c.fillRect(x - 22, 0, 44, 6);
      c.fillStyle = light.color; c.fillRect(x - 18, 6, 36, 3);
      const cone = c.createLinearGradient(0, 8, 0, fy + 40);
      cone.addColorStop(0, `${light.glow}${alpha})`); cone.addColorStop(1, `${light.glow}0)`);
      c.fillStyle = cone;
      c.beginPath(); c.moveTo(x - 18, 9); c.lineTo(x + 18, 9); c.lineTo(x + 70, fy + 40); c.lineTo(x - 70, fy + 40); c.closePath(); c.fill();
    }

    if (scrap) {
      // Hurda tezgahı + takım panosu (sol)
      const bx = 10, by = fy - 46;
      c.fillStyle = '#5c4a3a'; c.fillRect(bx, by, 74, 30);                       // pano
      c.fillStyle = 'rgba(0,0,0,0.25)';
      for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) c.fillRect(bx + 6 + i * 11, by + 5 + j * 9, 2, 2);
      c.strokeStyle = '#ced4da'; c.lineWidth = 3;                                 // anahtar + çekiç
      c.beginPath(); c.moveTo(bx + 14, by + 8); c.lineTo(bx + 14, by + 24); c.stroke();
      c.beginPath(); c.moveTo(bx + 30, by + 8); c.lineTo(bx + 30, by + 24); c.moveTo(bx + 25, by + 8); c.lineTo(bx + 35, by + 8); c.stroke();
      c.fillStyle = '#868e96'; c.fillRect(bx - 4, fy - 14, 86, 8);                 // tezgah
      c.fillStyle = '#495057'; c.fillRect(bx, fy - 6, 6, 16); c.fillRect(bx + 72, fy - 6, 6, 16);
      c.fillStyle = '#c92a2a'; c.fillRect(bx + 50, fy - 24, 22, 10);               // takım çantası
    } else {
      // Kasa tezgahı (sağ) + şampuan rafı
      const kx = r.w - 66, ky = fy - 34;
      c.fillStyle = '#495057'; c.fillRect(kx, ky + 14, 56, 22);
      c.fillStyle = d.palette.accent; c.fillRect(kx, ky + 14, 56, 4);
      c.fillStyle = '#212529'; c.fillRect(kx + 34, ky + 2, 16, 12);
      c.fillStyle = '#69db7c'; c.fillRect(kx + 36, ky + 4, 12, 5);
      c.fillStyle = '#fff'; c.font = '900 7px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('KASA', kx + 16, ky + 25);
      const colors = ['#4dabf7', '#ff6b6b', '#ffd43b', '#69db7c'];
      c.fillStyle = '#6c757d'; c.fillRect(kx, ky - 22, 56, 3);
      colors.forEach((col, i) => { c.fillStyle = col; c.fillRect(kx + 4 + i * 13, ky - 36, 9, 14); });
      // Islak zemin yansıması
      const wet = c.createRadialGradient(r.w / 2, fy + 50, 10, r.w / 2, fy + 50, r.w * 0.55);
      wet.addColorStop(0, 'rgba(160,210,255,0.18)'); wet.addColorStop(1, 'rgba(160,210,255,0)');
      c.fillStyle = wet; c.fillRect(0, fy, r.w, r.h - fy);
    }
    // v0.6 sahne detayları (pano, raf, bidon, lastik istifi, kaynak arabası, lift/vinç…) — kademe + marka uyumlu
    interiorDetails(c, zone, { w: r.w, h: r.h }, fy, d, this.look(), tier);
  }
}
