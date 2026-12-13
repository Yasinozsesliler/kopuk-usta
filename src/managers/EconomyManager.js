import { BALANCE } from '../config/balance.js';
import { orderValue } from '../config/services.js';

// Para tek kapıdan girer/çıkar: add() ve spend().
//
// v0.2 kazanç formülü:
//   ödül = sınıf.reward
//        × müşteri.rewardMult        (Çamur Batkını 1,3 · VIP 2 · Özel Talep 1,6)
//        × nadirlik.rewardMult       (hurda: Klasik 2,2 · Nadir 5)
//        × incomeMult()              (aşağıda)
//        × 1,5 (cila makinesi adımı yapıldıysa)
//        × semt.rewardMult           (v0.3)
//   incomeMult = şampuan × reklam/premium × (1 + seri) × yoğunSaat × vitrin
export class EconomyManager {
  constructor(game) {
    this.g = game;
    this.cash = BALANCE.startCash;
    this.totalEarned = 0;
    this.streak = 0;
  }

  add(amount, source = 'game') {
    amount = Math.round(amount);
    if (amount <= 0) return;
    this.cash += amount;
    this.totalEarned += amount;
    this.g.bus.emit('cash:changed', { delta: amount, source });
  }

  canAfford(n) { return this.cash >= n; }

  spend(n) {
    if (this.cash < n) return false;
    this.cash -= n;
    this.g.bus.emit('cash:changed', { delta: -n });
    return true;
  }

  /** Seri bonusu — v0.4: semt modu adımı/tavanı değiştirebilir (Üsküdar ×1,5, en çok +%75). */
  streakBonus() {
    const s = BALANCE.streak, m = this.g.districts.mod();
    return Math.min(this.streak * s.step * m.streakStepMult, (m.streakMaxBonus ?? s.max) + this.g.mastery.effect('streakCap'));
  }

  /** Vitrin çarpanı — v0.4: semt modu vitrin etkisini büyütebilir (İkitelli ×1,5). */
  showcaseMult() {
    return 1 + (this.g.showcase.mult() - 1) * this.g.districts.mod().showcaseMult;
  }

  incomeMult() {
    const g = this.g;
    return g.upgrades.effect('price') * g.monetization.incomeMult() * (1 + this.streakBonus())
      * g.rush.incomeMult() * this.showcaseMult() * g.life.incomeMult() * g.franchise.incomeMult();   // v1.1 ⭐   // v0.7 tatil buff'ı
  }

  rewardFor(vehicle, work) {
    // v0.5: taban = sınıf ödülü + onarım/modifiye değeri × Modifiye Ustalığı
    const base = vehicle.cls.reward + orderValue(vehicle.order) * this.g.upgrades.effect('modProfit') * this.g.mastery.mult('service');
    let r = base * vehicle.customer.rewardMult * vehicle.rarity.rewardMult * this.incomeMult()
      * this.g.districts.rewardMult(); // v0.3: semt ödül çarpanı
    const m = this.g.districts.mod();
    if (vehicle.customer.id === 'vip') r *= m.vipRewardMult * this.g.life.mult('vip'); // v0.4: Şişli · v0.7 yaşam
    r *= this.g.ambient.rewardMult() * this.g.business.price().reward;                 // v1.0 fiyat seviyesi
    if (vehicle.appointment) r *= 1.3;                                               // v0.9 randevu                                                // v0.7: semt olayı
    const tier = vehicle.station?.tier || 1;
    if (m.tierRewardStep) r *= 1 + m.tierRewardStep * (tier - 1);                    // v0.4: Kadıköy
    if (work?.hasPolishBonus) r *= 1.5;
    return Math.max(1, Math.round(r));
  }

  onServiced() { this.streak++; }
  /** Kızgın müşteri seriyi sıfırlar — v0.4: semt modu bir kısmını koruyabilir (Üsküdar %50). */
  onLost() { this.streak = Math.floor(this.streak * this.g.districts.mod().streakKeep); }
}
