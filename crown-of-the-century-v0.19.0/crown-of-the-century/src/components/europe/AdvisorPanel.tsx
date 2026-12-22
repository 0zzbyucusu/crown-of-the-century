import React, { useState } from 'react';
import { ChevronRight, Landmark, X } from 'lucide-react';
import { ADVISORS, ADVISOR_KIND_LABEL, AdvisorId, AdvisorKind, AdvisorTip } from '../../core/advisors';
import { ObjectiveView } from '../../core/objectives';
import { Target } from 'lucide-react';

// Danışman meclisi (v0.22.5): her mevsim ne yapman gerektiğini, neler yapabileceğini söyler.

export const KIND_STYLE: Record<AdvisorKind, { chip: string; card: string }> = {
  critical: { chip: 'bg-[#8E2B1E] text-white', card: 'bg-[#F6DDD3] border-[#C9786F]' },
  warning: { chip: 'bg-[#B86A1E] text-white', card: 'bg-[#F5E6CC] border-[#D2A672]' },
  suggestion: { chip: 'bg-[#4F6A7A] text-white', card: 'bg-[#F5ECD4] border-[#D9C59A]' },
  opportunity: { chip: 'bg-[#2E6B3A] text-white', card: 'bg-[#E8EED5] border-[#A9BC86]' },
};

const ADVISOR_COLOR: Record<AdvisorId, string> = {
  maliye: '#87590F',
  ordu: '#8E2B1E',
  disisleri: '#2F5A7A',
  icisleri: '#5A3E7A',
  gelisme: '#2E6B3A',
};

export type AdvisorMode = 'auto' | 'manual';
const MODE_KEY = 'cotc_advisor_mode';
export function loadAdvisorMode(): AdvisorMode {
  try {
    return localStorage.getItem(MODE_KEY) === 'manual' ? 'manual' : 'auto';
  } catch {
    return 'auto';
  }
}
export function saveAdvisorMode(m: AdvisorMode) {
  try {
    localStorage.setItem(MODE_KEY, m);
  } catch {
    // depolama yoksa geç
  }
}

// Önemli öneri sayısı (rozet için): acil + dikkat
export function urgentTipCount(tips: AdvisorTip[]): number {
  return tips.filter((t) => t.kind === 'critical' || t.kind === 'warning').length;
}

export const AdvisorTipCard: React.FC<{
  tip: AdvisorTip;
  onGo?: (t: AdvisorTip) => void;
  onSnooze?: (t: AdvisorTip) => void;
  compact?: boolean;
}> = ({ tip, onGo, onSnooze, compact }) => {
  const adv = ADVISORS[tip.advisor];
  const st = KIND_STYLE[tip.kind];
  const canGo = !!(tip.layer || tip.provinceId) && !!onGo;
  return (
    <div className={`rounded-lg border px-2.5 py-2 ${st.card}`}>
      <div className="flex items-center gap-1.5 flex-wrap">
        <span
          className="w-5 h-5 shrink-0 rounded-full text-white text-[11px] leading-5 text-center"
          style={{ backgroundColor: ADVISOR_COLOR[tip.advisor] }}
          data-tip={adv.title}
        >
          {adv.icon}
        </span>
        <span className="text-[10px] font-semibold text-[#6B573F]">{adv.name}</span>
        <span className={`px-1.5 py-px rounded text-[9.5px] font-bold uppercase tracking-wide ${st.chip}`}>{ADVISOR_KIND_LABEL[tip.kind]}</span>
      </div>
      <div className={`mt-1 text-[12px] leading-snug ${tip.kind === 'critical' ? 'font-bold text-[#6E1F14]' : 'font-semibold text-[#2F2117]'}`}>{tip.title}</div>
      {!compact && <div className="text-[11px] text-[#4A3A28] leading-snug mt-0.5">{tip.text}</div>}
      {(canGo || onSnooze) && (
        <div className="flex items-center justify-end gap-2 mt-1.5">
          {onSnooze && (
            <button
              onClick={() => onSnooze(tip)}
              data-tip="Bu öneriyi 4 mevsim boyunca gösterme"
              className="text-[10.5px] text-[#6B573F] hover:text-[#2F2117] px-1.5 py-0.5 rounded cursor-pointer"
            >
              Anladım
            </button>
          )}
          {canGo && (
            <button
              onClick={() => onGo!(tip)}
              className="flex items-center gap-0.5 text-[10.5px] font-semibold text-[#87590F] hover:text-[#5A3A08] bg-[#F0E6CB] border border-[#D2B98A] px-2 py-0.5 rounded cursor-pointer"
            >
              {tip.action ?? (tip.provinceId ? 'Göster' : 'Git')}
              <ChevronRight className="w-3 h-3" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};

// Hedef kartı: başlık, ilerleme çubuğu, kalan süre, ödül; dokununca nasıl yapılacağı
export const ObjectiveCard: React.FC<{ obj: ObjectiveView; onGo?: (o: ObjectiveView) => void }> = ({ obj, onGo }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg border border-[#C9B282] bg-[#F7EFD9] px-2.5 py-2">
      <button onClick={() => setOpen((v) => !v)} className="w-full text-left cursor-pointer">
        <div className="flex justify-between gap-2">
          <span className="text-[12px] font-semibold text-[#2F2117] leading-snug">{obj.title}</span>
          <span className="shrink-0 text-[10px] text-[#6B573F] tabular-nums">{obj.yearsLeft} yıl</span>
        </div>
        <div className="flex items-center gap-2 mt-1">
          <div className="flex-1 h-1.5 bg-[#E2D3AE] rounded overflow-hidden">
            <div className="h-full bg-[#2E6B3A]" style={{ width: `${Math.round(obj.pct)}%` }} />
          </div>
          <span className="shrink-0 text-[10px] text-[#4A3A28] tabular-nums">{obj.progressText}</span>
        </div>
        <div className="text-[10px] text-[#87590F] mt-0.5">Ödül: {obj.rewardText}</div>
      </button>
      {open && (
        <div className="mt-1.5 flex items-end gap-2">
          <div className="flex-1 text-[11px] text-[#4A3A28] leading-snug">{obj.hint}</div>
          {onGo && (
            <button
              onClick={() => onGo(obj)}
              className="shrink-0 flex items-center gap-0.5 text-[10.5px] font-semibold text-[#87590F] bg-[#F0E6CB] border border-[#D2B98A] px-2 py-0.5 rounded cursor-pointer"
            >
              {obj.provinceId ? 'Göster' : 'Git'}
              <ChevronRight className="w-3 h-3" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};

interface Props {
  objectives?: ObjectiveView[];
  completedCount?: number;
  onGoObjective?: (o: ObjectiveView) => void;
  tips: AdvisorTip[];
  mode: AdvisorMode;
  onChangeMode: (m: AdvisorMode) => void;
  onGo: (t: AdvisorTip) => void;
  onSnooze: (t: AdvisorTip) => void;
  onClose: () => void;
}

export const AdvisorPanel: React.FC<Props> = ({ objectives, completedCount, onGoObjective, tips, mode, onChangeMode, onGo, onSnooze, onClose }) => {
  const [filter, setFilter] = useState<AdvisorId | 'all'>('all');
  const shown = filter === 'all' ? tips : tips.filter((t) => t.advisor === filter);
  const countBy = (id: AdvisorId) => tips.filter((t) => t.advisor === id).length;
  return (
    <div className="fixed inset-0 z-[70] bg-black/45 flex items-center justify-center p-2 sm:p-4" onClick={onClose}>
      <div
        className="w-full max-w-xl max-h-full flex flex-col bg-[#F0E6CB] border-2 border-[#B89C6E] rounded-2xl shadow-2xl text-[#2F2117] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 px-4 py-2.5 bg-[#E2D3AE] border-b-2 border-[#B89C6E] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Landmark className="w-5 h-5 text-[#8E2B1E] shrink-0" />
            <div className="min-w-0">
              <div className="font-display text-sm font-bold text-[#8E2B1E]">Danışmanlar Meclisi</div>
              <div className="text-[11px] text-[#6B573F]">Hedeflerin, uyarılar ve fırsatlar</div>
            </div>
          </div>
          <button onClick={onClose} aria-label="Kapat" className="p-1.5 rounded-lg hover:bg-[#D3BF95] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {objectives && objectives.length > 0 && (
          <div className="shrink-0 px-3 pt-2.5 space-y-1.5 max-h-[45%] overflow-y-auto">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#2E6B3A] uppercase tracking-wide">
              <span className="flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5" />
                Hedeflerin
              </span>
              {!!completedCount && <span className="normal-case font-semibold text-[#6B573F]">{completedCount} hedef tamamlandı</span>}
            </div>
            {objectives.map((o) => (
              <ObjectiveCard key={o.id} obj={o} onGo={onGoObjective} />
            ))}
          </div>
        )}

        <div className="shrink-0 px-3 pt-2.5 flex gap-1 overflow-x-auto [scrollbar-width:none]">
          <button
            onClick={() => setFilter('all')}
            className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${filter === 'all' ? 'bg-[#5A3522] text-[#F3E8CF]' : 'bg-[#E2D3AE] text-[#4A3A28]'}`}
          >
            Hepsi {tips.length}
          </button>
          {(Object.keys(ADVISORS) as AdvisorId[]).map((id) => (
            <button
              key={id}
              onClick={() => setFilter(id)}
              className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${filter === id ? 'bg-[#5A3522] text-[#F3E8CF]' : 'bg-[#E2D3AE] text-[#4A3A28]'}`}
            >
              {ADVISORS[id].icon} {ADVISORS[id].name} {countBy(id)}
            </button>
          ))}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-3 py-2.5 space-y-1.5">
          {shown.length === 0 && (
            <div className="atlas-well p-3 text-[12px] text-[#6B573F]">
              {filter === 'all' ? 'Danışmanların şu an söyleyecek bir şeyi yok. Her şey yolunda görünüyor.' : 'Bu danışmanın şu an bir önerisi yok.'}
            </div>
          )}
          {shown.map((t) => (
            <AdvisorTipCard key={t.key} tip={t} onGo={onGo} onSnooze={onSnooze} />
          ))}
        </div>

        <div className="shrink-0 px-4 py-2.5 border-t border-[#CDB78C] bg-[#E9DDBE] flex flex-wrap items-center justify-between gap-2">
          <label className="flex items-center gap-1.5 text-[11px] text-[#6B573F]" data-tip="Açıkken en önemli öneriler mevsim raporunun başında da görünür.">
            <input type="checkbox" checked={mode === 'auto'} onChange={(e) => onChangeMode(e.target.checked ? 'auto' : 'manual')} className="accent-[#8E2B1E]" />
            Önerileri mevsim raporunda da göster
          </label>
          <button onClick={onClose} className="px-3 py-1.5 rounded-lg bg-[#5A3522] text-[#F3E8CF] text-[12px] font-semibold cursor-pointer hover:bg-[#6B4530]">
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
};
