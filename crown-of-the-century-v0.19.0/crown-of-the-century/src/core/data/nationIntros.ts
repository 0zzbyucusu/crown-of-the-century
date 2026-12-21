// Yeni oyun giriş metinleri: 1790 kışında dünya ve seçilen ülkenin durumu.
import { GOVERNMENT_PROFILES } from './politicsData';
import type { Nation, WorldState } from '../types';

export const WORLD_1790_INTRO =
  '1790 kışı. Bir yıl önce Paris’te Bastille’in düşmesiyle başlayan devrim bütün Avrupa’yı tedirgin ediyor; tahtlar, meclisler ve kahvehaneler aynı soruyu konuşuyor: eski düzen ayakta kalabilecek mi? ' +
  'İngiltere’de buhar makineleri dokuma tezgâhlarını döndürmeye başladı, Atlantik’in öte yakasında yeni bir cumhuriyet ilk anayasasıyla yürümeyi deniyor. ' +
  'Doğuda Osmanlı ve Rusya hâlâ savaşta, Çin’de yaşlı Qianlong İmparatoru dünyanın en kalabalık devletini yönetiyor. Önünde 110 yıl var: 1900’e geldiğinde devletin tarih kitaplarında nasıl anılacak?';

export const NATION_INTROS: Record<string, { title: string; text: string; goals: string[] }> = {
  fra: {
    title: 'Devrimin Eşiğinde Fransa',
    text:
      'XVI. Louis hâlâ tahtta, ama artık yetkisini Ulusal Meclis’le paylaşıyor. Hazine iflasın kıyısında; kilise toprakları karşılığında basılan assignat kâğıt parası enflasyon tehlikesi taşıyor. ' +
      'Paris’te ekmek pahalı, köylerde senyörlük hakları yakılıyor, sınırların ötesinde krallar devrimin kendi topraklarına sıçramasından korkuyor. Avrupa’nın en kalabalık ve en zengin ülkesisin; mesele o gücü bir arada tutabilmek.',
    goals: ['Borç ve enflasyonu dizginle', 'Meclis ile taht arasında dengeyi kur', 'Komşu monarşilerin kuracağı koalisyona hazırlan'],
  },
  gbr: {
    title: 'Denizlerin Hâkimi Britanya',
    text:
      'III. George’un tahtında, genç başbakan William Pitt hükümetin dizginlerini sıkı tutuyor. Amerikan kolonilerinin kaybından sonra İmparatorluk yüzünü Hindistan’a ve okyanuslara çevirdi. ' +
      'Lancashire’da pamuk fabrikaları açılıyor, kömür ve demir yeni bir çağın kapısını aralıyor. Kraliyet Donanması rakipsiz; Nootka Körfezi yüzünden İspanya ile gerginlik tırmanıyor.',
    goals: ['Sanayi Devrimi’ne öncülük et', 'Donanma üstünlüğünü koru', 'Kıtada güç dengesini gözet'],
  },
  ott: {
    title: 'Yenilenme Arayışındaki Osmanlı',
    text:
      'Genç Sultan III. Selim tahta yeni çıktı ve iki cephede savaşan bir devlet devraldı: Rusya ve Avusturya Balkanlar’da ve Karadeniz kıyısında ilerliyor. ' +
      'Yeniçeri ocağı eski gücünü yitirdi; sultan Avrupa usulü talimli yeni bir ordu, Nizam-ı Cedid, kurmanın hayalini kuruyor. Üç kıtaya yayılan bu imparatorluğu ayakta tutmak reform ister, reform da düşman kazandırır.',
    goals: ['Rusya ve Avusturya ile savaştan kayıpsız çık', 'Orduyu ve maliyeyi yenile', 'Taşradaki ayanları merkeze bağla'],
  },
  rus: {
    title: 'Büyük Katerina’nın Rusyası',
    text:
      'II. Katerina Avrupa’nın en geniş topraklarına hükmediyor ve Karadeniz’e inme hedefinde kararlı. Osmanlı ile savaş sürüyor, kuzeyde İsveç de silaha sarıldı. ' +
      'Saray Fransız felsefesiyle süslü, ama ülkenin belkemiği serflikle bağlı milyonlarca köylü. Lehistan’ın zayıflığı batıda yeni fırsatlar vadediyor.',
    goals: ['Karadeniz kıyısını güvenceye al', 'Lehistan meselesini lehine çöz', 'Serfliğin yükünü ve isyan riskini yönet'],
  },
  qng: {
    title: 'Göğün Oğlu: Qing Çin’i',
    text:
      'Qianlong İmparatoru saltanatının sonbaharında; ülke dünyanın en kalabalık ve en üretken devleti. Avrupalı tüccarlar yalnızca Kanton’da, sıkı kurallarla ticaret yapabiliyor. ' +
      'Ama sarayda gözde vezir Heshen’in yolsuzlukları hazineyi kemiriyor, nüfus toprağın taşıyabileceğinin sınırına dayanıyor. Batı’nın gemileri her yıl biraz daha ısrarcı.',
    goals: ['Yolsuzluğu kökünden temizle', 'Nüfusu besleyecek tarımı ve altyapıyı kur', 'Batı ile ticareti kendi şartlarında yürüt'],
  },
  aut: {
    title: 'Habsburg Monarşisi',
    text:
      'Reformcu II. Joseph birkaç gün önce öldü; yerine geçen kardeşi II. Leopold hem Osmanlı’yla süren bir savaş hem de dağılma tehdidi devraldı. ' +
      'Avusturya Hollandası’nda isyan var, Macar soyluları ayrıcalıklarını geri istiyor. Onlarca halkı ve dili bir arada tutan bu taç, Fransa’daki devrimi en yakından izleyenlerden biri.',
    goals: ['Osmanlı savaşını onurlu bir barışla bitir', 'Macaristan ve Belçika’yı yatıştır', 'Kutsal Roma İmparatorluğu içinde Prusya’ya karşı üstünlüğü koru'],
  },
  pru: {
    title: 'Kılıcın Krallığı Prusya',
    text:
      'Büyük Friedrich’in mirası, Avrupa’nın en disiplinli ordusu, şimdi II. Friedrich Wilhelm’in elinde. Toprakları dağınık, nüfusu komşularına göre az; devletin gücü ordusundan ve bürokrasisinden geliyor. ' +
      'Avusturya ile Almanya’nın liderliği için çekişme sürüyor, Lehistan’ın paylaşılması yeni topraklar vadediyor.',
    goals: ['Dağınık toprakları birleştir', 'Alman dünyasında Avusturya’yı geride bırak', 'Orduyu çağın gerisinde bırakma'],
  },
  esp: {
    title: 'İki Dünyanın İspanya’sı',
    text:
      'IV. Carlos tahta yeni çıktı; bakan Floridablanca devrimin Pireneler’i aşmaması için sınırları sıkı tutuyor. Amerika’dan Filipinler’e uzanan imparatorluk hâlâ gümüş ve ticaret getiriyor. ' +
      'Ama donanma Britanya’nın gerisinde kaldı, Nootka Körfezi krizi savaş tehdidi taşıyor ve uzak koloniler Madrid’den giderek uzaklaşıyor.',
    goals: ['Amerikan kolonilerini elde tut', 'Donanmayı yeniden kur', 'Devrimin dalgasını sınırda durdur'],
  },
  usa: {
    title: 'Genç Cumhuriyet',
    text:
      'George Washington ilk başkan olarak göreve başladı; anayasa daha bir yaşında. Hazine Bakanı Hamilton savaş borçlarını federal hükümete devretmek için uğraşıyor, başkent New York’tan Philadelphia’ya taşınıyor. ' +
      'Ordusu küçük, donanması neredeyse yok; ama önünde uçsuz bucaksız bir kıta ve Avrupa’nın kavgalarından uzak durma şansı var.',
    goals: ['Federal maliyeyi sağlam temele oturt', 'Batıya doğru genişle', 'Avrupa’nın savaşlarına karışmadan ticaretini büyüt'],
  },
};

// Öteki ülkeler için verilerden üretilen kısa giriş
export function buildNationIntro(state: WorldState, nation: Nation): { title: string; text: string; goals: string[] } {
  const known = NATION_INTROS[nation.id];
  if (known) return known;
  const provs = Object.values(state.provinces).filter((p) => p.ownerId === nation.id);
  const pop = provs.reduce((s, p) => s + p.pops.reduce((a, g) => a + g.size, 0), 0) * 1000;
  const ruler = nation.characters.find((c) => c.role === 'ruler' && c.alive);
  const gov = GOVERNMENT_PROFILES[nation.government]?.label ?? nation.government;
  const capital = state.provinces[nation.capitalProvinceId];
  const neighbors = new Set<string>();
  for (const p of provs) for (const nid of p.neighbors) {
    const o = state.provinces[nid]?.ownerId;
    if (o && o !== nation.id && state.nations[o]) neighbors.add(state.nations[o].shortName);
  }
  const nb = Array.from(neighbors).slice(0, 3);
  const size = provs.length >= 8 ? 'geniş topraklara yayılan' : provs.length >= 3 ? 'orta büyüklükte' : 'küçük';
  return {
    title: nation.name,
    text:
      `${nation.name}, ${capital?.capitalName ?? 'başkentinden'} yönetilen ${size} bir devlet: ${provs.length} eyalet, yaklaşık ${(pop / 1e6).toFixed(1).replace('.', ',')} milyon nüfus. ` +
      `Yönetim biçimi ${gov.toLocaleLowerCase('tr-TR')}${ruler ? `, başında ${ruler.name}` : ''}${nation.dynastyName ? ` (${nation.dynastyName} hanedanı)` : ''}. ` +
      (nb.length > 0 ? `Komşuları ${nb.join(', ')}; büyük güçlerin arasında ayakta kalmak dikkatli bir diplomasi ister. ` : '') +
      'Yüzyılın sonuna kadar bağımsızlığını koruyabilecek, belki de büyük güçler arasına katılabilecek misin?',
    goals: ['Bağımsızlığını koru', 'Ekonomini ve nüfusunu büyüt', 'Güçlü bir müttefik bul'],
  };
}

// Zorluk etiketi: toprak, nüfus, istikrar ve borç yüküne göre
export function getNationDifficulty(state: WorldState, nation: Nation): { label: string; color: string; level: number } {
  const provs = Object.values(state.provinces).filter((p) => p.ownerId === nation.id).length;
  let level = provs >= 12 ? 0 : provs >= 6 ? 1 : provs >= 3 ? 2 : 3;
  if (nation.stability < 40 || nation.debt > Math.max(300, nation.treasury * 4)) level = Math.min(3, level + 1);
  const labels = [
    { label: 'Kolay', color: '#2E6B3A' },
    { label: 'Orta', color: '#87590F' },
    { label: 'Zor', color: '#A0521C' },
    { label: 'Çok zor', color: '#8E2B1E' },
  ];
  return { ...labels[level], level };
}

export const MAJOR_POWERS = ['fra', 'gbr', 'ott', 'rus', 'qng', 'aut', 'pru', 'esp', 'usa'];
