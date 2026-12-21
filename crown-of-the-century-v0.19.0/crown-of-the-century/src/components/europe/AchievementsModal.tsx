import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Circle, Trophy, X } from 'lucide-react';
import {
  computeNationCenturyScore,
  evaluateNationAchievements,
  getNationGlobalRank,
  getNationProvinces,
} from '../../core/simulation';
import { WorldState } from '../../core/types';

interface AchievementsModalProps {
  state: WorldState;
  onClose: () => void;
}

type ModalTab = 'national' | 'global' | 'ranking';

export const AchievementsModal: React.FC<AchievementsModalProps> = ({ state, onClose }) => {
  const [tab, setTab] = useState<ModalTab>('national');
  const player = state.nations[state.playerNationId];

  const evaluated = useMemo(
    () => evaluateNationAchievements(state, player.id),
    [state, player.id]
  );
  const nationalList = evaluated.filter((a) => a.scope === 'national');
  const globalList = evaluated.filter((a) => a.scope === 'global');
  const completedCount = evaluated.filter((a) => a.done).length;
  const rankInfo = useMemo(() => getNationGlobalRank(state, player.id), [state, player.id]);
  const playerScore = useMemo(() => computeNationCenturyScore(state, player.id), [state, player.id]);

  const topPowers = useMemo(() => {
    return Object.values(state.nations)
      .filter((n) => getNationProvinces(state, n.id).length > 0)
      .map((n) => ({
        nation: n,
        score: computeNationCenturyScore(state, n.id),
        provCount: getNationProvinces(state, n.id).length,
        doneCount: evaluateNationAchievements(state, n.id).filter((a) => a.done).length,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 12);
  }, [state]);

  const shownList = tab === 'national' ? nationalList : globalList;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-4">
      <div className="w-full max-w-3xl max-h-[88vh] atlas-panel-elevated flex flex-col overflow-hidden text-[#2F2117]">
        {/* Header */}
        <div className="px-4 py-3 bg-[#E2D3AE] border-b-2 border-[#B89C6E] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#8E2B1E] shrink-0" />
              <h2 className="font-display text-base sm:text-lg font-bold text-[#8E2B1E] truncate">
                {player.shortName} · Görevler &amp; Yüzyıl Başarımları
              </h2>
            </div>
            <div className="text-[11px] font-mono tabular-nums text-[#6B573F] mt-0.5">
              Tamamlanan {completedCount}/{evaluated.length} · Küresel Sıra #{rankInfo.rank}/{rankInfo.totalNations} · Yüzyıl Puanı {playerScore}
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Kapat"
            className="p-1 text-[#6B573F] hover:text-[#2F2117] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-4 py-2 bg-[#F0E6CB] border-b border-[#B89C6E] flex items-center gap-1.5 overflow-x-auto shrink-0">
          {([
            { id: 'national', label: `Ulusal Hedefler (${nationalList.filter((a) => a.done).length}/${nationalList.length})` },
            { id: 'global', label: `Evrensel Başarımlar (${globalList.filter((a) => a.done).length}/${globalList.length})` },
            { id: 'ranking', label: 'Büyük Güç Sıralaması' },
          ] as Array<{ id: ModalTab; label: string }>).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer whitespace-nowrap transition-colors ${
                tab === t.id
                  ? 'bg-[#E6D9B8] text-[#2F2117] border-[#CDB78C]'
                  : 'bg-[#E2D3AE] text-[#2F2117] border-[#A88A5C] hover:bg-[#D5BD88]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-2.5 bg-[#E6D9B8]">
          {tab !== 'ranking' ? (
            shownList.map((ach) => (
              <div
                key={ach.id}
                className={`p-3 rounded-lg border ${
                  ach.done
                    ? 'bg-[#F0E6CB] border-[#4F7A3E]'
                    : 'bg-[#F0E6CB] border-[#A88A5C]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2 min-w-0">
                    {ach.done ? (
                      <CheckCircle2 className="w-4 h-4 text-[#2E6B3A] shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-[#6B573F] shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-[#2F2117]">{ach.title}</div>
                      <p className="text-[11.5px] text-[#6B573F] mt-0.5">{ach.description}</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 font-mono text-[11px] tabular-nums">
                    {ach.done ? (
                      <span className="font-bold text-[#2E6B3A]">
                        Tamamlandı{ach.unlockedYear ? ` · ${ach.unlockedYear}` : ''}
                      </span>
                    ) : (
                      <span className="font-semibold text-[#8E2B1E]">{ach.currentText}</span>
                    )}
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="atlas-panel overflow-hidden">
              <table className="w-full text-xs text-left tabular-nums">
                <thead className="bg-[#E2D3AE] border-b border-[#B89C6E] text-[#6B573F]">
                  <tr>
                    <th className="py-2 px-3">#</th>
                    <th className="py-2 px-3">Devlet</th>
                    <th className="py-2 px-3 text-right">Eyalet</th>
                    <th className="py-2 px-3 text-right">Prestij</th>
                    <th className="py-2 px-3 text-right">Başarım</th>
                    <th className="py-2 px-3 text-right">Skor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#C4AE80] bg-[#F0E6CB]">
                  {topPowers.map((row, idx) => {
                    const isMe = row.nation.id === player.id;
                    return (
                      <tr key={row.nation.id} className={isMe ? 'bg-[#E2D3AE] font-bold' : ''}>
                        <td className="py-2 px-3 font-mono">{idx + 1}</td>
                        <td className="py-2 px-3">
                          <span className="inline-flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 border border-[#CDB78C] shrink-0" style={{ backgroundColor: row.nation.color }} />
                            <span>{row.nation.shortName}</span>
                            {isMe && <Award className="w-3.5 h-3.5 text-[#8E2B1E]" />}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right font-mono">{row.provCount}</td>
                        <td className="py-2 px-3 text-right font-mono">{Math.round(row.nation.prestige)}</td>
                        <td className="py-2 px-3 text-right font-mono">{row.doneCount}/15</td>
                        <td className="py-2 px-3 text-right font-mono text-[#8E2B1E] font-bold">{row.score}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
