import React, { useState } from 'react';
import { getTierLabel } from '../../core/development';
import { TIER_COMBAT, TIER_RESEARCH_COST, TIER_TAX, TIER_UPKEEP } from '../../core/data/history1790';
import { NATIONAL_TRAITS } from '../../core/data/nationalTraits';
import { LEGACY_PATH_STEPS, NATIONAL_PATH_CARDS, PATH_NAMES, PATH_NATIONS, tierUpConditions } from '../../core/data/nationalPaths';
import { describeConditions, getAllEventCards } from '../../core/events';
import { DecisionCard, WorldState } from '../../core/types';

// Siyaset ekranı: gelişmişlik düzeyi, süren reform, ulusal özellikler ve ulusal yol (v0.22)
export function NationalPathPanel({ state }: { state: WorldState }) {
  const player = state.nations[state.playerNationId];
  const [open, setOpen] = useState(false);
  if (!player) return null;
  const t = player.devTier ?? 1;
  const reform = player.reform;
  const traits = (player.traits ?? []).map((id) => NATIONAL_TRAITS[id]).filter(Boolean);

  const pathId = PATH_NATIONS.includes(player.id) ? player.id : 'generic';
  const all = getAllEventCards();
  const byId: Record<string, DecisionCard> = {};
  for (const c of all) byId[c.id] = c;
  const steps: Array<{ card: DecisionCard; step: number }> = [];
  for (const c of NATIONAL_PATH_CARDS) {
    if (c.path !== pathId) continue;
    if (pathId === 'generic' && c.tierJump && !(c.forTiers ?? []).includes(t)) continue;
    steps.push({ card: c, step: c.step ?? 0 });
  }
  for (const l of LEGACY_PATH_STEPS[pathId] ?? []) if (byId[l.id]) steps.push({ card: byId[l.id], step: l.step });
  steps.sort((a, b) => a.step - b.step || a.card.yearMin - b.card.yearMin);

  const history = player.decisionHistory ?? {};
  const statusOf = (c: DecisionCard) => {
    const chosen = history[c.id];
    if (chosen) return { kind: 'done' as const, text: c.choices.find((x) => x.id === chosen)?.label ?? 'Karar alındı' };
    if (state.year > c.yearMax) return { kind: 'missed' as const, text: 'Fırsat geçti' };
    if (c.requiresDecisionId) {
      const prev = history[c.requiresDecisionId];
      if (!prev || (c.requiresChoiceId && prev !== c.requiresChoiceId)) {
        const req = byId[c.requiresDecisionId];
        return { kind: 'locked' as const, text: `Önce: ${req?.title ?? 'önceki adım'}${c.requiresChoiceId && prev ? ' (başka yol seçildi)' : ''}` };
      }
    }
    const cd = player.eventCooldowns?.[c.id];
    if (cd !== undefined && state.turn < cd) return { kind: 'wait' as const, text: `Ertelendi · ${Math.ceil((cd - state.turn) / 4)} yıl sonra` };
    if (state.year < c.yearMin) return { kind: 'future' as const, text: `≈ ${c.yearTarget ?? c.yearMin}` };
    const conds = describeConditions(state, player, c.conditions);
    if (conds.some((x) => !x.ok)) return { kind: 'locked' as const, text: 'Koşullar eksik' };
    return { kind: 'open' as const, text: c.yearTarget && state.year < c.yearTarget ? `Her an gelebilir (≈ ${c.yearTarget})` : 'Her an gelebilir' };
  };
  const done = steps.filter((s) => history[s.card.id]).length;

  const nextTierConds = t > 1 ? describeConditions(state, player, tierUpConditions(t - 1)) : [];
  const reformPct = reform ? Math.min(100, Math.round(((state.turn - reform.startTurn) / Math.max(1, reform.untilTurn - reform.startTurn)) * 100)) : 0;

  const kindStyle: Record<string, string> = {
    done: 'text-[#2E6B3A]',
    missed: 'text-[#8A7A63] line-through',
    locked: 'text-[#87590F]',
    wait: 'text-[#87590F]',
    future: 'text-[#6B573F]',
    open: 'text-[#8E2B1E] font-semibold',
  };
  const kindIcon: Record<string, string> = { done: '✓', missed: '—', locked: '○', wait: '◷', future: '·', open: '●' };

  return (
    <div className="atlas-panel px-3 py-2.5 text-xs space-y-2">
      <div
        className="flex flex-wrap items-center justify-between gap-2"
        data-tip={`Gelişmişlik düzeyi vergi toplama gücünü, araştırma maliyetini, ordu niteliğini, asker toplama gücünü, okuryazarlık artışını ve asker bakımını belirler.\n1 Batı devleti · 2 Gelişen · 3 Geleneksel · 4 Kabile ve dağınık yönetim.\nDüzey, ulusal yoldaki reform kartlarıyla atlanır (Tanzimat, Meiji gibi).`}
      >
        <div>
          <span className="text-[#6B573F]">Gelişmişlik düzeyi: </span>
          <span className="font-semibold text-[#2F2117]">
            {t}. {getTierLabel(t)}
          </span>
        </div>
        <div className="text-[11px] text-[#6B573F] tabular-nums">
          Vergi %{Math.round((TIER_TAX[t] ?? 1) * 100)} · araştırma maliyeti ×{(TIER_RESEARCH_COST[t] ?? 1).toFixed(2).replace('.', ',')} · ordu niteliği {TIER_COMBAT[t] ?? 0}% · asker bakımı ×{(TIER_UPKEEP[t] ?? 1).toFixed(2).replace('.', ',')}
        </div>
      </div>

      {reform && (
        <div data-tip={`Reform sürerken her mevsim istikrar biraz düşer. İstikrar %15'in altına inerse reform çöker ve birkaç yıl sonra yeniden denenebilir.`}>
          <div className="flex justify-between text-[11px]">
            <span className="text-[#2F2117] font-semibold">{reform.name} → düzey {reform.toTier}</span>
            <span className="text-[#6B573F] tabular-nums">
              %{reformPct} · {Math.max(0, reform.untilTurn - state.turn)} mevsim kaldı
            </span>
          </div>
          <div className="h-1.5 bg-[#E6D9B8] rounded mt-1 overflow-hidden">
            <div className="h-full bg-[#8E2B1E]" style={{ width: `${reformPct}%` }} />
          </div>
        </div>
      )}

      {traits.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[#6B573F]">Ulusal özellikler:</span>
          {traits.map((tr) => (
            <span key={tr.id} data-tip={tr.summary} className="px-2 py-0.5 rounded-full bg-[#E6D9B8] text-[#2F2117] text-[11px] cursor-help">
              {tr.name}
            </span>
          ))}
        </div>
      )}

      <button onClick={() => setOpen((o) => !o)} className="w-full flex justify-between items-center text-left cursor-pointer pt-1 border-t border-[#D9C9A3]">
        <span className="text-[#2F2117] font-semibold">
          {PATH_NAMES[pathId]} <span className="text-[#6B573F] font-normal">· {done}/{steps.length} adım</span>
        </span>
        <span className="text-[#6B573F]">{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div className="space-y-1.5">
          {steps.map(({ card: c }) => {
            const st = statusOf(c);
            const conds = st.kind === 'locked' && !c.requiresDecisionId ? describeConditions(state, player, c.conditions) : [];
            return (
              <div key={c.id} className="flex gap-2" data-tip={c.description}>
                <span className={`w-3 text-center ${kindStyle[st.kind]}`}>{kindIcon[st.kind]}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between gap-2">
                    <span className={`truncate ${st.kind === 'missed' ? 'text-[#8A7A63]' : 'text-[#2F2117]'}`}>
                      {c.title}
                      {c.tierJump ? ' ⇧' : ''}
                    </span>
                    <span className="text-[10px] text-[#6B573F] tabular-nums shrink-0">
                      {c.yearMin}–{c.yearMax}
                    </span>
                  </div>
                  <div className={`text-[10px] ${kindStyle[st.kind]}`}>{st.text}</div>
                  {conds.length > 0 && (
                    <div className="text-[10px] text-[#6B573F] flex flex-wrap gap-x-2">
                      {conds.map((x, i) => (
                        <span key={i} className={x.ok ? 'text-[#2E6B3A]' : 'text-[#8E2B1E]'}>
                          {x.ok ? '✓' : '✗'} {x.text}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          {t > 1 && !reform && (
            <div className="pt-1.5 border-t border-[#D9C9A3]">
              <div className="text-[11px] text-[#2F2117] font-semibold">Düzey {t - 1} için gerekenler (⇧ kartı açılır)</div>
              <div className="text-[10px] flex flex-wrap gap-x-2">
                {nextTierConds.map((x, i) => (
                  <span key={i} className={x.ok ? 'text-[#2E6B3A]' : 'text-[#8E2B1E]'}>
                    {x.ok ? '✓' : '✗'} {x.text}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
