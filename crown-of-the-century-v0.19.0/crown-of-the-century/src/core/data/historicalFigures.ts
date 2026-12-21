import { CabinetSlot, Character, IdeologyId, PoliticalFaction } from '../types';

// ─────────────────────────────────────────────────────────────────────────────
// Tarihî karakterler
// appear: oyuna gireceği yıl (1790 ve öncesi ise başlangıçta vardır)
// died: gerçek ölüm yılı. Doğal ölümlerde karakter bu yıl civarında ölür.
// violent: suikast, idam ya da savaş gibi koşula bağlı ölümler; oyunda zorlanmaz.
// ─────────────────────────────────────────────────────────────────────────────

export interface HistoricalFigure {
  id: string;
  nationId: string;
  name: string;
  title: string;
  role: Character['role'];
  born: number;
  appear: number;
  died: number;
  violent?: boolean;
  a: number; // yönetim
  m: number; // askerî
  d: number; // diplomasi
  s: number; // maliye
  ideology: IdeologyId;
  traits: string[];
  dynasty?: boolean; // hükümdar ailesinin üyesi (veraset sırasına girer)
}

const F = (
  nationId: string,
  id: string,
  name: string,
  title: string,
  role: Character['role'],
  born: number,
  appear: number,
  died: number,
  stats: [number, number, number, number],
  ideology: IdeologyId,
  traits: string[],
  violent = false
): HistoricalFigure => ({
  id,
  nationId,
  name,
  title,
  role,
  born,
  appear,
  died,
  violent,
  a: stats[0],
  m: stats[1],
  d: stats[2],
  s: stats[3],
  ideology,
  traits,
});

export const HISTORICAL_FIGURES: HistoricalFigure[] = [
  // ── FRANSA ──
  F('fra', 'h_necker', 'Jacques Necker', 'Maliye Genel Müdürü', 'minister', 1732, 1790, 1804, [7, 2, 6, 8], 'liberal', ['Maliye Dehası', 'Halk Sevgilisi']),
  F('fra', 'h_lambert', 'Charles-Guillaume Lambert', 'Genel Denetçi', 'minister', 1726, 1790, 1793, [5, 1, 3, 6], 'royalist', ['Gelenekçi'], true),
  F('fra', 'h_montmorin', 'Kont de Montmorin', 'Dışişleri Bakanı', 'minister', 1745, 1790, 1792, [5, 2, 7, 4], 'royalist', ['Ihtiyatlı'], true),
  F('fra', 'h_saintpriest', 'Kont de Saint-Priest', 'Kraliyet Sarayı Bakanı', 'minister', 1735, 1790, 1821, [6, 3, 6, 4], 'royalist', ['Gelenekçi']),
  F('fra', 'h_mirabeau', 'Kont de Mirabeau', 'Meclis Hatibi', 'leader', 1749, 1790, 1791, [7, 2, 9, 5], 'liberal', ['Karizmatik', 'Hatip']),
  { ...F('fra', 'h_provence', 'Provence Kontu Louis Stanislas', 'Kralın Kardeşi', 'leader', 1755, 1790, 1824, [6, 2, 6, 4], 'royalist', ['Gelenekçi', 'Kurnaz']), dynasty: true },
  { ...F('fra', 'h_artois', "Kont d'Artois", 'Kralın Kardeşi', 'leader', 1757, 1790, 1836, [4, 3, 4, 2], 'royalist', ['Gerici', 'Savurgan']), dynasty: true },
  F('fra', 'h_sieyes', 'Emmanuel Sieyès', 'Rahip ve Anayasacı', 'leader', 1748, 1790, 1836, [8, 1, 6, 5], 'liberal', ['Anayasacı', 'Kurnaz']),
  F('fra', 'h_danton', 'Georges Danton', 'Cordeliers Önderi', 'leader', 1759, 1790, 1794, [6, 4, 7, 4], 'jacobin', ['Karizmatik', 'Hatip'], true),
  F('fra', 'h_hebert', 'Jacques Hébert', 'Sans-Culotte Gazetecisi', 'leader', 1757, 1790, 1794, [4, 2, 4, 2], 'labor', ['Radikal'], true),
  F('fra', 'h_rohan', 'Kardinal de Rohan', 'Strazburg Piskoposu', 'leader', 1734, 1790, 1803, [4, 1, 5, 3], 'clerical', ['Saraylı']),
  F('fra', 'h_carnot', 'Lazare Carnot', 'Zaferin Örgütleyicisi', 'minister', 1753, 1792, 1823, [9, 8, 5, 7], 'jacobin', ['Askerî Reformcu', 'Bozulmaz']),
  F('fra', 'h_fouche', 'Joseph Fouché', 'Polis Bakanı', 'minister', 1759, 1792, 1820, [8, 2, 7, 5], 'jacobin', ['Kurnaz', 'Gizli Polis']),
  F('fra', 'h_berthier', 'Louis-Alexandre Berthier', 'Kurmay Başkanı', 'general', 1753, 1792, 1815, [8, 8, 4, 6], 'bonapartist', ['Kurmay Ustası']),
  F('fra', 'h_massena', 'André Masséna', 'General', 'general', 1758, 1792, 1817, [4, 9, 3, 3], 'bonapartist', ['Taktik Deha']),
  F('fra', 'h_hoche', 'Lazare Hoche', 'General', 'general', 1768, 1792, 1797, [5, 9, 4, 3], 'jacobin', ['Genç Yıldız']),
  F('fra', 'h_davout', 'Louis-Nicolas Davout', 'General', 'general', 1770, 1793, 1823, [6, 10, 3, 4], 'bonapartist', ['Demir Mareşal', 'Bozulmaz']),
  F('fra', 'h_moreau', 'Jean Victor Moreau', 'General', 'general', 1763, 1794, 1813, [5, 9, 4, 3], 'liberal', ['Savunma Ustası'], true),
  F('fra', 'h_ney', 'Michel Ney', 'General', 'general', 1769, 1794, 1815, [3, 9, 3, 2], 'bonapartist', ['Cesur'], true),
  F('fra', 'h_murat', 'Joachim Murat', 'Süvari Komutanı', 'general', 1767, 1795, 1815, [3, 9, 4, 2], 'bonapartist', ['Süvari Ustası', 'Hırslı'], true),
  F('fra', 'h_cambaceres', 'Jean-Jacques Cambacérès', 'Hukukçu', 'minister', 1753, 1795, 1824, [9, 1, 6, 7], 'bonapartist', ['Hukuk Reformcusu']),
  F('fra', 'h_villeneuve', 'Pierre-Charles Villeneuve', 'Amiral', 'admiral', 1763, 1796, 1806, [4, 6, 4, 3], 'royalist', ['Ihtiyatlı'], true),
  F('fra', 'h_gaudin', 'Martin Gaudin', 'Maliye Bakanı', 'minister', 1756, 1799, 1841, [7, 1, 4, 9], 'bonapartist', ['Maliye Dehası']),
  F('fra', 'h_chaptal', 'Jean-Antoine Chaptal', 'İçişleri Bakanı ve Kimyager', 'minister', 1756, 1800, 1832, [8, 1, 5, 7], 'liberal', ['Bilim İnsanı']),
  F('fra', 'h_bugeaud', 'Thomas Bugeaud', 'Mareşal', 'general', 1784, 1830, 1849, [6, 8, 3, 4], 'royalist', ['Sömürge Savaşçısı']),
  F('fra', 'h_guizot', 'François Guizot', 'Devlet Adamı ve Tarihçi', 'minister', 1787, 1830, 1874, [8, 1, 7, 6], 'liberal', ['Doktriner']),
  F('fra', 'h_thiers', 'Adolphe Thiers', 'Devlet Adamı', 'minister', 1797, 1830, 1877, [8, 3, 7, 7], 'liberal', ['Hırslı', 'Hatip']),
  F('fra', 'h_tocqueville', 'Alexis de Tocqueville', 'Dışişleri Bakanı ve Düşünür', 'minister', 1805, 1848, 1859, [7, 1, 8, 5], 'liberal', ['Düşünür']),
  F('fra', 'h_louisnap', 'Louis-Napoléon Bonaparte', 'Bonapartist Önder', 'leader', 1808, 1840, 1873, [7, 5, 7, 6], 'bonapartist', ['Hırslı', 'Popülist']),
  F('fra', 'h_macmahon', 'Patrice de MacMahon', 'Mareşal', 'general', 1808, 1854, 1893, [5, 8, 4, 3], 'royalist', ['Cesur']),
  F('fra', 'h_gambetta', 'Léon Gambetta', 'Cumhuriyetçi Önder', 'leader', 1838, 1869, 1882, [7, 4, 8, 5], 'jacobin', ['Hatip', 'Karizmatik']),
  F('fra', 'h_ferry', 'Jules Ferry', 'Eğitim Reformcusu', 'minister', 1832, 1870, 1893, [8, 2, 6, 6], 'liberal', ['Laik Reformcu', 'Sömürgeci']),
  F('fra', 'h_boulanger', 'Georges Boulanger', 'General', 'general', 1837, 1880, 1891, [4, 6, 5, 3], 'bonapartist', ['Popülist', 'Hırslı']),

  // ── BÜYÜK BRİTANYA ──
  F('gbr', 'h_dundas', 'Henry Dundas', 'Kontrol Kurulu Başkanı', 'minister', 1742, 1790, 1811, [7, 4, 5, 7], 'royalist', ['Siyasi Patron']),
  F('gbr', 'h_grenville', 'William Grenville', 'İçişleri Bakanı', 'minister', 1759, 1790, 1834, [8, 2, 7, 6], 'royalist', ['Çalışkan']),
  F('gbr', 'h_leeds', 'Leeds Dükü', 'Dışişleri Bakanı', 'minister', 1751, 1790, 1799, [4, 2, 6, 4], 'royalist', ['Saraylı']),
  F('gbr', 'h_fox', 'Charles James Fox', 'Whig Önderi', 'leader', 1749, 1790, 1806, [6, 2, 8, 3], 'liberal', ['Hatip', 'Kumarbaz']),
  F('gbr', 'h_paine', 'Thomas Paine', 'Radikal Yazar', 'leader', 1737, 1790, 1809, [4, 1, 5, 3], 'labor', ['Radikal', 'Hatip']),
  F('gbr', 'h_nelson', 'Horatio Nelson', 'Amiral', 'admiral', 1758, 1790, 1805, [5, 10, 4, 3], 'royalist', ['Deniz Dehası', 'Cesur'], true),
  F('gbr', 'h_collingwood', 'Cuthbert Collingwood', 'Amiral', 'admiral', 1748, 1790, 1810, [5, 8, 4, 4], 'royalist', ['Disiplinli']),
  F('gbr', 'h_canning', 'George Canning', 'Devlet Adamı', 'minister', 1770, 1796, 1827, [8, 2, 9, 5], 'royalist', ['Hatip']),
  F('gbr', 'h_castlereagh', 'Vikont Castlereagh', 'Dışişleri Bakanı', 'minister', 1769, 1798, 1822, [8, 3, 9, 5], 'royalist', ['Reelpolitik']),
  F('gbr', 'h_cochrane', 'Thomas Cochrane', 'Kaptan', 'admiral', 1775, 1800, 1860, [4, 9, 3, 3], 'liberal', ['Deniz Dehası', 'Asi']),
  F('gbr', 'h_liverpool', 'Lord Liverpool', 'Devlet Adamı', 'minister', 1770, 1801, 1828, [8, 2, 6, 7], 'royalist', ['Uzlaştırıcı']),
  F('gbr', 'h_perceval', 'Spencer Perceval', 'Maliye Bakanı', 'minister', 1762, 1801, 1812, [7, 1, 5, 7], 'royalist', ['Dindar'], true),
  F('gbr', 'h_grey', 'Earl Grey', 'Whig Önderi', 'leader', 1764, 1806, 1845, [7, 1, 7, 5], 'liberal', ['Reformcu']),
  F('gbr', 'h_palmerston', 'Lord Palmerston', 'Devlet Adamı', 'minister', 1784, 1809, 1865, [7, 3, 9, 5], 'liberal', ['Gambot Diplomasisi']),
  F('gbr', 'h_peel', 'Robert Peel', 'Devlet Adamı', 'minister', 1788, 1812, 1850, [9, 2, 6, 9], 'royalist', ['Maliye Dehası', 'Polis Reformcusu']),
  F('gbr', 'h_owen', 'Robert Owen', 'Sosyal Reformcu', 'leader', 1771, 1813, 1858, [6, 1, 5, 7], 'labor', ['Ütopyacı']),
  F('gbr', 'h_melbourne', 'Lord Melbourne', 'Devlet Adamı', 'minister', 1779, 1827, 1848, [6, 1, 7, 5], 'liberal', ['Saraylı']),
  F('gbr', 'h_disraeli', 'Benjamin Disraeli', 'Muhafazakâr Önder', 'minister', 1804, 1837, 1881, [8, 2, 9, 6], 'royalist', ['Hatip', 'Emperyalist']),
  F('gbr', 'h_raglan', 'Lord Raglan', 'General', 'general', 1788, 1840, 1855, [5, 6, 5, 3], 'royalist', ['Ihtiyatlı']),
  F('gbr', 'h_gladstone', 'William Gladstone', 'Liberal Önder', 'minister', 1809, 1843, 1898, [9, 1, 7, 9], 'liberal', ['Maliye Dehası', 'Ahlakçı']),
  F('gbr', 'h_salisbury', 'Salisbury Markisi', 'Muhafazakâr Önder', 'minister', 1830, 1866, 1903, [8, 2, 9, 6], 'royalist', ['Reelpolitik']),
  F('gbr', 'h_wolseley', 'Garnet Wolseley', 'General', 'general', 1833, 1870, 1913, [6, 8, 4, 4], 'royalist', ['Sömürge Savaşçısı']),
  F('gbr', 'h_chamberlain', 'Joseph Chamberlain', 'Sanayici Devlet Adamı', 'minister', 1836, 1876, 1914, [8, 2, 7, 7], 'liberal', ['Emperyalist', 'Hatip']),
  F('gbr', 'h_kitchener', 'Herbert Kitchener', 'General', 'general', 1850, 1884, 1916, [7, 8, 4, 5], 'royalist', ['Disiplinli']),
  F('gbr', 'h_hardie', 'Keir Hardie', 'İşçi Önderi', 'leader', 1856, 1892, 1915, [5, 1, 6, 4], 'labor', ['Sendikacı']),

  // ── OSMANLI ──
  F('ott', 'h_mahmud', 'Şehzade Mahmud', 'Şehzade', 'heir', 1785, 1790, 1839, [7, 5, 5, 6], 'liberal', ['Kafes Eğitimi']),
  F('ott', 'h_kocayusuf', 'Koca Yusuf Paşa', 'Vezir', 'minister', 1730, 1790, 1800, [6, 6, 4, 5], 'royalist', ['Gelenekçi']),
  F('ott', 'h_ratib', 'Ebubekir Ratib Efendi', 'Reisülküttap', 'minister', 1750, 1792, 1799, [7, 1, 7, 5], 'liberal', ['Nizam-ı Cedid'], true),
  F('ott', 'h_alemdar', 'Alemdar Mustafa Paşa', 'Rusçuk Âyanı', 'general', 1765, 1806, 1808, [6, 7, 4, 4], 'liberal', ['Cesur', 'Reformcu'], true),
  F('ott', 'h_husrev', 'Koca Hüsrev Paşa', 'Serasker', 'general', 1769, 1811, 1855, [7, 6, 5, 5], 'royalist', ['Kurnaz']),
  F('ott', 'h_resid', 'Mustafa Reşid Paşa', 'Hariciye Nazırı', 'minister', 1800, 1834, 1858, [8, 1, 9, 6], 'liberal', ['Tanzimatçı']),
  F('ott', 'h_ali', 'Âli Paşa', 'Sadrazam Adayı', 'minister', 1815, 1846, 1871, [8, 1, 9, 6], 'liberal', ['Tanzimatçı']),
  F('ott', 'h_fuad', 'Keçecizade Fuad Paşa', 'Devlet Adamı', 'minister', 1815, 1852, 1869, [8, 2, 8, 6], 'liberal', ['Tanzimatçı', 'Nükteli']),
  F('ott', 'h_cevdet', 'Ahmed Cevdet Paşa', 'Hukukçu', 'minister', 1822, 1855, 1895, [8, 1, 6, 6], 'clerical', ['Mecelle']),
  F('ott', 'h_midhat', 'Midhat Paşa', 'Vali ve Anayasacı', 'minister', 1822, 1864, 1884, [9, 2, 6, 7], 'liberal', ['Anayasacı', 'Bozulmaz'], true),
  F('ott', 'h_namikkemal', 'Namık Kemal', 'Yeni Osmanlı Yazarı', 'leader', 1840, 1867, 1888, [5, 1, 6, 3], 'liberal', ['Hürriyetçi', 'Hatip']),
  F('ott', 'h_osman', 'Gazi Osman Paşa', 'Müşir', 'general', 1832, 1876, 1900, [5, 9, 3, 3], 'royalist', ['Savunma Ustası']),

  // ── RUSYA ──
  F('rus', 'h_potemkin', 'Grigori Potemkin', 'Prens ve Güney Valisi', 'minister', 1739, 1790, 1791, [8, 7, 7, 5], 'royalist', ['Gözde', 'Kurucu']),
  F('rus', 'h_bezborodko', 'Aleksandr Bezborodko', 'Dış Politika Sorumlusu', 'minister', 1747, 1790, 1799, [7, 1, 8, 5], 'royalist', ['Reelpolitik']),
  F('rus', 'h_vyazemsky', 'Aleksandr Vyazemski', 'Başsavcı ve Maliye', 'minister', 1727, 1790, 1793, [7, 1, 3, 7], 'royalist', ['Çalışkan']),
  F('rus', 'h_ushakov', 'Fyodor Uşakov', 'Amiral', 'admiral', 1745, 1790, 1817, [5, 10, 4, 3], 'royalist', ['Deniz Dehası', 'Dindar']),
  F('rus', 'h_kutuzov', 'Mihail Kutuzov', 'General', 'general', 1745, 1790, 1813, [6, 9, 7, 4], 'royalist', ['Sabırlı Stratejist']),
  F('rus', 'h_bagration', 'Pyotr Bagration', 'General', 'general', 1765, 1799, 1812, [4, 9, 3, 2], 'bonapartist', ['Cesur'], true),
  F('rus', 'h_speransky', 'Mihail Speranski', 'Reformcu Devlet Adamı', 'minister', 1772, 1802, 1839, [10, 1, 5, 8], 'liberal', ['Hukuk Reformcusu']),
  F('rus', 'h_barclay', 'Barclay de Tolly', 'Savaş Bakanı', 'general', 1761, 1806, 1818, [7, 8, 4, 5], 'bonapartist', ['Ihtiyatlı']),
  F('rus', 'h_arakcheyev', 'Aleksey Arakçeyev', 'Askerî Koloniler Sorumlusu', 'minister', 1769, 1808, 1834, [7, 6, 2, 5], 'royalist', ['Sert Disiplin']),
  F('rus', 'h_nesselrode', 'Karl Nesselrode', 'Dışişleri Bakanı', 'minister', 1780, 1814, 1862, [6, 1, 8, 5], 'royalist', ['Uzun Soluklu']),
  F('rus', 'h_nakhimov', 'Pavel Nahimov', 'Amiral', 'admiral', 1802, 1850, 1855, [5, 9, 3, 3], 'royalist', ['Deniz Dehası'], true),
  F('rus', 'h_gorchakov', 'Aleksandr Gorçakov', 'Dışişleri Bakanı', 'minister', 1798, 1856, 1883, [7, 1, 9, 5], 'royalist', ['Reelpolitik']),
  F('rus', 'h_milyutin', 'Dmitri Milyutin', 'Savaş Bakanı', 'minister', 1816, 1861, 1912, [9, 7, 4, 6], 'liberal', ['Askerî Reformcu']),
  F('rus', 'h_skobelev', 'Mihail Skobelev', 'General', 'general', 1843, 1877, 1882, [5, 9, 4, 3], 'bonapartist', ['Beyaz General']),
  F('rus', 'h_pobedonostsev', 'Konstantin Pobedonostsev', 'Kutsal Sinod Başsavcısı', 'minister', 1827, 1880, 1907, [7, 1, 4, 5], 'clerical', ['Gerici']),
  F('rus', 'h_witte', 'Sergey Vitte', 'Maliye Bakanı', 'minister', 1849, 1892, 1915, [9, 1, 7, 10], 'liberal', ['Sanayileştirici']),

  // ── HABSBURG MONARŞİSİ ──
  F('aut', 'h_kaunitz', 'Prens Kaunitz', 'Devlet Şansölyesi', 'minister', 1711, 1790, 1794, [9, 2, 10, 6], 'royalist', ['Aydın Mutlakiyet', 'Reelpolitik']),
  F('aut', 'h_cobenzl', 'Philipp von Cobenzl', 'Şansölye Yardımcısı', 'minister', 1741, 1790, 1810, [6, 1, 7, 4], 'royalist', ['Saraylı']),
  F('aut', 'h_zinzendorf', 'Karl von Zinzendorf', 'Hesap Divanı Başkanı', 'minister', 1739, 1790, 1813, [6, 1, 4, 8], 'liberal', ['Çalışkan']),
  F('aut', 'h_kolowrat1', 'Leopold Kolowrat', 'Saray Şansölyesi', 'minister', 1727, 1790, 1809, [7, 1, 4, 6], 'royalist', ['Gelenekçi']),
  F('aut', 'h_laudon', 'Ernst von Laudon', 'Mareşal', 'general', 1717, 1790, 1790, [5, 9, 3, 3], 'royalist', ['Kale Fatihi']),
  F('aut', 'h_thugut', 'Franz von Thugut', 'Dışişleri Bakanı', 'minister', 1736, 1793, 1818, [6, 1, 7, 4], 'royalist', ['Şahin']),
  F('aut', 'h_radetzky', 'Joseph Radetzky', 'Mareşal', 'general', 1766, 1796, 1858, [6, 9, 4, 4], 'royalist', ['Askerlerin Babası']),
  F('aut', 'h_schwarzenberg', 'Karl Philipp Schwarzenberg', 'Mareşal', 'general', 1771, 1796, 1820, [6, 8, 6, 4], 'royalist', ['Koalisyon Komutanı']),
  F('aut', 'h_metternich', 'Klemens von Metternich', 'Dışişleri Bakanı', 'minister', 1773, 1801, 1859, [8, 1, 10, 5], 'royalist', ['Reelpolitik', 'Gerici']),
  F('aut', 'h_stadion', 'Philipp von Stadion', 'Dışişleri ve Maliye', 'minister', 1763, 1805, 1824, [7, 1, 7, 7], 'liberal', ['Reformcu']),
  F('aut', 'h_kolowrat2', 'Anton Kolowrat', 'Devlet Bakanı', 'minister', 1778, 1826, 1861, [7, 1, 4, 8], 'liberal', ['Bütçe Disiplini']),
  F('aut', 'h_kossuth', 'Lajos Kossuth', 'Macar Milliyetçi Önder', 'leader', 1802, 1840, 1894, [6, 3, 6, 5], 'jacobin', ['Hatip', 'Milliyetçi']),
  F('aut', 'h_albrecht', 'Arşidük Albrecht', 'Mareşal', 'general', 1817, 1848, 1895, [6, 8, 4, 4], 'royalist', ['Hanedan Generali']),
  F('aut', 'h_felix', 'Felix Schwarzenberg', 'Başbakan', 'minister', 1800, 1848, 1852, [8, 3, 8, 5], 'royalist', ['Sert Merkeziyetçi']),
  F('aut', 'h_bach', 'Alexander von Bach', 'İçişleri Bakanı', 'minister', 1813, 1849, 1893, [8, 1, 4, 6], 'royalist', ['Bürokrat']),
  F('aut', 'h_tegetthoff', 'Wilhelm von Tegetthoff', 'Amiral', 'admiral', 1827, 1864, 1871, [5, 9, 4, 3], 'royalist', ['Deniz Dehası']),
  F('aut', 'h_beust', 'Friedrich von Beust', 'Şansölye', 'minister', 1809, 1866, 1886, [7, 1, 8, 5], 'liberal', ['Uzlaştırıcı']),
  F('aut', 'h_andrassy', 'Gyula Andrássy', 'Dışişleri Bakanı', 'minister', 1823, 1867, 1890, [7, 2, 9, 5], 'liberal', ['Uzlaştırıcı']),
  F('aut', 'h_taaffe', 'Eduard Taaffe', 'Başbakan', 'minister', 1833, 1868, 1895, [7, 1, 6, 6], 'clerical', ['Uzlaştırıcı']),

  // ── PRUSYA ──
  F('pru', 'h_hertzberg', 'Ewald von Hertzberg', 'Dışişleri Bakanı', 'minister', 1725, 1790, 1795, [7, 1, 8, 5], 'royalist', ['Reelpolitik']),
  F('pru', 'h_bischoffwerder', 'Johann von Bischoffwerder', 'Kralın Gözdesi', 'minister', 1741, 1790, 1803, [5, 4, 5, 3], 'clerical', ['Gözde', 'Mistik']),
  F('pru', 'h_wollner', 'Johann Christoph von Wöllner', 'Adalet ve Din Bakanı', 'minister', 1732, 1790, 1800, [5, 1, 4, 5], 'clerical', ['Sansürcü']),
  F('pru', 'h_hardenberg', 'Karl August von Hardenberg', 'Devlet Şansölyesi', 'minister', 1750, 1791, 1822, [9, 2, 8, 7], 'liberal', ['Reformcu']),
  F('pru', 'h_scharnhorst', 'Gerhard von Scharnhorst', 'General', 'general', 1755, 1801, 1813, [8, 9, 4, 5], 'bonapartist', ['Askerî Reformcu']),
  F('pru', 'h_stein', 'Baron vom Stein', 'Reformcu Bakan', 'minister', 1757, 1804, 1831, [9, 2, 6, 8], 'liberal', ['Reformcu', 'Bozulmaz']),
  F('pru', 'h_gneisenau', 'August von Gneisenau', 'General', 'general', 1760, 1807, 1831, [7, 9, 4, 4], 'bonapartist', ['Kurmay Ustası']),
  F('pru', 'h_humboldt', 'Wilhelm von Humboldt', 'Eğitim Reformcusu', 'minister', 1767, 1809, 1835, [8, 1, 8, 5], 'liberal', ['Bilim İnsanı']),
  F('pru', 'h_clausewitz', 'Carl von Clausewitz', 'General ve Kuramcı', 'general', 1780, 1812, 1831, [7, 8, 4, 4], 'bonapartist', ['Savaş Kuramcısı']),
  F('pru', 'h_bismarck', 'Otto von Bismarck', 'Devlet Adamı', 'minister', 1815, 1851, 1898, [10, 4, 10, 7], 'royalist', ['Reelpolitik', 'Demir Şansölye']),
  F('pru', 'h_moltke', 'Helmuth von Moltke', 'Genelkurmay Başkanı', 'general', 1800, 1857, 1891, [8, 10, 5, 5], 'bonapartist', ['Kurmay Ustası']),
  F('pru', 'h_roon', 'Albrecht von Roon', 'Savaş Bakanı', 'minister', 1803, 1859, 1879, [8, 7, 4, 6], 'royalist', ['Askerî Reformcu']),
  F('pru', 'h_lassalle', 'Ferdinand Lassalle', 'İşçi Önderi', 'leader', 1825, 1862, 1864, [5, 1, 6, 4], 'labor', ['Hatip'], true),
  F('pru', 'h_bebel', 'August Bebel', 'Sosyal Demokrat Önder', 'leader', 1840, 1867, 1913, [6, 1, 6, 5], 'labor', ['Sendikacı']),

  // ── İSPANYA ──
  F('esp', 'h_lerena', 'Pedro de Lerena', 'Maliye Bakanı', 'minister', 1734, 1790, 1792, [5, 1, 3, 7], 'royalist', ['Çalışkan']),
  F('esp', 'h_campomanes', 'Kont Campomanes', 'Kastilya Konseyi Başkanı', 'minister', 1723, 1790, 1802, [8, 1, 5, 7], 'liberal', ['Aydın Mutlakiyet']),
  F('esp', 'h_aranda', 'Kont Aranda', 'Devlet Sekreteri', 'minister', 1719, 1792, 1798, [7, 5, 6, 5], 'liberal', ['Aydın Mutlakiyet']),
  F('esp', 'h_godoy', 'Manuel Godoy', 'Kraliçenin Gözdesi', 'minister', 1767, 1792, 1851, [5, 3, 6, 4], 'royalist', ['Gözde', 'Hırslı']),
  F('esp', 'h_gravina', 'Federico Gravina', 'Amiral', 'admiral', 1756, 1793, 1806, [5, 7, 5, 3], 'royalist', ['Cesur'], true),
  F('esp', 'h_jovellanos', 'Gaspar de Jovellanos', 'Aydınlanmacı Bakan', 'minister', 1744, 1797, 1811, [8, 1, 6, 7], 'liberal', ['Düşünür']),
  F('esp', 'h_mendizabal', 'Juan Álvarez Mendizábal', 'Maliye Bakanı', 'minister', 1790, 1835, 1853, [7, 1, 5, 8], 'liberal', ['Kilise Mülkü Satışı']),
  F('esp', 'h_espartero', 'Baldomero Espartero', 'General', 'general', 1793, 1836, 1879, [6, 8, 4, 4], 'liberal', ['Popülist']),
  F('esp', 'h_narvaez', 'Ramón María Narváez', 'General', 'general', 1800, 1838, 1868, [7, 8, 4, 4], 'royalist', ['Sert Disiplin']),
  F('esp', 'h_odonnell', "Leopoldo O'Donnell", 'General', 'general', 1809, 1854, 1867, [7, 8, 5, 5], 'liberal', ['Uzlaştırıcı']),
  F('esp', 'h_prim', 'Juan Prim', 'General', 'general', 1814, 1860, 1870, [6, 8, 6, 4], 'liberal', ['Karizmatik'], true),
  F('esp', 'h_sagasta', 'Práxedes Mateo Sagasta', 'Liberal Önder', 'minister', 1825, 1871, 1903, [7, 1, 6, 6], 'liberal', ['Uzlaştırıcı']),
  F('esp', 'h_canovas', 'Antonio Cánovas del Castillo', 'Muhafazakâr Önder', 'minister', 1828, 1874, 1897, [9, 1, 7, 6], 'royalist', ['Restorasyoncu'], true),

  // ── ABD ──
  F('usa', 'h_jefferson', 'Thomas Jefferson', 'Dışişleri Bakanı', 'minister', 1743, 1790, 1826, [8, 2, 9, 5], 'jacobin', ['Düşünür', 'Tarımcı']),
  F('usa', 'h_adams', 'John Adams', 'Başkan Yardımcısı', 'minister', 1735, 1790, 1826, [7, 2, 8, 5], 'liberal', ['Bozulmaz']),
  F('usa', 'h_knox', 'Henry Knox', 'Savaş Bakanı', 'minister', 1750, 1790, 1806, [6, 7, 4, 4], 'liberal', ['Topçu']),
  F('usa', 'h_madison', 'James Madison', 'Kongre Üyesi', 'leader', 1751, 1790, 1836, [8, 2, 7, 6], 'jacobin', ['Anayasacı']),
  F('usa', 'h_monroe', 'James Monroe', 'Diplomat', 'minister', 1758, 1794, 1831, [7, 4, 7, 5], 'jacobin', ['Doktrin Sahibi']),
  F('usa', 'h_jqadams', 'John Quincy Adams', 'Diplomat', 'minister', 1767, 1809, 1848, [8, 1, 9, 5], 'liberal', ['Bozulmaz']),
  F('usa', 'h_clay', 'Henry Clay', 'Büyük Uzlaştırıcı', 'leader', 1777, 1811, 1852, [7, 1, 8, 6], 'liberal', ['Uzlaştırıcı', 'Hatip']),
  F('usa', 'h_jackson', 'Andrew Jackson', 'General', 'general', 1767, 1814, 1845, [6, 8, 4, 3], 'jacobin', ['Popülist', 'Cesur']),
  F('usa', 'h_calhoun', 'John C. Calhoun', 'Güneyli Senatör', 'leader', 1782, 1817, 1850, [7, 2, 6, 5], 'royalist', ['Eyalet Hakları']),
  F('usa', 'h_webster', 'Daniel Webster', 'Senatör', 'leader', 1782, 1823, 1852, [7, 1, 8, 5], 'liberal', ['Hatip']),
  F('usa', 'h_mperry', 'Matthew Perry', 'Komodor', 'admiral', 1794, 1840, 1858, [5, 7, 6, 4], 'liberal', ['Açık Kapı']),
  F('usa', 'h_lee', 'Robert E. Lee', 'General', 'general', 1807, 1846, 1870, [6, 9, 5, 4], 'royalist', ['Taktik Deha']),
  F('usa', 'h_seward', 'William Seward', 'Dışişleri Bakanı', 'minister', 1801, 1849, 1872, [7, 1, 8, 5], 'liberal', ['Yayılmacı']),
  F('usa', 'h_lincoln', 'Abraham Lincoln', 'Cumhuriyetçi Önder', 'leader', 1809, 1858, 1865, [9, 3, 8, 6], 'liberal', ['Birlikçi', 'Hatip'], true),
  F('usa', 'h_farragut', 'David Farragut', 'Amiral', 'admiral', 1801, 1861, 1870, [5, 9, 4, 3], 'liberal', ['Cesur']),
  F('usa', 'h_grant', 'Ulysses S. Grant', 'General', 'general', 1822, 1862, 1885, [5, 9, 4, 3], 'liberal', ['Azimli']),
  F('usa', 'h_sherman', 'William T. Sherman', 'General', 'general', 1820, 1862, 1891, [6, 9, 3, 4], 'liberal', ['Topyekûn Savaş']),
  F('usa', 'h_troosevelt', 'Theodore Roosevelt', 'Reformcu Önder', 'minister', 1858, 1895, 1919, [8, 6, 7, 6], 'liberal', ['Emperyalist', 'Reformcu']),

  // ── QİNG ÇİN ──
  F('qng', 'h_heshen', 'Heşın', 'Büyük Sekreter', 'minister', 1750, 1790, 1799, [7, 1, 5, 8], 'royalist', ['Gözde', 'Yolsuz'], true),
  F('qng', 'h_agui', 'Agui', 'Büyük Sekreter ve General', 'general', 1717, 1790, 1797, [7, 8, 5, 5], 'royalist', ['Sancak Komutanı']),
  F('qng', 'h_linzexu', 'Lin Zexu', 'İmparatorluk Komiseri', 'minister', 1785, 1838, 1850, [9, 3, 5, 7], 'clerical', ['Bozulmaz', 'Afyon Karşıtı']),
  F('qng', 'h_zengguofan', 'Zeng Guofan', 'Vali ve Komutan', 'general', 1811, 1852, 1872, [8, 8, 5, 6], 'clerical', ['Kendini Güçlendirme']),
  F('qng', 'h_zuo', 'Zuo Zongtang', 'General', 'general', 1812, 1860, 1885, [7, 9, 4, 5], 'clerical', ['Sincan Fatihi']),
  F('qng', 'h_gong', 'Prens Gong', 'Zongli Yamen Başkanı', 'minister', 1833, 1860, 1898, [7, 1, 8, 5], 'liberal', ['Reformcu']),
  F('qng', 'h_lihongzhang', 'Li Hongzhang', 'Vali ve Diplomat', 'minister', 1823, 1860, 1901, [8, 6, 8, 7], 'liberal', ['Kendini Güçlendirme']),
  F('qng', 'h_zhang', 'Zhang Zhidong', 'Vali', 'minister', 1837, 1880, 1909, [8, 2, 5, 7], 'liberal', ['Sanayileştirici']),
  F('qng', 'h_kang', 'Kang Youwei', 'Reformcu Âlim', 'leader', 1858, 1895, 1927, [6, 1, 5, 4], 'liberal', ['Yüz Gün Reformu']),

  // ── JAPONYA ──
  F('jpn', 'h_sadanobu', 'Matsudaira Sadanobu', 'Baş Rōjū', 'minister', 1759, 1790, 1829, [8, 2, 5, 8], 'royalist', ['Kansei Reformları']),
  F('jpn', 'h_mizuno', 'Mizuno Tadakuni', 'Baş Rōjū', 'minister', 1794, 1834, 1851, [7, 2, 4, 7], 'royalist', ['Tenpō Reformları']),
  F('jpn', 'h_abe', 'Abe Masahiro', 'Baş Rōjū', 'minister', 1819, 1843, 1857, [7, 2, 7, 6], 'royalist', ['Uzlaştırıcı']),
  F('jpn', 'h_ii', 'Ii Naosuke', 'Tairō', 'minister', 1815, 1858, 1860, [7, 4, 6, 5], 'royalist', ['Sert Disiplin'], true),
  F('jpn', 'h_saigo', 'Saigō Takamori', 'Samuray Komutanı', 'general', 1828, 1864, 1877, [5, 9, 5, 3], 'bonapartist', ['Son Samuray'], true),
  F('jpn', 'h_okubo', 'Ōkubo Toshimichi', 'Devlet Adamı', 'minister', 1830, 1866, 1878, [9, 3, 7, 7], 'liberal', ['Meiji Reformcusu'], true),
  F('jpn', 'h_ito', 'Itō Hirobumi', 'Devlet Adamı', 'minister', 1841, 1868, 1909, [9, 2, 9, 7], 'liberal', ['Anayasacı'], true),
  F('jpn', 'h_yamagata', 'Yamagata Aritomo', 'General', 'general', 1838, 1868, 1922, [8, 8, 5, 5], 'bonapartist', ['Askerî Reformcu']),
  F('jpn', 'h_itagaki', 'Itagaki Taisuke', 'Halk Hakları Önderi', 'leader', 1837, 1874, 1919, [6, 4, 6, 4], 'liberal', ['Hürriyetçi']),
  F('jpn', 'h_togo', 'Tōgō Heihachirō', 'Amiral', 'admiral', 1848, 1890, 1934, [6, 10, 5, 4], 'bonapartist', ['Deniz Dehası']),
];


// ── HANEDAN ÜYELERİ (veraset sırasına girer; doğum yılında bebek olarak eklenir) ──
const R = (
  nationId: string,
  id: string,
  name: string,
  title: string,
  born: number,
  died: number,
  stats: [number, number, number, number],
  traits: string[],
  violent = false,
  role: Character['role'] = 'heir'
): HistoricalFigure => ({ ...F(nationId, id, name, title, role, born, Math.max(1790, born), died, stats, 'royalist', traits, violent), dynasty: true });

export const ROYAL_FIGURES: HistoricalFigure[] = [
  R('gbr', 'r_york', 'Frederick (York Dükü)', 'Prens', 1763, 1827, [5, 5, 4, 3], ['Ordu Başkomutanı'], false, 'general'),
  R('gbr', 'r_william4', 'William (Clarence Dükü)', 'Prens', 1765, 1837, [5, 5, 5, 4], ['Denizci Kral']),
  R('gbr', 'r_kent', 'Edward (Kent Dükü)', 'Prens', 1767, 1820, [4, 5, 4, 3], ['Disiplinli']),
  R('gbr', 'r_victoria', 'Victoria', 'Prenses', 1819, 1901, [7, 3, 7, 6], ['İmparatorluk Simgesi']),
  R('gbr', 'r_edward7', 'Albert Edward', 'Galler Prensi', 1841, 1910, [5, 3, 8, 4], ['Zevk Düşkünü']),
  R('aut', 'r_ferdinand1', 'Ferdinand', 'Arşidük', 1793, 1875, [2, 1, 3, 2], ['Hastalıklı']),
  R('aut', 'r_franzjoseph', 'Franz Joseph', 'Arşidük', 1830, 1916, [6, 5, 5, 5], ['Gelenekçi', 'Çalışkan']),
  R('pru', 'r_fw4', 'Friedrich Wilhelm (IV)', 'Prens', 1795, 1861, [5, 3, 5, 4], ['Romantik']),
  R('pru', 'r_wilhelm1', 'Wilhelm', 'Prens', 1797, 1888, [6, 7, 5, 5], ['Asker Kral']),
  R('pru', 'r_friedrich3', 'Friedrich', 'Prens', 1831, 1888, [6, 6, 6, 5], ['Liberal Prens']),
  R('pru', 'r_wilhelm2', 'Wilhelm (II)', 'Prens', 1859, 1941, [5, 5, 4, 4], ['Hırslı']),
  R('rus', 'r_alexander1', 'Aleksandr Pavloviç', 'Grandük', 1777, 1825, [7, 5, 8, 5], ['Esrarengiz']),
  R('rus', 'r_konstantin', 'Konstantin Pavloviç', 'Grandük', 1779, 1831, [4, 6, 3, 3], ['Sert Disiplin']),
  R('rus', 'r_nicholas1', 'Nikolay Pavloviç', 'Grandük', 1796, 1855, [6, 6, 5, 5], ['Otokrat']),
  R('rus', 'r_alexander2', 'Aleksandr Nikolayeviç', 'Çareviç', 1818, 1881, [7, 4, 6, 6], ['Özgürleştirici'], true),
  R('rus', 'r_alexander3', 'Aleksandr Aleksandroviç', 'Çareviç', 1845, 1894, [6, 4, 5, 6], ['Barış Yapıcı']),
  R('rus', 'r_nicholas2', 'Nikolay Aleksandroviç', 'Çareviç', 1868, 1918, [4, 3, 5, 3], ['Kararsız'], true),
  R('ott', 'r_abdulmecid', 'Abdülmecid', 'Şehzade', 1823, 1861, [6, 3, 6, 4], ['Tanzimatçı']),
  R('ott', 'r_abdulaziz', 'Abdülaziz', 'Şehzade', 1830, 1876, [5, 4, 5, 3], ['Bahriye Tutkunu'], true),
  R('ott', 'r_murad5', 'Murad', 'Şehzade', 1840, 1904, [5, 2, 5, 4], ['Hassas']),
  R('ott', 'r_abdulhamid2', 'Abdülhamid', 'Şehzade', 1842, 1918, [8, 3, 7, 6], ['Kurnaz', 'Hafiye Ağı']),
  R('esp', 'r_carlos', 'Carlos María Isidro', 'İnfante', 1788, 1855, [4, 4, 3, 3], ['Gelenekçi']),
  R('esp', 'r_isabel2', 'Isabel', 'İnfanta', 1830, 1904, [4, 2, 4, 3], ['Savurgan']),
  R('esp', 'r_alfonso12', 'Alfonso', 'Asturias Prensi', 1857, 1885, [6, 4, 6, 5], ['Restorasyon']),
  R('qng', 'r_minning', 'Prens Minning', 'İmparatorluk Prensi', 1782, 1850, [5, 4, 4, 6], ['Tutumlu']),
  R('qng', 'r_yizhu', 'Prens Yizhu', 'İmparatorluk Prensi', 1831, 1861, [4, 3, 4, 3], ['Hastalıklı']),
  R('qng', 'r_zaitian', 'Prens Zaitian', 'İmparatorluk Prensi', 1871, 1908, [5, 2, 4, 4], ['Reformcu']),
  R('jpn', 'r_ieyoshi', 'Tokugawa Ieyoshi', 'Şogun Varisi', 1793, 1853, [4, 3, 4, 4], ['Silik']),
  R('jpn', 'r_iesada', 'Tokugawa Iesada', 'Şogun Varisi', 1824, 1858, [2, 1, 2, 2], ['Hastalıklı']),
  R('jpn', 'r_yoshinobu', 'Tokugawa Yoshinobu', 'Hitotsubashi Kolu', 1837, 1913, [7, 5, 6, 5], ['Son Şogun']),
  R('fra', 'r_louisphilippe', 'Louis-Philippe (Orléans)', 'Chartres Dükü', 1773, 1850, [7, 5, 7, 7], ['Burjuva Prens']),
];

// Var olan başlangıç karakterlerinin gerçek ölüm yılları (doğal ölümler zorlanır, şiddetli ölümler zorlanmaz)
export const START_CHARACTER_DEATHS: Record<string, { died: number; violent?: boolean }> = {
  c_louis: { died: 1793, violent: true },
  c_dauphin: { died: 1795 },
  c_lafayette: { died: 1834 },
  c_napoleon: { died: 1821 },
  c_talleyrand: { died: 1838 },
  c_robespierre: { died: 1794, violent: true },
  g_george: { died: 1820 },
  g_prince: { died: 1830 },
  g_pitt: { died: 1806 },
  g_well: { died: 1852 },
  o_selim: { died: 1808, violent: true },
  o_mustafa: { died: 1808, violent: true },
  o_cezayirli: { died: 1790 },
  ru_cat: { died: 1796 },
  ru_pavel: { died: 1801, violent: true },
  ru_suvorov: { died: 1800 },
  q_ql: { died: 1799 },
  q_yongyan: { died: 1820 },
  a_leopold: { died: 1792 },
  a_franz: { died: 1835 },
  a_charles: { died: 1847 },
  p_fw2: { died: 1797 },
  p_fw3: { died: 1840 },
  p_blucher: { died: 1819 },
  e_carlos: { died: 1819 },
  e_fernando: { died: 1833 },
  e_florida: { died: 1808 },
  u_gw: { died: 1799 },
  u_ham: { died: 1804, violent: true },
};

// 1790 başındaki kabineler (karakter id'leri)
export const START_CABINETS: Record<string, Partial<Record<CabinetSlot, string>>> = {
  fra: { chancellor: 'h_necker', treasurer: 'h_lambert', foreign: 'h_montmorin', interior: 'h_saintpriest' },
  gbr: { chancellor: 'g_pitt', treasurer: 'h_dundas', foreign: 'h_leeds', interior: 'h_grenville' },
  ott: { chancellor: 'o_cezayirli', interior: 'h_kocayusuf' },
  rus: { chancellor: 'h_potemkin', foreign: 'h_bezborodko', treasurer: 'h_vyazemsky' },
  aut: { chancellor: 'h_kaunitz', foreign: 'h_cobenzl', treasurer: 'h_zinzendorf', interior: 'h_kolowrat1' },
  pru: { chancellor: 'h_bischoffwerder', foreign: 'h_hertzberg', interior: 'h_wollner' },
  esp: { chancellor: 'e_florida', treasurer: 'h_lerena', interior: 'h_campomanes' },
  usa: { chancellor: 'h_adams', treasurer: 'u_ham', foreign: 'h_jefferson', interior: 'h_knox' },
  qng: { chancellor: 'h_heshen' },
  jpn: { chancellor: 'h_sadanobu' },
};

// ─────────────────────────────────────────────────────────────────────────────
// Çıkar grupları
// ─────────────────────────────────────────────────────────────────────────────

type FactionSeed = Omit<PoliticalFaction, 'leaderName'> & { leaderName?: string };
const fac = (
  id: IdeologyId,
  name: string,
  clout: number,
  approval: number,
  inGovernment: boolean,
  agenda: string,
  leaderName?: string
): FactionSeed => ({ id, name, clout, approval, inGovernment, agenda, leaderName });

export const NATION_FACTIONS: Record<string, FactionSeed[]> = {
  gbr: [
    fac('royalist', 'Tory Partisi', 42, 74, true, 'Deniz üstünlüğü, güçlü maliye ve Taç.', 'William Pitt'),
    fac('liberal', 'Whig Partisi', 32, 58, false, 'Ticari serbesti ve parlamento reformu.', 'Charles James Fox'),
    fac('clerical', 'Anglikan Kilisesi', 12, 62, true, 'Resmî kilisenin ayrıcalıkları ve ahlak düzeni.'),
    fac('labor', 'Radikaller ve İşçiler', 14, 44, false, 'Seçim reformu, basın özgürlüğü ve ücretler.', 'Thomas Paine'),
  ],
  ott: [
    fac('royalist', 'Yeniçeri ve Muhafazakârlar', 38, 52, false, 'Kadim düzeni ve ocak imtiyazlarını koru.', 'Ocak Ağaları'),
    fac('liberal', 'Nizam-ı Cedid Reformcuları', 28, 74, true, 'Modern ordu, mühendishane ve mali ıslahat.'),
    fac('clerical', 'İlmiye Sınıfı', 18, 64, true, 'Şer’i hukuk, medrese ve vakıflar.', 'Şeyhülislam'),
    fac('bonapartist', 'Âyanlar ve Taşra Paşaları', 10, 50, false, 'Taşra özerkliği, iltizam ve yerel ordular.'),
    fac('labor', 'Esnaf ve Loncalar', 6, 48, false, 'Narh, lonca imtiyazları ve ucuz ekmek.'),
  ],
  rus: [
    fac('royalist', 'Saray ve Soylular', 40, 70, true, 'Otokrasi ve soylu ayrıcalıkları.'),
    fac('clerical', 'Ortodoks Sinod', 16, 66, true, 'Ortodoksluk ve kilise toprakları.'),
    fac('bonapartist', 'Muhafız Alayları', 20, 62, false, 'Ordunun ayrıcalıkları ve yayılma.'),
    fac('liberal', 'Aydınlanmacı Soylular', 12, 50, false, 'Hukuk reformu ve eğitim.'),
    fac('labor', 'Serfler ve Kazaklar', 12, 34, false, 'Serfliğin hafifletilmesi ve toprak.'),
  ],
  aut: [
    fac('royalist', 'Habsburg Sarayı ve Aristokrasi', 38, 68, true, 'Hanedan bütünlüğü ve soylu ayrıcalıkları.'),
    fac('clerical', 'Katolik Kilisesi', 20, 58, true, 'Kilise hakları ve dini eğitim.'),
    fac('liberal', 'Josephçi Bürokratlar', 18, 60, false, 'Merkezî idare, hoşgörü ve eğitim.'),
    fac('bonapartist', 'Hofkriegsrat ve Ordu', 14, 62, false, 'Ordu bütçesi ve sınır güvenliği.'),
    fac('labor', 'Köylüler ve Zanaatkârlar', 10, 40, false, 'Angaryanın kaldırılması ve ucuz ekmek.'),
  ],
  pru: [
    fac('royalist', 'Junkerler', 36, 70, true, 'Toprak soyluluğu ve krala sadakat.'),
    fac('bonapartist', 'Subay Kolordusu', 26, 72, true, 'Ordu önceliği ve disiplin.'),
    fac('clerical', 'Lüteriyen Kilisesi', 12, 60, false, 'Kilise düzeni ve sansür.'),
    fac('liberal', 'Reformcu Bürokratlar', 16, 54, false, 'İdari reform, eğitim ve serbest ticaret.'),
    fac('labor', 'Köylüler ve Kentliler', 10, 40, false, 'Toprak reformu ve kent hakları.'),
  ],
  esp: [
    fac('royalist', 'Saray ve Grandeler', 36, 66, true, 'Taç, soyluluk ve sömürge geliri.'),
    fac('clerical', 'Kilise ve Engizisyon', 26, 64, true, 'Katolik birlik ve kilise mülkü.'),
    fac('liberal', 'Aydınlanmacılar', 14, 52, false, 'Ekonomik reform ve eğitim.'),
    fac('bonapartist', 'Ordu Subayları', 12, 54, false, 'Ordu bütçesi ve sömürge savunması.'),
    fac('labor', 'Halk ve Loncalar', 12, 42, false, 'Ucuz ekmek ve vergi indirimi.'),
  ],
  usa: [
    fac('liberal', 'Federalistler', 40, 68, true, 'Güçlü federal hükümet, ulusal banka ve ticaret.', 'Alexander Hamilton'),
    fac('jacobin', 'Cumhuriyetçiler (Jefferson)', 30, 64, true, 'Eyalet hakları, çiftçiler ve sınırlı hükümet.', 'Thomas Jefferson'),
    fac('royalist', 'Güney Plantasyon Sahipleri', 14, 58, false, 'Plantasyon ekonomisi ve yerel düzen.'),
    fac('labor', 'Çiftçiler ve Zanaatkârlar', 10, 50, false, 'Ucuz toprak ve düşük vergi.'),
    fac('clerical', 'Evanjelik Kiliseler', 6, 56, false, 'Ahlak ve din eğitimi.'),
  ],
  qng: [
    fac('royalist', 'Mançu Sancak Soyluları', 36, 72, true, 'Hanedan ayrıcalıkları ve sancak ordusu.'),
    fac('clerical', 'Konfüçyüsçü Âlimler', 28, 68, true, 'Sınav sistemi ve geleneksel düzen.'),
    fac('liberal', 'Reformcu Memurlar', 12, 48, false, 'İdari ıslahat ve yolsuzlukla mücadele.'),
    fac('bonapartist', 'Yeşil Sancak Ordusu', 12, 54, false, 'Ordu maaşları ve sınır seferleri.'),
    fac('labor', 'Köylüler ve Gizli Tarikatlar', 12, 36, false, 'Vergi indirimi ve toprak.'),
  ],
  jpn: [
    fac('royalist', 'Tokugawa Bakufu', 42, 70, true, 'Şogunluk düzeni ve kapalı ülke politikası.'),
    fac('bonapartist', 'Tozama Daimyōları ve Samuraylar', 22, 52, false, 'Han özerkliği ve samuray maaşları.'),
    fac('clerical', 'Kokugaku ve Şinto Çevreleri', 12, 56, false, 'İmparator ve yerli gelenek.'),
    fac('liberal', 'Rangaku Âlimleri', 10, 50, false, 'Batı bilimi ve tıp.'),
    fac('labor', 'Tüccarlar ve Köylüler', 14, 44, false, 'Pirinç fiyatı ve vergi indirimi.'),
  ],
};

export function getDefaultFactions(government: string, rulerName: string): FactionSeed[] {
  if (government === 'republic') {
    return [
      fac('liberal', 'Cumhuriyetçiler ve Tüccarlar', 46, 68, true, 'Ticaret, anayasal düzen ve büyüme.', rulerName),
      fac('royalist', 'Muhafazakâr Aileler', 24, 54, false, 'İstikrar ve gelenek.'),
      fac('labor', 'Zanaatkârlar ve Çiftçiler', 16, 50, false, 'Ucuz ekmek ve adil vergi.'),
      fac('clerical', 'Din Adamları', 14, 56, false, 'Toplumsal düzen ve din eğitimi.'),
    ];
  }
  return [
    fac('royalist', 'Saray ve Aristokrasi', 40, 68, true, 'Tahtın otoritesi ve sınır güvenliği.'),
    fac('clerical', 'Din Adamları', 20, 64, false, 'Toplumsal düzen ve din eğitimi.'),
    fac('bonapartist', 'Ordu ve Subaylar', 14, 58, false, 'Ordu bütçesi ve sefer ganimeti.'),
    fac('liberal', 'Reformcular ve Tüccarlar', 14, 48, false, 'Vergi ve eğitim reformu.'),
    fac('labor', 'Köylüler ve Esnaf', 12, 42, false, 'Ucuz ekmek ve vergi indirimi.'),
  ];
}

// Zamanla doğan yeni gruplar
export const FACTION_TIMELINE: Array<{ nationId: string; year: number; faction: FactionSeed }> = [
  { nationId: 'fra', year: 1797, faction: fac('bonapartist', 'Bonapartistler', 8, 60, false, 'Güçlü yürütme, ordu ve hukuk düzeni.') },
  { nationId: 'aut', year: 1840, faction: fac('jacobin', 'Milliyetçi Hareketler', 6, 40, false, 'Uluslara özerklik ve anayasa.') },
  { nationId: 'pru', year: 1848, faction: fac('jacobin', 'Alman Birlikçileri', 8, 50, false, 'Birleşik Almanya ve anayasa.') },
  { nationId: 'ott', year: 1865, faction: fac('jacobin', 'Yeni Osmanlılar', 6, 52, false, 'Meşrutiyet, meclis ve hürriyet.') },
  { nationId: 'rus', year: 1860, faction: fac('jacobin', 'Narodnikler', 6, 34, false, 'Köylü sosyalizmi ve devrim.') },
  { nationId: 'esp', year: 1810, faction: fac('jacobin', 'Cádiz Liberalleri', 8, 52, false, 'Anayasa ve ulusal egemenlik.') },
  { nationId: 'jpn', year: 1858, faction: fac('jacobin', 'Sonnō Jōi Hareketi', 8, 50, false, 'İmparatoru yücelt, yabancıları kov.') },
  { nationId: 'qng', year: 1850, faction: fac('jacobin', 'Taiping ve İsyancılar', 8, 30, false, 'Hanedanın devrilmesi.') },
  { nationId: 'usa', year: 1854, faction: fac('bonapartist', 'Birlik Ordusu Subayları', 6, 56, false, 'Birliğin korunması ve ordu.') },
];

// ─────────────────────────────────────────────────────────────────────────────
// Ülkelere göre isim havuzları (rastgele üretilen devlet adamları ve eşler için)
// ─────────────────────────────────────────────────────────────────────────────

export const EXTRA_NAME_POOLS: Record<string, { first: string[]; spouse: string[]; last: string[] }> = {
  german: {
    first: ['Friedrich', 'Karl', 'Wilhelm', 'Heinrich', 'Ludwig', 'Johann', 'Georg', 'August', 'Otto', 'Ernst'],
    spouse: ['Luise', 'Charlotte', 'Wilhelmine', 'Augusta', 'Sophie', 'Amalie', 'Therese'],
    last: ['von Arnim', 'von Below', 'von Dohna', 'von Schrötter', 'von Zedlitz', 'von Kleist', 'Hagen', 'Brandt', 'Weber'],
  },
  austrian: {
    first: ['Franz', 'Joseph', 'Anton', 'Leopold', 'Karl', 'Ferdinand', 'Johann', 'Maximilian'],
    spouse: ['Maria Theresia', 'Josepha', 'Leopoldine', 'Elisabeth', 'Franziska', 'Karoline'],
    last: ['von Auersperg', 'von Liechtenstein', 'Esterházy', 'Batthyány', 'von Kinsky', 'von Harrach', 'Pálffy', 'von Lobkowitz'],
  },
  italian: {
    first: ['Giuseppe', 'Carlo', 'Francesco', 'Vittorio', 'Luigi', 'Antonio', 'Pietro', 'Giovanni'],
    spouse: ['Maria', 'Teresa', 'Caterina', 'Giulia', 'Francesca', 'Lucia'],
    last: ['Balbo', 'Ricasoli', 'Lanza', 'Doria', 'Spinola', 'Colonna', 'Orsini', 'Visconti'],
  },
  spanish: {
    first: ['José', 'Francisco', 'Manuel', 'Antonio', 'Juan', 'Pedro', 'Luis', 'Fernando'],
    spouse: ['María Luisa', 'Isabel', 'Josefa', 'Carlota', 'Teresa', 'Mercedes'],
    last: ['de Urquijo', 'de Saavedra', 'de Cevallos', 'Martínez', 'de Toreno', 'de la Rosa', 'Bravo Murillo', 'Ruiz'],
  },
  portuguese: {
    first: ['João', 'José', 'Pedro', 'Luís', 'António', 'Francisco', 'Manuel'],
    spouse: ['Maria', 'Carlota', 'Leopoldina', 'Ana', 'Isabel'],
    last: ['de Sousa Coutinho', 'de Melo', 'da Costa', 'de Saldanha', 'de Palmela', 'Cabral'],
  },
  dutch: {
    first: ['Willem', 'Johan', 'Pieter', 'Jan', 'Hendrik', 'Cornelis', 'Gijsbert'],
    spouse: ['Wilhelmina', 'Anna', 'Sophie', 'Catharina', 'Johanna'],
    last: ['van Hogendorp', 'van de Spiegel', 'Thorbecke', 'van Hall', 'van Maanen', 'de Jonge'],
  },
  nordic: {
    first: ['Gustav', 'Carl', 'Axel', 'Fredrik', 'Christian', 'Niels', 'Erik', 'Johan'],
    spouse: ['Sofia', 'Ulrika', 'Lovisa', 'Charlotta', 'Ingrid', 'Karoline'],
    last: ['Bernstorff', 'Wachtmeister', 'Stedingk', 'Armfelt', 'Bille', 'Rosenkrantz', 'Lagerbjelke'],
  },
  polish: {
    first: ['Stanisław', 'Józef', 'Adam', 'Ignacy', 'Tadeusz', 'Hugo', 'Kazimierz'],
    spouse: ['Izabela', 'Maria', 'Anna', 'Konstancja', 'Barbara'],
    last: ['Potocki', 'Czartoryski', 'Małachowski', 'Kołłątaj', 'Sapieha', 'Zamoyski', 'Radziwiłł'],
  },
  russian: {
    first: ['Aleksandr', 'Nikolay', 'Pyotr', 'Mihail', 'Dmitri', 'Sergey', 'Ivan', 'Pavel'],
    spouse: ['Yelizaveta', 'Mariya', 'Anna', 'Yekaterina', 'Olga', 'Natalya'],
    last: ['Kochubey', 'Stroganov', 'Novosiltsev', 'Golitsyn', 'Lopuhin', 'Panin', 'Vorontsov', 'Kurakin'],
  },
  english: {
    first: ['George', 'Edward', 'William', 'Henry', 'Charles', 'Robert', 'James', 'Thomas'],
    spouse: ['Charlotte', 'Elizabeth', 'Anne', 'Catherine', 'Mary', 'Harriet'],
    last: ['Addington', 'Wyndham', 'Stanhope', 'Lowther', 'Cavendish', 'Talbot', 'Harcourt', 'Bathurst'],
  },
  american: {
    first: ['John', 'James', 'William', 'Samuel', 'Thomas', 'Benjamin', 'Josiah', 'Nathaniel'],
    spouse: ['Abigail', 'Martha', 'Dolley', 'Elizabeth', 'Mary', 'Sarah'],
    last: ['Pickering', 'Wolcott', 'Dexter', 'Gallatin', 'Pinckney', 'Randolph', 'Livingston', 'Ellsworth'],
  },
  french: {
    first: ['Henri', 'Charles', 'Jean-Baptiste', 'Louis', 'François', 'Philippe', 'Pierre', 'Étienne'],
    spouse: ['Charlotte', 'Joséphine', 'Claire', 'Adélaïde', 'Marguerite', 'Sophie', 'Louise'],
    last: ['de Clermont', 'Duport', 'Lameth', 'Barnave', 'Roland', 'Clavière', 'Lebrun', 'Mercier'],
  },
  ottoman: {
    first: ['Ahmed', 'Mehmed', 'Mustafa', 'Halil', 'İbrahim', 'Reşid', 'Süleyman', 'Yusuf', 'Hüseyin', 'Ali'],
    spouse: ['Ayşe', 'Hatice', 'Mihrişah', 'Fatma', 'Esma', 'Zeynep'],
    last: ['Paşa', 'Efendi', 'Bey', 'Ağa', 'Çelebi'],
  },
  persian: {
    first: ['Mirza Ali', 'Hacı İbrahim', 'Mirza Abbas', 'Fethali', 'Mirza Taki', 'Hüseyin Kuli', 'Muhammed'],
    spouse: ['Fatma', 'Zahra', 'Mahdokht', 'Şirin', 'Gülbahar'],
    last: ['Han', 'Mirza', 'Bey', 'Kaçar', 'Efşar'],
  },
  arab: {
    first: ['Abdullah', 'Suud', 'Faysal', 'Said', 'Ahmed', 'Halid', 'Türki', 'Ömer'],
    spouse: ['Nura', 'Fatma', 'Ayşe', 'Leyla', 'Meryem'],
    last: ['bin Abdülaziz', 'bin Suud', 'bin Said', 'el-Busaidi', 'bin Muhammed', 'el-Rakşi'],
  },
  indian: {
    first: ['Nana', 'Mahadji', 'Yashwantrao', 'Daulat', 'Raghunath', 'Bajirao', 'Ranjit', 'Purnaiah'],
    spouse: ['Ahilya', 'Lakshmi', 'Tulsi', 'Radha', 'Jind'],
    last: ['Phadnavis', 'Scindia', 'Holkar', 'Gaekwad', 'Bhonsle', 'Singh', 'Rao'],
  },
  chinese: {
    first: ['Wang', 'Liu', 'Zhang', 'Chen', 'Li', 'Zhao', 'Sun', 'Hu'],
    spouse: ['Xiaoyu', 'Meilan', 'Hong', 'Jing', 'Lian'],
    last: ['Jie', 'Wenzhong', 'Guangyuan', 'Linshu', 'Zhenyu', 'Hanchang'],
  },
  japanese: {
    first: ['Matsudaira', 'Hotta', 'Kuze', 'Andō', 'Itakura', 'Doi', 'Ōkōchi', 'Makino'],
    spouse: ['Atsuhime', 'Kazunomiya', 'Sachiko', 'Tomiko', 'Haruko'],
    last: ['Nobuakira', 'Masayoshi', 'Hirochika', 'Nobumasa', 'Katsukiyo', 'Toshitsura'],
  },
  korean: {
    first: ['Kim', 'Yi', 'Park', 'Jeong', 'Hong', 'Choe', 'Yun'],
    spouse: ['Hyegyeong', 'Sunwon', 'Myeongseong', 'Jeongsun'],
    last: ['Jong-su', 'Jo-sun', 'Byeong-hak', 'Gu-yeong', 'Jae-gyu', 'Si-mun'],
  },
  seasian: {
    first: ['Chao Phraya', 'Phraya', 'Luang', 'Nguyễn', 'Trần', 'Lê', 'Maha', 'U'],
    spouse: ['Amarin', 'Sri Sunthon', 'Ngọc Hân', 'Thị Lan', 'Me Nu'],
    last: ['Chakri', 'Surasi', 'Văn Thành', 'Văn Nhạc', 'Thiri', 'Kyaw', 'Bandula'],
  },
  african: {
    first: ['Usman', 'Muhammad', 'Abdullahi', 'Tewodros', 'Ras Mikael', 'Ras Ali', 'Garcia', 'Afonso'],
    spouse: ['Nana Asma', 'Menen', 'Mentewab', 'Ana', 'Hauwa'],
    last: ['dan Fodio', 'Bello', 'Sehul', 'Gugsa', 'Mvemba', 'Nkanga', 'Ibn Sulayman'],
  },
  native: {
    first: ['Kara Bulut', 'Gök Kurt', 'Uzun Ok', 'Kızıl Bulut', 'Oturan Boğa', 'Beyaz Kartal', 'Yalnız Ayı'],
    spouse: ['Yağmur Kadın', 'Sabah Yıldızı', 'Beyaz Geyik', 'Gümüş Su'],
    last: [''],
  },
};

export const NATION_NAME_POOL: Record<string, string> = {
  fra: 'french', gbr: 'english', usa: 'american', ott: 'ottoman', rus: 'russian',
  aut: 'austrian', pru: 'german', bav: 'german', sax: 'german', swi: 'german',
  esp: 'spanish', por: 'portuguese', ned: 'dutch', swe: 'nordic', den: 'nordic', pol: 'polish',
  pie: 'italian', ven: 'italian', pap: 'italian', nap: 'italian',
  per: 'persian', afg: 'persian', buk: 'persian', naj: 'arab', oma: 'arab', mor: 'arab',
  mar: 'indian', mys: 'indian', sik: 'indian', qng: 'chinese', jpn: 'japanese', kor: 'korean',
  sia: 'seasian', dai: 'seasian', bur: 'seasian', eth: 'african', waf: 'african', saf: 'african', wna: 'native',
};
