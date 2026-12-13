import { fmtMoney } from '../utils/math.js';
import { MODS } from '../config/services.js';

// "Juice" tek yerde: oyun mantığı sadece olay yayınlar, his burada üretilir.
// v0.2: Kusursuz İşçilik bahşişi, Yoğun Saat, parça sök/tak, kademe, vitrin, kasa asistanı.
export class FeedbackDirector {
  constructor(game) {
    const g = game, bus = game.bus;

    bus.on('stage:complete', ({ station }) => {
      if (station !== g.stations.focused) return;
      g.audio.stageDone();
      g.haptics.tick();
      const p = g.renderer.carScreen();
      g.fx.burstSparkles(p.x, p.y, 14, 140);
    });

    // ── v0.5 Atölye: onarım / modifiye / Dyno ──
    bus.on('repair:action', ({ station, spot, state }) => {
      if (station !== g.stations.focused) return;
      const p = g.renderer.uvToScreen(spot.u, spot.v), fx = spot.def.fx;
      if (fx === 'glass') g.audio.glass(); else if (fx === 'thud') g.audio.thud(); else if (fx === 'clank') g.audio.clank(); else g.audio.click();
      if (fx === 'thud' || fx === 'clank') g.fx.debris('rust', p.x, p.y);
      g.fx.burstSparkles(p.x, p.y, state === 'done' ? 16 : 6, state === 'done' ? 160 : 90);
      if (state === 'done') g.fx.floatText(spot.def.icon + ' ✓', p.x, p.y - 30, '#8ce99a');
      else if (spot.task === 'light' && spot.got === 1) g.fx.floatText('Söküldü → yenisini tak', p.x, p.y - 30, '#ffc078');
      g.haptics.tick();
    });
    bus.on('service:rub', ({ station, spot, done, kind }) => {
      if (station !== g.stations.focused) return;
      const p = g.renderer.uvToScreen(spot.u, spot.v);
      if (spot.task === 'rust') { if (Math.random() < 0.5) g.fx.debris('rust', p.x, p.y); }
      else if (kind === 'repair' && Math.random() < 0.5) { g.audio.weld(); g.fx.burstSparkles(p.x + (Math.random() - 0.5) * 20, p.y, 4, 160); }
      if (done) { g.audio.install(); g.fx.floatText(spot.def.icon + ' ✓', p.x, p.y - 30, '#8ce99a'); }
    });
    bus.on('mod:action', ({ station, spot, state }) => {
      if (station !== g.stations.focused) return;
      const p = g.renderer.uvToScreen(spot.u, spot.v);
      g.audio.click(); g.fx.burstSparkles(p.x, p.y, state === 'done' ? 12 : 5, 120); g.haptics.tick();
    });
    bus.on('mod:installed', ({ station, mod, option }) => {
      if (station !== g.stations.focused) return;
      const p = g.renderer.carScreen(), o = MODS[mod].options[option];
      g.audio.install(); g.haptics.success();
      g.fx.floatText(`${MODS[mod].icon} ${o?.name || ''} ${MODS[mod].name}`.trim(), p.x, p.y - 50, o?.premium ? '#f5c85a' : '#a5d8ff');
      g.fx.burstSparkles(p.x, p.y, 18, 200);
    });
    bus.on('dyno:start', () => { g.audio.rev(0.2); g.audio.rev(0.6); });
    bus.on('dyno:result', ({ result, bonus }) => {
      const p = g.renderer.carScreen();
      if (result === 'win') { g.audio.dynoWin(); g.haptics.success(); g.fx.burstSparkles(p.x, p.y, 30, 260); g.renderer.flash = 0.15; }
      else g.audio.rev(0.1);
    });

    bus.on('vehicle:serviced', ({ station, reward, tip, dynoBonus = 0 }) => {
      g.spawner.servedCount++;
      g.economy.onServiced();
      if (station === g.stations.focused) {
        const p = g.renderer.carScreen();
        g.coins.burst(reward, p.x, p.y);
        if (tip > 0) {
          // Kusursuz İşçilik: yeşil bahşiş paraları + etiket
          g.coins.burst(tip, p.x, p.y - 20, 'tip');
          if (tip - dynoBonus > 0) g.fx.floatText(`KUSURSUZ! +${fmtMoney(tip - dynoBonus)}`, p.x, p.y - 70, '#8ce99a');
          if (dynoBonus > 0) g.fx.floatText(`📈 DYNO +${fmtMoney(dynoBonus)}`, p.x, p.y - 96, '#f5c85a');
          g.audio.perfect();
        }
        g.fx.burstSparkles(p.x, p.y, 26, 220);
        g.audio.chime();
        g.haptics.success();
        g.renderer.flash = 0.22;
      } else {
        station.pile += reward + tip;
        const b = g.renderer.bayCenter(station.id);
        g.fx.floatText('+' + fmtMoney(reward + tip), b.x, b.y - 18, '#ffe066');
      }
    });

    bus.on('customer:lost', ({ vehicle }) => {
      g.economy.onLost();
      g.audio.angry();
      g.fx.floatText('😠', vehicle.pos.x + 10, vehicle.pos.y - 18);
    });

    bus.on('vehicle:arrived', ({ vehicle }) => {
      if (vehicle.customer.id === 'vip' || vehicle.rarity.id === 'rare') g.audio.blip(1320, 0.12, 'triangle', 0.12);
    });

    bus.on('part:action', ({ station, spot, state }) => {
      if (station !== g.stations.focused) return;
      const p = g.renderer.uvToScreen(spot.u, spot.v);
      if (state === 'removed') { g.audio.clank(); g.fx.debris('rust', p.x, p.y); g.fx.debris('rust', p.x, p.y); }
      else { g.audio.click(); g.fx.burstSparkles(p.x, p.y, 10, 120); }
      g.haptics.tick();
    });

    // ── v0.7 Hayat · müdavim · proje · ustalık · hava/olay ──
    bus.on('regular:arrived', ({ def }) => { g.ui.toast(`${def.avatar} ${def.name} geldi!`); g.audio.blip(988, 0.1, 'triangle', 0.14); });
    bus.on('regular:visit', ({ def, finished, loyalty, station }) => {
      const p = station === g.stations.focused ? g.renderer.carScreen() : g.renderer.bayCenter(station.id);
      if (loyalty > 0) g.fx.floatText(`${def.avatar} SADAKAT +${fmtMoney(loyalty)}`, p.x, p.y - 118, '#ffd8a8');
      if (finished) { g.ui.toast(`🏅 "${def.reward.badge}" rozeti!`); g.audio.dynoWin(); }
    });
    bus.on('part:gained', ({ part, why }) => g.ui.toast(`${part.icon} ${part.name}${why ? ' · ' + why : ''}`));
    bus.on('mastery:point', ({ n }) => { g.ui.toast(`🎓 +${n} Ustalık Puanı`); });
    bus.on('mastery:unlocked', ({ name }) => { g.audio.chime(); g.haptics.success(); g.ui.toast(`🎓 ${name} açıldı`); });
    bus.on('life:bought', ({ item }) => { g.audio.chime(); g.haptics.success(); g.ui.toast(`${item.icon} ${item.name}`); });
    bus.on('life:buffEnd', () => g.ui.toast('Tatil etkisi bitti — iş başına!'));
    bus.on('project:started', ({ def }) => g.ui.toast(`🛠️ ${def.name} atölyede`));
    bus.on('weather:changed', ({ weather }) => { if (weather.id === 'rain') g.ui.toast('🌧️ Yağmur başladı: çamurlu müşteri artar'); });
    bus.on('event:start', ({ event }) => {
      g.ui.toast(`${event.icon} ${event.name}!`); g.audio.rush(); g.haptics.success();
      g.inbox.push(event.name, event.icon, event.desc, 'event');
    });

    // ── v0.9 Randevu ──
    bus.on('appt:request', ({ req }) => { g.ui.toast(`📱 ${req.avatar} ${req.name} randevu istiyor · Telefon › Mesajlar`); g.audio.blip(1180, 0.08, 'sine', 0.18); g.audio.blip(1480, 0.1, 'sine', 0.16, 0.1); });
    bus.on('appt:arrived', ({ req }) => g.ui.toast(`📅 ${req.name} geldi (randevulu +%30)`));
    bus.on('rep:levelUp', ({ level, name }) => { g.ui.toast(`🏅 İtibar Sv.${level}: ${name} — daha çok müşteri gelecek`); g.audio.dynoWin(); g.haptics.success(); });
    bus.on('rep:levelDown', ({ level }) => g.ui.toast(`İtibar Sv.${level}'e düştü — müşterileri bekletme`));
    bus.on('mini:done', ({ score }) => {
      const p = g.renderer.carScreen();
      if (score >= 0.8) { g.fx.floatText('USTA İŞİ!', p.x, p.y - 90, '#e6cf98'); g.haptics.success(); }
      else if (score < 0.5) g.fx.floatText('Biraz özensiz oldu', p.x, p.y - 90, '#ffa8a8');
    });
    bus.on('inspect:found', ({ station, spot, bonus, source }) => {
      if (station !== g.stations.focused || source !== 'player') return;
      const p = g.renderer.uvToScreen(spot.u, spot.v);
      if (bonus) { g.fx.floatText(`GİZLİ ARIZA! ${spot.def.icon} +iş`, p.x, p.y - 34, '#f5c85a'); g.audio.perfect(); g.haptics.success(); }
      else { g.fx.floatText(`${spot.def.icon} Bulundu`, p.x, p.y - 30, '#ffc078'); g.audio.blip(880, 0.08, 'triangle', 0.18); g.haptics.tick(); }
    });
    // ── v0.9 Gün döngüsü ──
    bus.on('goal:done', ({ def, goal, reward }) => { g.ui.toast(`🎯 Hedef tamam: ${def.desc(goal.target)} · +${fmtMoney(reward)}`); g.audio.chime(); g.haptics.success(); });
    bus.on('goals:all', () => { g.ui.toast('🏆 Bugünün tüm hedefleri tamam! +1 Ustalık Puanı'); g.audio.dynoWin(); });
    bus.on('contract:done', ({ contract, theme }) => { g.ui.toast(`${theme.icon} Sözleşme tamamlandı: +${fmtMoney(contract.reward)}`); g.audio.dynoWin(); g.haptics.success(); });
    bus.on('day:lastCall', () => { g.ui.toast('🔔 22:30 — son müşteriler, birazdan kapanıyoruz'); g.audio.blip(523, 0.2, 'triangle', 0.2); });
    bus.on('day:close', () => { g.ui.toast('🔒 23:00 — kapı kapandı, içerideki işleri bitir'); });
    bus.on('celebrity:arrived', ({ who }) => { g.ui.toast(`🌟 ${who.icon} ${who.name} geldi! Bitirince mutlaka paylaş`); g.audio.rush(); g.inbox.push(who.name, who.icon, 'Arabamı size emanet ediyorum, takipçilerim de izliyor 😉', 'event'); });

    // ── v0.8 İşletme ──
    bus.on('supply:empty', ({ item }) => { g.ui.toast(`${item.icon} ${item.name} bitti! Dükkan › Depo`); g.audio.deny(); });
    bus.on('supply:ordered', ({ item, qty }) => g.ui.toast(`🚚 ${qty} ${item.unit} ${item.name} yolda`));
    bus.on('supply:delivered', ({ item, qty }) => { g.ui.toast(`📦 ${item.name} +${qty}`); g.audio.blip(660, 0.08, 'triangle', 0.15); });
    bus.on('bills:issued', ({ day, total }) => {
      if (total <= 0) return;
      g.ui.toast(`🧾 ${day}. gün faturaları: ${fmtMoney(total)}`);
      g.inbox.push('Muhasebe', '🧾', `${day}. gün faturaları kesildi: kira, su, elektrik ve vergi toplam ${fmtMoney(total)}. Vade yarın 09:00.`, 'system');
    });
    bus.on('bill:late', () => { g.ui.toast('⚠️ Fatura gecikti: +%10 ve elektrik kısıtlı'); g.audio.angry(); });
    bus.on('bills:paidAll', ({ ok }) => { if (ok) g.ui.toast('✓ Tüm faturalar ödendi'); });

    bus.on('rush:warn', () => g.ui.toast('🔥 Yoğun saat geliyor!'));
    bus.on('rush:start', () => { g.audio.rush(); g.haptics.success(); });
    bus.on('rush:end', () => g.ui.toast('Yoğun saat bitti'));

    const celebrate = (st) => {
      g.audio.chime(); g.haptics.success();
      const b = g.renderer.bayCenter(st.id);
      g.fx.burstSparkles(b.x, b.y, 24, 160);
    };
    bus.on('station:unlocked', ({ station }) => celebrate(station));
    bus.on('worker:hired', ({ station }) => celebrate(station));
    bus.on('station:tier', ({ station }) => { celebrate(station); g.renderer.flash = 0.25; });
    bus.on('showcase:changed', () => g.audio.chime());
    bus.on('cashier:collected', () => g.fx.floatText('💼', g.renderer.W - 30, g.renderer.yard.y + 20));
    bus.on('zone:unlocked', () => { g.audio.chime(); g.haptics.success(); g.renderer.flash = 0.3; });
    bus.on('upgrade:bought', () => { g.audio.pop(); g.haptics.tick(); });
  }
}
