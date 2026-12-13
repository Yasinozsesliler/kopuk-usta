// v1.1 HURDA SAHASI AVI — her oyun günü 1 bedava tur: 9 brandalı kasa, 3 tanesini aç.
// Ekstra tur: günde 1 ödüllü reklam ya da 🔑2. Nakit ödülleri aktif semtin ödül çarpanıyla büyür.
//   kind: cash | part | key | barn (ahır bulgusu → bedava proje aracı) | junk
export const YARD = {
  tarps: 9, picks: 3,
  loot: [
    { id: 'junk',   w: 18, kind: 'cash', cash: 60,   icon: '🔩', name: 'Paslı çamurluk' },
    { id: 'copper', w: 30, kind: 'cash', cash: 320,  icon: '🪙', name: 'Bakır kablo yığını' },
    { id: 'engine', w: 14, kind: 'cash', cash: 1200, icon: '⚙️', name: 'Sağlam motor bloğu' },
    { id: 'part',   w: 13, kind: 'part', icon: '📦', name: 'Özel parça' },
    { id: 'turbo',  w: 2,  kind: 'part', part: 'turboKiti', icon: '🌀', name: 'Turbo Kiti!' },
    { id: 'key1',   w: 14, kind: 'key', keys: 1, icon: '🔑', name: 'Altın Anahtar' },
    { id: 'key2',   w: 5,  kind: 'key', keys: 2, icon: '🗝️', name: '2 Altın Anahtar' },
    { id: 'barnK',  w: 3,  kind: 'barn', project: 'ahirKamyonet', icon: '🛻', name: 'Ahır bulgusu: Kamyonet' },
    { id: 'barnS',  w: 1,  kind: 'barn', project: 'ahirSpor', icon: '🐎', name: 'Ahır bulgusu: 60\'lar Spor!' },
  ],
};
