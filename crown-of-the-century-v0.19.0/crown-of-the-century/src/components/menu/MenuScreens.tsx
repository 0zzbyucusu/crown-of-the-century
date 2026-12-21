import React, { useMemo, useState } from 'react';
import { EuropeMap } from '../europe/EuropeMap';
import { PAPER_TEXTURE_URI } from '../europe/paperTexture';
import { createInitialEuropeWorld } from '../../core/data/initialWorld';
import { ensureEconomyDefaults } from '../../core/simulation';
import { GOVERNMENT_PROFILES } from '../../core/data/politicsData';
import { buildNationIntro, getNationDifficulty, MAJOR_POWERS, WORLD_1790_INTRO } from '../../core/data/nationIntros';
import { GameSettings, listSlots, SLOT_COUNT, SlotMeta } from '../../core/saveSlots';
import type { MapOverlay, WorldState } from '../../core/types';

const SEASON_TR: Record<string, string> = { kis: 'Kış', ilkbahar: 'İlkbahar', yaz: 'Yaz', sonbahar: 'Sonbahar' };
const fmt = (v: number) => Math.round(v).toLocaleString('tr-TR');

const darkBg: React.CSSProperties = {
  backgroundColor: '#2E1A12',
  backgroundImage: `radial-gradient(ellipse at 50% 40%, rgba(120,70,35,0.35), rgba(20,10,6,0.85)), url(${PAPER_TEXTURE_URI})`,
  backgroundSize: 'cover, 220px 220px',
  backgroundBlendMode: 'normal, soft-light',
};

// Taç amblemi (çizilerek beliren)
export const CrownEmblem: React.FC<{ size?: number; animate?: boolean }> = ({ size = 120, animate = true }) => (
  <svg width={size} height={size * 0.8} viewBox="0 0 120 96" className={animate ? 'cotc-crown' : ''}>
    <g fill="none" stroke="#E7C27A" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
      <path d="M14 76 L8 30 L34 52 L60 16 L86 52 L112 30 L106 76 Z" />
      <path d="M14 76 L106 76 L104 88 L16 88 Z" />
      <circle cx="8" cy="26" r="4" />
      <circle cx="60" cy="11" r="4.5" />
      <circle cx="112" cy="26" r="4" />
      <path d="M30 82 h60" strokeWidth="1.4" />
      <circle cx="60" cy="62" r="5" />
      <circle cx="38" cy="66" r="3" />
      <circle cx="82" cy="66" r="3" />
    </g>
  </svg>
);

// ───────────────────────── Açılış kartları ─────────────────────────
// Oyun açılırken sırayla: 0zzbyucusu → LONG LIVE ROCKNROLL → başlık ekranı. Dokununca sıradakine geçer.
const SPLASH_MS = 2800;

export const SplashScreen: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const [step, setStep] = useState(0);
  React.useEffect(() => {
    const t = window.setTimeout(() => (step >= 1 ? onDone() : setStep(step + 1)), SPLASH_MS);
    return () => window.clearTimeout(t);
  }, [step, onDone]);
  const next = () => (step >= 1 ? onDone() : setStep(step + 1));
  return (
    <div
      className="h-full w-full flex items-center justify-center text-center cursor-pointer select-none px-6 bg-[#120A06]"
      onClick={next}
      onKeyDown={next}
      tabIndex={0}
      role="button"
      aria-label="Geç"
    >
      {step === 0 ? (
        <div key="s0" className="cotc-splash font-display text-[#E7C27A] text-4xl sm:text-6xl font-bold">
          0zzbyucusu
        </div>
      ) : (
        <div key="s1" className="cotc-splash font-display text-[#F3E8CF] text-3xl sm:text-6xl font-bold tracking-[0.12em]">
          LONG LIVE ROCKNROLL
        </div>
      )}
    </div>
  );
};

// ───────────────────────── Başlık ekranı ─────────────────────────
export const TitleScreen: React.FC<{ onContinue: () => void }> = ({ onContinue }) => (
  <div
    className="h-full w-full flex flex-col items-center justify-center text-center cursor-pointer select-none px-6"
    style={darkBg}
    onClick={onContinue}
    onKeyDown={onContinue}
    tabIndex={0}
    role="button"
    aria-label="Ana menüye geç"
  >
    <CrownEmblem size={150} />
    <h1 className="cotc-title font-display text-[#F3E8CF] text-4xl sm:text-6xl font-bold tracking-[0.18em] mt-4">CROWN OF THE CENTURY</h1>
    <div className="cotc-sub text-[#CDB993] text-sm sm:text-lg tracking-[0.35em] mt-3">1790 · 1900</div>
    <div className="cotc-sub2 text-[#E7C27A]/80 text-xs sm:text-sm italic mt-2">Bir yüzyıl, bir taç, sayısız karar</div>
    <div className="cotc-tap text-[#F3E8CF] text-xs sm:text-sm mt-14 tracking-widest">— başlamak için dokun —</div>
  </div>
);

// ───────────────────────── Ana menü ─────────────────────────
interface MainMenuProps {
  settings: GameSettings;
  onChangeSettings: (s: GameSettings) => void;
  onContinue: (slot: number) => void;
  onNewGame: () => void;
  onDeleteSlot: (slot: number) => void;
  hasRunningGame: boolean;
  onResume: () => void;
}

function timeAgo(ts: number): string {
  const d = Math.max(0, Date.now() - ts) / 1000;
  if (d < 60) return 'az önce';
  if (d < 3600) return `${Math.round(d / 60)} dk önce`;
  if (d < 86400) return `${Math.round(d / 3600)} saat önce`;
  return `${Math.round(d / 86400)} gün önce`;
}

const SlotCard: React.FC<{ meta: SlotMeta | null; index: number; children?: React.ReactNode }> = ({ meta, index, children }) => (
  <div className="atlas-well p-3 flex flex-wrap items-center justify-between gap-2">
    <div className="min-w-0">
      <div className="text-[11px] text-[#6B573F]">Yuva {index}</div>
      {meta ? (
        <>
          <div className="font-bold text-sm text-[#2F2117] flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: meta.color }} />
            {meta.nationName}
            {meta.gameOver && <span className="text-[10px] text-[#8E2B1E] font-semibold">(bitti)</span>}
          </div>
          <div className="text-[11px] text-[#6B573F]">
            {meta.year} · {SEASON_TR[meta.season]} · tur {meta.turn} · {timeAgo(meta.savedAt)}
          </div>
        </>
      ) : (
        <div className="text-sm text-[#7A6650] italic">Boş yuva</div>
      )}
    </div>
    <div className="flex gap-1.5">{children}</div>
  </div>
);

const btnPrimary = 'w-full py-3 px-4 rounded-xl text-base font-bold cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed';

export const MainMenu: React.FC<MainMenuProps> = ({ settings, onChangeSettings, onContinue, onNewGame, onDeleteSlot, hasRunningGame, onResume }) => {
  const [panel, setPanel] = useState<'none' | 'slots' | 'settings'>('none');
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const slots = listSlots();
  const latest = slots.filter((x): x is SlotMeta => !!x).sort((a, b) => b.savedAt - a.savedAt)[0] ?? null;

  return (
    <div className="h-full w-full flex items-center justify-center p-4 overflow-y-auto" style={darkBg}>
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-5 items-start">
        <div className="flex flex-col items-center text-center gap-4 pt-2">
          <CrownEmblem size={110} animate={false} />
          <div>
            <h1 className="font-display text-[#F3E8CF] text-3xl sm:text-4xl font-bold tracking-[0.14em]">CROWN OF THE CENTURY</h1>
            <div className="text-[#CDB993] text-sm tracking-[0.3em] mt-1">1790 · 1900</div>
          </div>
          <div className="w-full max-w-xs space-y-2.5 mt-2">
            {hasRunningGame && (
              <button onClick={onResume} className={`${btnPrimary} bg-[#C9A24B] hover:bg-[#D8B866] text-[#2E1A12]`}>
                Oyuna Dön
              </button>
            )}
            <button
              disabled={!latest}
              onClick={() => latest && onContinue(latest.slot)}
              className={`${btnPrimary} ${hasRunningGame ? 'bg-[#F0E6CB] hover:bg-[#E2D3AE] text-[#2F2117]' : 'bg-[#C9A24B] hover:bg-[#D8B866] text-[#2E1A12]'}`}
            >
              Devam Et
              {latest && (
                <span className="block text-[11px] font-normal opacity-80">
                  {latest.nationName} · {latest.year} {SEASON_TR[latest.season]}
                </span>
              )}
            </button>
            <button onClick={onNewGame} className={`${btnPrimary} bg-[#F0E6CB] hover:bg-[#E2D3AE] text-[#2F2117]`}>
              Yeni Oyun
            </button>
            <button
              onClick={() => setPanel(panel === 'slots' ? 'none' : 'slots')}
              className={`${btnPrimary} ${panel === 'slots' ? 'bg-[#E2D3AE]' : 'bg-[#F0E6CB]'} hover:bg-[#E2D3AE] text-[#2F2117]`}
            >
              Kayıtlar
            </button>
            <button
              onClick={() => setPanel(panel === 'settings' ? 'none' : 'settings')}
              className={`${btnPrimary} ${panel === 'settings' ? 'bg-[#E2D3AE]' : 'bg-[#F0E6CB]'} hover:bg-[#E2D3AE] text-[#2F2117]`}
            >
              Ayarlar
            </button>
          </div>
        </div>

        <div className={`${panel === 'none' ? 'hidden md:block' : ''}`}>
          {panel === 'slots' && (
            <div className="atlas-panel-elevated p-4 space-y-2.5">
              <h2 className="font-display text-lg font-bold text-[#8E2B1E]">Kayıt Yuvaları</h2>
              <p className="text-[11px] text-[#6B573F]">
                {SLOT_COUNT} yuva var. Oyun, etkin yuvaya kendiliğinden kaydedilir. Yeni oyun başlatırken hangi yuvayı kullanacağını seçersin.
              </p>
              {slots.map((m, i) => (
                <SlotCard key={i} meta={m} index={i + 1}>
                  {m && (
                    <>
                      <button
                        onClick={() => onContinue(i + 1)}
                        className="px-3 py-1.5 bg-[#C9A24B] hover:bg-[#D8B866] text-[#2E1A12] rounded-lg text-xs font-bold cursor-pointer"
                      >
                        Yükle
                      </button>
                      {confirmDelete === i + 1 ? (
                        <button
                          onClick={() => {
                            onDeleteSlot(i + 1);
                            setConfirmDelete(null);
                          }}
                          className="px-3 py-1.5 bg-[#8E2B1E] hover:bg-[#7A2418] text-[#FBF5E6] rounded-lg text-xs font-bold cursor-pointer"
                        >
                          Silmeyi onayla
                        </button>
                      ) : (
                        <button
                          onClick={() => setConfirmDelete(i + 1)}
                          className="px-3 py-1.5 bg-[#E2D3AE] hover:bg-[#D3BF95] border border-[#B89C6E] rounded-lg text-xs font-semibold cursor-pointer"
                        >
                          Sil
                        </button>
                      )}
                    </>
                  )}
                </SlotCard>
              ))}
            </div>
          )}

          {panel === 'settings' && (
            <div className="atlas-panel-elevated p-4 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#8E2B1E]">Ayarlar</h2>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold">Ses efektleri</div>
                  <div className="text-[11px] text-[#6B573F]">Tıklama, inşa ve savaş sesleri</div>
                </div>
                <button
                  onClick={() => onChangeSettings({ ...settings, sound: !settings.sound })}
                  className={`w-16 py-1.5 rounded-lg text-xs font-bold cursor-pointer border ${settings.sound ? 'bg-[#4F7A3E] text-[#FBF5E6] border-[#3E6230]' : 'bg-[#E2D3AE] border-[#B89C6E]'}`}
                >
                  {settings.sound ? 'Açık' : 'Kapalı'}
                </button>
              </div>
              <div>
                <div className="text-sm font-semibold">Arayüz boyutu</div>
                <div className="text-[11px] text-[#6B573F] mb-1.5">Yazıları ve düğmeleri büyütür ya da küçültür (telefonda büyük önerilir)</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { v: 0.9, l: 'Küçük' },
                    { v: 1, l: 'Normal' },
                    { v: 1.1, l: 'Büyük' },
                    { v: 1.25, l: 'Çok büyük' },
                  ].map((o) => (
                    <button
                      key={o.v}
                      onClick={() => onChangeSettings({ ...settings, uiScale: o.v })}
                      className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${settings.uiScale === o.v ? 'bg-[#8E2B1E] text-[#FBF5E6] border-[#5A1A10]' : 'bg-[#E2D3AE] hover:bg-[#D3BF95] border-[#B89C6E]'}`}
                    >
                      {o.l}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="text-sm font-semibold">Otomatik kayıt</div>
                <div className="text-[11px] text-[#6B573F] mb-1.5">
                  Kayıt dosyası yaklaşık 1 MB. Yavaş cihazlarda yalnızca tur sonunda kaydetmek oyunu akıcılaştırır.
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { v: 'action' as const, l: 'Her eylemde' },
                    { v: 'turn' as const, l: 'Yalnızca tur sonunda' },
                  ].map((o) => (
                    <button
                      key={o.v}
                      onClick={() => onChangeSettings({ ...settings, autosave: o.v })}
                      className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${settings.autosave === o.v ? 'bg-[#8E2B1E] text-[#FBF5E6] border-[#5A1A10]' : 'bg-[#E2D3AE] hover:bg-[#D3BF95] border-[#B89C6E]'}`}
                    >
                      {o.l}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {panel === 'none' && (
            <div className="atlas-panel-elevated p-5 space-y-3">
              <h2 className="font-display text-lg font-bold text-[#8E2B1E]">1790 Kışı</h2>
              <p className="text-[13px] leading-relaxed text-[#4A3A2A]">{WORLD_1790_INTRO}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ───────────────────────── Yeni oyun: haritadan ülke seçimi ─────────────────────────
interface NewGameProps {
  onBack: () => void;
  onChoose: (nationId: string, slot: number) => void;
}

export const NewGameScreen: React.FC<NewGameProps> = ({ onBack, onChoose }) => {
  const preview = useMemo(() => {
    const w = createInitialEuropeWorld('fra');
    ensureEconomyDefaults(w);
    return w;
  }, []);
  const [overlay, setOverlay] = useState<MapOverlay>('political');
  const [nationId, setNationId] = useState<string>('fra');
  const [pickSlot, setPickSlot] = useState(false);
  const [confirmSlot, setConfirmSlot] = useState<number | null>(null);
  const nation = preview.nations[nationId];
  const slots = listSlots();
  const provs = Object.values(preview.provinces).filter((p) => p.ownerId === nationId);
  const pop = provs.reduce((s, p) => s + p.pops.reduce((a, g) => a + g.size, 0), 0) * 1000;
  const armyMen = Object.values(preview.armies)
    .filter((a) => a.ownerId === nationId)
    .reduce((s, a) => s + a.regiments.reduce((x, r) => x + r.manpower, 0), 0);
  const ruler = nation?.characters.find((c) => c.role === 'ruler' && c.alive);
  const diff = nation ? getNationDifficulty(preview, nation) : null;
  const intro = nation ? buildNationIntro(preview, nation) : null;
  const playable = Object.values(preview.nations).filter((n) => Object.values(preview.provinces).some((p) => p.ownerId === n.id));

  return (
    <div className="h-full w-full flex flex-col md:flex-row bg-[#D8C8A2] text-[#2F2117]">
      <div className="relative flex-1 min-h-[45%] min-w-0">
        <EuropeMap
          state={preview}
          overlay={overlay}
          onChangeOverlay={setOverlay}
          selectedProvinceId={nation?.capitalProvinceId ?? null}
          onSelectProvince={(pid) => {
            const owner = preview.provinces[pid]?.ownerId;
            if (owner && preview.nations[owner]) setNationId(owner);
          }}
        />
      </div>
      <aside className="w-full md:w-[380px] shrink-0 bg-[#F0E6CB] border-l border-[#B89C6E] flex flex-col max-h-[55%] md:max-h-none">
        <div className="p-4 space-y-3 overflow-y-auto flex-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[#8E2B1E]">Ülkeni Seç</h2>
            <button onClick={onBack} className="px-2.5 py-1 bg-[#E2D3AE] hover:bg-[#D3BF95] border border-[#B89C6E] rounded-lg text-xs font-semibold cursor-pointer">
              Geri
            </button>
          </div>
          <p className="text-[11px] text-[#6B573F]">Haritada bir ülkeye dokun ya da büyük güçlerden birini seç. {playable.length} devletin hepsi oynanabilir.</p>
          <div className="flex flex-wrap gap-1">
            {MAJOR_POWERS.map((id) => {
              const n = preview.nations[id];
              if (!n) return null;
              return (
                <button
                  key={id}
                  onClick={() => setNationId(id)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer border flex items-center gap-1 ${nationId === id ? 'bg-[#8E2B1E] text-[#FBF5E6] border-[#5A1A10]' : 'bg-[#E6D9B8] hover:bg-[#E2D3AE] border-[#CDB78C]'}`}
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: n.color }} />
                  {n.shortName}
                </button>
              );
            })}
          </div>

          {nation && diff && intro && (
            <div className="atlas-panel p-3.5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-display text-base font-bold flex items-center gap-1.5">
                    <span className="w-3.5 h-3.5 rounded-full border border-[#B89C6E]" style={{ backgroundColor: nation.color }} />
                    {nation.name}
                  </div>
                  <div className="text-[11px] text-[#6B573F]">
                    {GOVERNMENT_PROFILES[nation.government]?.label} · {ruler?.name ?? '—'}
                    {nation.dynastyName ? ` · ${nation.dynastyName}` : ''}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-bold" style={{ color: diff.color }}>
                    {diff.label}
                  </div>
                  {MAJOR_POWERS.includes(nation.id) && <div className="text-[10px] text-[#87590F] font-semibold">Büyük güç</div>}
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-center tabular-nums">
                {[
                  { l: 'Eyalet', v: String(provs.length) },
                  { l: 'Nüfus', v: `${(pop / 1e6).toFixed(1).replace('.', ',')} M` },
                  { l: 'Ordu', v: `${fmt(armyMen / 1000)} B` },
                  { l: 'Hazine', v: fmt(nation.treasury) },
                  { l: 'Borç', v: fmt(nation.debt) },
                  { l: 'İstikrar', v: `%${nation.stability}` },
                ].map((x) => (
                  <div key={x.l} className="atlas-well py-1.5">
                    <div className="text-[10px] text-[#6B573F]">{x.l}</div>
                    <div className="text-[13px] font-semibold">{x.v}</div>
                  </div>
                ))}
              </div>
              <div className="text-[12px] font-semibold text-[#8E2B1E]">{intro.title}</div>
              <p className="text-[11.5px] leading-relaxed text-[#4A3A2A] line-clamp-5">{intro.text}</p>
            </div>
          )}
        </div>
        <div className="p-3 border-t border-[#B89C6E]">
          <button
            disabled={!nation}
            onClick={() => setPickSlot(true)}
            className="w-full py-3 rounded-xl bg-[#C9A24B] hover:bg-[#D8B866] text-[#2E1A12] font-bold cursor-pointer disabled:opacity-40"
          >
            {nation ? `${nation.shortName} ile Başla` : 'Bir ülke seç'}
          </button>
        </div>
      </aside>

      {pickSlot && nation && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setPickSlot(false)}>
          <div className="w-full max-w-md atlas-panel-elevated p-4 space-y-2.5" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display text-lg font-bold text-[#8E2B1E]">Kayıt yuvası seç</h3>
            <p className="text-[11px] text-[#6B573F]">{nation.shortName} kampanyası seçtiğin yuvaya kaydedilecek. Dolu bir yuvayı seçersen eski kayıt silinir.</p>
            {slots.map((m, i) => (
              <SlotCard key={i} meta={m} index={i + 1}>
                {m && confirmSlot !== i + 1 ? (
                  <button
                    onClick={() => setConfirmSlot(i + 1)}
                    className="px-3 py-1.5 bg-[#E2D3AE] hover:bg-[#D3BF95] border border-[#B89C6E] rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    Üzerine yaz
                  </button>
                ) : (
                  <button
                    onClick={() => onChoose(nation.id, i + 1)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${m ? 'bg-[#8E2B1E] hover:bg-[#7A2418] text-[#FBF5E6]' : 'bg-[#C9A24B] hover:bg-[#D8B866] text-[#2E1A12]'}`}
                  >
                    {m ? 'Eski kaydı sil ve başla' : 'Bu yuvayı kullan'}
                  </button>
                )}
              </SlotCard>
            ))}
            <button onClick={() => setPickSlot(false)} className="w-full py-2 text-xs text-[#6B573F] hover:text-[#2F2117] cursor-pointer">
              Vazgeç
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// ───────────────────────── Giriş sayfası ─────────────────────────
export const IntroScreen: React.FC<{ world: WorldState; onStart: () => void }> = ({ world, onStart }) => {
  const nation = world.nations[world.playerNationId];
  const intro = buildNationIntro(world, nation);
  return (
    <div className="h-full w-full flex items-center justify-center p-4 overflow-y-auto" style={darkBg}>
      <div className="cotc-page w-full max-w-2xl atlas-panel-elevated p-6 sm:p-8 space-y-4">
        <div className="text-center space-y-1">
          <div className="text-[11px] tracking-[0.3em] text-[#87590F] font-semibold">1790 · KIŞ</div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#2F2117] flex items-center justify-center gap-2">
            <span className="w-4 h-4 rounded-full border border-[#B89C6E]" style={{ backgroundColor: nation.color }} />
            {intro.title}
          </h1>
        </div>
        <p className="text-[13px] leading-relaxed text-[#4A3A2A] italic border-l-2 border-[#B89C6E] pl-3">{WORLD_1790_INTRO}</p>
        <p className="text-[14px] leading-relaxed text-[#2F2117]">{intro.text}</p>
        <div>
          <div className="text-xs font-semibold text-[#8E2B1E] mb-1">Önündeki meseleler</div>
          <ul className="text-[13px] text-[#2F2117] space-y-0.5">
            {intro.goals.map((g) => (
              <li key={g}>· {g}</li>
            ))}
          </ul>
        </div>
        <button onClick={onStart} className="w-full py-3 rounded-xl bg-[#C9A24B] hover:bg-[#D8B866] text-[#2E1A12] text-base font-bold cursor-pointer">
          Tahta Geç
        </button>
      </div>
    </div>
  );
};
