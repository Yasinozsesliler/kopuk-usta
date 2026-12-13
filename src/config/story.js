// v1.2 HİKÂYE MODU — bölüm = giriş diyaloğu → 3-4 görev (serbest oyunla paralel) → kapanış diyaloğu → ödül.
// Diyalog satırı: { c: karakter, t: metin } · c: 'me' oyuncu. {brand} → dükkan adı.
// Görev tipleri (StoryManager.goalValue):
//   sayaç (bölüm başından beri): serve, perfect, stars5, share, regular, vip, scrap, project, deal, inspect, yard, hire, upgrade, contract, earn
//   durum: rep (en iyi itibar Sv.) · districts (açık semt) · scrapOpen · showcase (vitrindeki araç) · priceTier ('prem' | 'lux')
//   pay: ödeme düğmesi (nakit harcanır) — borç taksitleri
// mid: görevlerin yarısı bitince telefona düşen mesaj.
// v1.2c SEÇİMLER: { c: 'me', choose: [{ t, fx, then }] } — oyuncu cevabını seçer.
//   fx: { flag, rel: { karakter: ±n }, cash, keys, rep } · then: seçimden sonra oynayan satırlar
//   goal.alt: [{ flag, n?, type?, text? }] → bayrak varsa görev değişir · rewardIf: { bayrak: {ek ödül} }
//   İlişkiler (rel) bölüm ekranında görünür; bazı seçimler sonraki bölümleri değiştirir. 2. hikâyenin iki finali var.
export const CAST = {
  me:     { name: 'Sen', avatar: '🧑‍🔧', color: '#e3c785' },
  remzi:  { name: 'Usta Remzi', avatar: '👴', color: '#c9a25c', role: 'Babanın eski çırağı' },
  necdet: { name: 'Necdet Bey', avatar: '🕴️', color: '#adb5bd', role: 'Alacaklı' },
  aylin:  { name: 'Aylin', avatar: '👩‍🍳', color: '#ff922b', role: 'Karşı kafenin sahibi' },
  kaan:   { name: 'Kaan Parlak', avatar: '😎', color: '#4dabf7', role: 'ParlakPro patronu' },
  deniz:  { name: 'Deniz', avatar: '🧑‍🏭', color: '#51cf66', role: 'ParlakPro\'nun eski ustası' },
  hikmet: { name: 'Hikmet Hoca', avatar: '🧓', color: '#b197fc', role: 'Emekli müze müdürü' },
  ferit:  { name: 'Ferit Usta', avatar: '👨‍🏭', color: '#fab005', role: 'OSTİM\'in tornacısı' },
  kaptan: { name: 'Ege Kaptan', avatar: '🧔', color: '#3bc9db', role: 'Remzi\'nin eski dostu' },
  defne:  { name: 'Defne', avatar: '🤳', color: '#f783ac', role: 'Influencer, 2M takipçi' },
  baris:  { name: 'Barış', avatar: '😏', color: '#5c7cfa', role: 'Mavi Köpük\'ün sahibi' },
  sevim:  { name: 'Sevim Hanım', avatar: '👩‍⚖️', color: '#ced4da', role: 'Yarışma jüri başkanı' },
};

export const ARCS = [
  { id: 'baba', no: 1, title: 'Babamın Dükkanı', icon: '🔑', city: 'istanbul', place: 'Karaköy',
    blurb: 'Babandan kalan, borca batmış küçük bir yıkamacı. Ya ayağa kaldıracaksın ya da Necdet Bey\'e kaptıracaksın.',
    chapters: [
      { id: 'b1', title: 'Kepenk Açılıyor',
        intro: [
          { c: 'remzi', t: 'Hoş geldin evlat. Bu kepengi baban 30 yıl her sabah açtı.' },
          { c: 'remzi', t: 'Rahmetli bana "Oğlum gelirse yalnız bırakma" dedi. İşte buradayım.' },
          { c: 'me', choose: [
            { t: 'Usta, dükkan bu kadar mı kötü durumda?', then: [{ c: 'remzi', t: 'Kötü değil, yorgun. Müşteri az, borç çok. Ama köpük de su da bizde, gerisi el emeği.' }] },
            { t: 'Babam neden borcundan hiç bahsetmedi?', fx: { rel: { remzi: 1 } }, then: [
              { c: 'remzi', t: 'Gururluydu evlat. Sana yük olmak istemedi.' },
              { c: 'remzi', t: 'Ama sana güvenirdi. "Oğlum işi bilir" derdi hep.' }] },
            { t: 'Satıp kurtulsak mı usta?', fx: { rel: { remzi: -1 } }, then: [
              { c: 'remzi', t: '(uzun bir sessizlik) ...Satarsın tabii. Ama önce bir hafta çalış. Sonra karar ver.' }] },
          ] },
          { c: 'remzi', t: 'Önce mahalleye dükkanın açıldığını gösterelim. Birkaç araba yıka, kasaya biraz para gir.' },
        ],
        goals: [{ type: 'serve', n: 5, text: '5 aracı teslim et' }, { type: 'earn', n: 500, text: '₺500 kazan' }],
        mid: { c: 'remzi', t: 'Fena değil! Baban da ilk gün böyle titizdi. Köşeleri unutma.' },
        outro: [
          { c: 'remzi', t: 'Gördün mü? Kepenk açılınca mahalle de uyanıyor.' },
          { c: 'remzi', t: 'Ama dikkat... Kapıda takım elbiseli biri var. Babanın alacaklısı.' },
        ],
        reward: { cash: 500, keys: 1 } },
      { id: 'b2', title: 'Necdet Bey\'in Ziyareti',
        intro: [
          { c: 'necdet', t: 'Başınız sağ olsun. Babanız iyi adamdı... ama bana 12 bin lira borçluydu.' },
          { c: 'me', t: '12 bin mi?! Bundan haberim yoktu.' },
          { c: 'necdet', t: 'Şimdi oldu. Taksitle alırım, ben de insanım. İlk taksit ₺1.500.' },
          { c: 'necdet', t: 'Ödenmezse dükkanın anahtarlarını bana bırakırsınız. Basit.' },
          { c: 'me', choose: [
            { t: 'Tamam, taksitle ödeyeceğim.', fx: { rel: { necdet: 1 } }, then: [{ c: 'necdet', t: 'Akıllıca. Babanızdan daha makulsünüz.' }] },
            { t: 'Önce senedi görmek istiyorum!', fx: { flag: 'necdet_hard', rel: { necdet: -1, remzi: 1 } }, then: [
              { c: 'necdet', t: '(senedi uzatır) Buyurun. İmza babanızın. Bu inadın bedeli de ₺300 olsun.' },
              { c: 'remzi', t: '(gülümser) Babanın oğlusun. O da kimseye eğilmezdi.' }] },
            { t: 'İlk taksiti yarıya indirin, gerisini sonra öderim.', fx: { flag: 'deferred' }, then: [
              { c: 'necdet', t: 'Olur. ₺750 şimdi... kalanını ikinci taksite eklerim. Faiziyle.' }] },
          ] },
          { c: 'remzi', t: '(fısıltıyla) Telaşlanma. Temiz iş çıkar, müşteri bahşişle döner. Parayı toplarız.' },
        ],
        goals: [{ type: 'perfect', n: 3, text: '3 kusursuz iş çıkar' }, { type: 'pay', n: 1500, text: 'İlk taksiti öde',
          alt: [{ flag: 'necdet_hard', n: 1800, text: 'İlk taksiti öde (inat cezasıyla)' }, { flag: 'deferred', n: 750, text: 'Taksitin yarısını öde' }] }],
        mid: { c: 'necdet', t: 'Takvimim yanımda. İlk taksiti bekliyorum, aceleye gerek yok... henüz.' },
        outro: [
          { c: 'necdet', t: 'Tam ve zamanında. Babanızdan daha düzenlisiniz.' },
          { c: 'necdet', t: 'Bir sonraki taksitte görüşürüz. Faiz işliyor, unutmayın.' },
          { c: 'remzi', t: 'Bu adam bitmez. Ama biz de bitmeyiz.' },
        ],
        reward: { keys: 2, cash: 300 } },
      { id: 'b3', title: 'Karşı Kafedeki Aylin',
        intro: [
          { c: 'aylin', t: 'Merhaba komşu! Karşıdaki kafe benim. Babanızın arabamı yıkamasını özlemiştim.' },
          { c: 'aylin', t: 'Bir tavsiye: Köpükgram\'da paylaşım yapın. Bu mahalle önce telefona bakar, sonra dükkana gelir.' },
          { c: 'me', t: 'Sosyal medya mı? Biz yıkamacıyız...' },
          { c: 'aylin', t: 'Parlayan bir araba fotoğrafı, kahvenin köpüğü kadar iştah açar. Deneyin!' },
          { c: 'me', choose: [
            { t: 'Haklısın! Bana Köpükgram\'ı öğretir misin?', fx: { rel: { aylin: 2 }, flag: 'aylin_friend' }, then: [
              { c: 'aylin', t: 'Seve seve! Sabah kahvesi benden, fotoğraf açısı da benden ☕' }] },
            { t: 'Önce işimi yaparım, reklam sonra.', fx: { rel: { aylin: -1 } }, then: [
              { c: 'aylin', t: 'Peki... ama mahalle seni tanımazsa iş de gelmez. Bir düşün.' }] },
          ] },
        ],
        goals: [{ type: 'share', n: 2, text: 'Köpükgram\'da 2 paylaşım yap', alt: [{ flag: 'aylin_friend', n: 1, text: 'Aylin\'le ilk paylaşımını yap' }] },
          { type: 'stars5', n: 3, text: '3 kez 5 yıldız al' }, { type: 'regular', n: 1, text: 'Bir müdavimi ağırla' }],
        mid: { c: 'aylin', t: 'Paylaşımını gördüm! Kafedeki müşteriler de "bu dükkan nerede" diye sordu ☕' },
        outro: [
          { c: 'aylin', t: 'Bakın, artık sıra var! Kafemin müşterileri arabalarını size bırakıp kahve içiyor.' },
          { c: 'aylin', t: 'Anlaşalım: siz benim müşterilerime indirim, ben de onlara sizi önereyim.' },
          { c: 'me', choose: [
            { t: 'Anlaştık komşu! Kafe müşterine %10 indirim.', fx: { rel: { aylin: 1 }, flag: 'aylin_deal' }, then: [{ c: 'aylin', t: 'Harika! Masalara kartını koyuyorum 🤝' }] },
            { t: 'İndirim yok ama senin arabanı bedava yıkarım.', fx: { cash: 400 }, then: [{ c: 'aylin', t: 'Ha ha, pazarlıkçısın! Olsun, anlaştık.' }] },
          ] },
        ],
        reward: { cash: 800, keys: 1 }, rewardIf: { aylin_deal: { keys: 2 } } },
      { id: 'b4', title: 'Babamın Hurdası',
        intro: [
          { c: 'remzi', t: 'Arka bahçeyi gördün mü? Baban oraya bir hurda atölyesi kurmayı hayal ediyordu.' },
          { c: 'remzi', t: '"Paslı kasaları diriltip satacağım" derdi. Hayali yarım kaldı.' },
          { c: 'me', choose: [
            { t: 'O zaman yarım bırakmayalım usta.', fx: { rel: { remzi: 1 } }, then: [
              { c: 'remzi', t: 'İşte bu! Hurda alanını aç, birkaç kasayı dirilt. Hurda sahasına da bir uğra, neler çıkıyor bak.' }] },
            { t: 'Arka bahçeyi otoparka kiralasak? Hızlı para.', fx: { cash: 1500, rel: { remzi: -1 }, flag: 'rented_yard' }, then: [
              { c: 'remzi', t: '...Peki. Kira peşin gelsin. Ama hurda alanını yine de aç, babanın taşlaması paslanmasın.' }] },
          ] },
        ],
        goals: [{ type: 'scrapOpen', n: 1, text: 'Hurda Alanı\'nı aç' }, { type: 'scrap', n: 3, text: '3 hurda aracı yenile' }, { type: 'yard', n: 1, text: 'Hurda sahasında bir tur at' }],
        mid: { c: 'remzi', t: 'Taşlamanın sesi... Baban duysa gözleri dolardı.' },
        outro: [
          { c: 'remzi', t: 'Paslı kasa, parlak araba. Babanın hayali gerçek oldu evlat.' },
          { c: 'remzi', t: 'Al bakalım, ustalığından bir sır: sabırlı el, pası sever.' },
        ],
        reward: { cash: 1200, up: 1 } },
      { id: 'b5', title: 'İkinci Taksit',
        intro: [
          { c: 'necdet', t: 'Dükkan canlanmış. Tebrikler. Bu da bana iyi haber: faiz oranını güncelledim.' },
          { c: 'me', t: 'Güncelledin mi? Böyle bir şey yok!' },
          { c: 'necdet', t: 'Benim defterimde var. İkinci taksit ₺4.000. Mahalle de konuşuyor, itibarınızı korumanızı öneririm.' },
          { c: 'me', choose: [
            { t: 'Pekâlâ, ödeyeceğim. Ama bu son zam olsun.', fx: { rel: { necdet: 1 } }, then: [{ c: 'necdet', t: 'Söz vermem. Ama... düşünürüm.' }] },
            { t: 'Avukatıma danışacağım! (₺800 avukat ücreti)', fx: { cash: -800, flag: 'lawyer', rel: { necdet: -2 } }, then: [
              { c: 'necdet', t: '(yüzü düşer) Avukat mı? ...Tamam, tamam. ₺3.000 diyelim, faizi unutun.' }] },
            { t: 'Necdet Bey, arabanızı bir yıkatın, sonra konuşalım.', fx: { flag: 'charm' }, then: [
              { c: 'necdet', t: '(arabasına bakar) Hm... çamur içinde, doğru. Parlatırsanız taksiti ₺3.500\'e çekerim.' }] },
          ] },
          { c: 'remzi', t: 'Tek başına yetişemezsin. Bir eleman al, itibarını büyüt. Kalabalık dükkana kimse kafa tutamaz.' },
        ],
        goals: [{ type: 'hire', n: 1, text: 'Bir işçi işe al' }, { type: 'rep', n: 2, text: 'İtibar Sv.2\'ye ulaş' }, { type: 'pay', n: 4000, text: 'İkinci taksiti öde',
          alt: [{ flag: 'lawyer', n: 3000, text: 'İkinci taksiti öde (avukat indirimi)' }, { flag: 'charm', n: 3500, text: 'İkinci taksiti öde (Necdet\'in arabası parladı)' }, { flag: 'deferred', n: 4750, text: 'İkinci taksiti öde (ertelenen kısım dahil)' }] }],
        mid: { c: 'necdet', t: 'Yeni elemanınızı gördüm. Maaş da öder misiniz, taksit de? Merak ediyorum.' },
        outro: [
          { c: 'necdet', t: 'Hm. Ödediniz. Açıkçası anahtarları almayı umuyordum.' },
          { c: 'necdet', t: 'Son taksit kaldı. Bakalım sonuna kadar dayanabilecek misiniz.' },
        ],
        reward: { keys: 3, cash: 600 } },
      { id: 'b6', title: 'Tapu Kimin?',
        intro: [
          { c: 'remzi', t: 'Son düzlük evlat. Necdet son taksiti istiyor: ₺6.000.' },
          { c: 'remzi', t: 'Ama bir de şu var... Babanın kasasında eski bir mektup buldum. Sana.' },
          { c: 'remzi', t: '"Oğlum, dükkan bir bina değil, bir söz. Müşteriye verdiğin söz." diyor.' },
          { c: 'me', t: 'O sözü tutacağım usta. Bir proje aracını baştan sona bitirip borcu kapatacağım.' },
        ],
        goals: [{ type: 'project', n: 1, text: 'Bir proje aracını bitir' }, { type: 'rep', n: 3, text: 'İtibar Sv.3\'e ulaş' }, { type: 'pay', n: 6000, text: 'Son taksiti öde' }],
        mid: { c: 'aylin', t: 'Mahallede herkes senin için tezahürat yapıyor! Necdet\'e boyun eğme!' },
        outro: [
          { c: 'necdet', t: 'Borç kapandı. Senet sizin. ...Babanız gurur duyardı.' },
          { c: 'me', choose: [
            { t: 'Teşekkürler Necdet Bey. Arabanızı getirin, indirim yaparım.', fx: { rel: { necdet: 2 }, flag: 'necdet_friend' }, then: [
              { c: 'necdet', t: '(gülümser) Belki getiririm. Hatta... bir dahaki işinize ben de yatırım yaparım.' }] },
            { t: 'Borç bitti. Bir daha bu kapıdan girmeyin.', fx: { rel: { necdet: -2 }, flag: 'necdet_gone' }, then: [
              { c: 'necdet', t: '(şapkasını alır) Anlaşıldı. Hayırlı işler.' },
              { c: 'aylin', t: 'Vay be! Mahallede herkes bunu konuşacak 😮' }] },
          ] },
          { c: 'remzi', t: 'Bu tabela artık senin evlat. Babanın tabelasını astım, bak!' },
        ],
        reward: { cash: 5000, keys: 5, theme: 'babadan', title: 'Babasının Oğlu' }, rewardIf: { necdet_friend: { keys: 3 }, necdet_gone: { cash: 2000 } } },
    ] },
  { id: 'parlak', no: 2, title: 'ParlakPro Geliyor', icon: '✨', city: 'istanbul', place: 'Karaköy → Kadıköy',
    blurb: 'Dev zincir ParlakPro karşı köşeye açılıyor: fiyat kırıyor, sahte yorum yazdırıyor. Mahalleni koru!',
    req: { arc: 'baba', rep: 3 },
    chapters: [
      { id: 'p1', title: 'Karşı Köşedeki Tabela',
        intro: [
          { c: 'aylin', t: 'Gördün mü?! Köşeye kocaman bir ParlakPro açılıyor. Her yerde şubeleri var.' },
          { c: 'kaan', t: 'Merhaba komşu! Kaan Parlak. Rekabet sağlıklıdır, değil mi?' },
          { c: 'kaan', t: 'Biz 4 dakikada yıkıyoruz, yarı fiyatına. Siz de... el emeği, nostalji falan.' },
          { c: 'me', choose: [
            { t: 'El emeği nostalji değil Kaan Bey, kalite.', fx: { rel: { remzi: 1 } }, then: [{ c: 'kaan', t: '(güler) Göreceğiz.' }] },
            { t: 'Hoş geldiniz. Rekabet ikimizi de iyileştirir.', fx: { rel: { kaan: 1 } }, then: [{ c: 'kaan', t: 'Centilmence. Beğendim. Ama acımam.' }] },
            { t: 'Bu mahalle sizin gibileri sevmez. Uzak durun.', fx: { rel: { kaan: -1, aylin: 1 } }, then: [{ c: 'aylin', t: 'Aynen! Mahalle bizim!' }, { c: 'kaan', t: 'Mahalleler değişir.' }] },
          ] },
          { c: 'remzi', t: 'Laf değil iş konuşur. Müşteriyi memnun et, gerisi gelir.' },
        ],
        goals: [{ type: 'serve', n: 30, text: '30 aracı teslim et' }, { type: 'stars5', n: 5, text: '5 kez 5 yıldız al' }],
        mid: { c: 'aylin', t: 'ParlakPro\'dan çıkan bir müşteri "jantlar hâlâ çamurlu" diye söyleniyordu 😏' },
        outro: [
          { c: 'kaan', t: 'İlginç. Müşterileriniz sadık. Ama sadakat ucuz değildir... ve biz ucuzuz.' },
          { c: 'remzi', t: 'Bu adam bir şey çeviriyor. Gözünü dört aç.' },
        ],
        reward: { cash: 2000, keys: 1 } },
      { id: 'p2', title: 'Sahte Yorumlar',
        intro: [
          { c: 'aylin', t: 'Köpükgram\'a bak! Dükkanın hakkında bir sürü 1 yıldızlı yorum. Hepsi dün açılmış hesaplar!' },
          { c: 'me', t: 'Bu ParlakPro\'nun işi...' },
          { c: 'aylin', t: 'Kanıtlayamayız. Ama gerçek müşterilerin sesini daha yüksek çıkarabiliriz!' },
          { c: 'me', choose: [
            { t: 'Gerçek müşterilerle cevap verelim.', fx: { rel: { aylin: 1 } }, then: [{ c: 'aylin', t: 'Kafede herkese söylüyorum, fotoğraflarını paylaşsınlar!' }] },
            { t: 'Biz de onlara sahte yorum yazalım!', fx: { rel: { aylin: -1, remzi: -1 }, flag: 'dirty' }, then: [
              { c: 'remzi', t: 'Evlat... babanın dükkanında yalan olmaz. Ama karar senin.' },
              { c: 'aylin', t: 'Ben bu işe karışmam. Kendi bildiğini yap.' }] },
          ] },
          { c: 'remzi', t: 'Kusursuz işçilik en iyi cevaptır. Bir de itibarını yükselt, kimse yalanına inanmasın.' },
        ],
        goals: [{ type: 'share', n: 4, text: '4 paylaşım yap', alt: [{ flag: 'aylin_deal', n: 2, text: '2 paylaşım yap (Aylin\'in kafesi destekliyor)' }, { flag: 'dirty', n: 6, text: '6 paylaşım yap (yalanlar ortaya çıkmasın)' }] },
          { type: 'perfect', n: 10, text: '10 kusursuz iş çıkar' }, { type: 'rep', n: 4, text: 'İtibar Sv.4\'e ulaş' }],
        mid: { c: 'aylin', t: 'Gerçek müşteriler yorum yazmaya başladı! "Dedemin zamanındaki gibi titiz" diyen bile var ❤️' },
        outro: [
          { c: 'aylin', t: 'Sahte yorumlar gerçeklerin altında kayboldu. Köpükgram\'da yükseliştesin!' },
          { c: 'kaan', t: '(telefonda) ...yorum işi tutmadı. Plan B: fiyatı daha da kırın.' },
        ],
        reward: { keys: 3, cash: 1500 } },
      { id: 'p3', title: 'Fiyat Savaşı',
        intro: [
          { c: 'kaan', t: 'Kampanya: Bütün yıkamalar %50 indirimli! Sizin müşterileriniz de bekleriz.' },
          { c: 'me', t: 'Biz de fiyat kıralım mı usta?' },
          { c: 'remzi', t: 'Asla. Ucuzluk yarışında dev kazanır. Biz kaliteyi satarız.' },
          { c: 'remzi', t: 'Fiyatını premium yap, işini de premium çıkar. Doğru müşteri doğru fiyatı öder.' },
          { c: 'me', choose: [
            { t: 'Haklısın usta. Premium\'a geçiyoruz.', fx: { rel: { remzi: 1 }, flag: 'premium_way' }, then: [{ c: 'remzi', t: 'Gururlandım evlat.' }] },
            { t: 'Hayır, biz de indirim yapalım. Müşteri kaçmasın.', fx: { rel: { remzi: -1 }, flag: 'discount_way' }, then: [
              { c: 'remzi', t: 'Senin dükkanın... Ama çok araba yıkaman gerekecek, ona göre.' }] },
          ] },
        ],
        goals: [{ type: 'priceTier', n: 1, text: 'Fiyat seviyesini Premium yap', alt: [{ flag: 'discount_way', type: 'serve', n: 40, text: 'İndirimle 40 araç yıka' }] },
          { type: 'earn', n: 15000, text: '₺15.000 kazan' }],
        mid: { c: 'remzi', t: 'Gördün mü? VIP\'ler indirim aramaz, özen arar.' },
        outro: [
          { c: 'aylin', t: 'ParlakPro\'nun önünde kuyruk vardı ama kimse memnun çıkmıyordu. Seninki ise dolu ve mutlu!' },
          { c: 'kaan', t: 'Yarı fiyatına bile kazanamadık mı? Bu dükkanın sırrı ne?' },
        ],
        reward: { cash: 4000, up: 2 } },
      { id: 'p4', title: 'İçeriden Biri',
        intro: [
          { c: 'deniz', t: 'Merhaba... Ben Deniz. ParlakPro\'da baş ustaydım. Dün istifa ettim.' },
          { c: 'deniz', t: '4 dakikada yıkama diye kimyasal fışkırtıp geçiyoruz. Boyalar mahvoluyor. Vicdanım el vermedi.' },
          { c: 'deniz', t: 'Sizin yanınızda doğru dürüst iş yapmak istiyorum. Bir de... yeni şube için harika bir yer biliyorum.' },
          { c: 'me', choose: [
            { t: 'Hoş geldin Deniz. Baş usta sensin.', fx: { rel: { deniz: 2 }, flag: 'deniz_chief' }, then: [
              { c: 'remzi', t: 'Hoş geldin evlat. Burada araba değil, emek parlatırız.' }] },
            { t: 'Önce ParlakPro\'nun sırlarını anlat.', fx: { rel: { deniz: -1 }, flag: 'spy' }, then: [
              { c: 'deniz', t: '(tereddütle) ...Kaan bütün parasını Ankara\'ya yatırdı. Buradaki şube zarar ediyor.' },
              { c: 'remzi', t: 'Bilgi güçtür. Ama adamı çiğneme evlat.' }] },
          ] },
        ],
        goals: [{ type: 'hire', n: 2, text: '2 işçi daha al (Deniz ve ekibi)' }, { type: 'districts', n: 2, text: 'İkinci bir semtte dükkan aç' }, { type: 'vip', n: 10, text: '10 VIP müşteriyi memnun et' }],
        mid: { c: 'deniz', t: 'Yeni dükkan harika olmuş! ParlakPro\'dan iki usta daha gelmek istiyor 😄' },
        outro: [
          { c: 'deniz', t: 'Artık iki dükkanız. ParlakPro\'da herkes sizi konuşuyor.' },
          { c: 'kaan', t: 'Deniz bile mi? ...Pekâlâ. Masaya oturma zamanı.' },
        ],
        reward: { keys: 4, cash: 3000, freeWorkers: 1 }, rewardIf: { deniz_chief: { freeWorkers: 1 } } },
      { id: 'p5', title: 'Teklif',
        intro: [
          { c: 'kaan', t: 'Lafı uzatmayacağım. Dükkanlarınızı satın almak istiyorum. Rakamı siz söyleyin.' },
          { c: 'me', t: 'Babamın dükkanı satılık değil Kaan Bey.' },
          { c: 'kaan', t: 'Herkesin bir fiyatı vardır. Rakamlarınıza bakalım: itibar, ciro, vitrin...' },
          { c: 'remzi', t: 'O zaman rakamları öyle büyüt ki, teklif etmeye utansın!' },
        ],
        goals: [{ type: 'rep', n: 5, text: 'İtibar Sv.5\'e ulaş' }, { type: 'earn', n: 40000, text: '₺40.000 kazan', alt: [{ flag: 'spy', n: 30000, text: '₺30.000 kazan (ParlakPro zararda)' }] }, { type: 'showcase', n: 1, text: 'Vitrine bir araç koy' }],
        mid: { c: 'aylin', t: 'Kaan dün kafede oturup senin dükkanı izledi. Kahvesini bile bitiremedi 😄' },
        outro: [
          { c: 'kaan', t: 'Kabul ediyorum: kaybettim. ParlakPro bu mahallede kapanıyor.' },
          { c: 'kaan', t: 'Ama bir teklifim daha var. Ankara\'da bir franchise ağı kuruyorum... ya da sen kur. Rakip değil ortak olalım?' },
          { c: 'me', choose: [
            { t: 'Ortak olalım. Ama kurallar benim: kalite önce.', fx: { flag: 'end_partner', rel: { kaan: 2 } }, then: [
              { c: 'kaan', t: 'Anlaştık. ParlakPro tabelası iner, seninki asılır. Ankara\'da görüşürüz ortak.' },
              { c: 'remzi', t: 'Evlat... baban bu dükkanı açarken İstanbul\'u hayal ediyordu. Sen Türkiye\'yi hayal et.' }] },
            { t: 'Hayır. Ankara\'ya da kendi adımla gideceğim.', fx: { flag: 'end_solo', rel: { kaan: -1, remzi: 1 } }, then: [
              { c: 'kaan', t: '(elini sıkar) Saygı duyuyorum. O zaman Ankara\'da rakibiz.' },
              { c: 'aylin', t: 'Mahallemizin ustası bütün Türkiye\'ye açılıyor! 🎉' }] },
          ] },
        ],
        reward: { cash: 10000, keys: 6 }, rewardIf: { end_partner: { keys: 6, title: 'Kaan\'ın Ortağı' }, end_solo: { cash: 8000, title: 'Mahallenin Ustası' } } },
    ] },
  { id: 'ankara', no: 3, title: 'Kayıp Klasik', icon: '🏛️', city: 'ankara', place: 'Kızılay · OSTİM · Çankaya',
    blurb: '1961\'de Ankara\'da elle yapılmış tek bir prototip vardı: Başkent 61. Parçaları şehre dağıldı. Topla, dirilt, fuarda sergile.',
    req: { arc: 'parlak', city: 'ankara' },
    chapters: [
      { id: 'a1', title: 'Başkent\'e Hoş Geldin',
        intro: [
          { c: 'hikmet', t: 'Kızılay\'a hoş geldiniz. Ben Hikmet, emekli müze müdürüyüm. İstanbul\'daki ününüz buraya kadar geldi.' },
          { c: 'hikmet', t: 'Size bir sır vereyim: 1961\'de bu şehirde, bir atölyede elle yapılmış tek bir araba vardı. Başkent 61.' },
          { c: 'hikmet', t: 'Yıllar içinde parçaları dağıldı. Şasi OSTİM\'de, motor bir ihalede, kaportası kim bilir nerede...' },
          { c: 'me', choose: [
            { t: 'Hocam, bu iş için tek kuruş istemem. Tarih bu.', fx: { rel: { hikmet: 2 }, flag: 'a_free' }, then: [
              { c: 'hikmet', t: '(gözleri dolar) Babanızı tanımazdım ama sizi yetiştiren iyi yetiştirmiş.' }] },
            { t: 'Bulursam satıştan pay isterim, hocam.', fx: { flag: 'a_cut' }, then: [
              { c: 'hikmet', t: 'Makul. İş iştir. Fuarda ne karar verirseniz verin, payınız saklı.' }] },
          ] },
          { c: 'hikmet', t: 'Önce bu şehirde güven kazanın. Ankara\'nın insanı temkinlidir; işinizi görünce açılır.' },
        ],
        goals: [{ type: 'serve', n: 20, text: '20 aracı teslim et' }, { type: 'rep', n: 2, text: 'Ankara\'da itibar Sv.2' }, { type: 'inspect', n: 1, text: 'Bir ilanda ekspertiz yaptır' }],
        mid: { c: 'hikmet', t: 'Bir ipucu buldum: Başkent 61\'in şasisi OSTİM\'de, Ferit Usta\'nın atölyesinde duruyormuş.' },
        outro: [
          { c: 'hikmet', t: 'Güveni kazandınız. Şimdi OSTİM\'e gidin. Ferit Usta sert adamdır ama dürüsttür.' },
        ],
        reward: { cash: 3000, keys: 2 } },
      { id: 'a2', title: 'OSTİM\'in Demircisi',
        intro: [
          { c: 'ferit', t: 'Hikmet Hoca mı gönderdi? Şasi burada, evet. Ama kimseye vermem.' },
          { c: 'ferit', t: '40 yıldır torna başındayım. İstanbul\'dan gelen parlatmacılara şasi emanet etmem.' },
          { c: 'me', choose: [
            { t: '₺5.000 nakit vereyim, pazarlık yok.', fx: { cash: -5000, rel: { ferit: 1 }, flag: 'a_bought' }, then: [
              { c: 'ferit', t: '(parayı sayar) Para konuşur. Ama ustalığını yine de görmek isterim.' }] },
            { t: 'Ustalığımı göstereyim, şasiyi hak edeyim.', fx: { rel: { ferit: 2 }, flag: 'a_proof' }, then: [
              { c: 'ferit', t: 'Hah! Bu laf hoşuma gitti. OSTİM\'de dükkan aç, hurdaları dirilt, kusursuz çalış. Görelim.' }] },
          ] },
        ],
        goals: [{ type: 'districts', n: 2, text: 'Ankara\'da ikinci dükkanı aç (OSTİM)' }, { type: 'scrap', n: 5, text: '5 hurda aracı yenile', alt: [{ flag: 'a_proof', n: 8, text: 'Ferit\'e kanıtla: 8 hurda yenile' }] },
          { type: 'perfect', n: 8, text: '8 kusursuz iş çıkar' }],
        mid: { c: 'ferit', t: 'Taşlamanı izledim. İstanbul\'da da adam varmış demek. Devam.' },
        outro: [
          { c: 'ferit', t: 'Tamam evlat. Şasi senin. Babam bu şasiyi kaynaklarken ben çıraktım. Emanet.' },
          { c: 'ferit', t: 'Motor bir devlet ihalesinde. Kurnaz alıcılar olacak, dikkat et.' },
        ],
        reward: { cash: 4000, up: 2 }, rewardIf: { a_proof: { keys: 3 } } },
      { id: 'a3', title: 'İhale',
        intro: [
          { c: 'hikmet', t: 'Motor, eski bir kurumun hurda ihalesinde. Pazarlığı iyi yapan kazanır.' },
          { c: 'kaan', t: 'Sürpriz! Ben de buradayım. Ankara franchise\'larımız için güzel parçalar topluyoruz.' },
          { c: 'me', choose: [
            { t: 'Kaan, bu motor bir müzeye gidecek. Bana bırak.', fx: { rel: { kaan: 1 } }, then: [
              { c: 'kaan', t: 'Ortağım ya da rakibim... hangisiysen, bunu senin için bırakırım. Bir kereliğine.' }] },
            { t: 'Hodri meydan. En yüksek teklif kazansın.', fx: { flag: 'a_war', rel: { kaan: -1 } }, then: [
              { c: 'kaan', t: '(güler) Bunu bekliyordum. Bütçen hazırsa başlayalım.' }] },
          ] },
          { c: 'hikmet', t: 'İhaleden önce piyasayı tanıyın: ilanlara bakın, pazarlık edin, hurda sahalarını gezin.' },
        ],
        goals: [{ type: 'deal', n: 2, text: 'Pazarlıkla 2 kasa al' }, { type: 'yard', n: 2, text: 'Hurda sahasında 2 tur at' },
          { type: 'earn', n: 30000, text: 'İhale bütçesi: ₺30.000 kazan', alt: [{ flag: 'a_war', n: 45000, text: 'Kaan\'ı geçmek için ₺45.000 kazan' }, { flag: 'end_partner', n: 22000, text: 'Ortağın Kaan destekliyor: ₺22.000 kazan' }] }],
        mid: { c: 'kaan', t: 'İhale masasında görüşürüz. Hazır ol.' },
        outro: [
          { c: 'hikmet', t: 'Motor bizim! 1961\'den beri ilk kez şasisiyle aynı çatı altında.' },
          { c: 'kaan', t: '(omuz silker) İyi oyundu. Ankara sana yakışıyor.' },
        ],
        reward: { cash: 6000, keys: 3 } },
      { id: 'a4', title: 'Makam Aracı',
        intro: [
          { c: 'hikmet', t: 'Kaporta parçalarının yeri belli: Çankaya\'da bir koleksiyoncu. Ama karşılığında bir iş istiyor.' },
          { c: 'hikmet', t: 'Pazartesi bir tören var. Makam araçlarının hepsi kusursuz parlamalı. Sıra beklemeden.' },
          { c: 'me', choose: [
            { t: 'Makam araçları öne alınsın, tören önemli.', fx: { flag: 'a_vip', rel: { hikmet: -1 } }, then: [
              { c: 'hikmet', t: '(iç çeker) Anlıyorum... ama sıradaki teyzenin yüzüne nasıl bakacaksınız?' }] },
            { t: 'Herkes sırasıyla. Ama makam araçlarını da kusursuz yaparız.', fx: { rel: { hikmet: 2 } }, then: [
              { c: 'hikmet', t: 'İşte bu yüzden size güveniyorum.' }] },
          ] },
        ],
        goals: [{ type: 'vip', n: 12, text: '12 VIP/makam aracını memnun et', alt: [{ flag: 'a_vip', n: 8, text: 'Öncelikli 8 makam aracını parlat' }] },
          { type: 'stars5', n: 8, text: '8 kez 5 yıldız al' }, { type: 'priceTier', n: 1, text: 'Premium fiyata geç' }],
        mid: { c: 'hikmet', t: 'Koleksiyoncu Bey arabanızın fotoğrafını görmüş, "bu dükkan işini biliyor" demiş.' },
        outro: [
          { c: 'hikmet', t: 'Tören kusursuzdu. Kaporta parçaları yolda. Başkent 61 neredeyse tamam!' },
        ],
        reward: { cash: 7000, keys: 3, up: 2 } },
      { id: 'a5', title: 'Fuar Günü',
        intro: [
          { c: 'ferit', t: 'Şasi, motor, kaporta... hepsi atölyede. Şimdi o araba nefes alacak.' },
          { c: 'hikmet', t: 'Fuar cumartesi. Başkent 61\'i dirilt, vitrinde sergile. Ankara bunu 60 yıldır bekliyor.' },
        ],
        goals: [{ type: 'project', n: 1, text: 'Başkent 61\'i dirilt (bir projeyi bitir)' }, { type: 'showcase', n: 2, text: 'Vitrinde 2 araç sergile' }, { type: 'rep', n: 6, text: 'İtibar Sv.6' }],
        mid: { c: 'ferit', t: 'Motoru ilk kez çalıştırdık. OSTİM\'de herkes durup dinledi. Tüylerim diken diken!' },
        outro: [
          { c: 'hikmet', t: '(fuar alanında) Bakın... insanlar ağlıyor. Dedeleri bu arabayı anlatırmış.' },
          { c: 'hikmet', t: 'Bir koleksiyoncu çok yüksek bir teklif yaptı. Müze de istiyor. Karar sizin.' },
          { c: 'me', choose: [
            { t: 'Müzeye bağışlıyorum. Bu araba Ankara\'nın.', fx: { flag: 'a_museum', rel: { hikmet: 3, ferit: 1 } }, then: [
              { c: 'hikmet', t: 'Plakete adınızı yazdıracağım. "Başkent\'in Mirasçısı."' }] },
            { t: 'Koleksiyoncuya satıyorum. İşletme büyümeli.', fx: { flag: 'a_sold', rel: { hikmet: -1 } }, then: [
              { c: 'ferit', t: 'Para senin hakkın evlat. Ama araba nerede olursa olsun, kaynağı bizim.' }] },
          ] },
          { c: 'ferit', t: 'Ankara\'da işin bitti mi bilmem ama Ege\'den bir telefon var. Biri seni soruyor.' },
        ],
        reward: { cash: 10000, keys: 5 }, rewardIf: { a_museum: { keys: 8, slot: 1, title: 'Başkent\'in Mirasçısı' }, a_sold: { cash: 30000, title: 'Ankara Koleksiyoncusu' }, a_cut: { cash: 5000 } } },
    ] },
  { id: 'izmir', no: 4, title: 'Ege\'nin Yıldızı', icon: '🌅', city: 'izmir', place: 'Kordon · Çeşme',
    blurb: 'Kordon\'da festival, Çeşme\'de bir influencer, sahnede rakip bir zincir ve "Türkiye\'nin En İyi Yıkamacısı" yarışması.',
    req: { arc: 'ankara', city: 'izmir' },
    chapters: [
      { id: 'i1', title: 'Kordon\'da Sabah',
        intro: [
          { c: 'kaptan', t: 'Sen Remzi\'nin çırağı mısın? Ha ha! Ben Ege Kaptan. Remzi\'yle askerliği beraber yaptık.' },
          { c: 'kaptan', t: 'Telefon eden bendim. Bu yaz Kordon\'da "Türkiye\'nin En İyi Yıkamacısı" yarışması var.' },
          { c: 'kaptan', t: 'Bütün şehirlerden zincirler gelecek. Senin gibi bir mahalle ustasının kazanması lazım!' },
          { c: 'me', choose: [
            { t: 'Hemen başvuruyorum Kaptan!', fx: { flag: 'i_early', rel: { kaptan: 1 } }, then: [
              { c: 'kaptan', t: 'İşte Remzi\'nin çırağı! Erken başvuranın jüri gözünde puanı yüksek olur.' }] },
            { t: 'Önce İzmir\'i tanıyayım, sonra bakarız.', fx: { rel: { kaptan: -1 } }, then: [
              { c: 'kaptan', t: 'Temkinli... Ege\'de rüzgâr beklemez evlat. Ama peki.' }] },
          ] },
        ],
        goals: [{ type: 'serve', n: 25, text: '25 aracı teslim et' }, { type: 'share', n: 3, text: 'Kordon\'u 3 paylaşımla tanıt' }],
        mid: { c: 'kaptan', t: 'Kordon\'da herkes yeni dükkanı konuşuyor. Bir de gün batımında fotoğraf çek, Ege bunu sever!' },
        outro: [
          { c: 'kaptan', t: 'İzmirli seni sevdi. Ama asıl sınav Çeşme\'den geliyor. Telefonuna bak!' },
        ],
        reward: { cash: 5000, keys: 2 }, rewardIf: { i_early: { keys: 2 } } },
      { id: 'i2', title: 'Çeşme\'den Gelen Mesaj',
        intro: [
          { c: 'defne', t: 'Selaaam! Ben Defne, 2 milyon takipçi 💅 Süper arabamı yarınki videodan önce kusursuz istiyorum.' },
          { c: 'defne', t: 'Videoda dükkanını da gösteririm. Ama... normalde tanıtım ücretli 😇' },
          { c: 'me', choose: [
            { t: 'Ücret yok, arabanı bedava parlatırım. Video yeter.', fx: { flag: 'i_collab', rel: { defne: 2 } }, then: [
              { c: 'defne', t: 'Bayıldım! Videoda seni "Ege\'nin en iyi ustası" diye etiketliyorum ✨' }] },
            { t: 'Ben de reklam ücreti alırım: arabanın yıkaması ₺2.000.', fx: { cash: 2000, rel: { defne: -1 } }, then: [
              { c: 'defne', t: 'Hmm, iş insanısın. Olsun, ödüyorum. Ama etiket yok 😒' }] },
          ] },
        ],
        goals: [{ type: 'vip', n: 10, text: '10 VIP müşteriyi memnun et' }, { type: 'stars5', n: 6, text: '6 kez 5 yıldız al' },
          { type: 'share', n: 4, text: '4 paylaşım yap', alt: [{ flag: 'i_collab', n: 2, text: 'Defne\'nin videosuyla 2 paylaşım yap' }] }],
        mid: { c: 'defne', t: 'Video 1 saatte 300 bin izlendi! Yorumlarda herkes dükkanının adresini soruyor 🔥' },
        outro: [
          { c: 'defne', t: 'Arabam hiç bu kadar parlamamıştı. Yarışmada seni destekleyeceğim 💖' },
          { c: 'kaptan', t: 'Yarışma komitesinden haber var: rakiplerin arasında "Mavi Köpük" zinciri de var. Sahibi Barış... tekin değil.' },
        ],
        reward: { cash: 7000, keys: 3 }, rewardIf: { i_collab: { keys: 3 } } },
      { id: 'i3', title: 'Kordon Festivali',
        intro: [
          { c: 'baris', t: 'Demek meşhur İstanbul ustası sensin. Ben Barış, Mavi Köpük. Festivalde stantlarımız yan yana.' },
          { c: 'baris', t: 'Benim standım 3 kat büyük. Müşterilerin bana kayarsa alınma.' },
          { c: 'me', choose: [
            { t: 'Büyük stant kiralıyorum! (₺5.000)', fx: { cash: -5000, flag: 'i_stand' }, then: [
              { c: 'kaptan', t: 'Hah! Kordon\'un en güzel köşesi senin oldu.' }] },
            { t: 'Küçük stant yeter. İşimiz konuşsun.', fx: { rel: { kaptan: 1 } }, then: [
              { c: 'kaptan', t: 'Sade ve güzel. Remzi de böyle derdi.' }] },
          ] },
        ],
        goals: [{ type: 'contract', n: 2, text: 'Festival boyunca 2 sözleşme tamamla' },
          { type: 'earn', n: 60000, text: 'Festival cirosu: ₺60.000', alt: [{ flag: 'i_stand', n: 40000, text: 'Büyük standla ₺40.000 ciro' }] }],
        mid: { c: 'baris', t: 'Fena gitmiyorsun. Ama festival daha bitmedi.' },
        outro: [
          { c: 'kaptan', t: 'Festival bitti, sıra sende! Kordon halkı senin standını konuşuyor.' },
          { c: 'baris', t: '(kendi kendine) Bu adamı yarışmadan önce durdurmalıyım...' },
        ],
        reward: { cash: 9000, keys: 3, up: 2 } },
      { id: 'i4', title: 'Sabotaj',
        intro: [
          { c: 'kaptan', t: 'Evlat! Gece biri deponu boşaltmış, şampuan bidonlarını delmiş! Kameralarda mavi bir kapüşon...' },
          { c: 'me', choose: [
            { t: 'Jüriye resmi şikâyette bulunuyorum.', fx: { rel: { sevim: 2 }, flag: 'i_report' }, then: [
              { c: 'sevim', t: 'Şikâyetiniz kayda geçti. Kanıt sağlanırsa Mavi Köpük diskalifiye olur. Siz işinize bakın.' }] },
            { t: 'Barış\'a aynısını yapacağım!', fx: { rel: { baris: -2, kaptan: -1 }, flag: 'i_revenge' }, then: [
              { c: 'kaptan', t: 'Yapma evlat! Remzi sana böyle mi öğretti? ...Peki, ama işin zorlaşır.' }] },
            { t: 'Barış\'la yüz yüze konuşacağım.', fx: { rel: { baris: 1 } }, then: [
              { c: 'baris', t: '(şaşırır) Ben... ekibimden biri yapmış. Özür dilerim. Yarışmada temiz oynayacağım.' }] },
          ] },
        ],
        goals: [{ type: 'upgrade', n: 2, text: 'Dükkanı toparla: 2 yükseltme al' }, { type: 'hire', n: 2, text: '2 yeni işçi al' },
          { type: 'rep', n: 7, text: 'İtibar Sv.7', alt: [{ flag: 'i_revenge', n: 8, text: 'Lekeyi sil: itibar Sv.8' }] }],
        mid: { c: 'defne', t: 'Sabotajı duydum! Takipçilerim dükkanına destek için akın ediyor 💪' },
        outro: [
          { c: 'sevim', t: 'Yarışma komitesi adına: finalistler belli oldu. Siz de finaldesiniz.' },
        ],
        reward: { cash: 10000, keys: 4 }, rewardIf: { i_report: { keys: 2 } } },
      { id: 'i5', title: 'Türkiye\'nin En İyi Yıkamacısı',
        intro: [
          { c: 'sevim', t: 'Final turu: kusursuz işçilik, müşteri memnuniyeti ve koleksiyon. Jüri her detaya bakacak.' },
          { c: 'kaptan', t: 'Telefonda biri var... Remzi! "Evlat, babanın tabelası seninle," diyor.' },
          { c: 'remzi', t: '(telefondan) Karaköy\'den bakıyorum evlat. Köşeleri unutma.' },
        ],
        goals: [{ type: 'perfect', n: 20, text: '20 kusursuz iş çıkar' }, { type: 'stars5', n: 15, text: '15 kez 5 yıldız al' }, { type: 'showcase', n: 3, text: 'Vitrinde 3 araç sergile' }],
        mid: { c: 'sevim', t: 'Jüri notları gelmeye başladı. Şimdilik zirvedesiniz.' },
        outro: [
          { c: 'sevim', t: 'Ve "Türkiye\'nin En İyi Yıkamacısı" ödülü... {brand}!' },
          { c: 'defne', t: 'KAZANDIIIN! 🎉🎉🎉' },
          { c: 'sevim', t: 'Bir konuşma yapmak ister misiniz?' },
          { c: 'me', choose: [
            { t: 'Bu ödül babama ve Usta Remzi\'ye.', fx: { rel: { remzi: 3 }, flag: 'i_father' }, then: [
              { c: 'remzi', t: '(telefondan, sesi titreyerek) ...Baban şu an gülümsüyor evlat.' }] },
            { t: 'Bu ödül benimle çalışan herkese. Ekibime!', fx: { rel: { deniz: 2, kaptan: 1 }, flag: 'i_team' }, then: [
              { c: 'kaptan', t: 'Ekip ruhu! Ege\'de buna "aynı teknede olmak" deriz.' }] },
          ] },
          { c: 'kaptan', t: 'Karaköy\'deki o küçük dükkandan buraya... Hikâyen bitmedi evlat. Yeni başlıyor.' },
        ],
        reward: { cash: 50000, keys: 15, theme: 'chrome', title: 'Türkiye\'nin En İyi Yıkamacısı' }, rewardIf: { i_father: { up: 3 }, i_team: { freeWorkers: 2 } } },
    ] },
];
