// v1.0.1 Firebase Analytics + Crashlytics — paket import etmeden, Capacitor eklentileri üzerinden.
// Tarayıcıda (prototip) her şey sessizce boşa düşer. Kişisel veri gönderilmez; yalnızca oyun olayları.
import { plugin, isNative } from './NativeBridge.js';

const FA = () => plugin('FirebaseAnalytics');
const FC = () => plugin('FirebaseCrashlytics');
const clean = (p) => Object.fromEntries(Object.entries(p || {}).filter(([, v]) => v != null && typeof v !== 'object').map(([k, v]) => [k, typeof v === 'number' ? v : String(v).slice(0, 90)]));

export function track(name, params) {
  if (!isNative()) return;
  try { FA()?.logEvent({ name, params: clean(params) })?.catch?.(() => {}); } catch { /* yoksay */ }
}
export function userProp(key, value) {
  if (!isNative()) return;
  try { FA()?.setUserProperty({ key, value: String(value) })?.catch?.(() => {}); } catch { /* yoksay */ }
}
export function crashKey(key, value) {
  if (!isNative()) return;
  try { FC()?.setCustomKey({ key, value: String(value), type: 'string' })?.catch?.(() => {}); } catch { /* yoksay */ }
}

// JS hataları Crashlytics'e "non-fatal" olarak gider (oturum başına en çok 8, tekrarlar elenir)
let crN = 0; const seen = new Set();
export function crashErr(err, where) {
  if (!isNative()) return;
  try {
    const msg = String((err && (err.message || err.reason)) || err || 'hata').slice(0, 300);
    if (/ResizeObserver|Script error\.?$|NotAllowedError|AbortError|vibrate/i.test(msg)) return;
    const sig = msg + '|' + (where || ''); if (seen.has(sig) || crN >= 8) return; seen.add(sig); crN++;
    const st = String((err && err.stack) || '').split('\n').slice(0, 12).map((l) => {
      const m = l.match(/at (?:(.*?) \()?(.*?):(\d+):(\d+)\)?$/) || l.match(/(.*?)@(.*?):(\d+):(\d+)$/);
      return m ? { functionName: m[1] || '?', fileName: (m[2] || '').split('/').pop(), lineNumber: +m[3], columnNumber: +m[4] } : null;
    }).filter(Boolean);
    const o = { message: (where ? '[' + where + '] ' : '') + msg };
    if (st.length) o.stacktrace = st;
    FC()?.recordException(o)?.catch?.(() => {});
  } catch { /* yoksay */ }
}

// Oyun olay yolundan seçilmiş olaylar → Analytics
export function setupTelemetry(game) {
  if (!isNative()) return;
  window.addEventListener('error', (e) => crashErr(e.error || e.message, 'onerror'));
  window.addEventListener('unhandledrejection', (e) => crashErr(e.reason, 'promise'));
  try { plugin('App')?.getInfo?.().then((i) => { crashKey('app_version', i.version + ' (' + i.build + ')'); }).catch(() => {}); } catch { /* yoksay */ }
  crashKey('mode', game.mode || '');
  const on = (ev, fn) => { try { game.bus.on(ev, (d) => { try { fn(d || {}); } catch { /* yoksay */ } }); } catch { /* yoksay */ } };
  const day = () => game.days?.day ?? 0;
  on('day:start', (d) => { track('day_start', { day: d.day }); if (d.day === 2 || d.day === 7 || d.day === 30) track('day_milestone_' + d.day); });
  on('day:close', () => track('day_close', { day: day(), cash: Math.round(game.economy?.cash ?? 0) }));
  on('vehicle:serviced', () => { game.__svc = (game.__svc || 0) + 1; if ([1, 10, 50, 200].includes(game.__svc)) track('cars_serviced', { count: game.__svc }); });
  on('district:changed', (d) => { track('district_open', { district: d.id }); userProp('district', d.id); });
  on('worker:hired', (d) => track('worker_hired', { role: d.role }));
  on('upgrade:bought', (d) => track('upgrade_bought', { id: d.id, level: d.level }));
  on('station:unlocked', () => track('station_unlocked', { day: day() }));
  on('story:chapter', (d) => track('story_chapter', { chapter: d.chapter ?? d.id }));
  on('ad:rewarded', (d) => track('ad_rewarded', { placement: d.placement, ok: d.ok ? 1 : 0 }));
  on('ad:interstitial', (d) => track('ad_interstitial', { trigger: d.trigger }));
  on('iap:purchased', (d) => track('iap_purchase', { product: d.productId }));
  on('review:asked', (d) => track('review_asked', { reason: d.reason }));
  on('social:posted', () => track('social_post', { day: day() }));
}
