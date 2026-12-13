// src/ içindeki kullanıcıya görünen Türkçe metinleri bulur → i18n/en.json (çevrilmemişler boş "" ile eklenir)
import { readFileSync, writeFileSync, existsSync, globSync } from 'node:fs';
import { collect, pieces, isText } from './i18n-lib.mjs';
const files = globSync('src/**/*.js');
const norm = (x) => x.trim();
const keys = new Set();
for (const f of files) {
  const code = readFileSync(f, 'utf8');
  for (const it of collect(code)) for (const p of pieces(it.s)) { const k = norm(p); if (isText(k)) keys.add(k); }
}
const html = readFileSync('index.html', 'utf8');
for (const p of pieces(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ''))) { const k = norm(p); if (isText(k)) keys.add(k); }
const path = 'i18n/en.json';
const old = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
const next = {}; let miss = 0;
for (const k of [...keys].sort()) { next[k] = old[k] ?? ''; if (!next[k]) miss++; }
writeFileSync(path, JSON.stringify(next, null, 1));
console.log(Object.keys(next).length, 'metin ·', miss, 'çevrilmemiş');
