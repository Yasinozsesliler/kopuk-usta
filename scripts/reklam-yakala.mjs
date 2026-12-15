// Reklam için HD oyun kaydı: oyun saati yavaşlatılır, her kare 4x piksel yoğunluğunda çekilir, sonra 30 fps'e oturtulur.
// Parmak hareketleri oyun saatine bağlı yollarla sürülür (zikzak silme, parça dokunuşları).
// Çalıştırma: (önce: npx serve . -l 8765)  CHROME=... node scripts/reklam-yakala.mjs <ffmpeg> <çıktı-klasörü> [sahneler]
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire('/home/claude/work/oyun/package.json');
const puppeteer = require('puppeteer-core');
const [FF, OUT, SADECE = 'hook,taksi,hurda,harita'] = process.argv.slice(2);
const hedef = SADECE.split(',');
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ZAMAN = () => {
  const oP = performance.now.bind(performance), oD = Date.now, oST = window.setTimeout.bind(window), oSI = window.setInterval.bind(window), oRAF = window.requestAnimationFrame.bind(window);
  let F = 1, rb = oP(), vb = rb;
  const v = () => vb + (oP() - rb) / F;
  const d0 = oD() - oP();
  window.__oyunSaati = v;
  window.__hizAyarla = (f) => { vb = v(); rb = oP(); F = f; };
  performance.now = v;
  Date.now = () => Math.round(d0 + v());
  window.setTimeout = (fn, ms = 0, ...a) => oST(fn, (ms || 0) * F, ...a);
  window.setInterval = (fn, ms = 0, ...a) => oSI(fn, (ms || 0) * F, ...a);
  window.requestAnimationFrame = (cb) => oRAF(() => cb(v()));
};
const browser = await puppeteer.launch({ executablePath: process.env.CHROME, headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 430, height: 932, deviceScaleFactor: 4, isMobile: true, hasTouch: false });
await page.evaluateOnNewDocument(ZAMAN);
await page.goto('http://localhost:8765/?reset', { waitUntil: 'networkidle0' });
await sleep(1500);
const tik = async (re, ms = 900) => {
  const q = await page.evaluate((src) => { const r = new RegExp(src, 'iu'); const el = [...document.querySelectorAll('button,[role=button],a,div,span')].filter((e) => r.test(e.innerText || '') && e.getBoundingClientRect().width > 0).sort((a, c) => a.innerText.length - c.innerText.length)[0]; if (!el) return null; const q = el.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; }, re);
  if (!q) { console.log('YOK', re); return false; } await page.mouse.click(q.x, q.y); await sleep(ms); return true;
};
const yavasla = async (f) => {
  await page.evaluate((f) => window.__hizAyarla(f), f);
  const c = await page.createCDPSession(); await c.send('Animation.enable'); await c.send('Animation.setPlaybackRate', { playbackRate: 1 / f });
};
// Odaktaki aracın ekran dikdörtgeni (css px) ve adım bilgisi
const durum = () => page.evaluate(() => {
  const g = window.__game, R = g.renderer, st = g.stations.focused, w = st?.work;
  const cv = document.getElementById('game'); const k = cv.getBoundingClientRect().width / R.W; const ox = cv.getBoundingClientRect().left, oy = cv.getBoundingClientRect().top;
  if (!w) return { yok: true };
  const b = w.shape.bbox, a = R.toScreen(b.x, b.y), c = R.toScreen(b.x + b.w, b.y + b.h);
  const spots = w.parts ? w.parts.spots.filter((s) => s.state !== 'installed').map((s) => { const p = R.uvToScreen(s.u, s.v); return { x: ox + p.x * k, y: oy + p.y * k }; }) : [];
  return { x0: ox + a.x * k, y0: oy + a.y * k, x1: ox + c.x * k, y1: oy + c.y * k, kind: w.stage ? (w.stage.kind || w.stage.op || 'adim') : 'bitti', op: w.stage?.op ?? '', i: w.stageIndex, n: w.stages.length, spots };
});
/** Kayıt: sure sn (oyun saati); surucu(t, durum) her karede parmağı yönetir */
const hdKayit = async (ad, sure, surucu, F = 6) => {
  const dir = `${OUT}/${ad}`, ham = `${dir}-ham`;
  for (const d of [dir, ham]) { rmSync(d, { recursive: true, force: true }); mkdirSync(d, { recursive: true }); }
  await yavasla(F);
  const t0 = await page.evaluate(() => window.__oyunSaati());
  const list = [];
  for (let i = 0; ; i++) {
    const t = ((await page.evaluate(() => window.__oyunSaati())) - t0) / 1000;
    if (surucu) await surucu(t);
    const f = `${ham}/${String(i).padStart(5, '0')}.jpg`;
    await page.screenshot({ path: f, type: 'jpeg', quality: 92 });
    list.push([t, f]);
    if (t > sure) break;
  }
  await yavasla(1);
  let j = 0;
  for (let k = 0; k * (1 / 30) <= sure; k++) {
    const tt = k / 30;
    while (j < list.length - 1 && list[j + 1][0] <= tt) j++;
    copyFileSync(list[j][1], `${dir}/${String(k + 1).padStart(5, '0')}.jpg`);
  }
  rmSync(ham, { recursive: true, force: true });
  console.log('✓', ad, list.length, 'ham kare');
};
const tam = (ad) => page.screenshot({ path: `${OUT}/${ad}.jpg`, type: 'jpeg', quality: 93 });
// Zikzak silme sürücüsü: satır sayısı ve satır süresi; araç dikdörtgeni her karede okunur
const zikzak = (satir = 5, satirSure = 0.5, bas = 0, pay = 0.03) => {
  let basili = false;
  return async (t) => {
    const s = t - bas;
    if (s < 0) return;
    const d = await durum();
    if (d.yok || d.kind === 'bitti' || d.kind === 'parts') { if (basili) { await page.mouse.up(); basili = false; } return d; }
    const w = d.x1 - d.x0, h = d.y1 - d.y0;
    const sat = Math.floor(s / satirSure) % satir, u = (s % satirSure) / satirSure;
    const ileri = Math.floor(s / satirSure) % 2 === 0;
    const x = d.x0 + w * (pay + (1 - 2 * pay) * (ileri ? u : 1 - u));
    const y = d.y0 + h * (0.08 + 0.87 * ((sat + 0.5) / satir));
    await page.mouse.move(x, y);
    if (!basili) { await page.mouse.down(); basili = true; }
    return d;
  };
};
const bitir = async () => { try { await page.mouse.up(); } catch {} };

await tik('^OYNA$', 700);
await page.keyboard.type('Köpük Usta');
await tik('DÜKKANI AÇ', 2200);
await page.evaluate(() => { document.querySelectorAll('*').forEach((e) => { if (e.innerText === '👆') e.style.visibility = 'hidden'; }); });
if (hedef.includes('hook')) {
  await tam('hook-once');
  await hdKayit('hook', 6.5, zikzak(5, 0.5, 0.15));
  await bitir();
}
await sleep(1200);
await tik('Teslim et', 1500);
await sleep(5000);
if (hedef.includes('taksi')) {
  await tam('taksi-once');
  const z = zikzak(5, 0.42, 0.1);
  await hdKayit('taksi', 12, z);
  await bitir();
  await tam('taksi-son');
}
await sleep(1500);
await tik('Teslim et', 1500);
if (hedef.includes('hurda')) {
  await page.evaluate(() => window.__game.economy.add(5000));
  await sleep(1200);
  await page.mouse.click(300, 90); await sleep(1200);
  await page.mouse.click(300, 90); await sleep(2500);
  await tam('hurda-once');
  const z = zikzak(5, 0.42, 0.1);
  let sonTap = -1;
  await hdKayit('hurda', 18, async (t) => {
    const d = await z(t);
    if (d && d.kind === 'parts' && d.spots.length && t - sonTap > 0.3) { sonTap = t; await page.mouse.click(d.spots[0].x, d.spots[0].y); }
  });
  await bitir();
  await tam('hurda-son');
  writeFileSync(`${OUT}/hurda-son.txt`, await page.evaluate(() => document.body.innerText));
}
if (hedef.includes('harita')) {
  await page.goto('http://localhost:8765/', { waitUntil: 'load' }); await sleep(2500);
  await tam('menu');
  await tik('Haritalar', 1800);
  await tam('harita');
}
await browser.close();
