// v0.9 — Köpükgram metin üreticisi: açıklamalar (caption) ve yorumlar sürekli değişir.
// Şablon yer tutucuları: {araba} {renk} {semt} {marka} {mod}
// Bağlam etiketleri: generic · perfect · stars5 · stars_low · vip · muddy · classic · rare · scrap · mods · repair · dyno · celeb · night · rain
//                    ve sınıf adları (sedan, taxi, suv, minibus, hatch, pickup, coupe)
export const CAPTIONS = {
  generic: ['Bugünün yıldızı ✨', 'Çamurdan çıktı, ayna gibi oldu 🪞', 'Önce / sonra farkını siz söyleyin 👀', 'Köpük terapisi bitti 🫧',
    '{semt} sokaklarına pırıl pırıl bir {araba} daha 🚿', 'Bu parlaklıkta güneş gözlüğü şart 😎', '{renk} hiç bu kadar {renk} olmamıştı 🎨',
    'Sabah çamur, akşam ayna 🪞', 'Detaylarda saklı ✨ #{marka}', 'Teslim öncesi son kare 📸', 'Müşterimiz mutlu, biz mutlu 🙌',
    'Fırçayla sanat 🖌️', 'Bir {araba} daha yeniden doğdu', 'Köpük, su, sabır… ve sonuç 🔥'],
  perfect: ['Kusursuz işçilik, tek seferde 💯', 'Tek iz yok, tek leke yok 💯', 'Bu iş ders kitabına girer 📚'],
  stars5: ['Müşteriden 5 yıldız ⭐⭐⭐⭐⭐', 'Beş yıldızlık iş, beş yıldızlık gülümseme ⭐', 'Puan tam, gönül tam 🙏'],
  vip: ['Patron arabası teslim 👑', 'VIP misafirimiz yola hazır 👑', 'Plaza önüne yakışır oldu 🏢'],
  muddy: ['Bu çamur nereden geldi?! 🟤➡️✨', 'Tarladan geldi, vitrine gidiyor 🚜➡️✨', 'Çamur ligi şampiyonu 🏆'],
  classic: ['Bu kasa bir daha zor gelir 🏷️', 'Klasikler ölmez, sadece yıkanır 🏷️'],
  rare: ['Hurdadan müzeye 💎', 'Koleksiyonluk bir parça 💎'],
  scrap: ['Pastan kurtulup yeniden doğdu 🔧', 'Taşlama, boya, cila: yeniden hayat 🔧', 'Hurda dedikleri bu muydu? 😏'],
  mods: ['Yeni {mod} takıldı, sokakların yeni gözdesi 🏁', 'Modifiye günü 🏁 {mod} çok yakıştı', 'Standart sıkıcıdır 😎'],
  repair: ['Tamir + yıkama, tek durakta 🛠️', 'Hasar kaydı silindi gibi 🛠️'],
  dyno: ['Dyno\'da tam ayar 📈', 'Beygirler sayıldı, ayar kusursuz 📈'],
  celeb: ['Ünlü misafirimizi ağırladık 🌟', 'Bugün dükkanda kimler vardı kimler 🌟', 'Tanıdık bir yüz, tanıdık bir parlaklık 🌟'],
  night: ['Gece vardiyasından 🌙', 'Neon ışıklar altında 🌃'],
  rain: ['Yağmur yağsa da biz yıkarız ☔', 'Dışarısı çamur, içerisi ayna 🌧️'],
  taxi: ['Sarı kaplan parlıyor 🚕', 'Taksimetre açık, araba pırıl pırıl 🚕'],
  suv: ['Arazi dönüşü klasik 🚙', 'Dağ bayır gezdi, şimdi vitrinlik 🚙'],
  minibus: ['Dolmuş da bakımı hak eder 🚐', 'Hattın en temiz aracı 🚐'],
  hatch: ['Küçük ama cin gibi 🚗', 'Şehir arabası, şehir yıldızı ✨'],
  pickup: ['Esnafın emektarı ışıl ışıl 🛻', 'Kasası da temiz, gönlü de 🛻'],
  coupe: ['Alçak, hızlı, pırıl pırıl 🏎️', 'Bu coupé durmuyor, poz veriyor 🏎️'],
};

export const COMMENTS = {
  generic: ['Pırıl pırıl olmuş 🔥', 'Abi bu ne temizlik 😍', 'Randevu var mı yarın?', 'Benimkini de getiriyorum 🙌', 'Parlaklığa bak 🤩', 'Usta eline sağlık 👏',
    'Fiyat nedir? DM attım 📩', '{semt}\'te en iyisi burası', 'Önce halini de atın 😄', 'Bu {renk} çok yakışmış', 'Yer var mı hafta sonu?',
    'Kaç saat sürdü bu?', 'Ayna gibi olmuş, saçımı tarayacağım 😂', 'Cuma geliyorum usta', 'ASMR videosu da gelsin 🎧', 'Abi şampuan markası ne?',
    'Bizim mahalleye de şube açın 🙏', 'Kalite kendini belli ediyor', 'Bu {araba} sahibi şanslı', 'Takip ettim 👍', '🔥🔥🔥', '😍😍', '👏👏👏'],
  perfect: ['Kusursuz işçilik 💯', 'Tek damla iz yok', 'Usta işi belli 💯'],
  stars5: ['5 yıldızı hak etmiş ⭐', 'Müşteri memnun, biz memnun ⭐'],
  stars_low: ['Biraz aceleye gelmiş gibi 🤔', 'Jantlar tam çıkmamış sanki'],
  vip: ['Patron arabası 👑', 'Bu araba sahibini görmek lazım 😎', 'Plaka kimin acaba 👀'],
  muddy: ['O çamur nasıl çıktı 😮', 'Bu çamurla gelen cesur 😅'],
  classic: ['Babamın arabasıydı bu modelden 🥲', 'Klasikler başka 🏷️'],
  rare: ['Bu kasa müzelik 💎', 'Satılık mı?? 👀', 'Fiyat verin alıyorum 💸'],
  scrap: ['Hurdadan yeniden doğdu 🔧', 'Önceki halini görmek isterdim', 'Boya işçiliği çok temiz'],
  mods: ['{mod} efsane olmuş 🏁', 'Neon gece nasıl görünüyor? 💜', 'Jant ölçüsü kaç?', 'Benimkine de aynısı 🏁'],
  repair: ['Kaporta işi de yapıyor musunuz?', 'Göçük iz bırakmamış 👌'],
  dyno: ['Kaç beygir çıktı? 📈', 'Dyno videosu atın 🔥'],
  celeb: ['O değil mi?! 😱', 'Ünlüler de burayı seçiyor 🌟', 'Yer kalmaz artık 😄', 'İmza aldınız mı? ✍️'],
  night: ['Gece çekimi çok iyi 🌙', 'Neonlar 🔥'],
  rain: ['Yağmurda yıkatılır mı 😂', 'Yağmur sonrası en iyisi bu'],
};
export const BRAND_REPLIES = ['Teşekkürler! 🙏', 'Bekleriz 🙌', 'DM\'den randevu verelim 📩', 'Ellerinize sağlık, ilginiz için teşekkürler ✨', 'Hafta sonu yer var, bekleriz!'];
export const COLOR_NAMES = { '#e8463a': 'kırmızı', '#2f80ed': 'mavi', '#eeeeee': 'beyaz', '#27ae60': 'yeşil', '#2b2f36': 'siyah', '#9b51e0': 'mor', '#f6c90e': 'sarı',
  '#3b4a3f': 'haki', '#1f2a36': 'lacivert', '#c9c3b6': 'bej', '#7a1f1f': 'bordo', '#e9ecef': 'beyaz', '#f1f3f5': 'beyaz', '#1c7ed6': 'mavi', '#f59f00': 'turuncu',
  '#2b8a3e': 'yeşil', '#e03131': 'kırmızı', '#74c0fc': 'açık mavi', '#f8f9fa': 'beyaz', '#5f3dc4': 'mor', '#495057': 'gri', '#1864ab': 'mavi', '#a61e4d': 'bordo',
  '#c92a2a': 'kırmızı', '#212529': 'siyah', '#fab005': 'sarı', '#1971c2': 'mavi' };
export const MOD_NAMES = { rims: 'jant', spoiler: 'rüzgarlık', wrap: 'kaplama', neon: 'neon' };
