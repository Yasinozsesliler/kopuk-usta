// Sıfır metinli öğretici: sadece animasyonlu el (👆) doğru şeyi gösterir.
// Adımlar durum tabanlıdır (olay sırasına değil), bu yüzden oyuncu bir adımı
// atlarsa/erken yaparsa öğretici kendiliğinden ilerler; girdiyi asla kilitlemez.
//
// 00:00 temizle → paraları topla → ilk yükseltme → 2. bay → (darboğaz) işçi → 04:00 hedef
const STEPS = ['clean', 'collect', 'upgrade', 'unlockBay', 'hire', 'goal', 'done'];

export class TutorialManager {
  constructor(game) { this.g = game; this.step = 0; this.idle = 0; this.goalT = 0; }

  get name() { return STEPS[this.step]; }
  /** İlk yükseltmeye kadar "aktif" → geçiş reklamı yok. */
  get active() { return this.step < 3; }

  next() { this.step = Math.min(this.step + 1, STEPS.length - 1); this.idle = 0; }

  update(dt) {
    const g = this.g, ui = g.ui, R = g.renderer;
    this.idle = g.input.p.active ? 0 : this.idle + dt;
    let target = null, mode = 'tap';

    switch (this.name) {
      case 'clean':
        if (g.spawner.servedCount > 0) { this.next(); break; }
        if (g.stations.focused.canWork && this.idle > 0.5) { target = R.carScreen(); mode = 'swipe'; }
        break;
      case 'collect':
        if (g.coins.loose.length) { const c = g.coins.loose[0]; target = { x: c.x, y: c.y }; }
        else if (g.coins.idle) this.next();
        break;
      case 'upgrade': {
        const bought = Object.values(g.upgrades.levels).some((l) => l > 0);
        if (bought) { if (ui.sheetOpen) ui.toggleSheet(false); this.next(); break; }
        if (g.economy.cash >= g.upgrades.cheapestCost() && this.idle > 0.8) {
          target = ui.sheetOpen ? ui.firstAffordableCardBtn() : ui.center('upgradeBtn');
        }
        break;
      }
      case 'unlockBay': {
        const w2 = g.stations.byId.w2;
        if (w2.unlocked) { this.next(); break; }
        if (g.economy.canAfford(w2.cost) && this.idle > 0.8 && !ui.sheetOpen) target = R.bayCenter('w2');
        break;
      }
      case 'hire':
        if (g.workers.count > 0) { this.next(); break; }
        if ((g.spawner.lost > 0 || g.spawner.queueFull('wash')) && g.economy.canAfford(g.workers.nextHireCost()) && this.idle > 0.6) {
          target = ui.center('hireBtn');
        }
        break;
      case 'goal':
        if (g.stations.zoneUnlocked('scrap')) { this.next(); break; }
        if (g.stations.zoneRevealed('scrap')) {
          this.goalT += dt;
          const r = R.rows.scrap;
          if (this.goalT < 5 && !ui.sheetOpen) target = { x: r.w / 2, y: r.y + r.h / 2 };
        }
        break;
    }

    if (target) ui.showHand(target.x, target.y, mode);
    else ui.hideHand();
  }
}
