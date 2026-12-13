// www/src → www/src-en : i18n/en.json sözlüğüyle Türkçe metinleri İngilizceye çevirir (kaynak kod Türkçe kalır).
import { readFileSync, writeFileSync, globSync, cpSync, rmSync } from 'node:fs';
import { collect, pieces } from './i18n-lib.mjs';
const dict = { ...JSON.parse(readFileSync('i18n/en.json', 'utf8')), ...JSON.parse(readFileSync('i18n/en-extra.json', 'utf8')) };
// Kalıp düzeltmeleri (sözcük sırası / sayı biçimi): çeviriden önce koda uygulanır
const FIX = [
  [/\$\{Dy\.day \+ 1\}\. gün \$\{A\.clock\}/g, 'Day ${Dy.day + 1} ${A.clock}'],
  [/\.replace\('\.', ','\)/g, ''],
  [/\+ 'B';/g, "+ 'K';"], [/\+ 'Mn';/g, "+ 'M';"],
  [/\}B`/g, '}K`'], [/\}Mn`/g, '}M`'],
  [/Sv\.(?=\$\{|\d)/g, 'Lv.'],
];
// Türkçe yüzde (%20) → İngilizce (20%): çeviriden SONRA tüm koda uygulanır
const PCT = [
  [/%\$\{((?:[^{}]|\{[^{}]*\})*)\}/g, '${$1}%'],
  [/([+\-−×x (>'"`·])%(\d+(?:[.,]\d+)?)/g, '$1$2%'],
];
const tr = (k) => { const v = dict[k.trim()]; return v ? k.replace(k.trim(), v) : null; };
rmSync('www/src-en', { recursive: true, force: true });
cpSync('www/src', 'www/src-en', { recursive: true });
let n = 0;
for (const f of globSync('www/src-en/**/*.js')) {
  let code = readFileSync(f, 'utf8');
  for (const [re, to] of FIX) code = code.replace(re, to);
  const items = collect(code).sort((a, b) => b.start - a.start);
  for (const it of items) {
    if (it.kind === 'lit') {
      let v = it.s, changed = false;
      const whole = tr(v);
      if (whole != null) { v = whole; changed = true; }
      else for (const p of pieces(v)) { const t = tr(p); if (t != null && p !== v) { v = v.split(p).join(t); changed = true; } }
      if (!changed) continue;
      code = code.slice(0, it.start) + JSON.stringify(v) + code.slice(it.end); n++;
    } else {
      let raw = it.raw, changed = false;
      const esc = (s) => s.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
      const whole = tr(it.s);
      if (whole != null && !/[<>]/.test(it.s)) { raw = esc(whole); changed = true; }
      else for (const p of pieces(it.s)) { const t = tr(p); if (t != null) { const pr = esc(p); if (raw.includes(pr)) { raw = raw.split(pr).join(esc(t)); changed = true; } } }
      if (!changed) continue;
      code = code.slice(0, it.start) + raw + code.slice(it.end); n++;
    }
  }
  for (const [re, to] of PCT) code = code.replace(re, to);
  code = code.replace(/'tr-TR'/g, "'en-US'");
  writeFileSync(f, code);
}
// index.html'deki sabit yazılar: açılışta DOM'da çevrilir
const html = readFileSync('index.html', 'utf8').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '');
const stat = {};
for (const p of pieces(html)) { const k = p.trim(); if (dict[k]) stat[k] = dict[k]; }
writeFileSync('www/src-en/__static.js', `const D=${JSON.stringify(stat)};
document.documentElement.lang='en';
const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let x;
while((x=w.nextNode())){const k=x.nodeValue.trim();if(D[k])x.nodeValue=x.nodeValue.replace(k,D[k]);}
for(const el of document.querySelectorAll('[title],[placeholder],[aria-label],[alt]'))for(const a of ['title','placeholder','aria-label','alt']){const v=el.getAttribute(a);if(v&&D[v.trim()])el.setAttribute(a,D[v.trim()]);}
`);
const m = readFileSync('www/src-en/main.js', 'utf8'); writeFileSync('www/src-en/main.js', "import './__static.js';\n" + m);
console.log('en: değiştirilen metin', n, '· sabit', Object.keys(stat).length);
