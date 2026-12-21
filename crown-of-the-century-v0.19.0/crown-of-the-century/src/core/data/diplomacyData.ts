import { CasusBelliId } from '../types';

export interface CasusBelliDef {
  id: CasusBelliId;
  name: string;
  shortLabel: string;
  prepTurns: number;
  prepGold: number;
  unpreparedLabel: string;
  preparedPenalty: {
    stability: number;
    legitimacy: number;
    militaryLoyalty: number;
    threat: number;
    provinceCostMult: number;
  };
  unpreparedPenalty: {
    stability: number;
    legitimacy: number;
    militaryLoyalty: number;
    threat: number;
    provinceCostMult: number;
  };
  description: string;
}

export const CASUS_BELLI_DEFS: Record<CasusBelliId, CasusBelliDef> = {
  border_claim: {
    id: 'border_claim',
    name: 'Tarihsel Sınır ve Toprak İddiası',
    shortLabel: 'Sınır İddiası',
    prepTurns: 3,
    prepGold: 55,
    unpreparedLabel: 'Hazırlıksız Sınır Baskını',
    preparedPenalty: {
      stability: -2,
      legitimacy: -1,
      militaryLoyalty: 2,
      threat: 8,
      provinceCostMult: 0.75,
    },
    unpreparedPenalty: {
      stability: -7,
      legitimacy: -6,
      militaryLoyalty: -3,
      threat: 15,
      provinceCostMult: 1.0,
    },
    description:
      'Sınır eyaletleri üzerinde tarihsel ve hukuki hak iddia eder. Hazırlandığında barış masasında eyalet alma maliyeti %25 düşer.',
  },
  trade_dispute: {
    id: 'trade_dispute',
    name: 'Ticaret ve Deniz Hakları Anlaşmazlığı',
    shortLabel: 'Ticaret İhtilafı',
    prepTurns: 2,
    prepGold: 45,
    unpreparedLabel: 'Ani Ticaret Misillemesi',
    preparedPenalty: {
      stability: -1,
      legitimacy: 0,
      militaryLoyalty: 1,
      threat: 6,
      provinceCostMult: 0.95,
    },
    unpreparedPenalty: {
      stability: -6,
      legitimacy: -4,
      militaryLoyalty: -2,
      threat: 12,
      provinceCostMult: 1.05,
    },
    description:
      'Gümrük engelleri, ambargo veya deniz ticaretine müdahaleyi savaş gerekçesi sayar. Tazminat ve ticaret imtiyazı için en düşük tehdit yoludur.',
  },
  regime_liberation: {
    id: 'regime_liberation',
    name: 'Düzen ve Rejim Müdahalesi',
    shortLabel: 'Rejim Müdahalesi',
    prepTurns: 3,
    prepGold: 65,
    unpreparedLabel: 'İdeolojik Ani Müdahale',
    preparedPenalty: {
      stability: -2,
      legitimacy: 1,
      militaryLoyalty: 2,
      threat: 9,
      provinceCostMult: 0.9,
    },
    unpreparedPenalty: {
      stability: -8,
      legitimacy: -6,
      militaryLoyalty: -4,
      threat: 16,
      provinceCostMult: 1.05,
    },
    description:
      'Karşıt yönetim biçimindeki devlete meşruiyet/hürriyet adına müdahale eder; barışta yönetim değişikliği şartı açılmasını kolaylaştırır.',
  },
  colonial_rivalry: {
    id: 'colonial_rivalry',
    name: 'Nüfuz ve Sömürge Rekabeti',
    shortLabel: 'Nüfuz Rekabeti',
    prepTurns: 2,
    prepGold: 50,
    unpreparedLabel: 'Ani Sömürge Çatışması',
    preparedPenalty: {
      stability: -2,
      legitimacy: 0,
      militaryLoyalty: 2,
      threat: 7,
      provinceCostMult: 0.85,
    },
    unpreparedPenalty: {
      stability: -6,
      legitimacy: -5,
      militaryLoyalty: -2,
      threat: 13,
      provinceCostMult: 1.0,
    },
    description:
      'Denizaşırı sömürgeler ve bölgesel nüfuz alanları üzerindeki rekabetten doğan sınırlı savaş gerekçesi.',
  },
  unprovoked_aggression: {
    id: 'unprovoked_aggression',
    name: 'Gerekçesiz Ani Savaş İlanı',
    shortLabel: 'Gerekçesiz Savaş',
    prepTurns: 0,
    prepGold: 0,
    unpreparedLabel: 'Gerekçesiz Ani Saldırı',
    preparedPenalty: {
      stability: -12,
      legitimacy: -10,
      militaryLoyalty: -6,
      threat: 22,
      provinceCostMult: 1.15,
    },
    unpreparedPenalty: {
      stability: -12,
      legitimacy: -10,
      militaryLoyalty: -6,
      threat: 22,
      provinceCostMult: 1.15,
    },
    description:
      'Hiçbir diplomatik gerekçe veya hazırlık olmadan doğrudan saldırı. İç kamuoyunu sarsar, ordu sadakatini düşürür ve komşu büyük güçlerde ciddi koalisyon tepkisi doğurur.',
  },
  coalition_war: {
    id: 'coalition_war',
    name: 'Büyük Güç Denge Koalisyonu',
    shortLabel: 'Koalisyon Savaşı',
    prepTurns: 0,
    prepGold: 0,
    unpreparedLabel: 'Denge Koalisyonu Harekâtı',
    preparedPenalty: {
      stability: 0,
      legitimacy: 3,
      militaryLoyalty: 4,
      threat: 3,
      provinceCostMult: 0.9,
    },
    unpreparedPenalty: {
      stability: 0,
      legitimacy: 3,
      militaryLoyalty: 4,
      threat: 3,
      provinceCostMult: 0.9,
    },
    description:
      'Küresel tehdit seviyesi aşırı yükselen saldırgan devleti durdurmak için kurulan çok taraflı denge savaşı.',
  },
};

export const PREPARABLE_CASUS_BELLI_LIST: CasusBelliId[] = [
  'border_claim',
  'trade_dispute',
  'regime_liberation',
  'colonial_rivalry',
];

export const PEACE_TERM_META = {
  warReparations: {
    label: 'Savaş Tazminatı (4 Yıl)',
    scoreCost: 16,
    threatDelta: 2,
    durationYears: 4,
    description: 'Yenilen devlet 4 yıl boyunca her mevsim hazine gelirinin bir kısmını (22–48A) size öder.',
  },
  goldIndemnity120: {
    label: 'Acil Hazine Ödemesi (120A)',
    scoreCost: 10,
    threatDelta: 1,
    description: 'Barış imzalandığı anda karşı hazineden 120A tahsil edilir.',
  },
  goldIndemnity260: {
    label: 'Ağır Hazine Ödemesi (260A)',
    scoreCost: 22,
    threatDelta: 3,
    description: 'Barış imzalandığı anda karşı hazineden 260A tahsil edilir.',
  },
  tradeConcession: {
    label: 'Zorunlu Ticaret İmtiyazı (4 Yıl)',
    scoreCost: 14,
    threatDelta: 2,
    durationYears: 4,
    description: '4 yıl boyunca gümrük ve ihracat avantajı sağlar; karşı tarafın size uyguladığı ambargoyu kaldırır.',
  },
  humiliate: {
    label: 'Diplomatik Üstünlük ve Prestij',
    scoreCost: 15,
    threatDelta: 2,
    description: 'Rakibin prestijini -25 düşürür, sizin prestijinizi +22 artırır ve tehdit birikimini sınırlı tutar.',
  },
  enforceReform: {
    label: 'Meşrutiyet / Rejim Düzenlemesi',
    scoreCost: 34,
    threatDelta: 4,
    description: 'Karşı devleti kendi hükümet çizginize yakın yeni bir yönetime zorlar (Mutlakiyet ise Meşrutiyete açar).',
  },
};

export const THREAT_COALITION_JOIN_THRESHOLD = 38;
export const THREAT_COALITION_WAR_THRESHOLD = 62;
