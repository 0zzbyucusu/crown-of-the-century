import { getTraitMods } from '../../traits';
import { POP_GROWTH_NATION, POP_GROWTH_PROVINCE, TIER_LITERACY } from '../../data/history1790';
import { getProvinceTier } from '../../development';
import { getIntegration, NATIONALISM_YEAR } from '../../annexation';
import { clamp, computeUrbanizationPct, getLawOption, getNationProvinces, getNationSocialMods, isGoodUnlocked, round1, getSolBaseline } from '../../simulation';
import { Nation, Province, WorldState } from '../../types';

export function updatePopulation(state: WorldState, n: Nation): Province[] {
  // POP dynamics, goods-to-class coupling, cultural assimilation, epidemics, strikes & migration
  const eduLaw = getLawOption(n, 'education');
  const grainShortage = (n.goodsNet.grain ?? 0) < -2;
  const textileShortage = (n.goodsNet.textiles ?? 0) < -1.5;
  const luxuryShortage = (n.goodsNet.luxury ?? 0) < -1;
  const paperSurplus = (n.goodsNet.paper ?? 0) >= 0;
  const glassSurplus = (n.goodsNet.glass ?? 0) >= 0;
  const glassShortage = (n.goodsNet.glass ?? 0) < -1;
  const rubberActive = isGoodUnlocked(state, n, 'rubber');
  const rubberSurplus = rubberActive && (n.goodsProduced?.rubber ?? 0) > 0 && (n.goodsNet.rubber ?? 0) >= 0;
  const oilActive = isGoodUnlocked(state, n, 'oil');
  const oilSurplus = oilActive && (n.goodsProduced?.oil ?? 0) > 0 && (n.goodsNet.oil ?? 0) >= 0;
  const oilShortage = oilActive && (n.goodsNet.oil ?? 0) < -1.5;
  const elecActive = isGoodUnlocked(state, n, 'electricity');
  const elecSurplus = elecActive && (n.goodsProduced?.electricity ?? 0) > 0 && (n.goodsNet.electricity ?? 0) >= 0;
  const elecShortage = elecActive && (n.goodsNet.electricity ?? 0) < -1;
  const taxBurden = (n.taxPolicy.consumptionTax + n.taxPolicy.landTax) / 100;
  const accepted = n.acceptedCultures ?? [];
  const primaryCulture = accepted[0] ?? state.provinces[n.capitalProvinceId]?.cultureMix?.[0]?.name ?? '';
  const tolerantChurch = n.laws.church === 'tolerance' || n.laws.church === 'secular_state';
  const isPlayer = n.id === state.playerNationId;
  const socialMods = getNationSocialMods(n);

  const nationProvs = getNationProvinces(state, n.id);
  for (const p of nationProvs) {
    p.migrationNet = 0;
    const hospitalLvl = p.buildings.find((b) => b.id === 'hospital')?.level ?? 0;
    const schoolLvl = p.buildings.find((b) => b.id === 'school')?.level ?? 0;
    const uniLvl = p.buildings.find((b) => b.id === 'university')?.level ?? 0;
    const factoryLvl = p.buildings.find((b) => b.id === 'factory')?.level ?? 0;
    const workshopLvl = p.buildings.find((b) => b.id === 'workshop')?.level ?? 0;
    // Yerel toplum binaları: karakol, ibadethane ve kışla radikalliği yatıştırır; konutlar işçiyi rahatlatır
    const policeLvl = p.buildings.find((b) => b.id === 'police_station')?.level ?? 0;
    const worshipLvl = p.buildings.find((b) => b.id === 'place_of_worship')?.level ?? 0;
    const barracksLvl = p.buildings.find((b) => b.id === 'barracks')?.level ?? 0;
    const housingLvl = Math.min(2, p.buildings.find((b) => b.id === 'workers_housing')?.level ?? 0);
    const localCalm = policeLvl * 0.8 + worshipLvl * 0.5 + barracksLvl * 0.3;
    if ((p.buildings.find((b) => b.id === 'telegraph_office')?.level ?? 0) > 0) p.autonomy = Math.max(0, p.autonomy - 1);

    const litGain = Math.max(
      0.04,
      (n.taxPolicy.educationBudget / 120 +
        (eduLaw?.literacyGrowth ?? 0.1) +
        p.educationAccess / 200 +
        (paperSurplus ? 0.1 : 0)) *
        0.45 +
        socialMods.literacy
    );
    const modernHealthBonus = (glassSurplus ? 0.35 : 0) + (elecSurplus ? 0.55 : 0);
    const healthBoost = (n.taxPolicy.healthBudget - 30) * 0.08 + hospitalLvl * 1.4 + modernHealthBonus;
    p.healthLevel = clamp(Math.round(p.healthLevel + healthBoost * 0.35), 18, 96);

    // Epidemic lifecycle (Kolera / Tifüs / Veba)
    if ((p.epidemicTurns ?? 0) > 0) {
      p.epidemicTurns = Math.max(0, (p.epidemicTurns ?? 1) - (hospitalLvl > 0 ? 2 : 1));
      if (p.epidemicTurns === 0) {
        if (isPlayer) {
          state.chronicle.unshift({
            id: `epi_end_${p.id}_${state.turn}`,
            year: state.year,
            season: state.season,
            category: 'toplum',
            text: `${p.name}: ${p.epidemicName ?? 'Salgın'} sona erdi.`,
          });
        }
        p.epidemicName = undefined;
      }
    } else {
      const urban = p.urbanizationPct ?? computeUrbanizationPct(p);
      const risk =
        (p.healthLevel < 44 ? 0.012 : p.healthLevel < 56 ? 0.004 : 0.001) +
        (urban > 45 ? 0.005 : 0) +
        (p.hasPort ? 0.003 : 0) -
        hospitalLvl * 0.005;
      if (Math.random() < Math.max(0, risk)) {
        const names = ['Kolera', 'Tifüs', 'Veba'];
        p.epidemicName = names[Math.floor(Math.random() * names.length)];
        p.epidemicTurns = 2 + Math.floor(Math.random() * 2);
        if (isPlayer) {
          state.chronicle.unshift({
            id: `epi_${p.id}_${state.turn}`,
            year: state.year,
            season: state.season,
            category: 'toplum',
            text: `${p.name}: ${p.epidemicName} salgını başladı! Hastane veya karantina ile müdahale edin.`,
          });
        }
      }
    }

    const domCulture = p.cultureMix[0]?.name ?? primaryCulture;
    const isMinority = domCulture && accepted.length > 0 && !accepted.includes(domCulture);
    // Azınlık huzursuzluğu milliyetçilik çağında (1848 sonrası) artar; yeni alınmış toprak da huzursuzdur
    const nationalismMult = state.year >= NATIONALISM_YEAR ? 1.35 : 1;
    const minorityRad = ((isMinority ? (tolerantChurch ? 0.4 : 1.4) : 0) * nationalismMult + (1 - getIntegration(p) / 100) * 0.9) * (1 + getTraitMods(n).minorityUnrest);

    // Cultural assimilation & secularization drift
    if (isMinority && primaryCulture && (schoolLvl + uniLvl > 0 || p.educationAccess >= 50) && p.unrest < 35) {
      const shift = tolerantChurch ? 0.35 : 0.25;
      const primEntry = p.cultureMix.find((c) => c.name === primaryCulture);
      // Aynı miktar bir kültürden düşülüp diğerine eklenir; toplam %100'de kalır
      const dom = p.cultureMix[0];
      if (primEntry) {
        const moved = round1(Math.max(0, Math.min(shift, dom.pct - 1, 99 - primEntry.pct)));
        primEntry.pct = round1(primEntry.pct + moved);
        dom.pct = round1(dom.pct - moved);
      } else {
        const moved = round1(Math.max(0, Math.min(shift * 2, dom.pct - 1)));
        p.cultureMix.push({ name: primaryCulture, pct: moved });
        dom.pct = round1(dom.pct - moved);
      }
      p.cultureMix.sort((a, b) => b.pct - a.pct);
    }

    if (n.laws.church === 'secular_state' && p.educationAccess >= 45) {
      const sec = p.religionMix.find((r) => r.name.includes('Laik'));
      if (sec && sec.pct < 60 && p.religionMix[0] !== sec) {
        sec.pct = round1(sec.pct + 0.5);
        p.religionMix[0].pct = Math.max(5, round1(p.religionMix[0].pct - 0.5));
      }
    }

    const inEpidemic = (p.epidemicTurns ?? 0) > 0;
    const litTierMult = TIER_LITERACY[getProvinceTier(state, p)] ?? 1;
    // Bölgenin tarihsel nüfus artış hızı (asli sahibine göre; sömürge ve göç bölgeleri ayrı)
    const growthMult = POP_GROWTH_PROVINCE[p.id] ?? POP_GROWTH_NATION[p.isCoreOf?.[0] ?? p.ownerId] ?? 1;
    let unrestSum = 0;
    let popCount = 0;
    for (const pop of p.pops) {
      const classLitMult =
        pop.popClass === 'clerk' || pop.popClass === 'bourgeois' ? 1.25 : pop.popClass === 'peasant' ? 0.85 : 1;
      // Doygunluk: okuryazarlık yükseldikçe kalan kesimi okutmak zorlaşır; geri bölgelerde artış yavaş
      const litRoom = Math.max(0.12, (100 - pop.literacy) / 100);
      pop.literacy = clamp(Math.round((pop.literacy + litGain * classLitMult * litRoom * litTierMult) * 100) / 100, 5, 98);

      const baseGrowth = grainShortage
        ? -0.0025
        : inEpidemic
          ? -0.009
          : (state.season === 'kis' ? 0.0005 : 0.0016 + p.healthLevel / 40000 + socialMods.popGrowth / 1000) * growthMult; // olağan yılda ~%0,9; bölgenin tarihsel artış hızıyla çarpılır
      pop.size = Math.max(1, Math.round(pop.size * (1 + baseGrowth)));

      // Goods-to-class Standard of Living & Radicalism coupling
      // Yaşam standardı sınıfın olağan düzeyine doğru yavaşça döner; aşağıdaki etkiler sapma yaratır
      let classSolShift = (getSolBaseline(pop.popClass, state.year) - pop.standardOfLiving) * 0.08;
      let classRadShift = -0.5 - localCalm;
      if (housingLvl > 0 && pop.popClass === 'worker') {
        classSolShift += 0.15 * housingLvl;
        classRadShift -= 0.6 * housingLvl;
      }
      if (pop.popClass === 'peasant' || pop.popClass === 'worker' || pop.popClass === 'soldier') {
        if (grainShortage) {
          classSolShift -= 0.65;
          classRadShift += 4.2;
        }
        if (textileShortage) {
          classSolShift -= 0.25;
          classRadShift += 1.5;
        }
        if (taxBurden > 1.05) classSolShift -= 0.3;
        if (taxBurden > 1.15) classRadShift += 2.0;
      } else if (pop.popClass === 'noble' || pop.popClass === 'bourgeois') {
        if (luxuryShortage) {
          classSolShift -= 0.4;
          classRadShift += 2.4;
        }
        if (n.taxPolicy.incomeTax > 55) classRadShift += 1.8;
      } else if (pop.popClass === 'artisan') {
        if (textileShortage) classRadShift += 1.4;
        if (rubberSurplus) classSolShift += 0.12;
      }
      // Phase 1 new goods coupled directly to societal life & welfare
      if (glassSurplus && (pop.popClass === 'bourgeois' || pop.popClass === 'clerk')) {
        classSolShift += 0.08;
      } else if (glassShortage && (pop.popClass === 'noble' || pop.popClass === 'bourgeois')) {
        classSolShift -= 0.18;
      }
      if (rubberSurplus && pop.popClass === 'worker') {
        classSolShift += 0.1;
      }
      if (oilSurplus && (pop.popClass === 'worker' || pop.popClass === 'bourgeois' || pop.popClass === 'soldier')) {
        classSolShift += 0.1;
        classRadShift -= 0.35;
      } else if (oilShortage && (pop.popClass === 'worker' || pop.popClass === 'bourgeois')) {
        classSolShift -= 0.2;
        classRadShift += 0.9;
      }
      if (elecSurplus && (pop.popClass === 'worker' || pop.popClass === 'bourgeois' || pop.popClass === 'clerk')) {
        classSolShift += 0.24;
        classRadShift -= 0.8;
      } else if (elecShortage && (pop.popClass === 'worker' || pop.popClass === 'bourgeois')) {
        classSolShift -= 0.25;
        classRadShift += 1.5;
      }
      if (inEpidemic) {
        classSolShift -= 0.6;
        classRadShift += 2.2;
      }
      if (paperSurplus && n.laws.press === 'free_press' && p.unrest > 35) {
        classRadShift += 0.9;
      }
      classRadShift += minorityRad;

      pop.standardOfLiving = clamp(round1(pop.standardOfLiving + classSolShift), 2, 20);
      pop.radicalism = clamp(
        Math.round(pop.radicalism + classRadShift + (pop.standardOfLiving < 7 ? 2.1 : -0.6)),
        2,
        95
      );
      pop.loyalty = clamp(100 - pop.radicalism, 5, 98);
      unrestSum += pop.radicalism * pop.size;
      popCount += pop.size;
    }

    // Industrialization: small peasant -> worker shift in provinces with factories/workshops
    if (factoryLvl + workshopLvl > 0) {
      const peasant = p.pops.find((g) => g.popClass === 'peasant');
      const worker = p.pops.find((g) => g.popClass === 'worker');
      if (peasant && worker && peasant.size > 150) {
        const shift = Math.min(peasant.size - 120, Math.round(factoryLvl * 3 + workshopLvl * 1));
        if (shift > 0) {
          peasant.size -= shift;
          worker.size += shift;
        }
      }
    }

    p.urbanizationPct = computeUrbanizationPct(p);
    p.unrest = popCount > 0 ? clamp(Math.round(unrestSum / popCount), 0, 100) : 10;

    const wasStrike = !!p.strikeActive;
    p.strikeActive = p.unrest >= 60;
    if (p.strikeActive && !wasStrike && isPlayer) {
      state.chronicle.unshift({
        id: `strike_${p.id}_${state.turn}`,
        year: state.year,
        season: state.season,
        category: 'toplum',
        text: `${p.name}: Yüksek huzursuzluk nedeniyle grev ve ayaklanma başladı (-%32 verim).`,
      });
    }
  }

  // Internal rural -> industrial/urban migration within each nation
  let nationMigTotal = 0;
  if (nationProvs.length >= 2) {
    const score = (pr: Province) =>
      (pr.marketAccess?.total ?? 50) * 0.4 +
      (pr.healthLevel ?? 45) * 0.3 +
      (pr.buildings.find((b) => b.id === 'factory')?.level ?? 0) * 18 +
      (pr.buildings.find((b) => b.id === 'university')?.level ?? 0) * 10 -
      pr.unrest * 0.7;
    const sorted = [...nationProvs].sort((a, b) => score(b) - score(a));
    const dest = sorted[0];
    const src = sorted[sorted.length - 1];
    if (dest && src && dest.id !== src.id && score(dest) - score(src) > 12) {
      const srcPeasant = src.pops.find((g) => g.popClass === 'peasant');
      const destWorker = dest.pops.find((g) => g.popClass === 'worker');
      if (srcPeasant && destWorker && srcPeasant.size > 120) {
        const flow = Math.max(1, Math.min(8, Math.round((score(dest) - score(src)) * 0.14)));
        srcPeasant.size -= flow;
        destWorker.size += flow;
        src.migrationNet = (src.migrationNet ?? 0) - flow;
        dest.migrationNet = (dest.migrationNet ?? 0) + flow;
      }
    }
  }

  // External emigration from turbulent poor provinces toward New World (USA)
  const usaCap = state.provinces['newyork'] ?? state.provinces['philadelphia'];
  for (const p of nationProvs) {
    if (n.id !== 'usa' && (p.unrest > 48 || (p.epidemicTurns ?? 0) > 0)) {
      const pPop = p.pops.find((g) => g.popClass === 'peasant') ?? p.pops[0];
      if (pPop && pPop.size > 120) {
        const out = Math.min(4, Math.max(1, Math.round(p.unrest / 32)));
        pPop.size -= out;
        p.migrationNet = (p.migrationNet ?? 0) - out;
        nationMigTotal -= out;
        if (usaCap) {
          const targetW = usaCap.pops.find((g) => g.popClass === 'worker') ?? usaCap.pops[0];
          if (targetW) {
            targetW.size += out;
            usaCap.migrationNet = (usaCap.migrationNet ?? 0) + out;
          }
        }
      }
    }
  }
  n.lastMigrationTotal = nationMigTotal;
  return nationProvs;
}
