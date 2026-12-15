import { plugin } from './NativeBridge.js';

// v1.0.1 Değerlendirme isteği — Apple'ın kendi penceresi (SKStoreReviewController, @capacitor-community/in-app-review).
// Sadece oyuncunun MUTLU olduğu anlarda sorulur (restorasyon bitti, yeni bölge açıldı, hikâye bölümü bitti,
// sosyal medya rekoru, harika bir gün sonu, premium paket alındı). Apple kuralı gereği kendi "beğendin mi?"
// ön sorumuz yok; doğrudan sistem penceresi açılır (Apple yılda en çok 3 kez gösterir).
// Kurallar: en az 2. gün · iki istek arası ≥ 21 gün · son 90 sn'de geçiş reklamı yoksa · mini oyun/pencere açık değilken.
const KEY = 'oto_review_at', CNT = 'oto_review_n';
const GAP_DAYS = 21;
const read = (k) => { try { return Number(localStorage.getItem(k)) || 0; } catch { return 0; } };

function calm(game) {
  if (game.mini?.active) return false;                                   // mini oyun ortasında değil
  if (game.monetization?.busy) return false;                             // reklam/satın alma sürerken değil
  if (game.playTime - (game.monetization?.lastInterAt ?? -1e9) < 90) return false;   // reklamdan hemen sonra değil
  const modal = document.querySelector('#modal:not(.hidden), .modal:not(.hidden)');
  return !modal;
}

export function maybeAskReview(game, reason) {
  const R = plugin('InAppReview'); if (!R) return false;
  if ((game.days?.day ?? 0) < 2) return false;
  if (Date.now() - read(KEY) < GAP_DAYS * 864e5) return false;
  if (reason === 'day' && ((game.days.history[0]?.avg || 0) < 4.3 || game.days.day < 3)) return false;
  // Sakin bir ana kadar bekle (en çok ~20 sn), sonra sor
  let tries = 0;
  const go = () => {
    if (!calm(game)) { if (++tries < 10) setTimeout(go, 2000); return; }
    if (Date.now() - read(KEY) < GAP_DAYS * 864e5) return;
    try { localStorage.setItem(KEY, String(Date.now())); localStorage.setItem(CNT, String(read(CNT) + 1)); } catch { /* yoksay */ }
    try { game.bus.emit('review:asked', { reason }); } catch { /* yoksay */ }
    R.requestReview?.().catch?.(() => {});
  };
  setTimeout(go, 1500);
  return true;
}

// Mutlu anlar
export function setupReviewPrompts(game) {
  const on = (ev, fn) => game.bus.on(ev, (d) => { try { fn(d || {}); } catch { /* yoksay */ } });
  on('project:finished', () => maybeAskReview(game, 'project'));          // hurda → pırıl pırıl restorasyon
  on('zone:unlocked', () => maybeAskReview(game, 'zone'));                // yeni bölüm/alan açıldı
  on('story:chapter', () => maybeAskReview(game, 'story'));               // hikâye bölümü bitti
  on('social:milestone', () => maybeAskReview(game, 'social'));           // Köpükgram takipçi rekoru
  on('mastery:unlocked', () => maybeAskReview(game, 'mastery'));          // ustalık yeteneği açıldı
  on('iap:purchased', (d) => { if (/premium|patron|usta/.test(d.productId || '')) maybeAskReview(game, 'purchase'); });
  on('day:start', () => maybeAskReview(game, 'day'));                     // dünkü ortalama ≥ 4,3 yıldız
}
