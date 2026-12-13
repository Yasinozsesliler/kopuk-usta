// Oyunun web dosyalarını Capacitor'ın kullandığı www/ klasörüne kopyalar (bağımlılık yok).
import { rmSync, mkdirSync, cpSync, existsSync } from 'node:fs';
const out = 'www';
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const p of ['index.html', 'styles.css', 'src', 'assets']) if (existsSync(p)) cpSync(p, `${out}/${p}`, { recursive: true });
console.log('www/ hazır');
