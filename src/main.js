import { GameLoopManager } from './core/GameLoopManager.js';
import { hydrate, installMirror, setupShell } from './services/NativeBridge.js';
import { setupTelemetry } from './services/Telemetry.js';

// v1.3: telefonda (Capacitor) önce kalıcı kayıt Preferences'tan geri yüklenir, sonra oyun başlar.
(async () => {
  await hydrate();
  installMirror();
  const game = new GameLoopManager(document.getElementById('game'));
  game.start();
  setupShell(game);
  setupTelemetry(game);   // v1.0.1 Firebase Analytics + Crashlytics
  // Konsoldan hata ayıklama: __game.economy.add(1000)
  window.__game = game;
})();
