import { Nation, WorldState } from '../types';
import { ILLNESS_LIST, pickRandomName } from '../data/politicsData';
import { clamp, computeElectionSupport, getLivingDynastyHeirs } from '../simulation';
import { SEASON_ORDER, WEATHER_LABELS, WeatherState } from '../types';
import { tickDynastyAnnual } from './dynasty';
import { adjustDeathChance, enforceChancellorRule, tickGovernmentAnnual, tickParliamentaryElection } from '../government';

export function advanceCalendar(state: WorldState): void {
  // 4. Advance season, year & annual weather harvest
  const curIdx = SEASON_ORDER.indexOf(state.season);
  if (curIdx === 3) {
    state.season = 'kis';
    state.year += 1;
    // Annual weather harvest roll
    const r = Math.random();
    let weather: WeatherState = 'normal';
    let mult = 1.0;
    if (r < 0.2) {
      weather = 'kurak';
      mult = 0.82;
    } else if (r > 0.75) {
      weather = 'bereketli';
      mult = 1.16;
    }
    state.weather = weather;
    state.weatherMultiplier = mult;
    if (weather !== 'normal') {
      state.chronicle.unshift({
        id: `wx_${state.year}`,
        year: state.year,
        season: state.season,
        category: 'ekonomi',
        text: `${state.year} yılı iklimi: ${WEATHER_LABELS[weather]} hasat sezonu bekleniyor (tarım çarpanı x${mult.toFixed(2)}).`,
      });
    }
    // Age characters, roll illness, death, dynasty births & succession once a year
    for (const n of Object.values(state.nations)) {
      const isPlayer = n.id === state.playerNationId;
      for (const ch of n.characters) {
        if (!ch.alive || ch.exiled) continue;
        ch.age += 1;
        if (ch.age > 55) ch.health = Math.max(6, ch.health - (ch.age > 68 ? 5 : 2));

        // Annual illness chance
        if (!(ch.sickTurns ?? 0) && Math.random() < (ch.age > 60 ? 0.12 : 0.04)) {
          ch.sickTurns = 2 + Math.floor(Math.random() * 2);
          ch.illnessName = ILLNESS_LIST[Math.floor(Math.random() * ILLNESS_LIST.length)];
          if (isPlayer) {
            state.chronicle.unshift({
              id: `ill_${ch.id}_${state.year}`,
              year: state.year,
              season: state.season,
              category: 'politika',
              text: `${ch.name} (${ch.title}) ${ch.illnessName} hastalığına yakalandı.`,
            });
          }
        }

        // Dynasty heir birth chance for married adult dynasty members
        if (
          n.government !== 'republic' &&
          ch.isDynasty &&
          ch.married &&
          ch.age >= 18 &&
          ch.age <= 48 &&
          (ch.childrenCount ?? 0) < 3 &&
          getLivingDynastyHeirs(n).length < 4 &&
          Math.random() < 0.22
        ) {
          ch.childrenCount = (ch.childrenCount ?? 0) + 1;
          const childName = pickRandomName(n.id, 'child', n.dynastyName);
          n.characters.push({
            id: `heir_${n.id}_${state.year}_${Math.floor(Math.random() * 999)}`,
            name: childName,
            title: 'Hanedan Çocuğu',
            role: 'heir',
            age: 0,
            health: 92,
            admin: 4 + Math.floor(Math.random() * 5),
            martial: 3 + Math.floor(Math.random() * 5),
            diplomacy: 4 + Math.floor(Math.random() * 5),
            stewardship: 4 + Math.floor(Math.random() * 5),
            loyalty: 95,
            ideology: ch.ideology,
            traits: ['Hanedan Üyesi'],
            alive: true,
            isDynasty: true,
            plotProgress: 0,
          });
          if (isPlayer) {
            state.chronicle.unshift({
              id: `birth_${state.year}_${Math.random()}`,
              year: state.year,
              season: state.season,
              category: 'politika',
              text: `${n.dynastyName} ailesine yeni veliaht katıldı: ${childName}.`,
            });
          }
        }

        // Natural death check
        const baseDeath = ch.health <= 12 ? 0.55 : ch.age >= 78 ? 0.28 : ch.age >= 68 ? 0.08 : ch.age <= 5 ? 0.02 : 0.008;
        // Tarihî karakterler gerçek ölüm yıllarına yakın ölür (suikast/idam gibi koşullu ölümler hariç)
        const deathChance = adjustDeathChance(ch, state.year, baseDeath);
        if (Math.random() < deathChance) {
          ch.alive = false;
          if (ch.cabinetSlot && n.cabinet) n.cabinet[ch.cabinetSlot] = null;
          ch.cabinetSlot = null;
          if (isPlayer) {
            state.chronicle.unshift({
              id: `die_${ch.id}_${state.year}`,
              year: state.year,
              season: state.season,
              category: 'politika',
              text: `${ch.name} (${ch.title}, ${ch.age}) vefat etti.`,
            });
          }
          if (ch.role === 'ruler') {
            if (n.government === 'republic') {
              const successor = n.characters.find((x) => x.alive && !x.exiled && x.id !== ch.id);
              if (successor) {
                successor.role = 'ruler';
                successor.title = 'Devlet Başkanı';
                successor.loyalty = 100;
              }
            } else {
              const heirs = getLivingDynastyHeirs(n);
              if (heirs.length > 0) {
                const nextRuler = heirs.find((h) => h.role === 'heir') ?? heirs[0];
                nextRuler.role = 'ruler';
                nextRuler.title = 'Hükümdar';
                nextRuler.loyalty = 100;
                n.legitimacy = clamp(n.legitimacy - 4, 15, 100);
                if (isPlayer) {
                  state.chronicle.unshift({
                    id: `succ_${state.year}_${Math.random()}`,
                    year: state.year,
                    season: state.season,
                    category: 'politika',
                    text: `${n.dynastyName} tahtına yeni hükümdar geçti: ${nextRuler.name}.`,
                  });
                }
              } else if (!isPlayer) {
                // Yapay zekâ ülkeleri hükümdarsız kalmasın: yan koldan bir hükümdar tahta çıkar
                installCollateralRuler(n, state.year);
              } else {
                // Oyuncu: oyun bitmez, veraset krizi çıkar. Yan koldan bir hükümdar tahta geçer,
                // ama meşruiyet, istikrar ve prestij sarsılır, darbe riski ve huzursuzluk artar.
                installCollateralRuler(n, state.year);
                n.legitimacy = clamp(n.legitimacy - 15, 10, 100);
                n.stability = clamp(n.stability - 15, 5, 100);
                n.prestige = Math.max(0, n.prestige - 8);
                n.coupRisk = clamp((n.coupRisk ?? 0) + 20, 0, 95);
                for (const p of Object.values(state.provinces)) {
                  if (p.ownerId === n.id) p.unrest = clamp(p.unrest + 8, 0, 100);
                }
                const newRuler = n.characters.find((x) => x.alive && x.role === 'ruler');
                state.chronicle.unshift({
                  id: `succ_crisis_${state.year}_${Math.random()}`,
                  year: state.year,
                  season: state.season,
                  category: 'politika',
                  text: `Veraset krizi: ${n.dynastyName} soyunun ana kolu ${ch.name} ile söndü. Tahta yan koldan ${newRuler?.name ?? 'bir akraba'} geçti (meşruiyet -27, istikrar -15, prestij -8, darbe riski +20, huzursuzluk +8).`,
                });
              }
            }
          }
        }
      }

      // Republic 4-year elections
      if (n.government === 'republic' && state.year >= (n.nextElectionYear ?? state.year + 4)) {
        const sup = computeElectionSupport(n);
        n.electionSupportPct = sup;
        n.nextElectionYear = state.year + 4;
        if (isPlayer) {
          if (sup < 50) {
            state.gameOver = {
              category: 'secim',
              title: 'Seçimi Kaybettiniz',
              reason: `Genel seçimlerde iktidar koalisyonu yalnızca %${sup} destek alabildi ve yönetimi muhalefete devretti.`,
              year: state.year,
              season: state.season,
            };
          } else {
            n.legitimacy = clamp(n.legitimacy + 6, 10, 100);
            n.prestige += 4;
            enforceChancellorRule(state, n, 'genel seçim');
            state.chronicle.unshift({
              id: `elec_${state.year}`,
              year: state.year,
              season: state.season,
              category: 'politika',
              text: `${state.year} genel seçimleri kazanıldı (%${sup} destek). Yeni seçim yılı: ${n.nextElectionYear}.`,
            });
          }
        }
      }
    }
    // Meşruti monarşi meclis seçimleri (kaybeden hükümet düşer, oyun bitmez)
    for (const n of Object.values(state.nations)) {
      if (n.government === 'constitutional_monarchy') tickParliamentaryElection(state, n, computeElectionSupport(n));
    }
    // Tarihî karakterler, yeni gruplar, boş koltuklar, grup önderleri
    tickGovernmentAnnual(state);
    // Hanedan evlilikleri, evlilik teklifleri ve yaşlılık uyarıları
    tickDynastyAnnual(state);
  } else {
    state.season = SEASON_ORDER[curIdx + 1];
  }
  state.turn += 1;
}

// Veliahtsız ölen hükümdarın yerine yan koldan (kuzen vb.) yeni bir hükümdar üretir.
export function installCollateralRuler(n: Nation, year: number): void {
  n.characters.push({
    id: `ruler_${n.id}_${year}_${Math.floor(Math.random() * 999)}`,
    name: pickRandomName(n.id, 'child', n.dynastyName),
    title: 'Hükümdar (Yan Kol)',
    role: 'ruler',
    age: 28 + Math.floor(Math.random() * 14),
    health: 85,
    admin: 3 + Math.floor(Math.random() * 5),
    martial: 3 + Math.floor(Math.random() * 5),
    diplomacy: 3 + Math.floor(Math.random() * 5),
    stewardship: 3 + Math.floor(Math.random() * 5),
    loyalty: 100,
    ideology: 'royalist',
    traits: ['Yan Kol Varisi'],
    alive: true,
    isDynasty: true,
    married: true,
    plotProgress: 0,
  });
  n.legitimacy = clamp(n.legitimacy - 12, 15, 100);
}
