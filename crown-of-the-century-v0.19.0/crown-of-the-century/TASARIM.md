# Crown of the Century — Tasarım Kararları (kalan işler)

Bu dosya, konuşulup karar verilen ama henüz kodlanmamış işleri tutar. Kodlanan her madde CHANGELOG'a geçer ve burada "yapıldı" diye işaretlenir.
Sayılar başlangıç değeridir; denge simülasyonunda ayarlanır.

Sıra (21 Aralık kararı): Gemiler (v0.15, yapıldı) → İttifaklar (v0.16, yapıldı) → Bilgi akışı (v0.17, yapıldı) → Hızlı işler: açılış ekranları, temizlik, veraset krizi (v0.18, yapıldı) → Küçük mekanikler: kültür kabulü, küçük devletlerin korunması (garanti, seferberlik), kara teçhizat kuşakları (v0.19, yapıldı) → Dünya verisi I: nüfus, gelir, ordu, donanma, okuryazarlık, gelişmişlik düzeyleri (v0.20, yapıldı) → Dünya verisi II: sanayi, üretim, başlangıç teknolojileri, nüfus artış hızları (v0.21, yapıldı) → Tarihsel olaylar, ulusal özellikler ve reform yolları (v0.22, yapıldı) → Danışmanlar meclisi (v0.22.5, yapıldı) → Hedefler (v0.22.6, yapıldı) → **Yeni devletler ve birleşmeler (v0.23)** → **Yapay zekâ gözden geçirmesi** → **Denge simülasyonu (tempo ve v0.17 ayarları dahil)** → **İlk oyun rehberi** → **Toprak paylaşımı** → **APK**
İlke: yapay zekâ, bütün kurallar ve veriler oturduktan sonra tek seferde ele alınır.

---

## 1. Gemiler ve donanma — YAPILDI (v0.15.0)

Not: yapay zekâ henüz deniz yoluyla çıkarma yapmıyor; yapay zekâ gözden geçirmesine eklendi. Muharebe süreleri ve ticaret geliri denge aşamasında ayarlanacak.

### 1.1 Deniz bölgeleri
- Haritaya 12–14 deniz bölgesi eklenir; çoğu Avrupa'da (Manş, Kuzey Denizi, Baltık, Biskay, Batı Akdeniz, Doğu Akdeniz, Ege, Karadeniz, Doğu Atlantik), birkaçı okyanus (Batı Atlantik, Hint Okyanusu, Pasifik vb.).
- Her bölgenin komşu bölgeleri ve kıyısındaki liman eyaletleri tanımlıdır.
- Bir ülkenin birden çok filosu olabilir; her filo bir bölgededir ve bölgeden bölgeye yürür (yelkenli: mevsimde 1 bölge, buharlı: 2).

### 1.2 Savaş gemileri — tek tür, kuşaklar halinde
| Kuşak | Açan teknoloji | Güç | Fiyat | Bakım |
|---|---|---|---|---|
| Yelkenli hattı harp gemisi | baştan | 10 | 95A | 4 |
| Buharlı pervaneli savaş gemisi | Vidalı Pervane (screw_propeller, ~1840) | 18 | 130A | 5 |
| Zırhlı | Buharlı Zırhlı Donanma (steam_ironclad, ~1859) | 30 | 185A | 9 |
| Çelik taretli zırhlı | Çelik Zırhlı ve Taret Doktrini (dreadnought_steel, ~1895) | 48 | 260A | 12 |

- Donanma teknolojilerinin yüzde bonusları sürer (bakır kaplama, Paixhans topu vb.).
- **Eski gemiler tersanede yenilenir:** yeni kuşak fiyatının yarısı, 2 mevsim; bu sürede gemi filoda sayılmaz.
- Gemi yapımı liman eyaletinde, tersane seviyesine göre 1–3 mevsim sürer.

### 1.3 Nakliye gemileri
- Her nakliye 500 asker taşır; buharlı kuşakta 750.
- Savaş gücü yoktur; konvoy saldırısında savunmasızdır.
- Çıkarma için yeterli nakliye gerekir (50.000 kişilik ordu = 100 nakliye). Ucuz olmalı (başlangıç: 30A, bakım 1).

### 1.4 Ticaret gemileri — ayrı tür, haritada görünmez
- Tersanede yapılır, dış ticaret gelirine katkı yapar.
- Buharlı gemiler ve Süveyş Kanalı (1869) verimi artırır.
- Düşman ablukası ve deniz akınları geliri keser.
- Savaşta nakliyeye **çevrilmez** (karar).

### 1.5 Deniz muharebesi
- Savaştaki iki tarafın filoları aynı bölgede buluşunca deniz cephesi açılır; kara cepheleri gibi mevsimlerce sürer.
- Mevsim başına bir taktik (1 emir): ör. hat düzeni, yakın dövüş, çatışmadan kaçınma.
- Kara cepheleri gibi oyunu durdurmaz: aynı anda başka işler (politika, inşa, diplomasi) emir puanı çerçevesinde sürer.
- Muharebe süresi denge aşamasında ayarlanacak (kullanıcı uzunluğundan emin değil).
- Hasarlı gemiler dost limana bitişik bölgede onarılır.
- Bölgede yalnızca bir tarafın filosu varsa o taraf bölgeye **hâkimdir**.

### 1.6 Çıkarma
- Ordu liman eyaletinde bindirilir, filo bitişik bölgeden yola çıkar, hedef kıyı eyaletine çıkar; çıkınca kara cephesi (mevcut sistem) açılır.
- Yol üstündeki bölgede düşman filosu varsa konvoy yakalanabilir; batan nakliyeyle birlikte asker de kaybedilir.

### 1.7 Abluka
- Düşmanın liman eyaletlerine bitişik bölgede, karşı filo yokken duran filo abluka uygular.
- Abluka o limanların ticaretini keser; kıyı eyaletindeki kuşatmalarda şehrin erzağı daha hızlı biter.

### 1.8 Yapay zekâ
- Aynı kurallar: filolarını bölgelere dağıtır, abluka yapar, çıkarma için nakliye toplar.

---

## 2. İttifaklar — YAPILDI (v0.16.0)

Not: yapay zekâ müttefiklerinin kendi başına ayrı barış yapması yapay zekâ gözden geçirmesine bırakıldı.

1. **Savaş katkısı puanı:** her katılımcının kazandığı muharebeler (kara ve deniz), düşürdüğü kaleler, işgal ettiği eyaletler ve kaybettirdiği asker ayrı sayılır. Katkı payı = katılımcının puanı / tarafın toplam puanı.
2. **Ganimet — karma sistem (kullanıcı kararı: "işgal eden alır" ile "katkıya göre" birlikte):**
   - Barış masasında kazanan tarafın savaş skoru bir bütçedir; her katılımcıya katkı payı kadar bölünür.
   - Her katılımcı kendi işgal ettiği eyaleti kendi payından daha ucuza ister (işgal indirimi).
   - Kimsenin işgal etmediği ya da başkasının işgal ettiği eyalet de istenebilir ama tam bedelle ve yalnız katkı payı yetiyorsa.
   - Savaş gerekçesi sınırı her ülke için ayrı sayılır (lideri gerekçe bağlar; müttefik için "müttefik payı" sınırı, ör. 1–2 eyalet).
   - Lider barışı imzalar; oyuncu lider değilse kendi payındaki talepleri seçer, lider yapay zekâ bunları masaya koyar.
   - Polonya'nın bölünmesi gibi paylaşımlar buradan çıkar.
3. **Çağrıyı reddetmek:** mümkün; bedeli **ittifakın bozulması ve prestij kaybı** (oyuncu için de aynı). Yapay zekâ ilişki, uzaklık, kendi savaşları ve güç durumuna göre karar verir.
4. **Ayrı barış:** lider olmayan taraf savaştan erken çıkabilir; **bedeli müttefiklerle ilişkinin ciddi zarar görmesi** (ittifak bozulabilir).
5. **İttifak sayısı prestije göre sınırlı:** küçük devlet 1–2, büyük güç 3–4 müttefik. Zincirleme dünya savaşlarını önler.
6. **Ortak harekât:** müttefik orduları aynı cephede birlikte savaşır (cephe motoru zaten birden çok orduyu destekliyor); müttefik filoları aynı bölgede birlikte çarpışır ve abluka yapar (deniz motoru destekliyor).

## 3. Yapay zekâ gözden geçirmesi — SIRADA (ittifaklardan sonra)

**İlke (kullanıcı):** Yapay zekânın önceliği önce kendini geliştirmek, sonra kendini korumak; saldırıya ancak gerekli ve kazanabilecekse geçer. Örnek kaçınılacak davranışlar: 2 bin askerle 40 binlik orduya saldırmak; rakibin filosu Manş'tayken tam oraya çıkarma yapmak (zayıf noktayı seçmeli).

Önerilen katmanlar:
1. Durum değerlendirmesi (her mevsim): sınırdaki düşman orduları, kıyıya yakın düşman filoları, koalisyonlar, ekonomi ve istikrar.
2. Duruş: Geliştir (varsayılan) / Savun (tehdit yüksek) / Saldır (koşullar uygunsa).
3. Savaş kararı: yalnız hedefle değil, hedefin müttefikleri ve kendi müttefikleriyle birlikte güç karşılaştırması; ülkeyi savunacak yedek ayrıldıktan sonra yeterli üstünlük; hazine, istikrar ve yorgunluk koşulları; aynı anda ikinci savaş yok.
4. Savunma payı: tehdit yönünde yedek ordu, başkent ve sınırda garnizon, düşmanın nakliyesi yakındaysa ana kıyıda filo.
5. Saldırı: yalnız yeterli üstünlükle; savunması zayıf hedefi seçer (çıkarmada düşman filosunun olmadığı kıyı).
6. Barış: kaybederken ya da yorgunken barış arar.
**Ortak devlet planı (kullanıcı isteği: aynı öncelik mantığı her alanda):** Her mevsim bir kez hesaplanan plan (duruş + ihtiyaçlar) bütün yapay zekâ modüllerine yön verir:
- Bütçe: geliştirme / savunma / saldırı payı (bugün sabit nakit yedeği var).
- Araştırma: duruşa göre ağırlık (gelişmede ekonomi ve toplum, tehditte askerî, kıyı tehdidinde donanma).
- İnşaat: rastgele eyalet yerine ihtiyaca göre (darboğaz mal, sınırda kale ve kışla, limanda tersane).
- Kara ve deniz kuvvetleri: kaç ordu ve gemi, nerede yedek, ne zaman yenileme.
- Ticaret: açığı olan malı ithal, fazlayı ihraç; savaşta düşmana ambargo.
- Diplomasi: tehdide karşı ittifak arayışı, güçlü komşuya karşı temkin.

7. Ölçüm: simülasyonda "zayıfken saldırı", "korumasız başkent", "iflas", "intihar çıkarması" sayılır; hedef değerler konur.
- Yapay zekâya deniz yoluyla çıkarma ve ana kıyıyı korumak için filo bırakma eklenecek.
- Bütün mekaniklerin (cepheler, kuşatma ve kazalar, bütünleşme, uydular, gemiler, ittifaklar) yapay zekâ tarafından nasıl kullanıldığı denetlenecek.


### Kullanıcı vurgusu (22 Aralık)
Gözden geçirmede özellikle ele alınacak üç alan:
- Diplomasi, koalisyon, ittifak ve ticaret kararları: şu an "her mevsim %5 ihtimalle rastgele aday" mantığında.
- Savaş kararı: yalnız iki ordunun toplamına bakıyor; hedef rastgele seçiliyor.
- Ordu hareketleri: devlet planına bağlanmalı (tehdit edilen sınır, kıyı savunması, üstünlük varken çıkarma).
Önerilen yaklaşım: yılda bir "devlet planı" (Gelişme / Savunma / Fırsat / Toparlanma tutumu) → bütçe payları → puanlamalı savaş kararı (müttefik, garantör, filo, uzaklık, yorgunluk, koalisyon riski) → konuşlanma → diplomaside hafıza. Tutum diplomasi kartında görünür olacak. Her değişiklik 100 yıllık simülasyonda ölçütlerle sınanacak.
Eşitsizlik: yapay zekâ binaları anında bitiyor (oyuncu inşaat süresi bekliyor) → v0.20 veri sürümünde düzeltilecek.

## 8. Dünya verisi (v0.20–0.21) — 22 Aralık kararları
Karşılaştırma belgesi: Claude Docs "Crown of the Century – 1790 verisi: oyun ve tarih karşılaştırması".
Kullanıcı onayı (hepsi, ordu ölçeği dahil): gelişmişlik düzeyleri, Hindistan gerçek nüfusla, Qing 300 bin garnizon ağırlıklı ordu, Fransa'nın mali krizi sürer, ABD zayıf başlar, belirsiz satırlarda aralığın ortası. v0.20'de uygulandı. Kullanıcı: düzey atlama işi v0.22'de mutlaka yapılacak (önemli).
Gelişmişlik düzeyleri: 1 Batı · 2 Gelişen · 3 Geleneksel · 4 Kabile/dağınık (vergi %100/75/40/20, araştırma maliyeti normal/+25/+60/+100, ordu niteliği 0/-5/-15/-20; denge aşamasında ayarlanır).
Düzey atlama (öneri): eşikler (okuryazarlık, bürokrasi, belirli teknolojiler, istikrar) sağlanınca reform kararı açılır; reform birkaç mevsim sürer, bedeli altın + istikrar + gelenekçi tepkisi (isyan riski). 3→2 ve 2→1 ayrı eşikler. Tarihsel yollar (Nizam-ı Cedid/Tanzimat, Mehmed Ali Mısır'ı, Meiji, Siyam reformları, Rusya 1861) v0.22 zincirleme kararlarıyla bağlanır. Yapay zekâ da kullanır.

## 9. Tarihsel olaylar ve ulusal yollar (v0.22) — 22 Aralık kararları
- Haritayı değiştiren tarih (yeni devletler: Yunanistan, Belçika, Latin Amerika; birleşmeler: İtalya, Almanya) ayrı sürüm: v0.23.
- Tarihe bağlılık esnek: olay tarihi yaklaştıkça olasılığı artar, koşullar uymazsa kayar ya da hiç olmaz (son yıl penceresi).
- Kapsam: 14 devlete tam ulusal yol (Fransa, Britanya, Prusya, Avusturya, Rusya, Osmanlı, İspanya, Portekiz, Hollanda, İsveç, Lehistan, ABD, Qing, Japonya); diğerlerine genel modernleşme yolu.
- Ulusal özellikler: büyük devlete 2, diğerlerine 1 kalıcı özellik; olaylarla eklenip kalkabilir (ör. Japonya'nın Sakoku'su Kaikoku ile kalkar).
- Düzey atlama reformları: eşikler (okuryazarlık, bürokrasi, teknoloji sayısı, istikrar; 2→1 için sanayi) geçince olay açılır; reform birkaç mevsim sürer, istikrar erir; istikrar çökerse reform başarısız olur.
- Yapay zekâ da ulusal yol olaylarını alır ve kişiliğine (reform eğilimi) göre seçer.
- YAPILDI v0.22.0. Eşikler: 4→3 okuryazarlık %6, bürokrasi %40, 8 teknoloji, istikrar %40 · 3→2 %18, %50, 18 teknoloji, istikrar %45, sanayi 5 · 2→1 %30, %60, 38 teknoloji, istikrar %50, sanayi 15. Reform 8/12/16 mevsim sürer, mevsimde -0,4 istikrar; istikrar %15 altına düşerse çöker, kart 6 yıl sonra yeniden gelir. Ertelenen düzey kartı 5 yıl sonra yeniden gelir. Okuryazarlık artışı düzeye bağlandı (1/0,45/0,25/0,15) ve doygunluk eklendi.
- v0.22 test gözlemi (yapay zekâ, 1790–1900): 2→1 geçişleri İspanya ~1874–1897, Osmanlı ~1881–1887, Rusya ~1893 (bazı oyunlarda hiç), Japonya 3→2 ~1858–1876. Tüm 3. düzey devletler 1900'e kadar 2'ye çıkabiliyor; bunun nedeni yapay zekânın istikrarının hep 100 olması ve okuryazarlığın hâlâ hızlı artması (Osmanlı 1900'de %64, tarihte ~%10–15). Denge aşamasında bakılacak. Britanya'nın okuryazarlığı (1900'de %61) Fransa ve Prusya'nın (%97) gerisinde, çünkü yapay zekâ eğitim bütçesini düşük tutuyor; bu yapay zekâ gözden geçirmesinde ele alınacak.

## 10. Oyuncuya yön verme (22 Aralık kararı)
Kullanıcı: "oyunda bir boşluk hissi var, oynanışla ilgili hiçbir şey bilmiyorum." Karar: iki parça v0.23'ten önce, ilk oyun turu en sona.
- Danışmanlar meclisi (v0.22.5, YAPILDI): 5 danışman (Maliye, Ordu, Dışişleri, İçişleri, Gelişme), ~35 kural; her mevsim durumu okur, önem sırasıyla Acil / Dikkat / Öneri / Fırsat verir; "Git" düğmesi ilgili ekranı açar, "Anladım" 4 mevsim susturur. Mevsim raporunun başında en önemli 3 öneri; üst çubukta Danışman düğmesi ve rozet; yeni oyunun ilk mevsiminde kendiliğinden açılır. Yalnızca okur, oyunu değiştirmez.
- Hedefler (v0.22.6, YAPILDI): aynı anda 3 hedef, 15 şablon (bütçe dengesi, borç, hazine yedeği, sanayi, okuryazarlık, araştırma, kültürel fikir, istikrar, huzursuz eyalet, bütünleşme, ittifak, yakın büyük güçle ilişki, prestij, teçhizat kuşağı, düzey atlama koşulları). Seçim rastgele değil: ülkenin durumuna göre en uygun olanlar, alan çeşitliliği gözetilir. Süre 4–10 yıl; tamamlanınca prestij/istikrar/meşruiyet/altın ödülü, süresi dolarsa ceza yok, yenisi gelir. Danışman panelinin başında ilerleme çubuklarıyla; tamamlanma mevsim raporunda. Sonra eklenebilir: ülkeye özgü tarihsel emeller (toprak hedefleri), hangi binayı nereye kurmalı önerisi.
- İlk oyun turu (EN SONA, plandaki "İlk oyun rehberi"): 6–8 adımlık, düğmeleri vurgulayan, atlanabilir tanıtım.

## 4. Denge simülasyonu — EN SONA
- v0.21 gözlemi: yapay zekâ yatırımı tarihle uyuşmuyor (İspanya ve Osmanlı çok, Prusya az sanayileşiyor); Prusya'nın bütçe açığı yatırımı engelliyor. Yapay zekâ gözden geçirmesinde devlet planı + bütçe paylarıyla ele alınacak.
- v0.20 gözlemi: büyük güçlerin hazineleri yüzyılda 50–140 bine çıkıyor (yapay zekâ harcayacak yer bulamıyor; v0.19'da da Britanya ve Qing'de vardı). Nüfus artışı ülkeye göre ayarlanmalı (v0.21): 1900 hedefleri Britanya anayurdu ~41, Fransa ~41, Almanya ~56, Rusya ~130, ABD ~76, Japonya ~44, Qing ~400 milyon.
- v0.19 sonrası gözlem: garantiler yüzünden el değiştiren eyalet sayısı 1900'e kadar yaklaşık yarıya indi (11 → 5); yapay zekâ 1865'te hâlâ 1. teçhizat kuşağında (araştırma hızı denge aşamasında). Yapay zekâ gözden geçirmesinde garanti, seferberlik ve donatım kararları da denetlenecek.
- Ekonomi, savaş süreleri, büyüme hızı, büyük güçlerin 1900'deki durumu.
- Bilinen konu: yapay zekâ ülkelerinin istikrarı hep 100'e yapışıyor.
- v0.22.6 değişmez denetiminde bir kez görüldü (tekrarlanamadı): 1812'de Varşova, Rusya ile Lehistan arasında savaş yokken Rus işgalinde kaldı. Barış/ayrı barış sonrası işgal temizliği yapay zekâ gözden geçirmesinde incelenecek.

## 5. Bekleyen küçük işler
- Hanedan bitince oyunun bitmesi yumuşatılacak. — YAPILDI v0.18 (veraset krizi)
- Kültür kabul etme mekaniği. — YAPILDI v0.19 (kurallar, sınır, yapay zekâ)
- Kara birliklerine de teçhizat kuşakları. — YAPILDI v0.19
- Kayıt→yükleme testinde ordu sadakati farkı. — YAPILDI v0.18
- Eski tek seferlik muharebe ekranının (TacticalBattleLayer) temizlenmesi. — YAPILDI v0.18
- Kullanıcı cihazında kontrol: Avrupa kıyıları (1:50m), harita açılış süresi, telefonda kaydırma.

---

## 7. Oyun testi bulguları (v0.16.0, kullanıcı)
v0.17.0'da yapılanlar: 4 (diplomasi geçişi), 5 (istihbarat), 6 (asker yetiştirme süresi), 7 (rapor ve rozetler), 8 (savaş özeti), 10 (kısmen: rapor ve yeni ekranlarda açıklamalar; genel açıklama taraması sürecek). Kalanlar: 1 (toprak, en sonda), 2–3 (dünya verisi, v0.18–0.19), 9 (tempo, denge aşamasında).

1. Ülke toprakları hâlâ düzgün paylaştırılmamış; göze çok batıyor. → EN SONA bırakıldı: kullanıcı sorunu nasıl anlatacağını düşünecek.
2. Ülke nüfusları ve ekonomileri gerçekçi değil.
3. Teknolojik ve toplumsal gelişmişlik düzeyleri gözden geçirilmeli; sanayiler, üretim hacimleri ve üretilen mallar da.
4. Yabancı eyalete basınca diplomasi ekranına geçiş düğmesi olmalı.
5. İstihbarat çok kolay: hem zamanla artışı hem yüzde olarak.
6. Asker basmak anında oluyor; zamanla olmalı.
7. Tur sonu ve anlık bildirimler: teklif gelince, araştırma bitince vb. gözden kaçmasın. Ayrı ekran ya da düğmelerin üstünde + işareti / yanıp sönme.
8. Savaşa kolay bakılabilmeli (savaş özeti).
9. Oyun fazla hızlı geliyor (tempo). Kullanıcının açıklaması: ikisi birden —
   - araştırma, inşaat ve üretim çok hızlı ilerliyor;
   - turlar çok çabuk geçiyor (oyunun başında yapılacak az şey olabilir);
   - asıl örnek: Prusya ile Saksonya'yı 9 turda (2 yıldan az) aldı; fazla kolay.
   Denge aşamasında bakılacaklar: araştırma ve inşaat süreleri, küçük devletlerin korunması (büyük güç garantileri — ör. Avusturya'nın Alman devletlerini koruması, koalisyon tepkisi, savunma ve kale bonusları, seferberlik), tam ilhak koşulları, tur başına anlamlı karar sayısı.
10. Genel olarak bilgi akışı ve bilgi ayrıntısı artırılmalı (ör. paranın üstüne gelince açıklama çıkması iyi; her yerde böyle olmalı).

## 6. APK — EN SON
