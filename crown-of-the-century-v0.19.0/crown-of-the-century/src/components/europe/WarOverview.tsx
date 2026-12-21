import React from 'react';
import { Handshake, MapPin } from 'lucide-react';
import { getContributionShares } from '../../core/alliances';
import { getFronts, getPlayerSide } from '../../core/fronts';
import { getIntelLevel, getIntelTier } from '../../core/intel';
import { getNavalFronts } from '../../core/naval';
import { getNationTotalArmyManpower } from '../../core/simulation';
import { MOBILIZE_COST, MOBILIZE_TAX_MULT, canMobilize } from '../../core/mobilization';
import { ActiveWar, WorldState } from '../../core/types';

// Savaş özeti: her savaş için tek bakışta taraflar, skor, yorgunluk, işgaller, cepheler ve katkı.

const fmtK = (v: number) => `${(v / 1000).toFixed(v >= 100000 ? 0 : 1).replace('.', ',')} B`;

function sideOfId(w: ActiveWar, id: string): 'attacker' | 'defender' | null {
  if (w.attackerId === id || w.attackerAllies?.includes(id)) return 'attacker';
  if (w.defenderId === id || w.defenderAllies?.includes(id)) return 'defender';
  return null;
}

function members(w: ActiveWar, side: 'attacker' | 'defender'): string[] {
  return side === 'attacker' ? [w.attackerId, ...(w.attackerAllies ?? [])] : [w.defenderId, ...(w.defenderAllies ?? [])];
}

interface Props {
  state: WorldState;
  onShowProvince: (provinceId: string) => void;
  onOpenDiplomacy?: (nationId: string) => void;
  onMobilize?: () => void;
}

export const WarOverview: React.FC<Props> = ({ state, onShowProvince, onOpenDiplomacy, onMobilize }) => {
  const pid = state.playerNationId;
  const wars = state.wars.filter((w) => sideOfId(w, pid) !== null);
  if (wars.length === 0) return null;
  const fronts = getFronts(state);
  const naval = getNavalFronts(state);

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-[#8E2B1E]">Savaş Özeti</h3>
      {(() => {
        const me = state.nations[pid];
        const mob = me.mobilization;
        const chk = canMobilize(state, me);
        const tip = `Seferberlik: yedekler silah altına çağrılır.\nHemen: asker kaynağına üst sınırın %20'si eklenir · ${MOBILIZE_COST} altın · 1 emir · istikrar -4.\nSürdükçe: asker kaynağı iki kat hızlı dolar, garnizonlar %30 büyür, alay eğitimi 1 mevsim kısalır;\nama toprak ve gelir vergisi %${Math.round((1 - MOBILIZE_TAX_MULT) * 100)} düşer, 8 mevsimden sonra her mevsim istikrar -1.\nBarış gelince kendiliğinden kalkar.`;
        return (
          <div className="atlas-panel p-3 flex flex-wrap items-center justify-between gap-2 text-[11px]" data-tip={tip}>
            <div>
              <span className="font-semibold text-[#2F2117]">Seferberlik: </span>
              {mob ? (
                <span className="text-[#8E2B1E] font-semibold">ilan edildi ({Math.max(0, state.turn - mob.sinceTurn)} mevsimdir) · asker kaynağı iki kat hızlı · vergiler %{Math.round((1 - MOBILIZE_TAX_MULT) * 100)} düşük</span>
              ) : (
                <span className="text-[#6B573F]">yok · yedekleri çağırırsanız asker kaynağı hızla dolar, ekonomi zarar görür</span>
              )}
            </div>
            {!mob && onMobilize && (
              <button
                disabled={!chk.ok || (me.ordersRemaining ?? 0) < 1}
                onClick={onMobilize}
                className="px-3 py-1 rounded-lg bg-[#8E2B1E] hover:bg-[#7A2418] disabled:opacity-40 text-[#FBF5E6] font-semibold cursor-pointer whitespace-nowrap"
              >
                Seferberlik ilan et ({MOBILIZE_COST}A)
              </button>
            )}
          </div>
        );
      })()}
      {wars.map((w) => {
        const my = sideOfId(w, pid)!;
        const en = my === 'attacker' ? 'defender' : 'attacker';
        const ours = members(w, my);
        const theirs = members(w, en);
        const enemyLeader = en === 'attacker' ? w.attackerId : w.defenderId;
        const ownLeader = my === 'attacker' ? w.attackerId : w.defenderId;
        const score = Math.round(my === 'attacker' ? w.warScore : -w.warScore); // + bizim lehimize
        const myEx = Math.round((my === 'attacker' ? w.attackerExhaustion : w.defenderExhaustion) ?? 0);
        const enEx = Math.round((en === 'attacker' ? w.attackerExhaustion : w.defenderExhaustion) ?? 0);
        const ourSet = new Set(ours);
        const theirSet = new Set(theirs);
        const weHold = Object.values(state.provinces).filter((p) => theirSet.has(p.ownerId) && ourSet.has(p.controllerId));
        const theyHold = Object.values(state.provinces).filter((p) => ourSet.has(p.ownerId) && theirSet.has(p.controllerId));
        const wFronts = fronts.filter((f) => (ourSet.has(f.attackerId) && theirSet.has(f.defenderId)) || (theirSet.has(f.attackerId) && ourSet.has(f.defenderId)));
        const pendingTactics = wFronts.filter((f) => {
          const side = getPlayerSide(state, f);
          return side && !(side === 'attacker' ? f.attackerTactic : f.defenderTactic);
        }).length;
        const wNaval = naval.filter((f) => (ourSet.has(f.attackerId) && theirSet.has(f.defenderId)) || (theirSet.has(f.attackerId) && ourSet.has(f.defenderId)));
        const ourMen = ours.reduce((s, id) => s + getNationTotalArmyManpower(state, id), 0);
        // Düşman gücü istihbarata göre: tam bilgi yoksa yuvarlanır, hiç bilgi yoksa bilinmez
        let unknown = 0;
        const theirMen = theirs.reduce((s, id) => {
          const tier = getIntelTier(getIntelLevel(state, id));
          if (tier === 'blind') {
            unknown += 1;
            return s;
          }
          const v = getNationTotalArmyManpower(state, id);
          return s + (tier === 'full' ? v : Math.round(v / 10000) * 10000);
        }, 0);
        const shares = ours.length > 1 ? getContributionShares(w, my) : [];
        const myShare = shares.find((x) => x.nationId === pid)?.share ?? 0;
        const years = Math.max(0, state.year - w.startYear);
        const scoreColor = score >= 25 ? '#2E6B3A' : score <= -25 ? '#8E2B1E' : '#87590F';
        const verdict = score >= 50 ? 'Kesin üstünlük' : score >= 20 ? 'Üstünüz' : score > -20 ? 'Dengede' : score > -50 ? 'Geri kalıyoruz' : 'Ağır yenilgi';
        return (
          <div key={w.id} className="atlas-panel p-3.5 space-y-2.5 text-[11px]">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#2F2117]">
                  {ours.map((id) => state.nations[id]?.shortName ?? id).join(', ')} <span className="text-[#8E2B1E]">⚔</span>{' '}
                  {theirs.map((id) => state.nations[id]?.shortName ?? id).join(', ')}
                </div>
                <div className="text-[#6B573F]">
                  {w.casusBelli} · {w.startYear}'den beri{years > 0 ? ` (${years} yıl)` : ''} · {ownLeader === pid ? 'tarafın önderi sizsiniz' : `taraf önderi ${state.nations[ownLeader]?.shortName ?? ownLeader}`}
                </div>
              </div>
              {onOpenDiplomacy && (
                <button
                  onClick={() => onOpenDiplomacy(enemyLeader)}
                  data-tip="Diplomasi ekranında bu savaşın kartını aç: barış teklifi, şartlar ve katkı payları."
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E6D9B8] hover:bg-[#E2D3AE] border border-[#B89C6E] font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Handshake className="w-3.5 h-3.5" /> Barış masası
                </button>
              )}
            </div>

            <div data-tip={`Savaş skoru (bizim açımızdan): ${score}.\nZafer, kuşatma, işgal ve deniz başarılarıyla artar. Barışta isteyebileceğiniz şartları belirler.`}>
              <div className="flex justify-between font-semibold">
                <span>Savaş skoru</span>
                <span style={{ color: scoreColor }}>
                  {score > 0 ? '+' : ''}
                  {score} · {verdict}
                </span>
              </div>
              <div className="relative h-2 bg-[#E2D3AE] border border-[#B89C6E] rounded overflow-hidden mt-0.5">
                <div className="absolute inset-y-0 left-1/2 w-px bg-[#6B573F]" />
                <div
                  className="absolute inset-y-0"
                  style={{
                    left: score >= 0 ? '50%' : `${50 + score / 2}%`,
                    width: `${Math.abs(score) / 2}%`,
                    backgroundColor: scoreColor,
                  }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 tabular-nums">
              <div className="atlas-well p-2 space-y-0.5">
                <div className="font-semibold text-[#2E6B3A]">Bizim taraf</div>
                <div>Sahra orduları: {fmtK(ourMen)}</div>
                <div data-tip="Savaş yorgunluğu yükseldikçe istikrar düşer ve halk barış ister.">Yorgunluk: %{myEx}</div>
                <div>Elimizdeki düşman eyaleti: {weHold.length}</div>
                {ours.length > 1 && <div data-tip="Ganimet paylaşımı katkıya göre yapılır.">Katkı payınız: %{Math.round(myShare * 100)}</div>}
              </div>
              <div className="atlas-well p-2 space-y-0.5">
                <div className="font-semibold text-[#8E2B1E]">Karşı taraf</div>
                <div data-tip="Düşman gücü istihbarat düzeyinize göre gösterilir.">Sahra orduları:{' '}
                  {unknown === theirs.length ? 'bilinmiyor' : `${theirMen === 0 ? '' : '~'}${fmtK(theirMen)}${unknown > 0 ? ` + ${unknown} ülke bilinmiyor` : ''}`}
                </div>
                <div>Yorgunluk: %{enEx}</div>
                <div>Elindeki eyaletimiz: {theyHold.length}</div>
              </div>
            </div>

            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[#4A3A2A]">
              <span>Cepheler: {wFronts.filter((f) => f.kind === 'battle').length} muharebe · {wFronts.filter((f) => f.kind === 'siege').length} kuşatma · {wNaval.length} deniz</span>
              {pendingTactics > 0 && <span className="font-semibold text-[#8E2B1E]">{pendingTactics} cephede taktik seçilmedi</span>}
            </div>

            {(theyHold.length > 0 || weHold.length > 0) && (
              <div className="space-y-1">
                {theyHold.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-[#8E2B1E] font-semibold">İşgaldeki topraklarımız:</span>
                    {theyHold.slice(0, 8).map((p) => (
                      <button key={p.id} onClick={() => onShowProvince(p.id)} className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#F2D9CF] hover:bg-[#EBC9BC] border border-[#C9786F] cursor-pointer">
                        <MapPin className="w-3 h-3" />
                        {p.name}
                      </button>
                    ))}
                  </div>
                )}
                {weHold.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-[#2E6B3A] font-semibold">Ele geçirdiklerimiz:</span>
                    {weHold.slice(0, 8).map((p) => (
                      <button key={p.id} onClick={() => onShowProvince(p.id)} className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#DCE8D0] hover:bg-[#CCDDBD] border border-[#8FB07A] cursor-pointer">
                        <MapPin className="w-3 h-3" />
                        {p.name}
                      </button>
                    ))}
                    {weHold.length > 8 && <span className="text-[#6B573F]">+{weHold.length - 8}</span>}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
