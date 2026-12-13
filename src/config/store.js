// v1.0 — Telefon içi Mağaza: paketler (gerçek para), nakit paketleri (tüketilebilir), kozmetik temalar.
// Kural: reklamsız TEK BAŞINA satılmaz — sadece paketlerin içinde. İndirimler ölçülü.
// Gerçek mağazada productId'ler RevenueCat / App Store / Play ürün kimlikleriyle aynı olmalı.

// Kozmetik dükkan temaları: preset + paketle açılan premium seçenekler (districts.js SHOP_OPTIONS …premium: '<tema>')
//   price.cash → oyun parası ile · price.iap → gerçek para (MONETIZATION.products içinde ürün)
export const THEMES = {
  showroom: { id: 'showroom', name: 'Lüks Showroom', icon: '🏆', desc: 'Siyah-altın tabela, altın ışık, karbon zarafeti.',
    preset: { sign: 'gold', light: 'gold', awning: 'black', primary: 'black', accent: 'rosegold', pattern: 'diamond', wall: 'glass', floor: 'epoxy' }, price: { iap: 'theme_showroom' } },
  tokyo:    { id: 'tokyo', name: 'Neon Tokyo', icon: '🌃', desc: 'Pembe neon tabela, siber ışık, gece mavisi.',
    preset: { sign: 'tokyo', light: 'cyber', awning: 'navy', primary: 'midnight', accent: 'hotpink', pattern: 'grid', wall: 'glass', floor: 'epoxy' }, price: { iap: 'theme_tokyo' } },
  retro:    { id: 'retro', name: 'Retro 80\'ler', icon: '📼', desc: 'Mor tabela, gün batımı ışığı, zikzak desen.',
    preset: { sign: 'retro', light: 'sunset', awning: 'pink', primary: 'magenta', accent: 'sunny', pattern: 'chevron', wall: 'tiles', floor: 'checker' }, price: { cash: 18000 } },
  babadan:  { id: 'babadan', name: 'Babadan Kalma', icon: '🔑', desc: 'Hikâye ödülü: babanın ahşap tabelası, kırmızı tente, sıcak ışık.',
    preset: { sign: 'wood', light: 'warm', awning: 'red', primary: 'red', accent: 'gold', pattern: 'stripes', wall: 'brick', floor: 'tile' }, price: { story: true } },
  kis:      { id: 'kis', name: 'Kış Bakımı', icon: '❄️', desc: 'Usta Kartı Sezon 1: buz mavisi, kar beyazı, soğuk ışık.',
    preset: { sign: 'classic', light: 'cool', awning: 'navy', primary: 'ice', accent: 'frost', pattern: 'stripes', wall: 'glass', floor: 'tile' }, price: { pass: true } },
  bahar:    { id: 'bahar', name: 'Bahar Temizliği', icon: '🌸', desc: 'Usta Kartı sezon teması: çiçek pembesi, nane yeşili.',
    preset: { sign: 'classic', light: 'warm', awning: 'green', primary: 'blossom', accent: 'mint', pattern: 'diamond', wall: 'tiles', floor: 'tile' }, price: { pass: true } },
  yaz:      { id: 'yaz', name: 'Ege Yazı', icon: '☀️', desc: 'Usta Kartı sezon teması: lagün mavisi, kum sarısı.',
    preset: { sign: 'classic', light: 'warm', awning: 'navy', primary: 'lagoon', accent: 'sand', pattern: 'stripes', wall: 'glass', floor: 'tile' }, price: { pass: true } },
  sonbahar: { id: 'sonbahar', name: 'Sonbahar Rallisi', icon: '🍂', desc: 'Usta Kartı sezon teması: pas kızılı, kehribar.',
    preset: { sign: 'metal', light: 'warm', awning: 'orange', primary: 'rust', accent: 'amber', pattern: 'industrial', wall: 'brick', floor: 'concrete' }, price: { pass: true } },
  chrome:   { id: 'chrome', name: 'Krom Garaj', icon: '🔩', desc: 'Krom tabela, çelik tente, karbon desen.',
    preset: { sign: 'chrome', light: 'cool', awning: 'steel', primary: 'steel', accent: 'chrome', pattern: 'carbon', wall: 'corrugated', floor: 'concrete' }, price: { cash: 9000 } },
};

// Nakit paketleri (tüketilebilir: tekrar alınabilir)
export const CASH_PACKS = [
  { id: 'cash_s', icon: '🪙', title: 'Bir kova bozuk', price: '₺29,99', cash: 3000 },
  { id: 'cash_m', icon: '💰', title: 'Kasa dolusu', price: '₺79,99', cash: 10000, tag: '+%11' },
  { id: 'cash_l', icon: '🏦', title: 'Banka kasası', price: '₺199,99', cash: 30000, tag: '+%33' },
];

// Ücretsiz günlük hediye (ödüllü reklam; reklamsızda anında)
export const DAILY_GIFT = { cash: (lvl) => 300 + lvl * 150, cooldownSec: 480 };
