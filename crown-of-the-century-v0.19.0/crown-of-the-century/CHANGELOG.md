# Crown of the Century — Değişiklik Günlüğü

Sürümler `crown-of-the-century-v0.10.n` biçiminde adlandırılır.

## v0.22.6 — Hedefler

- Oyuncunun aynı anda 3 hedefi var. Hedefler Danışman panelinin başında ilerleme çubuğu, kalan süre ve ödülle birlikte görünür.
- Hedefe dokununca nasıl yapılacağı yazar; "Git" düğmesi ilgili ekranı ya da eyaleti açar.
- Hedefler 15 şablondan seçilir:
  - Bütçeyi 4 mevsim dengede tutmak, borcu yarıya indirmek, hazinede yedek biriktirmek
  - Sanayiyi büyütmek, okuryazarlığı artırmak, yeni teknolojiler araştırmak, kültürel fikirler benimsemek
  - İstikrarı yükseltmek, huzursuz bir eyaleti yatıştırmak, yeni bir eyaleti bütünleştirmek
  - Müttefik edinmek, yakındaki bir büyük güçle ilişkiyi geliştirmek
  - Prestij kazanmak, ordunun teçhizatını yenilemek, düzey atlama koşullarını sağlamak
- Hedefler rastgele seçilmez; ülkenin o anki durumuna en uygun olanlar seçilir. Bütçesi açık veren devlete bütçe hedefi, huzursuz eyaleti olana yatıştırma hedefi gelir. Seçimde farklı alanlardan hedefler gözetilir.
- Süre 4–10 yıldır. Hedef tamamlanınca prestij, istikrar, meşruiyet ya da altın ödülü verilir ve mevsim raporunda görünür. Süre dolarsa ceza yoktur; yerine yeni bir hedef gelir.
- Eski kayıtlar yüklendiğinde de ilk üç hedef verilir.

## v0.22.5 — Danışmanlar meclisi

- Yeni **Danışman** düğmesi üst çubukta. Beş danışman her mevsim ülkenin durumuna bakıp ne yapman gerektiğini, neye dikkat etmen gerektiğini ve hangi fırsatların olduğunu söyler.
  - **Maliye:** iflas yaklaşıyor, bütçe açığı, atıl hazine, ağır borç faizi, tahıl, silah ve sanayi malı açığı, halkı bunaltan vergiler.
  - **Ordu:** taktik seçilmemiş muharebeler, sınırdaki ya da başkente yürüyen üstün düşman, seferberlik, tükenen asker kaynağı, düşük ikmal, komutansız ordu, eksik alaylar, yeni teçhizat kuşağı.
  - **Dışişleri:** bekleyen teklifler, düşmanca ve güçlü komşu, müttefiksizlik, kazanılan ya da kötü giden savaş, koalisyon, saldırganlık algısı, hazır savaş gerekçesi.
  - **İçişleri:** isyan, kaynayan eyaletler, düşük istikrar, çökmek üzere olan reform, yaklaşan seçim, darbe riski, aşırı genişleme, hızlandırılabilir bütünleşme, kabul edilebilir kültür.
  - **Gelişme:** seçilmemiş araştırma ya da kültürel fikir, kullanılmayan emirler, boş inşaat kuyruğu, düşük eğitim bütçesi, düzey atlamaya az kalması.
- Her öneri Acil, Dikkat, Öneri ya da Fırsat olarak işaretlenir ve önem sırasıyla dizilir.
- "Git" düğmesi ilgili ekranı ya da eyaleti açar. "Anladım" öneriyi 4 mevsim susturur.
- Mevsim raporunun başında en önemli 3 öneri görünür. Bu, panelden kapatılabilir.
- Yeni oyunun ilk mevsiminde danışmanlar kendiliğinden açılır.
- Danışmanlar yalnızca durumu okur, oyunu değiştirmez. Hesap mevsimde 1–4 ms sürer.

## v0.22.0 — Tarihsel olaylar, ulusal özellikler ve gelişmişlik reformları

**Ulusal özellikler**
- Her devletin kalıcı özellikleri var: büyük devletlerin ikişer, diğerlerinin birer özelliği.
- Örnekler: Britanya'da Deniz Hakimiyeti ve Ticaret İmparatorluğu, Prusya'da Kanton Sistemi ve Kameralizm, Japonya'da Sakoku ve Samuray Ruhu, Rusya'da Geniş Topraklar ve Serf Ordusu.
- Özellikler vergiyi, araştırmayı, ordu ve donanma bakımını, asker kaynağını, deniz gücünü, azınlık huzursuzluğunu, istikrarı, dış ticareti, borç faizini ve muharebeyi etkiler. "Geniş Topraklar" gibi bazı özellikler yalnız kendi topraklarında savunurken işler.
- Olaylar özellik ekleyip kaldırabilir. Kaikoku Sakoku'yu kaldırır, serflerin özgürleştirilmesi Serf Ordusu'nu kaldırır, Scharnhorst reformu Kanton Sistemi'nin yerine Zorunlu Askerlik getirir.
- Siyaset ekranında ve diplomasi kartlarında özellikler görünür; açıklama için üzerine dokunun.

**Ulusal yollar (14 devlet) ve genel modernleşme yolu**
- 14 devletin tarihsel olay zinciri var: Osmanlı, Japonya, Qing, Rusya, Prusya, Avusturya, Britanya, Fransa, İspanya, Portekiz, Hollanda, İsveç, Lehistan ve ABD. Örnekler: Vaka-i Hayriye, Kanun-ı Esasi, Meiji, Taiping, Speranski, Zollverein, Ausgleich, Reform Yasası, Cádiz Anayasası, Monroe Doktrini.
- Diğer devletlerin genel modernleşme yolu var: Avrupa usulü ordu, maliye reformu, ilk devlet okulları ve düzey atlama.
- Tarih esnek işler. Olay hedef yılına yaklaştıkça gelme olasılığı artar; koşullar uymazsa olay kayar, yıl penceresi kapanırsa hiç gelmez.
- Yapay zekâ devletleri de kendi yollarının olaylarını alır ve kişiliklerindeki reform eğilimine göre seçer. Büyük devletlerin kararları vakayinamede görünür.
- Bedeller artık devletin gelirine göre ölçülür ("1 mevsimlik gelir"), böylece küçük devlet de büyük devlet de aynı ağırlığı hisseder. Hazine yetmezse kalanı borç olarak yazılır.
- Siyaset ekranındaki yeni yol paneli adımları gösterir: alınan kararlar, sıradaki adım, kaçan fırsatlar, eksik koşullar ve bir sonraki düzey için gerekenler.

**Gelişmişlik düzeyi atlama**
- Düzey atlama kartları (⇧) koşullar sağlanınca açılır:

| Geçiş | Okuryazarlık | Bürokrasi | Teknoloji | İstikrar | Sanayi seviyesi |
|---|---|---|---|---|---|
| 4→3 | %6 | %40 | 8 | %40 | — |
| 3→2 | %18 | %50 | 18 | %45 | 5 |
| 2→1 | %30 | %60 | 38 | %50 | 15 |

- Reform 8, 12 ya da 16 mevsim sürer; o süre boyunca istikrar her mevsim biraz düşer.
- İstikrar %15'in altına inerse reform çöker. Kart birkaç yıl sonra yeniden gelir.
- "Ertele" seçilirse kart 5 yıl sonra yeniden gelir.
- Reform bitince anayurt eyaletleri de yeni düzeye çıkar; sömürgeler kendi düzeyinde kalır.

**Okuryazarlık**
- Okuryazarlık artışı gelişmişlik düzeyine bağlandı. Okuryazarlık yükseldikçe artış yavaşlar. Eskiden her ülke 1880'de %98'e ulaşıyordu.

**Test**
- 1790–1900 simülasyonunda yapay zekâ 2→1 geçişleri: İspanya ~1874–1897, Osmanlı ~1881–1887, Rusya ~1893; Rusya bazı oyunlarda hiç geçemiyor. Japonya ~1858–1876'da 3→2'ye çıkıyor.

## v0.21.0 — 1790 sanayisi, başlangıç teknolojileri ve tarihsel nüfus artış hızları

**Sanayi ve zanaat (yeni oyunda)**
- Britanya açık ara önde başlar. Midlands'te 3. seviye maden, 2 fabrika ve 2 atölye var; Londra'da atölye ve fabrika; İskoçya'da maden ve pamuk atölyesi.
- Fransa'da Flandre kömürü, Loren demiri, Lyon ipeği ve Normandiya dokuması bulunur.
- Avusturya Hollandası (Brabant) kıtanın kömür ve demir bölgesidir. Silezya'da maden ve keten var; Ren'deki Prusya toprakları henüz küçük.
- Ural demiri ve İsveç madenleri eklendi; Tula'nın silah ustaları Moskova'da.
- Asya'da fabrika değil el zanaatı atölyeleri var: Jiangnan ve Kanton ipek ve pamuklusu, Bengal muslini, Kyoto atölyeleri.
- ABD'de yalnız 1–2 atölye bulunur (Slater'ın ilk pamuk fabrikası 1790).
- Atölye ve fabrika verimliliği gelişmişlik düzeyine bağlandı: 1. düzey %100, 2. düzey %80, 3. düzey %60, 4. düzey %50.
- Testte Britanya sanayide yüzyıl boyunca önde kalıyor; 1790'da Britanya 117, Fransa 64 sanayi puanında.

**Başlangıç teknolojileri**
- Britanya'ya tohum ekme makinesi ve pudlaj demiri eklendi.
- Fransa'ya kanal mühendisliği eklendi.
- Prusya'ya devlet muhasebesi ve ekim nöbeti eklendi.
- Avusturya'ya standart sahra topçusu ve patates eklendi.
- Danimarka ile Saksonya bilim derneklerine sahip.
- İspanya, İsveç ve Danimarka bakır kaplı gemilerle başlar.

**Nüfus artış hızları**
- Nüfus artışı artık bölgeye göre işliyor; olağan hız yılda ~%0,9 ve bölgenin tarihsel artışıyla çarpılıyor. Hız eyaletin asli sahibine göre belirlenir; sömürge ve göç bölgeleri ayrı yazılı.
- Fransa yavaş büyür. ABD göçle çok hızlı büyür. Rusya ve Prusya hızlı büyür. Asya ve Afrika yavaş büyür. İrlanda kıtlık ve göç yüzünden yerinde sayar. Brezilya, Java, Küba ve Avustralya hızlı büyür.
- 1900 testi, oyun ile tarih karşılaştırması (milyon):

| Bölge | Oyun | Tarih |
|---|---|---|
| Britanya anayurdu | 39,7 | 41,5 |
| Fransa | 39,1 | 40,7 |
| Prusya | 27,2 | ~25 |
| Rusya | 127 | ~110–120 |
| Avusturya | 47,5 | 46 |
| ABD | 86 | 76 |
| Qing | 404 | ~400 |
| Japonya | 41,5 | 44 |
| Osmanlı | 33 | ~30 |
| İspanya | 19,5 | 18,6 |
| Bengal | 71 | ~75 |

**Denge aşamasına not**
- Yapay zekâ yatırımı tarihle uyuşmuyor. İspanya ve Osmanlı çok, Prusya az sanayileşiyor; tarihte 1900'ün büyük sanayi gücü Almanya'ydı. Hazinelerin şişmesiyle birlikte yapay zekâ gözden geçirmesinde ele alınacak.

## v0.20.0 — 1790 tarihsel verisi: nüfus, gelir, ordu, donanma, okuryazarlık, gelişmişlik düzeyleri

Kaynak ve gerekçeler: "1790 verisi: oyun ve tarih karşılaştırması" belgesi. Bu değişiklikler yeni başlayan oyunda tam etkilidir. Eski kayıtlarda yalnız gelişmişlik düzeyleri, vergi katsayıları ve yapay zekânın inşaat süresi işler.

**Nüfus ve okuryazarlık**
- Bütün eyaletlerin nüfusu 1790 tahminlerine çekildi. Dünya nüfusu 251 milyondan yaklaşık 666 milyona çıktı.
- Başlıca ülkeler: Fransa 28, Rusya 30, Avusturya 23, Osmanlı 23, Britanya anayurdu 14,4 milyon. Bengal 25, Qing 300, Japonya 30 milyon. Prusya 5,7 ve ABD 3,9 milyona indi (1790 sayımı).
- Okuryazarlık tarihsel tahminlere çekildi. Örnekler: İsveç 70, Danimarka 65, Fransa 37, Rusya 6, Osmanlı 4.
- Nüfusu artan eyaletlerde köylü tarımı ve el tezgâhı da büyütüldü; kişi başı gıda ve giyim dengesi korunur.

**Gelişmişlik düzeyleri (yeni)**
- Dört düzey: 1 Batı devleti, 2 Gelişen devlet, 3 Geleneksel devlet, 4 Kabile ve dağınık yönetim.
- Düzey şunları belirler:
  - vergi toplama gücü: %100 / 75 / 40 / 20,
  - araştırma maliyeti: ×1 / 1,25 / 1,6 / 2,
  - ordu niteliği: 0 / −5 / −15 / −20,
  - asker toplama gücü,
  - asker bakımı (ucuz serf ve köylü askerler),
  - piyasaya katılan nüfus payı (geleneksel hanelerin çoğu kendi ürettiğini tüketir).
- Sömürge eyaletleri, sahibi kim olursa olsun kendi bölgesinin düzeyinde kalır. Bengal, Java ve Filipinler 3. düzeydedir; İspanyol Amerika, Macaristan ve Galiçya 2. düzeydedir.
- Düzey Politika ekranında görünür. Diplomasi kartlarında geleneksel devletler işaretlidir.
- Düzey atlama reformları v0.22'de tarihsel zincirleme kararlarla gelecek.

**Devlet geliri**
- Gelirler 1790 oranlarına oturtuldu (Britanya = 100). Örnekler: Fransa 85, Qing 80, Rusya 50, Avusturya 45, İspanya 30, Prusya ve Osmanlı 22, ABD 8.
- Fransa 1789–90 vergi grevini yaşıyor: başlangıçta gelirinin ancak %45'ini toplayabiliyor ve yaklaşık 6 yılda toparlanıyor. Mali kriz bütçe açığıyla başlar.
- Başlangıç borçları tarihsel ağırlığa göre: Britanya ve Fransa ağır borçlu, İspanya, Avusturya, Rusya, Osmanlı ve Hollanda orta.
- Prusya, II. Friedrich'ten kalan büyük savaş hazinesiyle başlar.

**Ordu ve donanma**
- Kara orduları her ülkede tarihteki büyüklüğün yaklaşık yarısı ölçeğine getirildi. Sahra ordusu ve garnizon birlikte: Rusya ~130 bin, Avusturya ~120 bin, Prusya ~78 bin, Fransa ~96 bin, Qing ~220 bin (çoğu garnizon). ABD yalnız milis garnizonlarıyla başlar.
- Garnizon hesabı nüfusa daha az bağlı; başkent payı 6.000'den 4.000'e indi.
- Donanmalar hat gemisi sayılarına göre (her oyun gemisi yaklaşık 8 hat gemisi). Rusya 8, Danimarka 4, İsveç 3 gemiye çıktı. Osmanlı 3'e, Portekiz 2'ye indi. ABD'nin 1790'da donanması yok. Limanı olmayan devletlere gemi verilmez.

**Yapay zekâ eşitsizliği giderildi**
- Yapay zekâ binaları artık anında bitmiyor; oyuncu gibi inşaat süresi bekleniyor. Aynı anda en çok 2 + eyalet/4 inşaat yürütülebiliyor.

**Bilinen ve sıradaki işler**
- Nüfus artış hızları tarihle uyuşmuyor: Fransa, Qing ve Japonya çok hızlı, ABD çok yavaş büyüyor. Bu sorun v0.19'da da vardı; v0.21'de nüfus artışı ülke ve düzeye göre ayarlanacak.
- Büyük güçlerin hazineleri yüzyıl içinde çok şişiyor, çünkü yapay zekâ parasını harcayacak yer bulamıyor. Bu da v0.19'da vardı; yapay zekâ gözden geçirmesi ve denge aşamasında ele alınacak.

## v0.19.0 — Büyük güç garantileri, seferberlik, kara teçhizat kuşakları, kültür kabulü kuralları

**Büyük güç garantileri (küçük devletlerin korunması)**
- Yapay zekâ büyük güçleri (prestij 60+, en az 5 eyalet) yakın çevrelerindeki küçük devletlerin (en çok 3 eyalet) bağımsızlığını garanti eder: büyük güç başına 2, prestij 75+ ise 3 garanti.
- Rakip bir büyük güce komşu ve ona yakın olan küçük devlet önce korunur. Örnek: Prusya oynarken Avusturya genelde Saksonya ve Bavyera'yı garanti eder. İslam ile Hristiyan dünyası arasında garanti verilmez.
- Oyun başında garantiler kurulur; sonra her kış gözden geçirilir. İlişki bozulursa, garantör korunanla savaşa girerse ya da küçük devlet büyürse garanti kalkar.
- Garanti altındaki devlete saldırılınca garantör savunma çağrısı alır ve ittifaklarda olduğu gibi katılıp katılmayacağına karar verir. Savaş ilanı ekranında kimin geleceği görünür.
- Diplomasi kartlarında "Koruyucu: …" yazar.

**Seferberlik**
- Savaştaki her devlet seferberlik ilan edebilir (cephe ekranındaki savaş özetinden; 60 altın, 1 emir, istikrar -4).
- Hemen: asker kaynağına üst sınırın %20'si eklenir.
- Sürdükçe: asker kaynağı iki kat hızlı dolar, garnizonlar %30 büyür, alay eğitimi 1 mevsim kısalır. Buna karşılık toprak ve gelir vergisi %12 düşer, 8 mevsimden sonra her mevsim istikrar 1 azalır.
- Barış gelince kendiliğinden kalkar.
- Yapay zekâ, savunurken ya da karşı taraf belirgin güçlüyse seferberlik ilan eder.

**Kara teçhizat kuşakları**
- Dört kuşak: Çakmaklı Tüfek → Kapsüllü Tüfek → Yivli ve Kuyruktan Dolma Tüfek → Seri Atışlı ve Makineli Tüfek.
- Silah teknolojisini araştırmak yeni kuşağı açar. Kapsüllü tüfek, Minié, Dreyse, makineli ve seri atışlı tüfeğin muharebe bonusu ancak ordu yeniden donatılınca işler (gemilerdeki tersane yenilemesi gibi).
- Yeniden donatım Ordu ekranından yapılır. 2 mevsim sürer. Bedel sahra ordusundaki alay sayısına ve kuşağa göre artar; stokta silah varsa alay başına 1,5 birim kullanılır, eksiği altınla karşılanır. Ekranda bekleyen muharebe bonusu da görünür.
- Yapay zekâ yeni kuşak açılınca parası yetiyorsa donatır; savaştayken daha istekli.
- Eski kayıtlar açılınca ordular açık olan en yeni kuşakla başlar, bonus kaybolmaz.

**Kültür kabulü kuralları**
- Bir kültür ancak ülkede ağırlığı varsa kabul edilir: nüfusun en az %10'u ya da en az 3 eyalette çoğunluk. O kültürün eyaletleri ortalama %40 bütünleşmiş olmalıdır.
- Ana kültür dışında en çok 1 + prestij/40 kültür kabul edilebilir (en çok 4).
- Kabul edilen kültürün eyaletlerinde bütünleşme hemen 10 puan artar.
- 1848'den sonra milliyetçilik çağında kabulün istikrar bedeli 6'dır ve ana kültürde hafif tepki doğurur.
- Kabul edilemeyen kültürün düğmesi kapalıdır; açıklaması nedenini söyler.
- Yapay zekâ da artık kültür kabul eder: yılda bir, aynı kurallar ve bedelle, huzursuz ve ağırlığı olan azınlıklar için.

**Mevsim raporu**
- Ülkenizin iç işleri (politika, toplum, sömürge kayıtları) artık "Dünyada" yerine sizin gelişmeleriniz arasında görünür.

## v0.18.0 — Açılış ekranları, veraset krizi, temizlik

**Açılış ekranları**
- Oyun açılırken sırayla: "0zzbyucusu" → "LONG LIVE ROCKNROLL" → oyunun başlık ekranı → ana menü. Her kart yaklaşık 3 saniye kalır, dokununca sıradakine geçilir.

**Hanedan sonu artık oyunu bitirmiyor: veraset krizi**
- Hükümdar ölür ve yaşayan veliaht yoksa yan koldan bir akraba tahta geçer.
- Bedeli: meşruiyet -27, istikrar -15, prestij -8, darbe riski +20, bütün eyaletlerde huzursuzluk +8. Veliahtsız hükümdar uyarıları da buna göre güncellendi.

**Temizlik ve düzeltmeler**
- Artık kullanılmayan eski tek seferlik muharebe ekranı ve kodu kaldırıldı. Muharebeler cephelerde çözülür; muharebe düzenleri ve arazi bonusları korunur.
- Ordu sadakati ve seçim desteği her mevsim sonunda güncel değerlerle yeniden hesaplanır; sömürgelerin varsayılan alanları yeni oyunda da kurulur. Böylece kayıttan yüklenen oyun süren oyunla birebir aynı kalır; testlerde görülen kayıt-yükleme farkı tamamen giderildi.

## v0.17.0 — Bilgi akışı: mevsim raporu, bildirimler, savaş özeti; asker yetiştirme süresi; daha zor istihbarat

**Mevsim raporu**
- Her tur sonunda bir rapor hazırlanır: biten araştırma ve fikirler (sıradaki araştırma da yazılır), biten inşaatlar, boşalan inşaat sırası, tersaneden çıkan gemiler, eğitimi biten birlikler ve sahaya çıkan ordular, gelen teklifler, size açılan savaşlar, biten savaşlar, kazanılan, kaybedilen ve işgal edilen eyaletler, başlayan muharebe ve kuşatmalar, dağılan ordular, isyanlar, tehlikeli huzursuzluk, bozulan ittifaklar, bekleyen kararlar, hazine ve istikrar uyarıları. Sonda "Dünyada" bölümünde başka ülkelerin haberleri durur.
- Olaylar Acil, Önemli ve Diğer diye sıralanır. Her satıra dokununca ilgili ekran açılır ya da harita o eyalete gider.
- Rapor kendiliğinden açılabilir. Rapor penceresinin altından seçilir: her tur, önemli olaylarda (varsayılan), yalnız acil olaylarda ya da hiç. Üst çubuktaki "Rapor" düğmesi raporu yeniden açar. Okunmamış gelişme varsa düğmede sayı çıkar; acil bir şey varsa düğme yanıp söner.

**Düğmelerde işaretler**
- Diplomasi: yanıt bekleyen teklif sayısı. Politika: isyan ve bekleyen karar sayısı. Ekonomi: hazine eksiye düşünce "!". Ordu: eğitimdeki birlik ve tersanedeki gemi sayısı.
- Bu mevsim yeni bir gelişme olan ekranın düğmesinde sarı bir nokta yanar; o ekrana girince söner.

**Savaş özeti**
- Cephe ekranının başında her savaş için bir kart var: taraflar, gerekçe, süre, savaş skoru (bizim açımızdan) ve durum ("Üstünüz", "Dengede"…), iki tarafın sahra orduları (düşmanınki istihbaratınıza göre), yorgunluk, işgaldeki topraklarımız ve ele geçirdiklerimiz, cephe sayısı, taktiği seçilmemiş cepheler, katkı payınız, "Barış masası" düğmesi.
- Savaştayken cephe düğmesi açık cephe olmasa da görünür.

**Yabancı eyaletten diplomasiye**
- Yabancı bir eyalete dokununca panelin üstünde sahibinin (işgal varsa işgalcinin de) düğmesi çıkar: ilişki puanı ve durum (savaşta, müttefik…) yazar. Dokununca Diplomasi ekranı o ülkenin kartıyla açılır.

**Asker yetiştirme süresi**
- Alaylar artık anında gelmez: piyade 1, süvari ve topçu 2, muhafız 3 mevsimde yetişir. Eğitim yerinde 2. seviye ya da üstü kışla süreyi 1 mevsim kısaltır.
- Alay ordunun bulunduğu kendi eyaletinde, ordu yurtdışındaysa başkentte eğitilir. Bedel ve asker kaynağı hemen düşer.
- Eğitimi biten alay ordusu nerede olursa olsun ona katılır. Ordu dağılmışsa eğitim yerinde (o da düştüyse başkentte) yeni bir ordu kurulur. Hiçbiri olmazsa askerler havuza, bedelin yarısı hazineye döner.
- Yeni ordu da önce toplanır: ilk tugayı 1 mevsim sonra sahaya çıkar.
- Ordu kartında eğitimdeki birlikler ve kalan süre görünür. Kadro sınırı eğitimdekilerle birlikte hesaplanır.
- Yapay zekâ da aynı kurala uyar.

**İstihbarat zorlaştı**
- "Bilgi Topla" 2 mevsim sürer, başarı şansı biraz düştü ve en çok +12 sızma getirir. Ağ büyüdükçe kazanç azalır (%50'de yaklaşık yarısı).
- Aynı ülkeye aynı görevden aynı anda yalnız bir tane yürütülebilir.
- İlgilenilmeyen ağ her mevsim çözülür (%60 üstünde daha hızlı; hedefin istihbarat bütçesi yüksekse daha da hızlı). O ülkede bilgi toplama görevi sürerken çözülme olmaz.
- İlişkilerden gelen taban bilgi düştü: ittifak +30, ticaret +10, ortak sınır +10, iyi ilişki +5, büyük güç +10.
- Komşu bir büyük güç hakkında tam bilgiye sürekli çalışarak yaklaşık 4–5 yılda ulaşılır.

## v0.16.0 — İttifaklar: savaş katkısı, ganimet paylaşımı, çağrıyı reddetme, ayrı barış

**Savaş katkısı**
- Her savaşta tarafların katkısı ayrı sayılır: kara muharebelerinde düşmana verdirilen kayıp, kuşatmada eritilen garnizon ve ilerleme, düşen kaleler (başkent daha değerli), işgal edilen eyaletler ve deniz muharebesinde batırılan gemiler. Birden çok ülkenin ordusu ya da filosu birlikte çarpıştığında puan güç oranında bölünür.
- Savaş kartında tarafınızın katkı payları görünür.

**Ganimet paylaşımı (işgal eden alır + katkıya göre)**
- Barışta kazanan tarafın savaş skoru katkı paylarına göre bölünür. Müttefikleri olan lider, skorun yalnız kendi payı kadarını kendine harcayabilir.
- Herkes kendi işgal ettiği eyaleti %25 indirimle ister.
- Barış masasında müttefikin işgal ettiği eyalete dokunursanız o eyalet o müttefik adına istenir; müttefikin payı ve sınırı (1 yeni eyalet, katkısı %40'ı geçerse 2) içinde kalmalı.
- Yapay zekâ lider barış yaparken müttefiklerinin işgal ettiği eyaletleri onların payı içinde ister. Oyuncu bir yapay zekâ savaşında müttefikse payına düşeni kendiliğinden alır; savaşı lider bitirir.

**Çağrıya uymak ya da reddetmek**
- Yapay zekâ müttefikleri savaş çağrısına uyup uymayacağına karar verir: ilişki, düşmanla ilişkisi, kendi savaşları, güç dengesi, ulaşım ve istikrar. Savunma çağrısına daha isteklidirler.
- Reddeden müttefikin ittifakı bozulur ve 12 prestij kaybeder (oyuncu için de aynı).
- Yapay zekâ lider saldırı savaşına yalnız ilişkisi iyi müttefiklerini çağırır.
- Oyuncu, yapay zekâ müttefikinin saldırı savaşına artık kendiliğinden sokulmaz; çağrı teklif olarak gelir.

**Ayrı barış**
- Savaşın lideri değilseniz barış masası "Ayrı Barış" olarak açılır: yalnız kendiniz için barış yapar ve savaştan çıkarsınız. Talepler katkı payınızla sınırlı (en çok 1 yeni eyalet, yalnız düşman liderinden).
- Bedeli: müttefiklerinizle ilişki 25 puan düşer, liderle ittifakınız bozulur, 6 prestij kaybedersiniz.

**İttifak sınırı**
- Bir ülke prestijine göre en çok 1 (25 altı), 2 (25+), 3 (55+) ya da 4 (90+) müttefik edinebilir. Var olan fazla ittifaklar sürer ama yenisi kurulmaz. İttifak düğmesinin açıklamasında sayı görünür.
- Uydu devletler kendi başına ittifak kuramaz.

## v0.15.0 — Donanma: deniz bölgeleri, filolar, deniz muharebesi, abluka ve çıkarma

**Deniz bölgeleri**
- Haritada 18 deniz bölgesi var (çoğu Avrupa'da: Manş, Kuzey Denizi, Baltık, Biskay, Doğu Atlantik, Batı ve Orta Akdeniz, Adriyatik, Ege, Doğu Akdeniz, Karadeniz; ayrıca Hazar, Batı ve Güney Atlantik, Karayip, Hint Okyanusu, Doğu Asya ve Pasifik). Sınırları denizde kesik çizgiyle, adları yakınlaşınca görünür.
- Her liman eyaleti bir ya da iki denize açılır (ör. İstanbul: Ege ve Karadeniz; Endülüs: Atlantik ve Akdeniz).
- Boğazlar: İstanbul ve Çanakkale ile Danimarka boğazlarından, o eyaleti elinde tutan devlete düşman olan filo geçemez.
- Süveyş Kanalı 1869'dan sonra Doğu Akdeniz ile Hint Okyanusu'nu birleştirir.

**Filolar**
- Bir devletin birden çok filosu olabilir; her filo bir deniz bölgesinde durur. Haritada gemi işaretine dokununca filo paneli açılır.
- Filo bölgeden bölgeye yürür: yelkenli filo mevsimde 1, buharlı filo 2 adım (okyanuslar 2–3 adım sayılır). Yolculuk emri 1 emir.
- Filolar bölünüp birleştirilebilir (emirsiz).
- Eski kayıtlarda tek parça donanma, devletin limanlarına göre bir ya da iki filoya dağıtılır.

**Gemi kuşakları (tek tür savaş gemisi)**
- Yelkenli Hattı Harp Gemisi (baştan, güç 10), Buharlı Savaş Gemisi (Vidalı Pervane, güç 18), Zırhlı (Buharlı Zırhlı Donanma, güç 30), Çelik Taretli Zırhlı (Çelik Zırhlı ve Taret Doktrini, güç 48).
- Eski kuşak gemiler tersanede yeni kuşağa yenilenir: yeni gemi fiyatının yarısı, 2 mevsim. Filo kendi limanlarınızın bulunduğu bölgede olmalı.
- Donanma teknolojilerinin yüzde bonusları sürüyor.

**Tersane**
- Gemi siparişi bir liman eyaletine verilir (1 emir, 1/5/10 adet). Savaş gemisi tersane seviyesine göre 1–3 mevsimde, nakliye ve ticaret gemisi 1 mevsimde denize iner; o limanın denizindeki filoya katılır.

**Nakliye ve deniz yoluyla sefer**
- Nakliye gemisi 500 asker taşır (Vidalı Pervane ile 750). Ucuzladı: 30A.
- Limandaki ordu, aynı denizdeki filonun nakliyesi yeterliyse tek emirle sefere çıkar: gemilere biner, filo yol alır, varınca çıkarma yapar. Düşman kıyısında cephe açılır; kendi ya da müttefik kıyısında güvenle iner.
- Yolda düşman filosunun bulunduğu bölgede filo durur ve muharebe başlar. Batan nakliyelerle birlikte asker de kaybedilir; filo tamamen batarsa taşıdığı ordu da yok olur.
- Filo panelinden taşınan orduyu bulunulan bölgenin kıyısındaki bir eyalete indirmek de mümkün.

**Deniz muharebesi**
- Savaştaki iki tarafın filoları aynı bölgede buluşunca deniz muharebesi açılır; kara cepheleri gibi mevsimlerce sürer, oyunu durdurmaz.
- Mevsim başına bir taktik (1 emir; seçmezseniz amiral %10 eksik güçle seçer): Hat Düzeni, Yakın Dövüş, Çatışmadan Kaçın. Hat düzeni yakın dövüşü, yakın dövüş kaçanı, kaçış hat düzenini yener (%20 üstünlük).
- Yakın dövüşte iki taraf da çok kayıp verir; kaçış kaybı azaltır, buharlı gemilerle kaçma şansı yüksektir. Kışın çarpışma azalır.
- Morali %22'nin altına düşen ya da savaş gemisi kalmayan taraf çekilir. Kazanan savaş skoru ve prestij alır.
- Cepheler ekranında deniz muharebeleri ayrı bölümde; alttaki "Cephe" düğmesi bunları da sayar.

**Abluka**
- Abluka artık filonun konumuna bağlı: savaştığınız devletin limanının açıldığı bölgede karşı filo yoksa o çıkış kapanır. İki denize açılan liman, iki çıkışı da kapanırsa tam ablukadadır.
- Abluka ticareti ve gümrüğü keser, savaş yorgunluğunu artırır.
- Kıyı kuşatmaları: deniz yolu açık liman şehrine erzak gelir (kuşatma yavaşlar), ablukadaki şehrin erzağı daha çabuk biter.
- Eski "abluka ilan et" ve anlık "deniz savaşı" düğmeleri kaldırıldı.

**Ticaret gemileri**
- Haritada görünmez; tersanede yapılır (40A), dış ticaret gelirine katkı yapar (gemi başına mevsimde 1,2A; buharlı gemiler ve Süveyş artırır). Liman başına en çok 4 gemi. Bakımı 0,4A.
- Başlangıçta her devletin liman başına bir (Britanya ve Hollanda iki) ticaret gemisi var. Ekonomi ekranında ayrı satırda görünür.

**Yapay zekâ**
- Aynı kurallar: yeni kuşak gemiyi kendi tersanesinde yapar, aynı bölgedeki filolarını birleştirir, savaşta zayıf düşman filosunu ya da korumasız kıyıyı arar, güçlü düşmandan kaçar, barışta eski gemilerini yeniler, ticaret filosu kurar.
- Yapay zekâ henüz deniz yoluyla çıkarma yapmıyor (yapay zekâ gözden geçirmesinde eklenecek).

## v0.14.0 — İlhak, bütünleşme, isyan ve uydu devletler

**Bütünleşme**
- Barışla alınan eyalet hemen devletin asli toprağı olmaz: bütünleşme %0'dan başlar (kendi eski asli toprağınızsa %70'ten). %100'e ulaşınca eyalet asli toprak sayılır.
- Bütünleşme düşükken eyalet vergi ve üretimin %40'ından başlayarak verir, asker kaynağına %30'dan başlayarak katkı sağlar ve huzursuzluğu yüksek olur.
- Hız: aynı kültür ×1,8; yabancı kültür ×0,8, 1848 sonrası milliyetçilik çağında ×0,55; farklı din ×0,85. Yüksek huzursuzluk yavaşlatır; istikrar, bürokrasi, jandarma ve okul hızlandırır. Ortalama: aynı kültür yaklaşık 5–6 yıl, yabancı kültür 10–20 yıl.
- **Valilik ve eşraf uzlaşması:** eyalet panelinden 1 emir ve 60A ile bütünleşme +12, huzursuzluk biraz azalır (aynı eyalette 4 turda bir).
- Yeni toprakta en az 5.000 kişilik ordu bulundurmak huzursuzluğu her mevsim yatıştırır.
- Milliyetçilik çağında (1848 sonrası) kültürel azınlıkların huzursuzluğu genel olarak artar.

**İsyan**
- Bütünleşmesi %70'in altında ve huzursuzluğu %65'in üstündeki eyalet ayaklanabilir; yabancı kültürde daha olasıdır. Başkent ayaklanmaz.
- İsyandaki eyalet neredeyse hiç gelir ve asker vermez, garnizonu erir, bütünleşme durur. Garnizon ve bölgedeki ordu isyancıların 1,2 katını geçerse isyan bastırılır ve bölge 10 tur sessiz kalır.
- İsyan 6 mevsim sürerse eyalet eski sahibine katılır (eski sahibi hâlâ varsa). Yoksa 8 mevsimde kendiliğinden dağılır.
- Haritada isyandaki eyaletlerin üstünde kırmızı "!" işareti görünür.

**Aşırı genişleme**
- Nüfusun ne kadarının bütünleşmemiş topraklarda yaşadığı ölçülür. %15 üstünde istikrar her mevsim düşer; %25 üstünde 1, %45 üstünde 2 emir kaybedilir.
- Politika ekranındaki yeni **Topraklar ve Uydular** panelinde aşırı genişleme, bütünleşmemiş eyaletler ve isyanlar görünür.

**Barış kuralları**
- Savaş gerekçesi kaç yeni eyalet istenebileceğini belirler: sınır iddiası 2, ticaret ihtilafı 1, nüfuz rekabeti 1, rejim müdahalesi 0, koalisyon savaşı 1, gerekçesiz savaş (fetih) 3, savunma savaşı 2. Kendi asli topraklarınız sınıra sayılmaz.
- **Tam ilhak:** yalnızca en çok 4 eyaletli bir devlet, bütün eyaletleri işgal altındayken ve savaş skoru en az +75 iken. Büyük tehdit yaratır (eyalet başına +9, üstüne +10). Daha büyük devletler tek barışla yutulamaz; parça parça alınmaları gerekir.
- **Uydu devlet:** savaş skoru +50 ve başkent işgali (ya da +70) ile. Uydu vergi gelirinin %15'ini haraç olarak öder, metbuun savaşlarına onun yanında girer, kendi başına savaş açamaz; ona saldırana metbu da karşı koyar. Metbu ağır yenilgideyken ilişkisi kötü uydu kopabilir.
- **Uyduyu barışçıl ilhak:** 10 yıllık uydu ilişkisi ve en az +30 ilişkiyle, 2 emir ve 150A karşılığında. Topraklar %50 bütünleşmiş olarak katılır.
- Barış masasında gerekçe sınırı, "asli toprak" işaretleri ve "Devletin Geleceği" bölümü (tam ilhak, uydu devlet) koşullarıyla birlikte görünür.
- Yapay zekâ da aynı sınırlara uyar; küçük devletlerin başkentini düşürdüğünde onları zaman zaman uydu yapar.

## v0.13.0 — Kazalı harita, Avrupa büyütmesi ve telefonda akıcı kaydırma

**Kazalar**
- Her eyalet artık birkaç kazadan oluşur: Avrupa'da 3–6, başka yerlerde 2–4 (kara alanı ve nüfusa göre). Biri merkez kazadır (eyaletin şehri), ötekiler kırsaldır.
- Eyalet sınırları kazaların birleşiminden çıktığı için düz çokgen kenarlar kayboldu; sınırlar kıvrımlı ve doğal görünür. Eyaletler tek parça kalır, ada ya da kopuk parça oluşmaz.
- Kaza sınırları ince kesik çizgiyle gösterilir ve yakınlaşınca belirginleşir. Hangi kazaya dokunursanız dokunun eyaletin bilgisi açılır.
- Eyalet sınırları artık bir kez çizilir (eskiden her sınır iki kez çiziliyordu); çizgiler daha temiz.
- Eyalet panelinde "Kazalar: 1 merkez · N kırsal" satırı var.

**Kuşatmada kazalar**
- Yeni kuşatma taktiği **Kırsalı Al**: her mevsim en çok bir kırsal kaza ele geçirilir. Kayıp az; şehrin erzak yolu kesilir.
- Kuşatanın elindeki her kırsal kaza merkez kuşatmasını %18 hızlandırır ve erzağı her mevsim 4 puan daha hızlı bitirir.
- Kırsal kazaları düşmandaki eyalet, sahibine daha az üretim ve vergi verir (tamamı alınırsa %30'a kadar düşer). Düşen kazalar haritada taralı görünür.
- Kuşatma kalkarsa kırsal kazalar sahibine döner; merkez düşerse eyaletin tamamı işgal edilir.
- Cepheler ekranında kırsal kaza durumu kutucuklarla gösterilir. Yapay zekâ güçlü surlarda ve topçusu yetersizken önce kırsalı alır.
- İşgal altındaki eyalet artık sahibine tam üretim vermiyor (%30). Eskiden işgal edilen eyalet sahibine tam gelir getirmeye devam ediyordu.

**Avrupa büyütmesi**
- Oyun Avrupa'da geçtiği için harita Avrupa'yı yumuşak bir büyüteçle yaklaşık 1,5 kat büyütür; uzak bölgeler yerinde kalır. Oyun hesapları (komşuluk, mesafe, pazar erişimi) eski geometriyle yapılır; denge değişmez.
- Avrupa kıyıları daha ayrıntılı (1:50m) çizilir; başka yerlerde kıyılar sadeleştirilir.
- "Avrupa", "Osmanlı", "Başkent" kısayollarının yakınlaştırma oranları buna göre ayarlandı.

**Telefonda performans**
- Dokunmatik ekranda kaydırma ve iki parmakla yakınlaştırma sırasında harita her karede yeniden çizilmez; hazır görüntü kaydırılır, parmak kalkınca gerçek çizim yapılır. Kasma ve pil tüketimi azalır. Fareyle oynarken davranış değişmedi.
- Dikey telefonda kaydırma hızı iki eksende eşitlendi.
- Eyalet şekilleri artık kayda yazılmıyor (harita açılışta üretir); kayıtlar küçüldü.
- Telefondan denemek için `npm run mobil`: üretim derlemesi yapar ve aynı ağdaki telefona `http://<bilgisayar-ip>:4173` adresinden açar. `npm run dev` geliştirme modudur ve telefonda belirgin biçimde daha yavaştır.

## v0.12.0 — Başlık ekranı, ana menü, kayıt yuvaları ve giriş

**Başlık ekranı**
- Açılışta çizilerek beliren bir taç, ardından oyunun adı ve 1790–1900 başlığı. Dokununca ana menüye geçilir.

**Ana menü**
- Devam Et (en son oynanan kayıt), Yeni Oyun, Kayıtlar, Ayarlar. Oyundan menüye dönünce "Oyuna Dön" de çıkar.
- Oyun içinde sol üstteki ülke düğmesi ana menüyü açar; çıkarken oyun kaydedilir.

**Kayıt yuvaları**
- 3 kayıt yuvası: yükle, sil (onaylı). Her yuvada ülke, tarih, tur ve son kayıt zamanı görünür.
- Oyun etkin yuvaya kendiliğinden kaydedilir. "⋮" menüsünde "Şimdi kaydet" var.
- Eski sürümlerdeki tek kayıt ilk açılışta 1. yuvaya taşınır.

**Ayarlar**
- Ses efektleri açık/kapalı.
- Arayüz boyutu: küçük, normal, büyük, çok büyük (telefonda büyük önerilir).
- Otomatik kayıt: her eylemde ya da yalnızca tur sonunda (yavaş cihazlarda daha akıcı).

**Yeni oyun**
- Ülke seçimi harita üzerinden: haritadaki 39 devletin hepsi oynanabilir. Büyük güçler için kısayol düğmeleri var.
- Ülke kartı: yönetim biçimi, hükümdar, hanedan, eyalet, nüfus, ordu, hazine, borç, istikrar ve zorluk etiketi (kolay, orta, zor, çok zor).
- Sonra kayıt yuvası seçilir; dolu yuva onayla üzerine yazılır.

**Giriş**
- Yeni oyunda 1790 dünyasını anlatan metin ve seçilen ülkenin durumu ("Önündeki meseleler" ile).
- 9 büyük güç için tarihsel metin; öteki ülkeler için metin, ülkenin verilerinden (başkent, nüfus, yönetim, hükümdar, komşular) üretilir.

**Düzeltme**
- Oyunun kök kapsayıcısı palet dönüşümünde krem yazı rengi almıştı; kendi rengini belirtmeyen panellerde metin okunmaz olabilirdi. Koyu kahveye çevrildi.

## v0.11.0 — Cepheler: mevsimler boyu süren muharebe ve kuşatmalar

**Oyun akışı durmuyor**
- Muharebe artık oyunu kilitlemiyor. "Sonraki" düğmesi hep açık; açık cepheler sürerken bina, araştırma ve politika normal işliyor.
- Aynı anda istediğin kadar muharebe ve kuşatma açık olabilir. Sol menüdeki "Cephe" düğmesi açık cephe sayısını ve taktik bekleyen cepheleri gösterir.
- Her cephede her tur bir taktik seçersin (cephe başına 1 emir, aynı turda değiştirmek ücretsiz). Seçmezsen kurmay heyeti -6 cezayla seçer.
- Tur sonunda önce bütün cepheler aynı anda çözülür, sonra ordular yürür. Yeni varan ordu bir sonraki mevsim çarpışmaya katılır.

**Yürüyüş**
- Ordular eyaletler arasında ışınlanmıyor. Her mevsim 1 yürüyüş puanı birikir; eyalete girme maliyeti ova 1, tepe/orman 1,5, dağ 2. Yol ×0,8, kendi ya da müttefik toprağında demiryolu ×0,45, kış ×1,25.
- En kısa yol kendiliğinden bulunur. Eyalet panelinde "Buraya Ordu Gönder" ile uzaktaki ordularını varış süresiyle gönderebilirsin.
- Haritada yürüyüş yolu kesikli çizgiyle, varış süresi hedefin üstünde görünür.

**Meydan muharebesi**
- Her mevsim üç evre: ateş, şok, takip. Taraflardan biri kırılana kadar sürer: moral %18'in altına düşer, kadro dörtte birine iner ya da ezici sayı farkı oluşur.
- Süreyi güç dengesi belirler: dengeli ordular bir yıl ve daha uzun çarpışabilir, ezici üstünlük tek mevsimde bitirir.
- Birlik türleri önemli: topçu ateş evresinde, süvari şok ve takipte güçlü. Topçusuz ordu -6, süvarisiz -4, topçu payı %35'i aşarsa -6; üç kol dengeliyse +5.
- Arazi: dağ, tepe, orman ve şehir savunanı korur. Nehir yalnızca ilk mevsim (geçiş anı) etkiler. Ovada süvari güçlenir, engebede zayıflar. Kış taarruzu saldırana -8.
- Taktik karşılıkları: Kanat Kuşatması topçu ateşini, Topçu Ateşi kare düzenini, Kare Düzen süvari kuşatmasını alt eder (+12/+14). Rakibin geçen mevsimki taktiği raporda görünür.
- Yenilen taraf geri çekilir; kazananın süvarisi kaçanı biçer. Kaçacak yeri olmayan ordu teslim olur. Bozguna uğrayan ordu 2 mevsim taarruz edemez.
- Birlikler çarpıştıkça deneyim kazanır.

**Kuşatma**
- Garnizonlu ya da kaleli eyalete giren ordu kuşatma başlatır. Garnizonsuz ve kalesiz eyalet doğrudan işgal edilir.
- Saldıranın taktikleri: Ablukayı Sıkılaştır, Top Dövmesi (topçu payına bağlı), Genel Hücum (o mevsim düşürme şansı, ağır kayıp). Savunanın taktikleri: Surları Tut, Huruç Harekâtı.
- Erzak her mevsim azalır; tükenince garnizon açlıktan erir ve kuşatma hızlanır. Kuşatan ordu kampta hastalık, kışın ek kayıp verir.
- Süre: kalesiz şehir 2, 1. seviye kale 3–4, 2. seviye kale yaklaşık 5 mevsim (güç ve topçuya göre değişir).
- Kurtarma: savunan tarafın ordusu yetişirse kuşatma askıya alınır ve meydan muharebesi başlar. Kuşatan kazanırsa kuşatma sürer, kurtaran kazanırsa kuşatma kırılır.
- Kuşatma altındaki şehirde asker toplanamaz ve garnizon dolmaz.

**Takviye ve geri çekilme**
- Cepheler ekranından boştaki ordularını varış süresiyle o cepheye gönderebilirsin; varınca kendi tarafına katılır. İki taraf da takviye getirebilir.
- "Geri Çekil" (1 emir): meydan muharebesinden düzenli çekilme %5 kayıp verir, kuşatmadan çekilme kayıpsız. Taraf boşalırsa cephe karşı tarafın zaferiyle biter.

**Yapay zekâ**
- Yapay zekâ orduları da aynı kurallarla yürür, kuşatır ve çarpışır: kendi kuşatılan şehrini kurtarmaya koşar, zor durumdaki cepheye takviye gönderir, ezilince çekilir, umutsuz kuşatmayı kaldırır, rakibin geçen taktiğine karşılık verir.
- Yapay zekâ ile yapay zekâ arasındaki savaşlar da artık gerçek muharebe ve kuşatmayla yürüyor. Kara bağlantısı olmayan savaşlarda gemiler aşamasına kadar eski soyut deniz çıkarması kuralı geçerli.
- İşgal altında tutulan eyaletler her mevsim savaş skorunu besler. Barışta işgal edilen eyaletler istenir: skor 25+ bir, 50+ iki, 75+ üç eyalet.

**Simülasyon sonuçları (1790–1900, iki farklı dünya)**
- Meydan muharebeleri 1–8 mevsim, ortalama 3 mevsim. Kuşatmalar çoğunlukla 2–5 mevsim.
- Kurtarma muharebesi 30–40 kez yaşanıyor. Savaşlar ortalama 3–3,5 yıl sürüyor.
- Tur süresi mevsim başına yaklaşık 55 ms.

## v0.10.6 — Bakım giderleri ve parşömen renk paleti

**Bakım giderleri**
- Bina bakımı eklendi: her bina seviyesi için mevsimde inşa bedelinin yaklaşık %0,5'i (seviye başına 0,4–1,2 altın). Okul, üniversite ve hastane eğitim/sağlık bütçesinden ödenmeye devam ediyor.
- Askerî giderler kalem kalem: sahra orduları, garnizonlar, donanma ve askerî binalar (kale, kışla, tersane) bütçe dökümünde ayrı satırlarda.
- Bina listelerinde mevsimlik bakım yazıyor. Birlik düğmelerinin ipucunda birlik bakımı, ordu kartında ordunun toplam bakımı görünüyor.
- Gemi kartındaki bakım rakamı artık gerçekte kesilen tutarı gösteriyor.
- Denge: yapay zekâ borçlanmıyor. Bina bakımı geç dönemde vergi gelirinin yaklaşık %10'u.

**Renk paleti**
- Üst çubuk, sol menü ve ipucu kutuları koyu kahve-bordo; yazılar krem ve altın.
- Paneller, ekranlar ve düğmeler krem parşömen; yazılar koyu kahve, başlıklar kiremit kırmızısı, olumlu değerler koyu yeşil.
- Deniz açık gri-mavi, kıyılar açık ışıltılı.
- Harita katmanlarının ve ülkelerin renkleri değişmedi.

## v0.10.5 — Büyük ordular ve ek garnizon

**Ordu ölçeği**
- Birlikler dönemin tugay ölçeğine taşındı: piyade tugayı 5.000, süvari tugayı 2.500, topçu alayı 1.500 (30–40 top), muhafız tugayı 4.000 kişi.
- Bir sahra ordusu en çok 50.000 kişi olabilir. Sınır birlik sayısıyla değil, kadroyla ölçülür. Daha fazlası için yeni ordu kurulur.
- Yeni ordu 150 altın ve 5.000 asker kaynağıyla tek piyade tugayıyla başlar.
- Mevsimlik takviye birlik kadrosunun yaklaşık %4'ü. "İkmal" bir hamlede her birliğin dörtte birini tamamlar.
- Müttefik ya da tarafsız toprakta takviye yarı hızla gelir; düşman elindeki toprakta hiç gelmez. Önceden yurt dışındaki her ordu takviyesiz kalıyordu.
- Mevcut kayıtlardaki birlikler tek seferlik yeni ölçeğe büyütülür.
- Birlik maliyetleri: piyade 90, süvari 120, topçu 150, muhafız 190 altın. Asker başına bakım hafifletildi (700 askere 1 altın).

**Muharebe**
- Tur başına kayıp tavanı ordu büyüklüğüyle ölçekleniyor. Eşit iki büyük ordu bir muharebede yaklaşık %30–37 kayıp veriyor ve muharebe altı turun tamamını sürüyor.
- Hata düzeltmesi: savunan ordu seçilirken boş bir ordu ya da savaşta olmayan bir üçüncü ülkenin ordusu seçilebiliyordu. Artık savaşan tarafın en büyük ordusu seçiliyor.

**Yapay zekâ**
- Mevcut ordusu 50 bine dayanınca başkentte yeni ordu kuruyor (önceden tek orduda takılı kalıyordu).
- Eriyen ordularını hazine el verdikçe ikmalle tamamlıyor.
- Savaşta cepheye komşu eyaletlere ek garnizon koyuyor, barışta başkent dışında ek garnizonu terhis ediyor.

**Ek garnizon**
- Kendi eyaletlerine barış hedefinin üstünde ek garnizon yerleştirebilirsin (eyalet panelinde −/+/En düğmeleri, 1.000'lik adımlar, emir harcamaz).
- Sınır: taban 1.000 + kışla seviyesi başına 3.000 + kale seviyesi başına 2.000 + askerî teknolojiler. Başkentte sınır %50 daha yüksek.
- Teknolojiler: Seferberlik ve Ordu İaşesi +1.000, Askerî Koloniler +1.500, Genelkurmay ve Demiryolu İkmali +1.500, Yedek Asker Sistemi +2.000.
- Kışla artık 3 seviyeye kadar geliştirilebiliyor.
- Oyun başında ek garnizon boş. Askerler asker kaynağından mevsim mevsim gelir; azaltırsan fazlası hemen havuza döner. Barışla el değiştiren eyaletin ek garnizonu sıfırlanır.

## v0.10.4 — Asker kaynağı ve eyalet garnizonları

**Asker kaynağı (gerçek kişi sayıları)**
- Her ülkenin bir asker havuzu var. Üst sınır nüfusun yaklaşık %1,5'i; askerlik yasası, anayasa, teknoloji ve kışlalarla %5'e kadar çıkar (1790: Fransa ~417 bin, Prusya ~96 bin, İngiltere ~241 bin).
- Havuz her mevsim üst sınırın yirmide biri kadar yenilenir; kışlalar yenilenmeyi hızlandırır.
- Alay kurmak alayın tam kadrosu kadar asker çeker (piyade 3.000, süvari 1.600, topçu 1.000, muhafız 2.400). Yeni ordu 3.000 kişi ister.
- Savaş kayıpları ve ikmal takviyesi havuzdan karşılanır; havuz tükenirse alaylar eksik kalır.
- Yapay zekâ barışta havuzun %40'ını yedekte tutar; terhis edilen askerin bir kısmı havuza döner.

**Eyalet garnizonları**
- Her eyaletin sahra ordularından ayrı bir garnizonu var. Hedef büyüklük nüfusa, altyapıya, başkentliğe, kaleye, kışlaya ve limana bağlı: kırsal eyaletlerde 1–3 bin, büyük şehirlerde 5–10 bin, kaleli başkentlerde 10–20 bin.
- Garnizon, ordusu olmayan eyaleti kendisi savunur; ordu varsa ona katılır. Kale topçusu da savaşa girer. İkisi de yoksa birkaç yüz kişilik yerel milis çıkar.
- Garnizon yenilirse dağılır; savunma kazanırsa sağ kalanlarla devam eder. Her mevsim hedefin %12'si kadar havuzdan dolar.
- İşgal edilen, savaşta olunan bir ülkenin ordusunun bulunduğu ya da barışla el değiştiren eyalette garnizon sıfırlanır.
- Garnizon bakımı sahra ordusundan çok daha ucuzdur (yaklaşık 2.500 kişi başına 1 altın, askeri bütçeyle ölçeklenir).

**Kurallar**
- İşgal ya da kuşatma altındaki eyalette ordu kurulamaz ve alay toplanamaz.

**Arayüz**
- Üst çubuğa "Asker K." göstergesi eklendi (havuz / üst sınır ve garnizon toplamı).
- Ordu ekranına asker kaynağı çubuğu, mevsimlik yenilenme, garnizon ve sahra ordusu toplamları eklendi. Alay düğmeleri artık altın ve asker maliyetini birlikte gösteriyor.
- Eyalet panelinde ve harita bilgi kutusunda garnizon gösteriliyor. Yabancı eyaletlerde istihbarata göre görünür: tam bilgide kesin sayı, tahminde yuvarlanmış sayı, daha azında yalnızca küçük, orta ya da büyük.

## v0.10.3 — Binalar, teknoloji ağacı ve kültürel fikirler

**Kültür alanları**
- Her ülke bir kültür alanına bağlandı: Katolik Avrupa, Protestan Dünya, Ortodoks Dünya, İslam Dünyası, Hint, Konfüçyüsçü Doğu Asya, Japonya, Güneydoğu Asya, Afrika, Yerli Amerika.
- Bina adları kültüre göre değişir: okul → Mektep ve Rüştiye / Terakoya / Sishu / Pathşala; üniversite → Darülfünun / Hanlin Akademisi; hastane → Darüşşifa; tophane → Tophane-i Âmire; mühendishane → Mühendishane-i Berr-i Hümayun / Bansho Shirabesho / Tongwen Guan…
- İbadethane eyaletin çoğunluk dinine göre adlanır: Katedral, Protestan Kilisesi, Ortodoks Kilisesi, Cami ve Külliye, Cami ve İmamzade, Mandir, Gurdwara, Wat, Şinto Mabedi, Konfüçyüs Tapınağı, Tewahedo Kilisesi.

**17 yeni bina** (dönem ve teknolojiye bağlı)
- Üretim: Tophane/Arsenal (silah), Pamuk Plantasyonu, Bağ/Çay/Baharat Bahçesi, Kimya Tesisi (ülke çapında gübre).
- Altyapı: Tahıl Ambarı (kıtlık tamponu), Kanal (nehirli eyaletler), Gümrük, Banka (vergi ve faiz), Telgraf İstasyonu (özerkliği kırar).
- Toplum: İbadethane, Opera/Tiyatro/Kabuki sahnesi (istikrar ve kültür), Müze ve Kütüphane, Jandarma/Zaptiye karakolu (radikalliği bastırır, casusları izler), İşçi Konutları, Mühendislik Okulu.
- Askerî: Kışla (alay maliyeti ve ordu bakımı düşer), Tersane (gemi maliyeti düşer, donanma güçlenir).
- Eyalet başına en yüksek seviye ve nehir/liman/kaynak şartları eklendi; kurulamayacak binalar eyalet panelinde gösterilmez.
- Yapay zekâ yeni binaları ihtiyacına göre kurar.

**Teknoloji ağacı (36 → 126)**
- HoI4 tarzı ağaç: sütunlar tarihsel yılı (1790–1890), satırlar dalları gösterir; önkoşul çizgileri, durum renkleri, ayrıntılı açıklama kutusu.
- Toplum ve Devlet dalı 9'dan 43 teknolojiye çıktı: Devlet ve İdare, Maliye ve Ticaret, Eğitim ve Bilim, Basın ve Fikirler, Toplumsal Refah.
- Yeni toplumsal etkiler: istikrar, huzursuzluk, vergi verimi, ordu sadakati, kültür, okuryazarlık, nüfus artışı, ek emir, asker kaynağı.
- Kültüre özgü teknolojiler: Nizam-ı Cedid Talimi, Avrupa Usulü Sipahi Talimi, Askerî Koloniler, Rangaku Tıbbı, Teras Sulama, Kendini Güçlendirme Arsenalleri.
- Bir teknolojiyi tarihsel yılından önce araştırmak yıl başına %4 pahalı.
- Ülkeler 1790'da tarihe uygun teknolojilerle başlar (ör. Britanya: Watt Buhar Makinesi, Mule, Bakır Kaplama).
- Denge: güçlü ülkeler 1900'e kadar ağacın yaklaşık %60-65'ini, zayıflar %35-40'ını açar; dal seçimi önemlidir.
- Yapay zekâ kişiliğine göre dal seçer (saldırgan → askerî, tüccar → sanayi, reformcu → toplum).

**Kültürel fikirler (12 → 59)**
- İki yeni dal: Din ve Gelenek, İktisadi Düşünce. Fikirler 4 kademeli bir ağaçta.
- Kültüre özgü fikirler: Tanzimat ve Islahat, Kanun-i Esasi, Medrese Islahatı, İltizamın Kaldırılması, Kendini Güçlendirme Hareketi, Kaozheng, Beş Madde Yemini, Rangaku, Bunmei Kaika, Fukoku Kyōhei, Büyük Reformlar Çağı, Slavofil Düşünce, Hint Rönesansı, Sangha Reformu, Kabileler Birliği…
- Ortak fikirler kültüre göre adlanır (ör. "Dinî Uyanış": Metodizm / Nakşibendi-Halidî Canlanması / Kokugaku / Bhakti Canlanması).
- Bazı fikirler tarihsel yılından önce benimsenemez; her benimsenen fikir bir sonrakini %5 pahalılaştırır.

**Düzeltmeler**
- Askerlik yasasının asker kaynağı çarpanı hiçbir yerde kullanılmıyordu; artık alay takviyesini etkiler.
- Oyuncunun araştırma seçimi önkoşul ve kültür alanına göre denetlenir.

## v0.10.2 — Politika mekanikleri ve tarihî karakterler

**Harita katmanları**
- Ekonomi, Pazar, Huzursuzluk, Kültür ve Askerî katmanları Victoria 2 tarzı canlı renklerle yeniden boyandı.
- Ekonomi, Pazar ve Huzursuzluk katmanları yabancı eyaletlerde istihbarat ister; yetersizse "Bilinmiyor" (gri) görünür.
- Çoğunluk kültürü herkesçe bilinir: Kültür katmanı ve eyalet panelindeki çoğunluk kültürü istihbarattan bağımsız.

**Başbakan ve kabine**
- Başbakan (Sadrazam) yönetim biçimine göre belirlenir:
  - Mutlak monarşi / imparatorluk: hükümdar atar; yalnızca sadakati %40+ olan devlet adamları aday olabilir (general, amiral ve hanedan üyeleri olamaz). 2 Emir.
  - Meşruti monarşi: başbakan, hükümet koalisyonundaki en güçlü grubun devlet adamlarından seçilir.
  - Cumhuriyet: başbakanı seçim belirler, elle değiştirilemez.
- Görevden alınan başbakanın grubu küser (-10 memnuniyet), meşruiyet -3.
- Kilitler: bakanlık koltuğu atamadan sonra 1 yıl, başbakanlık 2 yıl değiştirilemez. Ölüm ya da sürgünle boşalan koltuk hemen doldurulabilir.
- 1790 kabinesi ilk yıl görevde kalır.
- Meclisli rejimlerde ölen başbakanın yerini meclis doldurur; mutlak yönetimde oyuncuya uyarı gelir.

**Koalisyon ve seçimler**
- Gruplar hükümete alınıp çıkarıldıktan sonra koalisyon 1 yıl kilitlenir.
- Meclisli rejimlerde çoğunluğu (%50) bozan çekilmeye izin verilmez.
- Meşruti monarşilere 5 yılda bir meclis seçimi geldi. Kaybeden hükümet düşer, yeni koalisyon ve başbakan meclisten çıkar; oyun bitmez.

**Tarihî 1790 kabineleri**
- Fransa: Necker, Lambert, Montmorin, Saint-Priest. Britanya: Pitt, Dundas, Leeds, Grenville. Habsburg: Kaunitz, Cobenzl, Zinzendorf, Kolowrat. Rusya: Potemkin, Bezborodko, Vyazemski. Prusya: Bischoffwerder, Hertzberg, Wöllner. İspanya: Floridablanca, Lerena, Campomanes. ABD: Adams, Hamilton, Jefferson, Knox. Osmanlı: Cezayirli Gazi Hasan Paşa. Qing: Heşın. Japonya: Matsudaira Sadanobu.
- Napolyon artık 1790'da başbakan değil (20 yaşında topçu subayı).

**Tarihî karakterler**
- 10 ülke için yaklaşık 200 tarihî kişi (hanedan üyeleri dahil): kendi döneminde siyaset sahnesine çıkar, gerçek ölüm yılı civarında ölür. Suikast, idam ya da savaşta ölenlerin ölümü zorlanmaz.
- Hanedan üyeleri veraset sırasına girer (ör. IV. William, Victoria, I. Aleksandr, Abdülmecid, Franz Joseph, I. Wilhelm).
- Her grubun en az bir devlet adamı olur; ölenlerin yerine ülkenin diline uygun isimlerle yeni adaylar gelir (39 ülke için isim havuzu).
- Gruplar 2-3'ten 4-6'ya çıktı; zamanla yeni akımlar doğar (Bonapartistler 1797, Cádiz Liberalleri 1810, Yeni Osmanlılar 1865…).

**Düzeltmeler**
- Yeni doğan hanedan çocukları artık 16 değil 0 yaşında doğar.
- 16 yaşından küçükler evlendirilemez, sürgün edilemez, tasfiye edilemez.
- William Pitt Tory (muhafazakâr) grubuna alındı.
- Ölen sıradan karakterler kayıttan temizlenir (kayıt dosyası şişmez).

## v0.10.1 — Harita ve bilgi görünürlüğü

**Oyunun adı**
- Oyunun adı her yerde "Crown of the Century" oldu (sayfa başlığı, rehber, paket adı, kronik).
- Kayıt anahtarı değişti: eski "Yüz Yılın Tahtı" kayıtları yüklenmez, yeni kampanya başlar.

**Harita görünümü**
- Victoria 2 tarzı palet: düz, doygun ülke renkleri, turkuaz deniz, ince eyalet sınırları, koyu ülke sınırları.
- Kara ve denize yumuşak kâğıt dokusu eklendi.
- Ülke adları güncel sahipliğe göre, başkentle bağlantılı ana toprağın ortasına yazılıyor; adlar birbirinin üstüne binmiyor.
- Küçük ülkelerin adı kendi toprağına sığacak boyutta; okunamayacak kadar küçükse yakınlaşınca beliriyor.
- Yakınlaşınca eyalet adları görünüyor.

**İstihbarat ve bilgi görünürlüğü**
- Yabancı eyaletlerdeki bilgi istihbarat seviyesine bağlı: Yetersiz (%0–19), Sınırlı (%20–44), Orta (%45–74), Tam (%75+).
- İstihbarat = casusluk ağı + diplomatik taban (ittifak +45, ticaret anlaşması +20, ortak sınır +20, iyi ilişki +10, büyük güç +15).
- Haritadaki yabancı ordu sayıları da istihbarata bağlı (?, ~5 bin aralığı ya da tam sayı).
- Harita üzerindeki bilgi kutusu yabancı eyaletlerde artık gizli bilgi göstermiyor.

**Açıklama kutuları**
- Uygulama genelinde açıklama sistemi: fareyle üzerine gelince, telefonda basılı tutunca açılır.
- Mevcut bütün `title` açıklamaları otomatik olarak bu kutulara dönüşür.
- Üst çubuk (hazine dökümü, borç, istikrar, mallar…), sol menü, harita sekmeleri ve eyalet göstergeleri için ayrıntılı açıklamalar.

**Tarihî düzeltmeler (1790)**
- Yeni ülke: Saksonya Elektörlüğü (Dresden, III. Friedrich August). Saksonya artık Bavyera'nın değil.
- Yeni eyalet: Filipinler (Luzon, Manila) — İspanya.
- Louisiana İspanyol; Ova Kabileleri Konfederasyonu'nun başkenti Büyük Ovalar.
- Ülke adları: Habsburg Monarşisi, İspanya Krallığı, Pfalz-Bavyera Elektörlüğü, Napoli Krallığı, Diriye Emirliği, Sih Misl Konfederasyonu, Tây Sơn Đại Việt, Hausa Krallıkları, Kongo Krallığı.
- Hükümdarlar: Ağa Muhammed Han (Han), Hezekiyas (Etiyopya), Muhammad Alwali (Kano).
- Eyalet adları: Lemberg, Minden & Ravensberg, Kleve & Mark, Gürcistan (Kartli-Kaheti), Quebec Eyaleti, Büyük Göller (Kingston), Tohoku & Ezo (Matsumae), Annam (Phú Xuân), Amarapura, Zambezi & Mutapa.
- Veliahtlar eklendi: Galler Prensi George, Arşidük Franz, Veliaht Friedrich Wilhelm, Pavel Petroviç, Prens Yongyan, Şehzade Mustafa, Fernando (Asturias Prensi), Dauphin Louis-Charles.
- Marie Antoinette artık veliaht değil, XVI. Louis'nin eşi.
- İspanya'ya IV. Carlos ve Kont Floridablanca eklendi.

**Hata düzeltmeleri**
- Var olmayan eyaletlere bakan başarımlar düzeltildi (california, norway, ukraine, cairo, baghdad, damascus, philippines).
