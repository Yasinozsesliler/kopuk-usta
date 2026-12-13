import { GameLoopManager } from './core/GameLoopManager.js';
import { hydrate, installMirror, setupShell } from './services/NativeBridge.js';

// v1.3: telefonda (Capacitor) önce kalıcı kayıt Preferences'tan geri yüklenir, sonra oyun başlar.
(async () => {
  await hydrate();
  installMirror();
  const game = new GameLoopManager(document.getElementById('game'));
  game.start();
  setupShell(game);
  // Konsoldan hata ayıklama: __game.economy.add(1000)
  window.__game = game;
})();
