# Crown of the Century — Tasarım Kararları (kalan işler)

Bu dosya, konuşulup karar verilen ama henüz kodlanmamış işleri tutar. Kodlanan her madde CHANGELOG'a geçer ve burada "yapıldı" diye işaretlenir.
Sayılar başlangıç değeridir; denge simülasyonunda ayarlanır.

Sıra (21 Aralık kararı): Gemiler (v0.15, yapıldı) → İttifaklar (v0.16, yapıldı) → Bilgi akışı (v0.17, yapıldı) → Hızlı işler: açılış ekranları, temizlik, veraset krizi (v0.18, yapıldı) → Küçük mekanikler: kültür kabulü, küçük devletlerin korunması (garanti, seferberlik), kara teçhizat kuşakları (v0.19, yapıldı) → **Dünya verisi: nüfus, ekonomi, sanayi, teknoloji (v0.20–0.21)** → **Tarihsel olaylar ve zincirleme kararlar (v0.22)** → **Yapay zekâ gözden geçirmesi** → **Denge simülasyonu (tempo ve v0.17 ayarları dahil)** → **İlk oyun rehberi** → **Toprak paylaşımı** → **APK**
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

## 4. Denge simülasyonu — EN SONA
- v0.19 sonrası gözlem: garantiler yüzünden el değiştiren eyalet sayısı 1900'e kadar yaklaşık yarıya indi (11 → 5); yapay zekâ 1865'te hâlâ 1. teçhizat kuşağında (araştırma hızı denge aşamasında). Yapay zekâ gözden geçirmesinde garanti, seferberlik ve donatım kararları da denetlenecek.
- Ekonomi, savaş süreleri, büyüme hızı, büyük güçlerin 1900'deki durumu.
- Bilinen konu: yapay zekâ ülkelerinin istikrarı hep 100'e yapışıyor.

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
