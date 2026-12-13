// v1.3 Yerel köprü (Capacitor) — oyun kodu SIFIR bağımlılık kalır: eklentilere paket import etmeden,
// WebView'a enjekte edilen global `window.Capacitor` üzerinden erişilir (registerPlugin).
// Web'de (prototip) hiçbiri yoktur; her çağrı sessizce web karşılığına düşer.
const C = () => window.Capacitor;
export const isNative = () => !!C()?.isNativePlatform?.();
export const platform = () => (isNative() ? C().getPlatform() : 'web');   // 'ios' | 'android' | 'web'
const cache = {};
export function plugin(name) {
  if (!isNative()) return null;
  return cache[name] ||= (C().Plugins?.[name] || C().registerPlugin?.(name) || null);
}

// ── Kalıcı kayıt ──
// iOS, düşük depolamada WebView localStorage'ını silebilir → her yazım Preferences'a (UserDefaults) da yansıtılır,
// açılışta oyun başlamadan önce Preferences → localStorage geri yüklenir.
export const PERSIST_KEYS = ['oto_yikama_hurda_v1', 'oto_yikama_story_v1', 'oto_mode', 'oto_ent_v1'];
export async function hydrate() {
  const P = plugin('Preferences'); if (!P) return;
  for (const key of PERSIST_KEYS) {
    try {
      const { value } = await P.get({ key });
      if (value != null && localStorage.getItem(key) == null) localStorage.setItem(key, value);
    } catch { /* yoksay */ }
  }
}
export function mirror(key, value) {
  const P = plugin('Preferences'); if (!P) return;
  (value == null ? P.remove({ key }) : P.set({ key, value })).catch?.(() => {});
}
// localStorage'a yazılan kalıcı anahtarları otomatik yansıt (SaveSystem, mod, ortak satın alımlar)
export function installMirror() {
  if (!isNative()) return;
  const set = Storage.prototype.setItem, rem = Storage.prototype.removeItem;
  Storage.prototype.setItem = function (k, v) { set.call(this, k, v); if (this === localStorage && PERSIST_KEYS.includes(k)) mirror(k, v); };
  Storage.prototype.removeItem = function (k) { rem.call(this, k); if (this === localStorage && PERSIST_KEYS.includes(k)) mirror(k, null); };
}

// ── Uygulama kabuğu ──
export async function setupShell(game) {
  if (!isNative()) return;
  const SB = plugin('StatusBar'), SP = plugin('SplashScreen'), App = plugin('App');
  try { await SB?.setStyle({ style: 'DARK' }); await SB?.setOverlaysWebView?.({ overlay: true }); } catch { /* yoksay */ }
  // Arka plan/ön plan: WebView'da visibilitychange zaten tetiklenir; ek güvence olarak kaydet + bildirim planı
  App?.addListener?.('appStateChange', ({ isActive }) => { if (!isActive) { game.save(); game.notify.plan(); } else game.notify.clear(); });
  // Android geri tuşu: açık ekranı kapat, ana menüde ise uygulamayı arka plana al
  App?.addListener?.('backButton', () => {
    const ui = game.ui;
    if (game.storyUI.dialogOpen) return game.storyUI.skip();
    if (ui.modalOpen) return ui.el.modal.classList.add('hidden');
    if (!document.getElementById('phone').classList.contains('hidden')) return game.phone.close();
    if (game.fsm.is('playing')) return game.openMenu();
    App.minimizeApp?.();
  });
  setTimeout(() => SP?.hide?.({ fadeOutDuration: 250 }), 400);
}

export function haptic(kind = 'light') {
  const H = plugin('Haptics'); if (!H) return false;
  const p = kind === 'success' ? H.notification({ type: 'SUCCESS' }) : H.impact({ style: kind === 'medium' ? 'MEDIUM' : 'LIGHT' });
  p?.catch?.(() => {});
  return true;
}
export function openUrl(url) {
  const B = plugin('Browser');
  if (B) B.open({ url }).catch(() => window.open(url, '_blank'));
  else window.open(url, '_blank');
}
