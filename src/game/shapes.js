import { BALANCE } from '../config/balance.js';

// Araç kasaları — yan görünüş, 400x200 doku pikselinde, ön taraf SOLDA (v0.3: 5 kasa).
//
// Her kasa tanımı:
//   body      Path2D  — silüet (kir/boya katmanları buna kırpılır, cleanProgress hücreleri bunun içi)
//   windows   Path2D  — camlar
//   details   Path2D  — kapı çizgileri, tampon, tavan rayı vb. (çizgi olarak)
//   wheels    [{x,y,r}]
//   bbox      piksel; bboxUV otomatik hesaplanır (işçi zikzağı, ipuçları)
//   lights    { head:{x,y,rx,ry}, tail:{x,y,w,h} }
//   handles   [[x,y]] kapı kolları · beltY: yan parlama çizgisi
//   mud       { profile: 'bottom'|'even'|'offroad'|'roof', density } → TextureFactory.mud
//   decor     'taxi'|'stripe'|null → paintBody ekstra süs
//   mini      { w, h } bahçedeki kuş bakışı boyut
//   partSpots isteğe bağlı UV parça noktaları (yoksa world.js PART_SPOTS)
//
// Yeni kasa = BUILDERS'a bir fonksiyon + vehicles.js'te bir sınıf.
const cache = new Map();

export function getShape(id = 'sedan') {
  if (!BUILDERS[id]) id = 'sedan';
  if (!cache.has(id)) cache.set(id, finalize(BUILDERS[id]()));
  return cache.get(id);
}

export const SHAPE_IDS = () => Object.keys(BUILDERS);

function poly(path, pts) {
  path.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) path.lineTo(pts[i][0], pts[i][1]);
  path.closePath();
}

const BUILDERS = {
  // ── Klasik Sedan ───────────────────────────────────────────
  sedan() {
    const body = new Path2D();
    body.moveTo(30, 150); body.lineTo(24, 118);
    body.quadraticCurveTo(26, 96, 62, 92); body.lineTo(118, 86);
    body.quadraticCurveTo(142, 46, 176, 42); body.lineTo(262, 42);
    body.quadraticCurveTo(292, 46, 318, 86); body.lineTo(358, 92);
    body.quadraticCurveTo(380, 96, 378, 120); body.lineTo(374, 150);
    body.closePath();
    const windows = new Path2D();
    windows.moveTo(132, 86); windows.quadraticCurveTo(150, 54, 178, 52);
    windows.lineTo(214, 52); windows.lineTo(214, 86); windows.closePath();
    windows.moveTo(222, 86); windows.lineTo(222, 52); windows.lineTo(258, 52);
    windows.quadraticCurveTo(282, 56, 300, 86); windows.closePath();
    const details = new Path2D();
    details.moveTo(218, 46); details.lineTo(218, 146);
    details.moveTo(128, 92); details.lineTo(130, 146);
    details.moveTo(310, 92); details.lineTo(308, 140);
    return {
      id: 'sedan', body, windows, details,
      wheels: [{ x: 98, y: 150, r: 28 }, { x: 304, y: 150, r: 28 }],
      bbox: { x: 24, y: 42, w: 356, h: 110 },
      lights: { head: { x: 34, y: 108, rx: 7, ry: 6 }, tail: { x: 368, y: 102, w: 7, h: 12 } },
      handles: [[196, 100], [290, 100]], beltY: 104,
      mud: { profile: 'bottom', density: 1 }, decor: null, mini: { w: 32, h: 16 },
    };
  },

  // ── Sarı Taksi: sedan gövdesi + tavan lambası + damalı şerit ──
  taxi() {
    const s = BUILDERS.sedan();
    const body = new Path2D(s.body);
    body.rect(196, 30, 46, 14);            // "TAKSİ" tepe lambası (kirlenir, yıkanır)
    return {
      ...s, id: 'taxi', body,
      bbox: { x: 24, y: 30, w: 356, h: 122 },
      mud: { profile: 'even', density: 0.75 }, // şehir tozu: ince, eşit dağılım
      decor: 'taxi', mini: { w: 32, h: 16 },
    };
  },

  // ── SUV / Arazi: yüksek, köşeli, iri teker, tavan rayı ─────
  suv() {
    const body = new Path2D();
    poly(body, [[26, 150], [22, 112], [28, 94], [52, 88], [102, 84], [130, 38], [330, 36], [350, 42], [362, 84], [376, 92], [380, 112], [378, 150]]);
    const windows = new Path2D();
    poly(windows, [[138, 82], [158, 46], [220, 46], [220, 82]]);
    poly(windows, [[228, 82], [228, 46], [292, 46], [292, 82]]);
    poly(windows, [[300, 82], [300, 46], [338, 46], [350, 82]]);
    const details = new Path2D();
    details.moveTo(140, 30); details.lineTo(330, 30);              // tavan rayı
    details.moveTo(160, 30); details.lineTo(160, 37); details.moveTo(310, 30); details.lineTo(310, 37);
    details.moveTo(224, 42); details.lineTo(224, 146);
    details.moveTo(296, 42); details.lineTo(296, 140);
    details.moveTo(24, 128); details.lineTo(60, 128);              // ön koruma
    details.moveTo(60, 140); details.lineTo(340, 140);             // marşpiyel
    return {
      id: 'suv', body, windows, details,
      wheels: [{ x: 100, y: 150, r: 33 }, { x: 308, y: 150, r: 33 }],
      bbox: { x: 22, y: 36, w: 358, h: 114 },
      lights: { head: { x: 32, y: 102, rx: 8, ry: 7 }, tail: { x: 371, y: 96, w: 7, h: 18 } },
      handles: [[200, 96], [276, 96]], beltY: 100,
      mud: { profile: 'offroad', density: 1.3 }, decor: null, mini: { w: 36, h: 19 },
    };
  },

  // ── Minibüs / Panelvan: uzun, yüksek, çok camlı ────────────
  minibus() {
    const body = new Path2D();
    body.moveTo(22, 150); body.lineTo(18, 104);
    body.quadraticCurveTo(20, 80, 40, 70); body.lineTo(70, 30);
    body.quadraticCurveTo(76, 22, 92, 22); body.lineTo(372, 22);
    body.quadraticCurveTo(384, 22, 384, 36); body.lineTo(384, 150);
    body.closePath();
    const windows = new Path2D();
    poly(windows, [[76, 66], [96, 30], [122, 30], [122, 66]]);
    for (const x of [132, 188, 244, 300]) windows.rect(x, 32, 48, 32);
    const details = new Path2D();
    details.moveTo(184, 28); details.lineTo(184, 148);             // sürgülü kapı
    details.moveTo(240, 28); details.lineTo(240, 148);
    details.moveTo(184, 96); details.lineTo(240, 96);              // kapı rayı
    details.moveTo(126, 70); details.lineTo(128, 148);
    return {
      id: 'minibus', body, windows, details,
      wheels: [{ x: 84, y: 150, r: 26 }, { x: 322, y: 150, r: 26 }],
      bbox: { x: 18, y: 22, w: 366, h: 128 },
      lights: { head: { x: 26, y: 112, rx: 7, ry: 7 }, tail: { x: 377, y: 100, w: 6, h: 22 } },
      handles: [[170, 104], [226, 104]], beltY: 90,
      mud: { profile: 'roof', density: 1.1 }, decor: 'stripe', mini: { w: 40, h: 18 },
    };
  },

  // ── v1.0 BÜYÜK ARAÇLAR ──────────────────────────────────────
  // Büyük Panelvan: yüksek kutu gövde, kısa burun, kargo kapıları
  van() {
    const body = new Path2D();
    body.moveTo(20, 152); body.lineTo(16, 110); body.quadraticCurveTo(18, 86, 40, 78);
    body.lineTo(64, 24); body.quadraticCurveTo(70, 14, 88, 14); body.lineTo(376, 14);
    body.quadraticCurveTo(386, 14, 386, 26); body.lineTo(386, 152); body.closePath();
    const windows = new Path2D();
    poly(windows, [[70, 72], [90, 26], [120, 26], [120, 72]]);
    windows.rect(128, 28, 46, 30);
    const details = new Path2D();
    details.moveTo(124, 22); details.lineTo(126, 150);
    details.moveTo(250, 18); details.lineTo(250, 148); details.moveTo(318, 18); details.lineTo(318, 148);
    details.moveTo(184, 26); details.lineTo(184, 148); details.moveTo(184, 100); details.lineTo(250, 100);
    return {
      id: 'van', body, windows, details, big: true,
      wheels: [{ x: 88, y: 152, r: 27 }, { x: 318, y: 152, r: 27 }],
      bbox: { x: 16, y: 14, w: 370, h: 138 },
      lights: { head: { x: 24, y: 112, rx: 7, ry: 7 }, tail: { x: 380, y: 106, w: 5, h: 24 } },
      handles: [[160, 104], [228, 104]], beltY: 84, mirror: [66, 76],
      mud: { profile: 'roof', density: 1.2 }, decor: null, mini: { w: 44, h: 19 },
    };
  },

  // Kamyonet: kabin + kapalı kasa, arkada çift teker
  truck() {
    const body = new Path2D();
    body.moveTo(18, 152); body.lineTo(16, 112); body.quadraticCurveTo(18, 92, 36, 86);
    body.lineTo(58, 40); body.quadraticCurveTo(64, 30, 80, 30); body.lineTo(136, 30);
    body.lineTo(140, 88); body.lineTo(148, 88); body.lineTo(148, 16); body.lineTo(386, 16);
    body.lineTo(386, 152); body.closePath();
    const windows = new Path2D();
    poly(windows, [[62, 82], [80, 38], [100, 38], [100, 82]]);
    windows.rect(106, 38, 26, 40);
    const details = new Path2D();
    for (let x = 196; x < 386; x += 48) { details.moveTo(x, 20); details.lineTo(x, 146); }
    details.moveTo(148, 22); details.lineTo(386, 22); details.moveTo(148, 140); details.lineTo(386, 140);
    details.moveTo(104, 34); details.lineTo(104, 148);
    return {
      id: 'truck', body, windows, details, big: true,
      wheels: [{ x: 78, y: 152, r: 26 }, { x: 296, y: 152, r: 26 }, { x: 348, y: 152, r: 26 }],
      bbox: { x: 16, y: 16, w: 370, h: 136 },
      lights: { head: { x: 22, y: 116, rx: 6, ry: 7 }, tail: { x: 380, y: 120, w: 5, h: 18 } },
      handles: [[118, 96]], beltY: 96, mirror: [58, 80],
      mud: { profile: 'bottom', density: 1.35 }, decor: 'box', mini: { w: 46, h: 20 },
    };
  },

  // Midibüs: uzun yüksek gövde, sıra camlar
  bus() {
    const body = new Path2D();
    body.moveTo(14, 154); body.lineTo(12, 40); body.quadraticCurveTo(12, 16, 36, 14);
    body.lineTo(370, 14); body.quadraticCurveTo(388, 14, 388, 32); body.lineTo(388, 154); body.closePath();
    const windows = new Path2D();
    poly(windows, [[16, 78], [20, 26], [46, 22], [46, 78]]);
    for (let x = 84; x < 340; x += 50) windows.rect(x, 26, 44, 40);
    const details = new Path2D();
    details.moveTo(52, 24); details.lineTo(52, 150); details.moveTo(78, 24); details.lineTo(78, 150);   // kapı
    details.moveTo(65, 24); details.lineTo(65, 150);
    return {
      id: 'bus', body, windows, details, big: true,
      wheels: [{ x: 98, y: 154, r: 25 }, { x: 322, y: 154, r: 25 }],
      bbox: { x: 12, y: 14, w: 376, h: 140 },
      lights: { head: { x: 18, y: 122, rx: 6, ry: 6 }, tail: { x: 382, y: 118, w: 5, h: 22 } },
      handles: [], beltY: 84, mirror: [14, 40],
      mud: { profile: 'roof', density: 1.25 }, decor: 'stripe', mini: { w: 48, h: 20 },
    };
  },

  // ── v1.0 LÜKS ARAÇLAR ──────────────────────────────────────
  // Lüks Sedan: uzun, alçak, krom çıtalar
  lux() {
    const body = new Path2D();
    body.moveTo(22, 150); body.lineTo(18, 122); body.quadraticCurveTo(20, 100, 60, 96);
    body.lineTo(126, 90); body.quadraticCurveTo(156, 50, 196, 46); body.lineTo(266, 46);
    body.quadraticCurveTo(300, 50, 328, 88); body.lineTo(366, 94);
    body.quadraticCurveTo(386, 98, 384, 122); body.lineTo(380, 150); body.closePath();
    const windows = new Path2D();
    windows.moveTo(138, 88); windows.quadraticCurveTo(160, 58, 196, 56); windows.lineTo(212, 56); windows.lineTo(212, 88); windows.closePath();
    windows.rect(218, 56, 46, 32);
    windows.moveTo(270, 88); windows.lineTo(270, 56); windows.quadraticCurveTo(296, 58, 314, 88); windows.closePath();
    const details = new Path2D();
    details.moveTo(215, 52); details.lineTo(215, 146); details.moveTo(267, 52); details.lineTo(266, 144);
    details.moveTo(134, 94); details.lineTo(136, 146);
    return {
      id: 'lux', body, windows, details, lux: true,
      wheels: [{ x: 100, y: 150, r: 29 }, { x: 314, y: 150, r: 29 }],
      bbox: { x: 18, y: 46, w: 368, h: 106 },
      lights: { head: { x: 30, y: 110, rx: 10, ry: 5 }, tail: { x: 372, y: 104, w: 8, h: 8 } },
      handles: [[192, 104], [246, 104]], beltY: 104, mirror: [132, 92],
      mud: { profile: 'even', density: 0.7 }, decor: null, mini: { w: 36, h: 16 },
    };
  },

  // Süper Spor: kama burun, çok alçak, yan hava girişi
  supercar() {
    const body = new Path2D();
    body.moveTo(20, 152); body.lineTo(18, 134); body.quadraticCurveTo(24, 118, 70, 112);
    body.lineTo(150, 100); body.quadraticCurveTo(186, 68, 226, 64); body.lineTo(266, 64);
    body.quadraticCurveTo(306, 68, 340, 98); body.lineTo(372, 106);
    body.quadraticCurveTo(388, 112, 386, 134); body.lineTo(382, 152); body.closePath();
    const windows = new Path2D();
    windows.moveTo(164, 100); windows.quadraticCurveTo(194, 74, 228, 72); windows.lineTo(262, 72);
    windows.quadraticCurveTo(292, 76, 316, 100); windows.closePath();
    const details = new Path2D();
    details.moveTo(240, 72); details.lineTo(246, 102);
    details.moveTo(160, 104); details.lineTo(170, 146);
    return {
      id: 'supercar', body, windows, details, lux: true, decorSuper: true,
      wheels: [{ x: 98, y: 150, r: 28 }, { x: 312, y: 150, r: 28 }],
      bbox: { x: 18, y: 64, w: 370, h: 88 },
      lights: { head: { x: 32, y: 122, rx: 11, ry: 4 }, tail: { x: 376, y: 118, w: 8, h: 5 } },
      handles: [[226, 112]], beltY: 116, mirror: [168, 98],
      mud: { profile: 'even', density: 0.6 }, decor: null, mini: { w: 36, h: 14 },
    };
  },

  // Lüks SUV: iri, köşeli, krom
  luxsuv() {
    const body = new Path2D();
    body.moveTo(22, 150); body.lineTo(18, 108); body.quadraticCurveTo(20, 86, 48, 82);
    body.lineTo(96, 76); body.quadraticCurveTo(112, 34, 142, 30); body.lineTo(330, 30);
    body.quadraticCurveTo(352, 30, 362, 52); body.lineTo(380, 84);
    body.quadraticCurveTo(388, 100, 386, 150); body.closePath();
    const windows = new Path2D();
    poly(windows, [[110, 76], [136, 40], [200, 40], [200, 76]]);
    windows.rect(208, 40, 62, 36);
    poly(windows, [[278, 76], [278, 40], [328, 40], [348, 76]]);
    const details = new Path2D();
    details.moveTo(204, 36); details.lineTo(204, 146); details.moveTo(274, 36); details.lineTo(272, 144);
    details.moveTo(106, 82); details.lineTo(108, 146);
    return {
      id: 'luxsuv', body, windows, details, lux: true,
      wheels: [{ x: 94, y: 150, r: 31 }, { x: 312, y: 150, r: 31 }],
      bbox: { x: 18, y: 30, w: 368, h: 122 },
      lights: { head: { x: 28, y: 100, rx: 10, ry: 5 }, tail: { x: 377, y: 92, w: 8, h: 14 } },
      handles: [[180, 92], [250, 92]], beltY: 90, mirror: [104, 80],
      mud: { profile: 'offroad', density: 0.8 }, decor: null, mini: { w: 40, h: 19 },
    };
  },

  // Limuzin: çok uzun, alçak, dört cam
  limo() {
    const body = new Path2D();
    body.moveTo(10, 150); body.lineTo(8, 124); body.quadraticCurveTo(10, 104, 44, 100);
    body.lineTo(96, 96); body.quadraticCurveTo(118, 62, 148, 58); body.lineTo(318, 58);
    body.quadraticCurveTo(344, 62, 362, 94); body.lineTo(380, 98);
    body.quadraticCurveTo(394, 104, 392, 124); body.lineTo(390, 150); body.closePath();
    const windows = new Path2D();
    poly(windows, [[108, 94], [138, 66], [168, 66], [168, 94]]);
    windows.rect(176, 66, 44, 26); windows.rect(226, 66, 44, 26);
    poly(windows, [[278, 94], [278, 66], [316, 66], [342, 94]]);
    const details = new Path2D();
    for (const x of [172, 223, 274]) { details.moveTo(x, 62); details.lineTo(x, 146); }
    details.moveTo(104, 98); details.lineTo(106, 146);
    return {
      id: 'limo', body, windows, details, lux: true,
      wheels: [{ x: 76, y: 150, r: 26 }, { x: 332, y: 150, r: 26 }],
      bbox: { x: 8, y: 58, w: 386, h: 94 },
      lights: { head: { x: 16, y: 112, rx: 8, ry: 5 }, tail: { x: 384, y: 108, w: 6, h: 8 } },
      handles: [[150, 104], [200, 104], [250, 104]], beltY: 104, mirror: [104, 96],
      mud: { profile: 'even', density: 0.7 }, decor: null, mini: { w: 46, h: 15 },
    };
  },

  // ── v0.9 Hatchback: kısa, kesik arka, şehir arabası ─────────
  hatch() {
    const body = new Path2D();
    body.moveTo(40, 150); body.lineTo(34, 118);
    body.quadraticCurveTo(36, 98, 70, 94); body.lineTo(126, 88);
    body.quadraticCurveTo(150, 46, 186, 44); body.lineTo(300, 44);
    body.quadraticCurveTo(326, 46, 338, 70); body.lineTo(352, 104);
    body.quadraticCurveTo(358, 120, 356, 150);
    body.closePath();
    const windows = new Path2D();
    windows.moveTo(140, 88); windows.quadraticCurveTo(158, 56, 188, 54); windows.lineTo(226, 54); windows.lineTo(226, 88); windows.closePath();
    poly(windows, [[234, 88], [234, 54], [298, 54], [320, 72], [326, 88]]);
    const details = new Path2D();
    details.moveTo(230, 48); details.lineTo(230, 146);
    details.moveTo(136, 94); details.lineTo(138, 146);
    details.moveTo(338, 72); details.lineTo(350, 106);           // bagaj kapağı
    return {
      id: 'hatch', body, windows, details,
      wheels: [{ x: 104, y: 150, r: 26 }, { x: 298, y: 150, r: 26 }],
      bbox: { x: 34, y: 44, w: 324, h: 108 },
      lights: { head: { x: 42, y: 110, rx: 7, ry: 6 }, tail: { x: 348, y: 96, w: 7, h: 14 } },
      handles: [[206, 100], [300, 100]], beltY: 104,
      mud: { profile: 'bottom', density: 0.9 }, decor: null, mini: { w: 28, h: 15 },
    };
  },

  // ── v0.9 Pikap: kabin + açık kasa ─────────────────────────
  pickup() {
    const body = new Path2D();
    body.moveTo(22, 150); body.lineTo(18, 112);
    body.quadraticCurveTo(22, 92, 52, 88); body.lineTo(108, 84);
    body.lineTo(132, 40); body.lineTo(226, 40); body.lineTo(236, 84);
    body.lineTo(380, 84); body.lineTo(384, 150);
    body.closePath();
    const windows = new Path2D();
    poly(windows, [[140, 80], [156, 48], [188, 48], [188, 80]]);
    poly(windows, [[196, 80], [196, 48], [220, 48], [228, 80]]);
    const details = new Path2D();
    details.moveTo(192, 44); details.lineTo(192, 146);
    details.moveTo(244, 86); details.lineTo(244, 146);             // kasa başlangıcı
    details.moveTo(244, 96); details.lineTo(378, 96);              // kasa kenarı
    details.moveTo(20, 128); details.lineTo(64, 128);
    return {
      id: 'pickup', body, windows, details,
      wheels: [{ x: 96, y: 150, r: 31 }, { x: 318, y: 150, r: 31 }],
      bbox: { x: 18, y: 40, w: 366, h: 110 },
      lights: { head: { x: 28, y: 104, rx: 8, ry: 7 }, tail: { x: 376, y: 98, w: 7, h: 16 } },
      handles: [[176, 96]], beltY: 102,
      mud: { profile: 'offroad', density: 1.25 }, decor: null, mini: { w: 38, h: 18 },
    };
  },

  // ── v0.9 Spor coupe: alçak, uzun kaput, eğik cam ──────────
  coupe() {
    const body = new Path2D();
    body.moveTo(24, 148); body.lineTo(20, 124);
    body.quadraticCurveTo(22, 108, 60, 104); body.lineTo(150, 94);
    body.quadraticCurveTo(190, 58, 232, 56); body.lineTo(272, 58);
    body.quadraticCurveTo(318, 66, 350, 94); body.lineTo(374, 100);
    body.quadraticCurveTo(384, 108, 380, 126); body.lineTo(376, 148);
    body.closePath();
    const windows = new Path2D();
    windows.moveTo(166, 94); windows.quadraticCurveTo(196, 66, 232, 64); windows.lineTo(262, 66); windows.lineTo(262, 94); windows.closePath();
    windows.moveTo(270, 94); windows.lineTo(270, 68); windows.quadraticCurveTo(306, 74, 328, 94); windows.closePath();
    const details = new Path2D();
    details.moveTo(266, 60); details.lineTo(266, 144);
    details.moveTo(60, 116); details.lineTo(150, 108);             // kaput çizgisi
    details.moveTo(330, 140); details.lineTo(374, 140);            // difüzör
    return {
      id: 'coupe', body, windows, details,
      wheels: [{ x: 96, y: 148, r: 27 }, { x: 310, y: 148, r: 27 }],
      bbox: { x: 20, y: 56, w: 364, h: 94 },
      lights: { head: { x: 28, y: 114, rx: 8, ry: 4 }, tail: { x: 372, y: 106, w: 7, h: 8 } },
      handles: [[236, 108]], beltY: 112,
      mud: { profile: 'bottom', density: 0.8 }, decor: null, mini: { w: 33, h: 14 },
    };
  },

  // ── Hurda Kasa: 70'lerin köşeli sedanı ─────────────────────
  scrapBox() {
    const body = new Path2D();
    poly(body, [[30, 148], [28, 108], [36, 98], [112, 94], [150, 52], [258, 52], [300, 94], [366, 98], [374, 108], [372, 148]]);
    const windows = new Path2D();
    poly(windows, [[158, 90], [178, 60], [212, 60], [212, 90]]);
    poly(windows, [[220, 90], [220, 60], [252, 60], [276, 90]]);
    const details = new Path2D();
    details.moveTo(216, 56); details.lineTo(216, 144);
    details.moveTo(150, 96); details.lineTo(152, 144);
    details.moveTo(28, 126); details.lineTo(70, 126);              // krom tampon
    details.moveTo(334, 126); details.lineTo(374, 126);
    return {
      id: 'scrapBox', body, windows, details,
      wheels: [{ x: 96, y: 148, r: 26 }, { x: 306, y: 148, r: 26 }],
      bbox: { x: 28, y: 52, w: 346, h: 96 },
      lights: { head: { x: 38, y: 108, rx: 6, ry: 5 }, tail: { x: 366, y: 104, w: 7, h: 10 } },
      handles: [[194, 104], [258, 104]], beltY: 110,
      mud: { profile: 'bottom', density: 1 }, decor: null, mini: { w: 32, h: 16 },
      partSpots: [
        { id: 'door',      u: 0.46, v: 0.62, r: 0.055, icon: '🚪' },
        { id: 'headlight', u: 0.10, v: 0.54, r: 0.04,  icon: '💡' },
        { id: 'fender',    u: 0.25, v: 0.62, r: 0.05,  icon: '🛡️' },
        { id: 'rearDoor',  u: 0.62, v: 0.62, r: 0.05,  icon: '🚪' },
        { id: 'trunk',     u: 0.85, v: 0.55, r: 0.045, icon: '📦' },
      ],
    };
  },
};

// v0.5 — Modifiye / onarım bağlantı noktaları (doku pikseli; ModSystem ve ServiceStage UV'ye çevirir)
//   spoiler: rüzgarlık tabanı (x merkez, y üst kenar, w genişlik, roof: tavan tipi mi)
//   stripeY: yarış şeridi / kaplama hattı · hood: kaput altı (akü/filtre) · underY: alt neon hattı
const MOD_ANCHORS = {
  sedan:    { spoiler: { x: 334, y: 90, w: 46, roof: false }, stripeY: 114, hood: { x: 96, y: 98 },  underY: 156 },
  taxi:     { spoiler: { x: 334, y: 90, w: 46, roof: false }, stripeY: 124, hood: { x: 96, y: 98 },  underY: 156 },
  suv:      { spoiler: { x: 312, y: 36, w: 40, roof: true },  stripeY: 110, hood: { x: 88, y: 93 },  underY: 160 },
  minibus:  { spoiler: { x: 340, y: 22, w: 48, roof: true },  stripeY: 116, hood: { x: 70, y: 88 },  underY: 154 },
  hatch:    { spoiler: { x: 326, y: 46, w: 34, roof: true },  stripeY: 116, hood: { x: 100, y: 100 }, underY: 156 },
  pickup:   { spoiler: { x: 210, y: 36, w: 44, roof: true },  stripeY: 112, hood: { x: 80, y: 94 },  underY: 158 },
  coupe:    { spoiler: { x: 352, y: 96, w: 40, roof: false }, stripeY: 122, hood: { x: 100, y: 108 }, underY: 154 },
  scrapBox: { spoiler: { x: 332, y: 97, w: 44, roof: false }, stripeY: 120, hood: { x: 98, y: 101 }, underY: 152 },
  // v1.0
  van:      { spoiler: { x: 340, y: 14, w: 52, roof: true },  stripeY: 112, hood: { x: 52, y: 94 },  underY: 156 },
  truck:    { spoiler: { x: 110, y: 30, w: 40, roof: true },  stripeY: 118, hood: { x: 50, y: 100 }, underY: 156 },
  bus:      { spoiler: { x: 340, y: 14, w: 56, roof: true },  stripeY: 110, hood: { x: 30, y: 104 }, underY: 158 },
  lux:      { spoiler: { x: 348, y: 92, w: 40, roof: false }, stripeY: 118, hood: { x: 90, y: 104 }, underY: 156 },
  supercar: { spoiler: { x: 350, y: 102, w: 44, roof: false }, stripeY: 126, hood: { x: 96, y: 116 }, underY: 156 },
  luxsuv:   { spoiler: { x: 320, y: 30, w: 44, roof: true },  stripeY: 108, hood: { x: 70, y: 94 },  underY: 160 },
  limo:     { spoiler: { x: 366, y: 94, w: 34, roof: false }, stripeY: 118, hood: { x: 60, y: 108 }, underY: 156 },
};

// Silüetin içinde kalan ızgara hücrelerini bir kez hesapla (cleanProgress bunlar üzerinden).
function finalize(shape) {
  const { w, h, cellsX, cellsY } = BALANCE.surface;
  const cellW = w / cellsX, cellH = h / cellsY;
  const ctx = document.createElement('canvas').getContext('2d');
  const inside = new Uint8Array(cellsX * cellsY);
  let count = 0;
  for (let j = 0; j < cellsY; j++) {
    for (let i = 0; i < cellsX; i++) {
      if (ctx.isPointInPath(shape.body, (i + 0.5) * cellW, (j + 0.5) * cellH)) {
        inside[j * cellsX + i] = 1; count++;
      }
    }
  }
  const b = shape.bbox;
  const bboxUV = { u: b.x / w, v: b.y / h, w: b.w / w, h: b.h / h };
  return { ...shape, inside, insideCount: count, cellW, cellH, bboxUV, mod: MOD_ANCHORS[shape.id] || MOD_ANCHORS.sedan };
}
