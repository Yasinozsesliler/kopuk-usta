// v0.7 — Ustalık Ağacı: 3 uzmanlık yolu × 4 düğüm. Ustalık Puanı (UP) ile açılır; bir yolda sıradaki düğüm öncekini ister.
// UP kaynakları: her 10 araç +1 · müdavim serisi bitince +1 · proje araç bitince +2
// effect anahtarları MasteryManager.effect(key) ile okunur (çarpanlar 1 + toplam, eklemeler toplam).
export const MASTERY_RULES = { servedPerPoint: 10, regularPoints: 1, projectPoints: 2 };

export const MASTERY_PATHS = {
  speed: {
    id: 'speed', name: 'Hız & Seri Ustası', icon: '⚡', color: '#4dabf7',
    desc: 'Kuyruğu eriten, seriyi bırakmayan usta.',
    nodes: [
      { id: 'sp1', name: 'Seri Eller', cost: 1, desc: 'Fırça gücü +%15', effect: { power: 0.15 } },
      { id: 'sp2', name: 'Sabırlı Kuyruk', cost: 2, desc: 'Müşteri sabrı +%15', effect: { patience: 0.15 } },
      { id: 'sp3', name: 'Zincir Usta', cost: 3, desc: 'Seri bonusu tavanı +%25', effect: { streakCap: 0.25 } },
      { id: 'sp4', name: 'Yıldırım Bay', cost: 4, desc: 'İşçi hızı +%25', effect: { workerSpeed: 0.25 } },
    ],
  },
  resto: {
    id: 'resto', name: 'Restorasyon & Nadir Avcısı', icon: '💎', color: '#d4af37',
    desc: 'Hurda kasada cevher gören usta.',
    nodes: [
      { id: 'rs1', name: 'Göz Kararı', cost: 1, desc: 'Klasik/Nadir hurda şansı ×1,4', effect: { rare: 0.4 } },
      { id: 'rs2', name: 'Atölye Ustası', cost: 2, desc: 'Onarım/modifiye kazancı +%25', effect: { service: 0.25 } },
      { id: 'rs3', name: 'Restoratör', cost: 3, desc: 'Proje araç değeri +%20', effect: { project: 0.2 } },
      { id: 'rs4', name: 'Parça Avcısı', cost: 4, desc: 'Hurda işinde özel parça bulma şansı %6', effect: { partFind: 0.06 } },
    ],
  },
  brand: {
    id: 'brand', name: 'Görsel & Sosyal Marka', icon: '📸', color: '#e64980',
    desc: 'Dükkanı bir markaya çeviren usta.',
    nodes: [
      { id: 'br1', name: 'Fotojenik', cost: 1, desc: 'Köpükgram kalitesi +0,3', effect: { social: 0.3 } },
      { id: 'br2', name: 'Kıvrak Ayar', cost: 2, desc: 'Dyno yeşil bölgesi geniş', effect: { dyno: 0.05 } },
      { id: 'br3', name: 'Marka Yüzü', cost: 3, desc: 'Bahşişler +%15', effect: { tip: 0.15 } },
      { id: 'br4', name: 'Trend Belirleyici', cost: 4, desc: 'Gönderiden takipçi +%30', effect: { followers: 0.3 } },
    ],
  },
};
