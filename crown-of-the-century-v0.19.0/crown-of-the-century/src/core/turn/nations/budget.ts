import { BASE_PRICES } from '../../data/referenceData';
import { clamp, getNationPoliticalModifiers, getNationTechModifiers } from '../../simulation';
import { GoodId, Nation, WorldState } from '../../types';

export const INFLATION_CAP = 40;

// Devlet iflası: borç, mevsimlik brüt vergi gelirinin 12 katını (en az 600) aşarsa borç yeniden
// yapılandırılır (en az 200). Borcun %60'ı silinir; bedeli istikrar, meşruiyet, prestij ve daha yüksek faizdir.
export function checkStateBankruptcy(state: WorldState, n: Nation): boolean {
  const limit = Math.max(200, (n.lastBudget?.grossTax ?? 0) * 12);
  if (n.debt <= limit) return false;
  const before = Math.round(n.debt);
  n.debt = Math.round(n.debt * 0.4);
  n.stability = clamp(n.stability - 15, 5, 100);
  n.legitimacy = clamp(n.legitimacy - 10, 5, 100);
  n.prestige = Math.max(0, n.prestige - 15);
  n.interestRate = Math.min(12, Math.round((n.interestRate + 1.5) * 10) / 10);
  // İflasla birlikte para reformu: enflasyon 10 puan düşer
  n.inflation = Math.max(0.8, Math.round((n.inflation - 10) * 10) / 10);
  n.bankruptcies = (n.bankruptcies ?? 0) + 1;
  if (n.id === state.playerNationId) {
    state.chronicle.unshift({
      id: `bankrupt_${n.id}_${state.turn}`,
      year: state.year,
      season: state.season,
      category: 'ekonomi',
      text: `Devlet iflası! ${before} tutarındaki borç ödenemez hale geldi ve yeniden yapılandırıldı (kalan ${n.debt}). İstikrar -15, meşruiyet -10, prestij -15, faiz %${n.interestRate}, para reformuyla enflasyon -10.`,
    });
  }
  return true;
}

export function updateTreasuryAndBureaucracy(state: WorldState, n: Nation) {
  n.treasury += n.lastBudget.net;
  if (n.treasury < 0) {
    n.debt += Math.abs(n.treasury);
    n.treasury = 0;
    // Açık bütçe enflasyonu artırır; üst sınır %40 (gelir etkisi zaten %25'te doyar)
    n.inflation = Math.min(INFLATION_CAP, Math.round((n.inflation + 0.6) * 10) / 10);
    n.stability = clamp(n.stability - 2, 5, 100);
  } else {
    // Fazla veren bütçede enflasyon düşer; yüksekken daha hızlı düşer
    n.inflation = Math.max(0.8, Math.round((n.inflation - 0.12 - n.inflation * 0.02) * 10) / 10);
  }
  checkStateBankruptcy(state, n);

  // Goods stock update
  for (const gid of Object.keys(BASE_PRICES) as GoodId[]) {
    // goodsNet dış ticaret ve depo çekişi sonrası değerdir; depodan çekilen miktar ayrıca düşülür
    const drawn = n.tradeReport?.stockDraw[gid] ?? 0;
    n.goodsStock[gid] = clamp(Math.round(n.goodsStock[gid] + (n.goodsNet[gid] ?? 0) - drawn), 0, 999);
  }

  // Bureaucracy drift (includes cabinet interior minister + centralization + tech bonuses)
  const polMods = getNationPoliticalModifiers(n);
  const techMods = getNationTechModifiers(n);
  const burTarget = clamp(
    32 + n.taxPolicy.bureaucracyBudget * 0.72 + techMods.bureaucracy + polMods.burTargetMod,
    25,
    96
  );
  n.bureaucracyEfficiency = Math.round(n.bureaucracyEfficiency * 0.8 + burTarget * 0.2);
  return polMods;
}
