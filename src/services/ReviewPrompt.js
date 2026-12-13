import { plugin } from './NativeBridge.js';

// v1.3 Değerlendirme isteği — Apple'ın kendi penceresi (SKStoreReviewController, @capacitor-community/in-app-review).
// Sadece İYİ bir anda sorulur: 3+ gün oynamış, son gün puanı ≥ 4,2 ya da bir hikâye bölümü yeni bitmiş.
// En çok 90 günde bir; Apple zaten yılda 3 kez ile sınırlar. Web'de hiçbir şey yapmaz.
const KEY = 'oto_review_at';
export function maybeAskReview(game, reason) {
  const R = plugin('InAppReview'); if (!R) return false;
  let last = 0; try { last = Number(localStorage.getItem(KEY)) || 0; } catch { /* yoksay */ }
  if (Date.now() - last < 90 * 864e5 || game.days.day < 3) return false;
  const avg = game.days.history[0]?.avg || 0;
  if (reason === 'day' && avg < 4.2) return false;
  try { localStorage.setItem(KEY, String(Date.now())); } catch { /* yoksay */ }
  setTimeout(() => R.requestReview?.().catch?.(() => {}), 1200);
  return true;
}
