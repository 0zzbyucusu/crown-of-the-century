// Ulusal özellikler (v0.22): her devletin kalıcı karakteri. Büyük devletlere 2, diğerlerine 1 özellik.
// Olaylar özellik ekleyip kaldırabilir (ör. Japonya'nın Sakoku'su Kaikoku ile kalkar).

export interface TraitMods {
  taxMult?: number; // vergi geliri çarpanı (1,05 = +%5)
  researchMult?: number; // araştırma çarpanı
  armyUpkeepMult?: number; // sahra ordusu bakımı
  fleetUpkeepMult?: number; // donanma bakımı
  navalPower?: number; // deniz muharebesi gücü (%)
  manpowerMult?: number; // asker kaynağı üst sınırı
  minorityUnrest?: number; // azınlık radikalleşmesi (-0,3 = %30 az)
  stabilityDrift?: number; // mevsimlik istikrar eğilimi
  tradeMult?: number; // dış ticaret ve ticaret gemisi geliri
  interestDelta?: number; // borç faizi (puan)
  combat?: number; // her muharebede (%)
  defenseCombat?: number; // kendi topraklarında savunurken (%)
}

export interface NationalTraitDef {
  id: string;
  name: string;
  summary: string;
  mods: TraitMods;
}

export const NATIONAL_TRAITS: Record<string, NationalTraitDef> = {
  // Britanya
  sea_mastery: { id: 'sea_mastery', name: 'Deniz Hakimiyeti', summary: 'Kraliyet Donanması dünyanın en deneyimli filosu: deniz muharebesinde +%15, donanma bakımı -%15.', mods: { navalPower: 15, fleetUpkeepMult: 0.85 } },
  trade_empire: { id: 'trade_empire', name: 'Ticaret İmparatorluğu', summary: 'Londra borsası ve Doğu Hindistan Şirketi: dış ticaret geliri +%20.', mods: { tradeMult: 1.2 } },
  // Fransa
  enlightenment: { id: 'enlightenment', name: 'Aydınlanmanın Yurdu', summary: 'Ansiklopedistler ve akademiler: araştırma +%10.', mods: { researchMult: 1.1 } },
  populous_realm: { id: 'populous_realm', name: 'Kalabalık Krallık', summary: 'Avrupa\'nın en kalabalık Batı devleti: asker kaynağı +%10.', mods: { manpowerMult: 1.1 } },
  // Prusya
  canton_system: { id: 'canton_system', name: 'Kanton Sistemi', summary: 'Her kanton alayına asker verir, askerler yılın çoğunu tarlada geçirir: ordu bakımı -%20.', mods: { armyUpkeepMult: 0.8 } },
  cameralism: { id: 'cameralism', name: 'Kameralizm', summary: 'Disiplinli memurlar ve devlet domainleri: vergi geliri +%5.', mods: { taxMult: 1.05 } },
  general_staff: { id: 'general_staff', name: 'Kurmay Heyeti', summary: 'Planlı seferberlik ve harekât: muharebede +%5.', mods: { combat: 5 } },
  // Rusya
  vast_lands: { id: 'vast_lands', name: 'Geniş Topraklar', summary: 'Mesafe, kış ve yakılmış toprak işgalciyi yıpratır: kendi topraklarında savunurken +%12.', mods: { defenseCombat: 12 } },
  serf_army: { id: 'serf_army', name: 'Serf Ordusu', summary: 'Ömür boyu asker serfler: asker kaynağı +%15, ama araştırma -%5.', mods: { manpowerMult: 1.15, researchMult: 0.95 } },
  // Avusturya
  multinational_crown: { id: 'multinational_crown', name: 'Çok Uluslu Taç', summary: 'Habsburg hanedanına bağlılık ulusları bir arada tutar: azınlık radikalleşmesi -%25.', mods: { minorityUnrest: -0.25 } },
  habsburg_diplomacy: { id: 'habsburg_diplomacy', name: 'Habsburg Diplomasisi', summary: 'Evlilikler ve antlaşmalarla ayakta duran taç: istikrar eğilimi +0,2.', mods: { stabilityDrift: 0.2 } },
  // Osmanlı
  millet_system: { id: 'millet_system', name: 'Millet Sistemi', summary: 'Her dini cemaat kendi işini görür: azınlık radikalleşmesi -%30.', mods: { minorityUnrest: -0.3 } },
  straits_keeper: { id: 'straits_keeper', name: 'Boğazların Bekçisi', summary: 'İstanbul ve Çanakkale\'nin kaleleri: kendi topraklarında savunurken +%8.', mods: { defenseCombat: 8 } },
  // Qing
  celestial_dynasty: { id: 'celestial_dynasty', name: 'Göksel Hanedan', summary: 'Gökyüzünün Fermanı istikrar verir ama yeniliğe direnir: istikrar eğilimi +0,3, araştırma -%10.', mods: { stabilityDrift: 0.3, researchMult: 0.9 } },
  banner_armies: { id: 'banner_armies', name: 'Sancak Orduları', summary: 'Mançu sancakları ve Yeşil Sancak garnizonları: asker kaynağı +%10.', mods: { manpowerMult: 1.1 } },
  // Japonya
  sakoku: { id: 'sakoku', name: 'Sakoku (Kapalı Ülke)', summary: 'Yalnız Nagasaki\'de Hollandalılarla ticaret: dış ticaret -%60, ama istikrar eğilimi +0,3. Kaikoku ile kalkar.', mods: { tradeMult: 0.4, stabilityDrift: 0.3 } },
  samurai_spirit: { id: 'samurai_spirit', name: 'Samuray Ruhu', summary: 'Bushido geleneği: muharebede +%5.', mods: { combat: 5 } },
  // ABD
  frontier: { id: 'frontier', name: 'Sınır ve Fırsat Ülkesi', summary: 'Ucuz toprak ve göç: asker kaynağı +%10, istikrar eğilimi +0,2.', mods: { manpowerMult: 1.1, stabilityDrift: 0.2 } },
  republican_virtue: { id: 'republican_virtue', name: 'Cumhuriyetçi Erdem', summary: 'Kıta Ordusu\'nun mirası, milis geleneği: kendi topraklarında savunurken +%10.', mods: { defenseCombat: 10 } },
  // İspanya
  silver_fleets: { id: 'silver_fleets', name: 'Gümüş Filoları', summary: 'Meksika ve Peru gümüşü: vergi geliri +%5, dış ticaret +%10.', mods: { taxMult: 1.05, tradeMult: 1.1 } },
  catholic_crown: { id: 'catholic_crown', name: 'Katolik Taht', summary: 'Kilise ile taç iç içe: istikrar eğilimi +0,2, araştırma -%5.', mods: { stabilityDrift: 0.2, researchMult: 0.95 } },
  // Orta ve küçük devletler
  financial_center: { id: 'financial_center', name: 'Finans Merkezi', summary: 'Amsterdam bankaları ucuz kredi verir: borç faizi -1,5 puan.', mods: { interestDelta: -1.5 } },
  old_alliance: { id: 'old_alliance', name: 'En Eski İttifak', summary: 'Britanya ile 1373\'ten beri müttefik: dış ticaret +%15.', mods: { tradeMult: 1.15 } },
  iron_copper: { id: 'iron_copper', name: 'Demir ve Bakır', summary: 'Bergslagen madenleri: vergi geliri +%5.', mods: { taxMult: 1.05 } },
  sound_dues: { id: 'sound_dues', name: 'Sund Geçiş Vergisi', summary: 'Baltık\'a giren her gemi Kopenhag\'a vergi öder: dış ticaret +%15.', mods: { tradeMult: 1.15 } },
  golden_liberty: { id: 'golden_liberty', name: 'Altın Özgürlük', summary: 'Soylu meclisi ve liberum veto: istikrar eğilimi -0,2, ama asker kaynağı +%10 (soylu süvarisi).', mods: { stabilityDrift: -0.2, manpowerMult: 1.1 } },
  armed_neutrality: { id: 'armed_neutrality', name: 'Silahlı Tarafsızlık', summary: 'Dağlar ve kanton milisleri: kendi topraklarında savunurken +%15.', mods: { defenseCombat: 15 } },
  alpine_fortress: { id: 'alpine_fortress', name: 'Alp Kaleleri', summary: 'Savoya\'nın dağ geçitleri: kendi topraklarında savunurken +%10.', mods: { defenseCombat: 10 } },
  serene_republic: { id: 'serene_republic', name: 'En Huzurlu Cumhuriyet', summary: 'Bin yıllık ticaret geleneği: dış ticaret +%15.', mods: { tradeMult: 1.15 } },
  papal_authority: { id: 'papal_authority', name: 'Papalık Otoritesi', summary: 'Katolik dünyanın merkezi: istikrar eğilimi +0,3.', mods: { stabilityDrift: 0.3 } },
  leipzig_fair: { id: 'leipzig_fair', name: 'Leipzig Fuarı', summary: 'Orta Avrupa\'nın ticaret kavşağı: dış ticaret +%15.', mods: { tradeMult: 1.15 } },
  wittelsbach_court: { id: 'wittelsbach_court', name: 'Wittelsbach Sarayı', summary: 'Sanat ve bilim koruyuculuğu: araştırma +%5.', mods: { researchMult: 1.05 } },
  bourbon_south: { id: 'bourbon_south', name: 'Güneyin Bourbon Tahtı', summary: 'Kalabalık ama yoksul krallık: asker kaynağı +%10.', mods: { manpowerMult: 1.1 } },
  qajar_tribes: { id: 'qajar_tribes', name: 'Kaçar Aşiret Süvarisi', summary: 'Aşiret atlıları: muharebede +%5.', mods: { combat: 5 } },
  mountain_tribes: { id: 'mountain_tribes', name: 'Dağ Aşiretleri', summary: 'Hindukuş geçitleri: kendi topraklarında savunurken +%15.', mods: { defenseCombat: 15 } },
  silk_road: { id: 'silk_road', name: 'İpek Yolu Kavşağı', summary: 'Buhara ve Semerkand kervanları: dış ticaret +%15.', mods: { tradeMult: 1.15 } },
  wahhabi_zeal: { id: 'wahhabi_zeal', name: 'Vahhabi Coşkusu', summary: 'Dini coşku ordusu: muharebede +%8.', mods: { combat: 8 } },
  indian_ocean_trade: { id: 'indian_ocean_trade', name: 'Hint Okyanusu Ticareti', summary: 'Maskat ve Zanzibar arasındaki dhow ticareti: dış ticaret +%20.', mods: { tradeMult: 1.2 } },
  maratha_cavalry: { id: 'maratha_cavalry', name: 'Maratha Süvarisi', summary: 'Hızlı akıncı atlılar: muharebede +%5.', mods: { combat: 5 } },
  mysore_rockets: { id: 'mysore_rockets', name: 'Mysore Roketleri', summary: 'Tipu Sultan\'ın demir gövdeli roketleri: muharebede +%6.', mods: { combat: 6 } },
  khalsa: { id: 'khalsa', name: 'Khalsa', summary: 'Sih savaşçı kardeşliği: muharebede +%6.', mods: { combat: 6 } },
  hermit_kingdom: { id: 'hermit_kingdom', name: 'Münzevi Krallık', summary: 'Joseon dış dünyaya kapalı: dış ticaret -%40, istikrar eğilimi +0,2.', mods: { tradeMult: 0.6, stabilityDrift: 0.2 } },
  bamboo_diplomacy: { id: 'bamboo_diplomacy', name: 'Bambu Diplomasisi', summary: 'Rüzgârla eğilir ama kırılmaz: istikrar eğilimi +0,2.', mods: { stabilityDrift: 0.2 } },
  mandarin_court: { id: 'mandarin_court', name: 'Mandarin Sarayı', summary: 'Konfüçyüsçü sınav sistemi: vergi geliri +%5.', mods: { taxMult: 1.05 } },
  konbaung_warriors: { id: 'konbaung_warriors', name: 'Konbaung Savaşçıları', summary: 'Yayılmacı Burma ordusu: muharebede +%5.', mods: { combat: 5 } },
  sharifian_dynasty: { id: 'sharifian_dynasty', name: 'Şerifî Hanedan', summary: 'Peygamber soyundan sultan: istikrar eğilimi +0,2.', mods: { stabilityDrift: 0.2 } },
  highland_kingdom: { id: 'highland_kingdom', name: 'Yayla Krallığı', summary: 'Etiyopya yaylaları doğal kale: kendi topraklarında savunurken +%20.', mods: { defenseCombat: 20 } },
  sahel_trade: { id: 'sahel_trade', name: 'Sahra Ötesi Ticaret', summary: 'Kano ve Timbuktu kervanları: dış ticaret +%15.', mods: { tradeMult: 1.15 } },
  river_kingdoms: { id: 'river_kingdoms', name: 'Nehir Krallıkları', summary: 'Kongo ve Zambezi havzası: kendi topraklarında savunurken +%15.', mods: { defenseCombat: 15 } },
  plains_horsemen: { id: 'plains_horsemen', name: 'Ova Atlıları', summary: 'Bizon avcıları ve usta binicileri: kendi topraklarında savunurken +%20.', mods: { defenseCombat: 20 } },
  // Olaylarla gelen özellikler
  modern_army: { id: 'modern_army', name: 'Modern Ordu', summary: 'Avrupa usulü talim ve subay okulları: muharebede +%6.', mods: { combat: 6 } },
  conscription: { id: 'conscription', name: 'Zorunlu Askerlik', summary: 'Genel askerlik yasası: asker kaynağı +%15.', mods: { manpowerMult: 1.15 } },
  zollverein: { id: 'zollverein', name: 'Gümrük Birliği', summary: 'Alman devletleri arasında gümrük kalktı: dış ticaret +%15, vergi +%3.', mods: { tradeMult: 1.15, taxMult: 1.03 } },
  free_trade: { id: 'free_trade', name: 'Serbest Ticaret', summary: 'Gümrük duvarları indirildi: dış ticaret +%15.', mods: { tradeMult: 1.15 } },
  napoleonic_code: { id: 'napoleonic_code', name: 'Medeni Kanun', summary: 'Tek hukuk, tek idare: vergi geliri +%6.', mods: { taxMult: 1.06 } },
  public_schools: { id: 'public_schools', name: 'Halk Okulları', summary: 'Zorunlu ilköğretim: araştırma +%8.', mods: { researchMult: 1.08 } },
  constitution: { id: 'constitution', name: 'Anayasa', summary: 'Yazılı anayasa ve meclis: istikrar eğilimi +0,15, araştırma +%3.', mods: { stabilityDrift: 0.15, researchMult: 1.03 } },
  cultivation_system: { id: 'cultivation_system', name: 'Zorunlu Ekim Sistemi', summary: 'Sömürge köylüsü ihracat ürünü ekmek zorunda: vergi geliri +%8, azınlık radikalleşmesi +%20.', mods: { taxMult: 1.08, minorityUnrest: 0.2 } },
  monroe_doctrine: { id: 'monroe_doctrine', name: 'Monroe Doktrini', summary: 'Amerika kıtası Avrupa\'ya kapalı: kendi topraklarında savunurken +%5, istikrar eğilimi +0,1.', mods: { defenseCombat: 5, stabilityDrift: 0.1 } },
  rangaku: { id: 'rangaku', name: 'Rangaku', summary: 'Hollanda kitaplarından Batı bilimi: araştırma +%5.', mods: { researchMult: 1.05 } },
  carlist_strife: { id: 'carlist_strife', name: 'Karlist Bölünme', summary: 'Taht davası ülkeyi ikiye böldü: istikrar eğilimi -0,25.', mods: { stabilityDrift: -0.25 } },
  unequal_treaties: { id: 'unequal_treaties', name: 'Eşitsiz Antlaşmalar', summary: 'Yabancılara açılan limanlar ve sabit gümrük: dış ticaret +%10, vergi geliri -%8.', mods: { tradeMult: 1.1, taxMult: 0.92 } },
  dual_monarchy: { id: 'dual_monarchy', name: 'İkili Monarşi', summary: 'Macaristan ile uzlaşma: azınlık radikalleşmesi -%20, istikrar eğilimi +0,1, asker kaynağı -%5.', mods: { minorityUnrest: -0.2, stabilityDrift: 0.1, manpowerMult: 0.95 } },
  regional_armies: { id: 'regional_armies', name: 'Bölge Orduları', summary: 'Valilerin kurduğu yeni ordular: muharebede +%5, istikrar eğilimi -0,2.', mods: { combat: 5, stabilityDrift: -0.2 } },
};

// Başlangıç özellikleri
export const START_TRAITS: Record<string, string[]> = {
  gbr: ['sea_mastery', 'trade_empire'],
  fra: ['enlightenment', 'populous_realm'],
  pru: ['canton_system', 'cameralism'],
  rus: ['vast_lands', 'serf_army'],
  aut: ['multinational_crown', 'habsburg_diplomacy'],
  ott: ['millet_system', 'straits_keeper'],
  qng: ['celestial_dynasty', 'banner_armies'],
  jpn: ['sakoku', 'samurai_spirit'],
  usa: ['frontier', 'republican_virtue'],
  esp: ['silver_fleets', 'catholic_crown'],
  ned: ['financial_center'],
  por: ['old_alliance'],
  swe: ['iron_copper'],
  den: ['sound_dues'],
  pol: ['golden_liberty'],
  swi: ['armed_neutrality'],
  pie: ['alpine_fortress'],
  ven: ['serene_republic'],
  pap: ['papal_authority'],
  sax: ['leipzig_fair'],
  bav: ['wittelsbach_court'],
  nap: ['bourbon_south'],
  per: ['qajar_tribes'],
  afg: ['mountain_tribes'],
  buk: ['silk_road'],
  naj: ['wahhabi_zeal'],
  oma: ['indian_ocean_trade'],
  mar: ['maratha_cavalry'],
  mys: ['mysore_rockets'],
  sik: ['khalsa'],
  kor: ['hermit_kingdom'],
  sia: ['bamboo_diplomacy'],
  dai: ['mandarin_court'],
  bur: ['konbaung_warriors'],
  mor: ['sharifian_dynasty'],
  eth: ['highland_kingdom'],
  waf: ['sahel_trade'],
  saf: ['river_kingdoms'],
  wna: ['plains_horsemen'],
};
