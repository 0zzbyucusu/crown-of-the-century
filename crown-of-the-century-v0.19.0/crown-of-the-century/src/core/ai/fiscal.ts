import { clamp } from '../simulation';
import { Nation, TaxPolicy, WorldState } from '../types';

// Yapay zekânın elinde tutmak istediği nakit yedek: yaklaşık 6 mevsimlik gider
export function getAIReserve(n: Nation): number {
  return Math.max(150, (n.lastBudget?.totalExpenses ?? 0) * 6);
}

// Yapay zekâ vergi ve bütçe sınırları (oyuncu kaydırıcıları 0-100 arası serbesttir)
const AI_BOUNDS: Partial<Record<keyof TaxPolicy, [number, number]>> = {
  // toprak + tüketim en fazla 105: üstü köylü refahını düşürür
  landTax: [30, 55],
  consumptionTax: [25, 50],
  incomeTax: [10, 45],
  educationBudget: [25, 70],
  healthBudget: [20, 60],
  bureaucracyBudget: [30, 70],
  militaryBudget: [35, 70],
};
const AI_DEFAULTS: Partial<Record<keyof TaxPolicy, number>> = {
  landTax: 45,
  consumptionTax: 40,
  incomeTax: 20,
  educationBudget: 50,
  healthBudget: 40,
  bureaucracyBudget: 50,
  militaryBudget: 50,
};

function nudge(n: Nation, key: keyof TaxPolicy, delta: number): void {
  const [lo, hi] = AI_BOUNDS[key] ?? [0, 100];
  n.taxPolicy[key] = clamp(Math.round(n.taxPolicy[key] + delta), lo, hi);
}

function towardDefault(n: Nation, key: keyof TaxPolicy, step: number): void {
  const target = AI_DEFAULTS[key] ?? n.taxPolicy[key];
  const cur = n.taxPolicy[key];
  if (cur === target) return;
  nudge(n, key, cur < target ? Math.min(step, target - cur) : -Math.min(step, cur - target));
}

// Her mevsim: açık veriyorsa vergiyi artır ve harcamayı kıs; zenginse borç öde, vergiyi gevşet
export function manageAIFinances(state: WorldState, n: Nation): void {
  const b = n.lastBudget;
  if (!b) return;
  const reserve = getAIReserve(n);
  const heavyDebt = n.debt > Math.max(300, b.grossTax * 4);

  if ((b.net < 0 && n.treasury < reserve) || heavyDebt) {
    nudge(n, 'landTax', 2);
    nudge(n, 'consumptionTax', 2);
    nudge(n, 'incomeTax', 2);
    nudge(n, 'educationBudget', -3);
    nudge(n, 'healthBudget', -3);
    nudge(n, 'bureaucracyBudget', -2);
    if (n.treasury <= 0) nudge(n, 'militaryBudget', -2);
    n.spyBudget = clamp((n.spyBudget ?? 25) - 5, 5, 40);
  } else if (n.treasury > reserve * 2) {
    // Önce borç kapatılır
    if (n.debt > 0) {
      const pay = Math.min(n.debt, Math.floor(n.treasury - reserve * 1.5));
      if (pay > 0) {
        n.treasury -= pay;
        n.debt -= pay;
      }
    }
    if (n.debt <= 0 && n.treasury > reserve * 8) {
      // Çok büyük nakit fazlası: vergiler olağan düzeyin altına iner (servet birikmesini frenler)
      nudge(n, 'landTax', -1);
      nudge(n, 'consumptionTax', -1);
      nudge(n, 'incomeTax', -1);
      towardDefault(n, 'educationBudget', 2);
      towardDefault(n, 'healthBudget', 2);
      towardDefault(n, 'militaryBudget', 2);
    } else if (n.debt <= 0 && n.treasury > reserve * 3) {
      // Borçsuz ve bol nakitliyse vergiler olağan düzeye, sosyal bütçeler yukarı döner
      towardDefault(n, 'landTax', 1);
      towardDefault(n, 'consumptionTax', 1);
      towardDefault(n, 'incomeTax', 1);
      towardDefault(n, 'educationBudget', 2);
      towardDefault(n, 'healthBudget', 2);
      towardDefault(n, 'bureaucracyBudget', 2);
      towardDefault(n, 'militaryBudget', 2);
    }

  }
}
