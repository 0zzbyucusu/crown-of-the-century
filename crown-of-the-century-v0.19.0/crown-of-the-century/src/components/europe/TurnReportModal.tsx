import React, { useState } from 'react';
import { AlertTriangle, ChevronRight, Globe2, Landmark, ScrollText, X } from 'lucide-react';
import { AdvisorTip } from '../../core/advisors';
import { AdvisorTipCard } from './AdvisorPanel';
import { LayerId, TurnReport, TurnReportCategory, TurnReportItem } from '../../core/types';

export type ReportMode = 'always' | 'important' | 'critical' | 'off';

export const REPORT_MODE_LABELS: Record<ReportMode, string> = {
  always: 'Her tur aç',
  important: 'Önemli olaylarda aç',
  critical: 'Yalnızca acil olaylarda aç',
  off: 'Kendiliğinden açma',
};

const KEY = 'cotc_report_mode';
export function loadReportMode(): ReportMode {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'always' || v === 'important' || v === 'critical' || v === 'off') return v;
  } catch {
    /* depolama yoksa varsayılan */
  }
  return 'important';
}
export function saveReportMode(m: ReportMode) {
  try {
    localStorage.setItem(KEY, m);
  } catch {
    /* yok say */
  }
}

const CAT_LABEL: Record<TurnReportCategory, string> = {
  savas: 'Savaş',
  diplomasi: 'Diplomasi',
  ekonomi: 'Ekonomi',
  arastirma: 'Araştırma',
  insaat: 'İnşaat',
  ordu: 'Ordu',
  donanma: 'Donanma',
  toprak: 'Toprak',
  isyan: 'İsyan',
  politika: 'Politika',
  istihbarat: 'İstihbarat',
  dunya: 'Dünya',
};

const CAT_COLOR: Record<TurnReportCategory, string> = {
  savas: '#8E2B1E',
  diplomasi: '#2C5A8E',
  ekonomi: '#87590F',
  arastirma: '#5B4A8A',
  insaat: '#6B573F',
  ordu: '#7A3B22',
  donanma: '#2C5A8E',
  toprak: '#2E6B3A',
  isyan: '#A6402F',
  politika: '#6E4A7E',
  istihbarat: '#4A4A4A',
  dunya: '#6B573F',
};

const SEASON_TR: Record<string, string> = { kis: 'Kış', ilkbahar: 'İlkbahar', yaz: 'Yaz', sonbahar: 'Sonbahar' };

const LAYER_LABEL: Partial<Record<LayerId, string>> = {
  map: 'Haritada göster',
  economy: 'Ekonomi',
  politics: 'Politika',
  tech: 'Teknoloji',
  military: 'Ordu',
  diplomacy: 'Diplomasi',
  battle: 'Cepheler',
  society: 'Toplum',
  empire: 'Sömürge',
};

interface Props {
  report: TurnReport;
  mode: ReportMode;
  onChangeMode: (m: ReportMode) => void;
  onGo: (item: TurnReportItem) => void;
  onClose: () => void;
  advisorTips?: AdvisorTip[]; // en önemli danışman önerileri (v0.22.5)
  onGoTip?: (t: AdvisorTip) => void;
  onOpenAdvisors?: () => void;
}

const Delta: React.FC<{ label: string; v: number; suffix?: string; tip: string }> = ({ label, v, suffix = '', tip }) => (
  <div className="atlas-well px-2 py-1 text-center" data-tip={tip}>
    <div className="text-[10px] text-[#6B573F]">{label}</div>
    <div className={`font-mono text-[12px] font-bold tabular-nums ${v > 0 ? 'text-[#2E6B3A]' : v < 0 ? 'text-[#8E2B1E]' : 'text-[#2F2117]'}`}>
      {v > 0 ? '+' : ''}
      {v}
      {suffix}
    </div>
  </div>
);

export const TurnReportModal: React.FC<Props> = ({ report, mode, onChangeMode, onGo, onClose, advisorTips, onGoTip, onOpenAdvisors }) => {
  const [showWorld, setShowWorld] = useState(false);
  const urgent = report.items.filter((i) => i.severity === 'critical');
  const important = report.items.filter((i) => i.severity === 'important');
  const other = report.items.filter((i) => i.severity === 'info' && i.category !== 'dunya');
  const world = report.items.filter((i) => i.category === 'dunya');

  const row = (it: TurnReportItem) => {
    const clickable = !!(it.layer || it.provinceId);
    return (
      <button
        key={it.id}
        disabled={!clickable}
        onClick={() => onGo(it)}
        className={`w-full text-left flex items-start gap-2 px-2.5 py-2 rounded-lg border ${
          it.severity === 'critical' ? 'bg-[#F6DDD3] border-[#C9786F]' : 'bg-[#F5ECD4] border-[#D9C59A]'
        } ${clickable ? 'hover:bg-[#EFE0BC] cursor-pointer' : 'cursor-default'}`}
      >
        <span className="shrink-0 mt-0.5 px-1.5 py-px rounded text-[9.5px] font-bold uppercase tracking-wide text-white" style={{ backgroundColor: CAT_COLOR[it.category] }}>
          {CAT_LABEL[it.category]}
        </span>
        <span className="flex-1 min-w-0">
          <span className={`block text-[12px] leading-snug ${it.severity === 'critical' ? 'font-bold text-[#6E1F14]' : 'text-[#2F2117]'}`}>{it.text}</span>
          {it.detail && <span className="block text-[10.5px] text-[#6B573F] leading-snug mt-0.5">{it.detail}</span>}
        </span>
        {clickable && (
          <span className="shrink-0 flex items-center text-[10px] text-[#87590F] mt-0.5 whitespace-nowrap">
            {it.provinceId ? 'Göster' : (it.layer && LAYER_LABEL[it.layer]) || 'Git'}
            <ChevronRight className="w-3 h-3" />
          </span>
        )}
      </button>
    );
  };

  const section = (title: string, list: TurnReportItem[], icon?: React.ReactNode) =>
    list.length > 0 && (
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#8E2B1E] uppercase tracking-wide">
          {icon}
          {title}
        </div>
        {list.map(row)}
      </div>
    );

  return (
    <div className="fixed inset-0 z-[70] bg-black/45 flex items-center justify-center p-2 sm:p-4" onClick={onClose}>
      <div
        className="w-full max-w-xl max-h-full flex flex-col bg-[#F0E6CB] border-2 border-[#B89C6E] rounded-2xl shadow-2xl text-[#2F2117] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 px-4 py-2.5 bg-[#E2D3AE] border-b-2 border-[#B89C6E] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ScrollText className="w-5 h-5 text-[#8E2B1E] shrink-0" />
            <div className="min-w-0">
              <div className="font-display text-sm font-bold text-[#8E2B1E]">Mevsim Raporu</div>
              <div className="text-[11px] text-[#6B573F]">
                {SEASON_TR[report.season]} {report.year} başladı · Tur {report.turn}
              </div>
            </div>
          </div>
          <button onClick={onClose} aria-label="Kapat" className="p-1.5 rounded-lg hover:bg-[#D3BF95] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="shrink-0 px-4 pt-3 grid grid-cols-4 gap-1.5">
          <Delta label="Hazine" v={report.treasuryDelta} tip="Geçen mevsime göre hazinedeki değişim (altın)." />
          <Delta label="Bütçe" v={report.net} suffix="/m" tip="Bu mevsimin bütçe dengesi: gelirler eksi giderler." />
          <Delta label="İstikrar" v={report.stabilityDelta} tip="Geçen mevsime göre istikrar değişimi." />
          <Delta label="Prestij" v={report.prestigeDelta} tip="Geçen mevsime göre prestij değişimi." />
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-3">
          {advisorTips && advisorTips.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#8E2B1E] uppercase tracking-wide">
                  <Landmark className="w-3.5 h-3.5" />
                  Danışmanlar diyor ki
                </div>
                {onOpenAdvisors && (
                  <button onClick={onOpenAdvisors} className="text-[10.5px] text-[#87590F] font-semibold flex items-center cursor-pointer">
                    Tüm öneriler <ChevronRight className="w-3 h-3" />
                  </button>
                )}
              </div>
              {advisorTips.slice(0, 3).map((t) => (
                <AdvisorTipCard key={t.key} tip={t} onGo={onGoTip} />
              ))}
            </div>
          )}
          {urgent.length + important.length + other.length === 0 && (
            <div className="atlas-well p-3 text-[12px] text-[#6B573F]">Bu mevsim ülkenizde dikkat isteyen bir gelişme olmadı.</div>
          )}
          {section('Acil', urgent, <AlertTriangle className="w-3.5 h-3.5" />)}
          {section('Önemli', important)}
          {section('Diğer gelişmeler', other)}
          {world.length > 0 && (
            <div className="space-y-1.5">
              <button onClick={() => setShowWorld((v) => !v)} className="flex items-center gap-1.5 text-[11px] font-bold text-[#6B573F] uppercase tracking-wide cursor-pointer">
                <Globe2 className="w-3.5 h-3.5" />
                Dünyada ({world.length}) {showWorld ? '▾' : '▸'}
              </button>
              {showWorld && world.map(row)}
            </div>
          )}
        </div>

        <div className="shrink-0 px-4 py-2.5 border-t border-[#CDB78C] bg-[#E9DDBE] flex flex-wrap items-center justify-between gap-2">
          <label className="flex items-center gap-1.5 text-[11px] text-[#6B573F]">
            Rapor:
            <select
              value={mode}
              onChange={(e) => onChangeMode(e.target.value as ReportMode)}
              className="bg-[#F0E6CB] border border-[#B89C6E] rounded-lg px-1.5 py-1 text-[11px] text-[#2F2117] outline-none"
            >
              {(Object.keys(REPORT_MODE_LABELS) as ReportMode[]).map((m) => (
                <option key={m} value={m}>
                  {REPORT_MODE_LABELS[m]}
                </option>
              ))}
            </select>
          </label>
          <button onClick={onClose} className="px-4 py-1.5 rounded-lg bg-[#8E2B1E] hover:bg-[#7A2418] text-[#FBF5E6] text-[12px] font-semibold cursor-pointer">
            Tamam
          </button>
        </div>
      </div>
    </div>
  );
};
