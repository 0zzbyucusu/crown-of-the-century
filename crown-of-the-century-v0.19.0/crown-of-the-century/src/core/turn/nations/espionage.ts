import { SPY_OPERATIONS } from '../../data/empireEventsData';
import { clamp, getMilitaryLoyalty, getNationProvinces } from '../../simulation';
import { Nation, SpyMission, WorldState } from '../../types';

// Sızma kazancı ağ büyüdükçe azalır: %0'da tam, %50'de yaklaşık yarısı, %80'de dörtte biri
export function intelGainAt(base: number, current: number): number {
  return Math.max(1, Math.round(base * (1 - current / 110)));
}

// Sızma ağları bakımsız kalınca çözülür: her mevsim en az 1 puan, %60 üstünde 2 puan;
// hedefin istihbarat bütçesi yüksekse ek kayıp. O ülkede süren bilgi toplama görevi varken çözülme olmaz.
export function decayIntelNetwork(state: WorldState, n: Nation): void {
  const net = n.intelNetwork;
  if (!net) return;
  const watched = new Set((n.activeSpyMissions ?? []).filter((m) => m.type === 'gather_intel').map((m) => m.targetNationId));
  for (const [tid, v] of Object.entries(net)) {
    if (v <= 0 || watched.has(tid)) continue;
    const target = state.nations[tid];
    const counter = Math.random() < (target?.spyBudget ?? 25) / 80 ? 1 : 0;
    net[tid] = Math.max(0, v - 1 - (v > 60 ? 1 : 0) - counter);
  }
}

export function tickSpyMissions(state: WorldState, n: Nation): void {
  const isPlayer = n.id === state.playerNationId;
  decayIntelNetwork(state, n);
  // Tick active spy missions (Faz 6)
  if (!Array.isArray(n.activeSpyMissions)) n.activeSpyMissions = [];
  const keptMissions: SpyMission[] = [];
  for (const m of n.activeSpyMissions) {
    m.turnsRemaining -= 1;
    if (m.turnsRemaining <= 0) {
      const opDef = SPY_OPERATIONS.find((o) => o.id === m.type);
      const targetNat = state.nations[m.targetNationId];
      // Hedefin karakolları casusları izler: her karakol başarı şansını 3 puan düşürür (en çok -15)
      const policeDef = Math.min(15, (targetNat?.buildingTotals?.police_station ?? 0) * 3);
      const ok = Math.random() * 100 < m.successChance - policeDef;
      if (!n.intelNetwork) n.intelNetwork = {};
      if (ok) {
        if (m.type === 'gather_intel' && targetNat) {
          n.intelNetwork[targetNat.id] = clamp((n.intelNetwork[targetNat.id] ?? 0) + intelGainAt(opDef?.intelGain ?? 14, n.intelNetwork[targetNat.id] ?? 0), 0, 100);
          if (isPlayer) {
            state.chronicle.unshift({
              id: `spy_${m.id}_${state.turn}`,
              year: state.year,
              season: state.season,
              category: 'istihbarat',
              text: `Ajan ${m.agentName} (${targetNat.shortName}): Bilgi toplama başarılı (Sızma %${n.intelNetwork[targetNat.id]}).`,
            });
          }
        } else if (m.type === 'sabotage_economy' && targetNat) {
          const dmg = Math.min(targetNat.treasury, 110);
          targetNat.treasury = Math.max(0, targetNat.treasury - dmg);
          targetNat.stability = clamp(targetNat.stability - 4, 5, 100);
          n.intelNetwork[targetNat.id] = clamp((n.intelNetwork[targetNat.id] ?? 0) + intelGainAt(6, n.intelNetwork[targetNat.id] ?? 0), 0, 100);
          if (isPlayer) {
            state.chronicle.unshift({
              id: `spy_${m.id}_${state.turn}`,
              year: state.year,
              season: state.season,
              category: 'istihbarat',
              text: `Ajan ${m.agentName} (${targetNat.shortName}): Sabotaj başarılı (-${dmg} hedef hazinesi, -4 istikrar).`,
            });
          }
        } else if (m.type === 'incite_unrest' && targetNat) {
          for (const tp of getNationProvinces(state, targetNat.id)) {
            tp.unrest = clamp(tp.unrest + 8, 0, 100);
          }
          for (const ch of targetNat.characters) {
            if (ch.alive && (ch.role === 'general' || ch.role === 'admiral')) ch.loyalty = clamp(ch.loyalty - 5, 5, 100);
          }
          targetNat.militaryLoyalty = getMilitaryLoyalty(targetNat);
          targetNat.coupRisk = clamp((targetNat.coupRisk ?? 0) + 10, 0, 100);
          if (isPlayer) {
            state.chronicle.unshift({
              id: `spy_${m.id}_${state.turn}`,
              year: state.year,
              season: state.season,
              category: 'istihbarat',
              text: `Ajan ${m.agentName} (${targetNat.shortName}): Huzursuzluk kışkırtıldı (+8 eyalet huzursuzluğu, +10 darbe riski).`,
            });
          }
        } else if (m.type === 'steal_tech' && targetNat) {
          const rp = 38 + Math.round((n.intelNetwork[targetNat.id] ?? 0) * 0.45);
          n.researchPoints += rp;
          if (isPlayer) {
            state.chronicle.unshift({
              id: `spy_${m.id}_${state.turn}`,
              year: state.year,
              season: state.season,
              category: 'istihbarat',
              text: `Ajan ${m.agentName} (${targetNat.shortName}): Teknoloji casusluğu başarılı (+${rp} Araştırma).`,
            });
          }
        } else if (m.type === 'counter_espionage') {
          n.coupRisk = Math.max(0, (n.coupRisk ?? 0) - 10);
          for (const other of Object.values(state.nations)) {
            if (other.id !== n.id && other.intelNetwork?.[n.id]) {
              other.intelNetwork[n.id] = Math.max(0, other.intelNetwork[n.id] - 25);
            }
          }
          if (isPlayer) {
            state.chronicle.unshift({
              id: `spy_${m.id}_${state.turn}`,
              year: state.year,
              season: state.season,
              category: 'istihbarat',
              text: `Karşı istihbarat operasyonu yabancı ağları çökertti (-10 Darbe riski).`,
            });
          }
        } else if (m.type === 'assassinate_rival' && targetNat) {
          const victim = targetNat.characters.find((c) => c.alive && !c.exiled && c.role !== 'ruler');
          if (victim) {
            victim.alive = false;
            if (victim.cabinetSlot && targetNat.cabinet) targetNat.cabinet[victim.cabinetSlot] = null;
            victim.cabinetSlot = null;
          }
          for (const ch of targetNat.characters) {
            if (ch.alive && (ch.role === 'general' || ch.role === 'admiral')) ch.loyalty = clamp(ch.loyalty - 8, 5, 100);
          }
          targetNat.stability = clamp(targetNat.stability - 8, 5, 100);
          targetNat.militaryLoyalty = getMilitaryLoyalty(targetNat);
          targetNat.coupRisk = clamp((targetNat.coupRisk ?? 0) + 14, 0, 100);
          if (isPlayer) {
            state.chronicle.unshift({
              id: `spy_${m.id}_${state.turn}`,
              year: state.year,
              season: state.season,
              category: 'istihbarat',
              text: `Ajan ${m.agentName} (${targetNat.shortName}): Gizli suikast tamamlandı${victim ? ` (${victim.name})` : ''}.`,
            });
          }
        }
      } else if (targetNat && opDef) {
        if (targetNat.relations[n.id]) {
          targetNat.relations[n.id].score = clamp(targetNat.relations[n.id].score + opDef.relationPenalty, -100, 100);
        }
        if (n.relations[targetNat.id]) {
          n.relations[targetNat.id].score = clamp(n.relations[targetNat.id].score + opDef.relationPenalty, -100, 100);
        }
        n.prestige = Math.max(0, n.prestige - 4);
        if (isPlayer) {
          state.chronicle.unshift({
            id: `spyf_${m.id}_${state.turn}`,
            year: state.year,
            season: state.season,
            category: 'istihbarat',
            text: `Ajan ${m.agentName} (${targetNat.shortName}) yakalandı! İlişkiler gerildi (${opDef.relationPenalty}).`,
          });
        }
      }
    } else {
      keptMissions.push(m);
    }
  }
  n.activeSpyMissions = keptMissions;
}
