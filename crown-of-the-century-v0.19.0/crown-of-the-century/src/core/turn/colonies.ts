import { WorldState } from '../types';
import { clamp, getNationNavalPower, isAtWar } from '../simulation';

export function tickColonies(state: WorldState): void {
  // 2b. Tick colonial expeditions, multi-power race, naval raids, and colonial crises (Faz 6)
  if (state.colonies) {
    const colonizers = ['gbr', 'fra', 'rus', 'esp', 'usa', 'ott', 'ned', 'por', 'jpn'].filter(
      (id) => id !== state.playerNationId && state.nations[id] && getNationNavalPower(state.nations[id]) >= 25
    );
    for (const col of Object.values(state.colonies)) {
      if (col.rivalOwnerId && !state.nations[col.rivalOwnerId]) {
        col.rivalOwnerId = null;
        col.rivalProgress = 0;
      }

      if (col.ownerId) {
        const owner = state.nations[col.ownerId];
        if (!owner) {
          col.ownerId = null;
          col.expeditionActive = false;
          col.rivalOwnerId = null;
          col.rivalProgress = 0;
          col.crisisTension = 0;
          continue;
        }
        const isPl = owner.id === state.playerNationId;

        if (col.progress < 100 && col.expeditionActive) {
          const navBonus = Math.min(12, Math.floor(getNationNavalPower(owner) / 35));
          const blockadePenalty = col.blockadedById === owner.id ? 8 : 0;
          const gain = Math.max(4, Math.round(14 + navBonus - col.nativeResistance * 0.08 - blockadePenalty));
          col.progress = clamp(col.progress + gain, 0, 100);
          if (col.progress >= 100) {
            col.expeditionActive = false;
            owner.prestige += 12;
            if (isPl) {
              state.chronicle.unshift({
                id: `col_ok_${col.id}_${state.turn}`,
                year: state.year,
                season: state.season,
                category: 'somurge',
                text: `${col.name} tam denetim altına alındı (+12 Prestij, kaynak akışı başladı).`,
              });
            }
          }
        } else if (col.progress >= 100) {
          const uDelta = col.policy === 'extract' ? 2 : col.policy === 'develop' ? -1 : -3;
          col.unrest = clamp(col.unrest + uDelta, 4, 96);
          if (isPl && col.unrest >= 70 && state.turn % 4 === 0) {
            state.chronicle.unshift({
              id: `col_u_${col.id}_${state.turn}`,
              year: state.year,
              season: state.season,
              category: 'somurge',
              text: `${col.name} sömürgesinde yerel huzursuzluk yüksek (%${col.unrest}). Yatırım veya bastırma önerilir.`,
            });
          }
        }

        // Rival colonial race progression
        if (col.rivalOwnerId && col.rivalOwnerId !== col.ownerId) {
          const rival = state.nations[col.rivalOwnerId];
          if (rival) {
            const rivalNav = getNationNavalPower(rival);
            const rivalGain = Math.max(5, Math.round(10 + Math.min(10, rivalNav / 40) - col.nativeResistance * 0.06));
            col.rivalProgress = clamp((col.rivalProgress ?? 0) + rivalGain, 0, 100);
            col.crisisTension = clamp((col.crisisTension ?? 0) + 14, 0, 100);

            if ((col.rivalProgress ?? 0) >= 100 && col.progress < 100) {
              // Rival completes expedition first and takes primary ownership
              const oldOwnerId = col.ownerId;
              const oldProgress = col.progress;
              col.ownerId = rival.id;
              col.progress = 100;
              col.expeditionActive = false;
              col.rivalOwnerId = oldProgress >= 35 ? oldOwnerId : null;
              col.rivalProgress = oldProgress >= 35 ? Math.min(75, oldProgress) : 0;
              rival.prestige += 10;
              state.chronicle.unshift({
                id: `col_take_${col.id}_${state.turn}`,
                year: state.year,
                season: state.season,
                category: 'somurge',
                text: `${rival.shortName}, ${col.name} yarışını kazanarak bölgeye hakim oldu.`,
              });
            } else if ((col.crisisTension ?? 0) >= 100) {
              const involvesPlayer = col.ownerId === state.playerNationId || col.rivalOwnerId === state.playerNationId;
              const otherId = col.ownerId === state.playerNationId ? col.rivalOwnerId : col.ownerId;
              const otherNat = otherId ? state.nations[otherId] : null;
              if (involvesPlayer && otherNat) {
                if (!state.incomingProposals) state.incomingProposals = [];
                const alreadyPending = state.incomingProposals.some(
                  (p) => p.type === 'colonial_crisis' && p.colonyId === col.id
                );
                if (!alreadyPending) {
                  state.incomingProposals.push({
                    id: `colcrisis_${col.id}_${state.turn}`,
                    fromNationId: otherNat.id,
                    type: 'colonial_crisis',
                    colonyId: col.id,
                    title: `${col.name} Sömürge Krizi`,
                    description: `${otherNat.shortName}, ${col.name} üzerindeki hak iddianızı reddediyor ve deniz ablukası tehdidinde bulunuyor. Taviz karşılığı çekilecek misiniz, yoksa silahla savunacak mısınız?`,
                    reasonSummary: `Kriz gerilimi %100 · Sömürge ticaret değeri ${col.tradeValue}`,
                    year: state.year,
                    season: state.season,
                    expiresTurn: state.turn + 2,
                  });
                }
              } else if (otherNat && owner) {
                // AI vs AI crisis resolution
                if (getNationNavalPower(rival) > getNationNavalPower(owner) * 1.15) {
                  col.ownerId = rival.id;
                  col.progress = Math.max(col.progress, col.rivalProgress ?? 60);
                }
                col.rivalOwnerId = null;
                col.rivalProgress = 0;
                col.crisisTension = 20;
              }
            }
          }
        } else {
          col.crisisTension = Math.max(0, (col.crisisTension ?? 0) - 6);
          // AI challenges an active or weakly defended colony
          if (
            state.year >= 1810 &&
            (state.season === 'ilkbahar' || state.season === 'sonbahar') &&
            !col.rivalOwnerId &&
            col.progress < 100 &&
            Math.random() < 0.045
          ) {
            const candidates = colonizers.filter((id) => id !== col.ownerId && !isAtWar(state, id, col.ownerId!));
            if (candidates.length > 0) {
              const rivalId = candidates[Math.floor(Math.random() * candidates.length)];
              col.rivalOwnerId = rivalId;
              col.rivalProgress = 22;
              col.crisisTension = 35;
              const rivalNat = state.nations[rivalId];
              if (rivalNat && col.ownerId === state.playerNationId) {
                state.chronicle.unshift({
                  id: `airival_${col.id}_${state.turn}`,
                  year: state.year,
                  season: state.season,
                  category: 'somurge',
                  text: `${rivalNat.shortName}, ${col.name} bölgemize rakip keşif seferi çıkardı!`,
                });
              }
            }
          }
        }
      } else if (state.year >= 1805 && state.season === 'ilkbahar' && Math.random() < 0.045 && colonizers.length > 0) {
        const aiId = colonizers[Math.floor(Math.random() * colonizers.length)];
        col.ownerId = aiId;
        col.expeditionActive = true;
        col.progress = 20;
        const aiNat = state.nations[aiId];
        if (aiNat) {
          state.chronicle.unshift({
            id: `aicol_${col.id}_${state.turn}`,
            year: state.year,
            season: state.season,
            category: 'somurge',
            text: `${aiNat.shortName}, ${col.name} bölgesine sömürge seferi başlattı.`,
          });
        }
      }
    }
  }
}
