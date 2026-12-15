// Reklam için kasmasız HD kayıt: oyun saati tamamen durdurulur ve her karede tam 1/30 sn ilerletilir
// (zamanlayıcılar oyun saatine bağlı kuyrukta), sonra 4x piksel yoğunluğunda ekran görüntüsü alınır.
// Böylece her kare benzersizdir, tekrar eden kare (kasma) olmaz.
// Çalıştırma: (önce: npx serve . -l 8765)  CHROME=... node scripts/reklam-yakala2.mjs <çıktı-klasörü>
import { mkdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire('/home/claude/work/oyun/package.json');
const puppeteer = require('puppeteer-core');
const [OUT] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SAAT = () => {
  const oP = performance.now.bind(performance), oD = Date.now, oSI = window.setInterval.bind(window), oRAF = window.requestAnimationFrame.bind(window);
  let durdu = false, vb = oP(), rb = oP();
  const v = () => (durdu ? vb : vb + (oP() - rb));
  const d0 = oD() - oP();
  window.__oyunSaati = v;
  window.__dondur = () => { vb = v(); durdu = true; };
  window.__coz = () => { rb = oP(); durdu = false; };
  window.__ilerle = (ms) => new Promise((res) => { vb += ms; kos(); oRAF(() => oRAF(() => res())); });
  performance.now = v;
  Date.now = () => Math.round(d0 + v());
  const q = []; let no = 1;
  const kos = () => { const t = v(); for (const x of q.filter((x) => x.due <= t)) { if (x.tekrar) x.due += Math.max(1, x.ms); else q.splice(q.indexOf(x), 1); try { x.fn(...x.a); } catch (e) { console.error(e); } } };
  window.setTimeout = (fn, ms = 0, ...a) => { const i = no++; q.push({ i, due: v() + (+ms || 0), ms: +ms || 0, fn: typeof fn === 'function' ? fn : () => {}, a }); return i; };
  window.setInterval = (fn, ms = 0, ...a) => { const i = no++; q.push({ i, due: v() + (+ms || 0), ms: +ms || 0, fn, a, tekrar: true }); return i; };
  window.clearTimeout = window.clearInterval = (i) => { const k = q.findIndex((x) => x.i === i); if (k >= 0) q.splice(k, 1); };
  oSI(kos, 4);
  window.requestAnimationFrame = (cb) => oRAF(() => cb(v()));
};
const browser = await puppeteer.launch({ executablePath: process.env.CHROME, headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 430, height: 932, deviceScaleFactor: 4, isMobile: true, hasTouch: false });
await page.evaluateOnNewDocument(SAAT);
await page.goto('http://localhost:8765/?reset', { waitUntil: 'load' });
await sleep(2500);
const cdp = await page.createCDPSession(); await cdp.send('Animation.enable');
const yer = (re) => page.evaluate((src) => { const r = new RegExp(src, 'iu'); const el = [...document.querySelectorAll('button,[role=button],a,div,span')].filter((e) => r.test(e.innerText || '') && e.getBoundingClientRect().width > 0).sort((a, c) => a.innerText.length - c.innerText.length)[0]; if (!el) return null; const q = el.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; }, re);
const tik = async (re, ms = 900) => { const q = await yer(re); if (!q) { console.log('YOK', re); return false; } await page.mouse.click(q.x, q.y); await sleep(ms); return true; };
const durum = () => page.evaluate(() => {
  const g = window.__game, R = g.renderer, st = g.stations.focused, w = st?.work;
  if (!w) return { yok: true };
  const b = w.shape.bbox, a = R.toScreen(b.x, b.y), c = R.toScreen(b.x + b.w, b.y + b.h);
  const spots = w.parts ? w.parts.spots.filter((s) => s.state !== 'installed').map((s) => R.uvToScreen(s.u, s.v)) : [];
  return { x0: a.x, y0: a.y, x1: c.x, y1: c.y, kind: w.stage ? (w.stage.kind || w.stage.op || 'adim') : 'bitti', spots };
});
/** Kare kare kayıt: her karede surucu(t) çalışır, saat 1/30 sn ilerler, ekran görüntüsü alınır */
const ATLA = (process.env.ATLA || '').split(',');
const kayit = async (ad, sure, surucu) => {
  const dir = `${OUT}/${ad}`; if (!ATLA.includes(ad)) { rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true }); }
  await page.evaluate(() => window.__dondur());
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 0.09 });
  const n = Math.round(sure * 30);
  for (let i = 0; i < n; i++) {
    const t = i / 30;
    if (surucu) await surucu(t);
    await page.evaluate(() => window.__ilerle(1000 / 30));
    if (!ATLA.includes(ad)) await page.screenshot({ path: `${dir}/${String(i + 1).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 93 });
  }
  await page.evaluate(() => window.__coz());
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 });
  console.log('✓', ad, n);
};
let basili = false;
const birak = async () => { if (basili) { await page.mouse.up(); basili = false; } };
const zikzak = (satir = 5, satirSure = 0.45, bas = 0, pay = 0.03) => async (t) => {
  const s = t - bas; if (s < 0) return null;
  const d = await durum();
  if (d.yok || d.kind === 'bitti' || d.kind === 'parts') { await birak(); return d; }
  const w = d.x1 - d.x0, h = d.y1 - d.y0, k = Math.floor(s / satirSure), u = (s % satirSure) / satirSure;
  const x = d.x0 + w * (pay + (1 - 2 * pay) * (k % 2 ? 1 - u : u));
  const y = d.y0 + h * (0.08 + 0.87 * (((k % satir) + 0.5) / satir));
  await page.mouse.move(x, y);
  if (!basili) { await page.mouse.down(); basili = true; }
  return d;
};
await tik('^OYNA$', 700);
await page.keyboard.type('Köpük Usta');
await tik('DÜKKANI AÇ', 2500);
await page.evaluate(() => { const s = document.createElement('style'); s.textContent = '.tut-hand,.hand,[class*=hand]{display:none!important}'; document.head.appendChild(s); });
await page.screenshot({ path: `${OUT}/dukkan.jpg`, type: 'jpeg', quality: 93 });
// 1) İlk araç: çamur → parlama → iş raporu
const z1 = zikzak(5, 0.42, 0.2);
await kayit('yika1', 5.5, async (t) => { await z1(t); });
await birak();
// 2) Köpükgram'da paylaş
let p1 = false, p2 = false, p3 = false;
await kayit('paylas', 7.0, async (t) => {
  if (!p1 && t >= 0.2) { p1 = true; const q = await yer("Köpükgram'da paylaş"); if (q) await page.mouse.click(q.x, q.y); }
  if (!p2 && t >= 2.0) { p2 = true; const q = await yer('^Gün batımı$'); if (q) await page.mouse.click(q.x, q.y); }
  if (!p3 && t >= 3.3) { p3 = true; const q = await yer('^PAYLAŞ$'); if (q) await page.mouse.click(q.x, q.y); }
});
await sleep(1500);
// 2b) Köpükgram profili: gönderi ve beğeniler
await kayit('profil', 4.5, async (t) => {
  if (t === 0) await page.mouse.click(30, 885);
  if (Math.abs(t - 1.3) < 0.01) await page.mouse.click(88, 475);
});
await page.screenshot({ path: `${OUT}/profil.jpg`, type: 'jpeg', quality: 93 });
await page.evaluate(() => { const S = window.__game.socialUI; S.hide(); S.close(); }); await sleep(1200);
console.log('teslim var mı:', !!(await yer('Teslim et')));
await tik('Teslim et', 1500);
await sleep(5000);
// 3) Taksi: çamur → köpük → durula → parlat
const z2 = zikzak(5, 0.4, 0.15);
await kayit('taksi', 9.5, async (t) => { await z2(t); });
await birak();
await tik('Teslim et', 1500);
// 4) Hurda atölyesi
await page.evaluate(() => window.__game.economy.add(5000));
await sleep(1200);
await page.mouse.click(300, 90); await sleep(1200);
await page.mouse.click(300, 90); await sleep(2500);
const z3 = zikzak(5, 0.4, 0.15);
let son = -1;
await kayit('hurda', 9.5, async (t) => {
  const d = await z3(t);
  if (d && d.kind === 'parts' && d.spots.length && t - son > 0.25) { son = t; await page.mouse.click(d.spots[0].x, d.spots[0].y); }
});
await birak();
await browser.close();
