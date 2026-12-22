import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getNationGarrisonTotal } from './core/manpower';
import { TooltipLayer } from './components/TooltipLayer';
import { canAdoptIdea, canResearchTech } from './core/researchChoice';
import { TECH_ITEMS } from './core/data/referenceData';
import { CULTURAL_IDEAS } from './core/data/cultureData';
import {
  Compass,
  Crown,
  Factory,
  FlaskConical,
  Globe2,
  Handshake,
  HelpCircle,
  Landmark,
  MoreVertical,
  RotateCcw,
  Save,
  ScrollText,
  SkipForward,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { AchievementsModal } from './components/europe/AchievementsModal';
import { ColonyInspector } from './components/europe/ColonyInspector';
import { EconomyLayer } from './components/europe/EconomyLayer';
import { EmpireIntelLayer } from './components/europe/EmpireIntelLayer';
import { EuropeMap } from './components/europe/EuropeMap';
import { accelerateIntegration, annexVassal } from './core/annexation';
import { declareMobilization, refitLandArmy } from './core/actions/military';
import { TurnReportModal, loadReportMode, saveReportMode, ReportMode } from './components/europe/TurnReportModal';
import { getAttentionCounts, reportHasNews } from './core/turnReport';
import { AdvisorTip, getAdvisorTips, snoozeAdvisorTip } from './core/advisors';
import { getObjectiveViews } from './core/objectives';
import { AdvisorMode, AdvisorPanel, loadAdvisorMode, saveAdvisorMode, urgentTipCount } from './components/europe/AdvisorPanel';
import { cancelSquadronMove, getNavalFronts, getNavalPlayerSide, landCargo, mergeSquadrons, orderSeaInvasion, orderSquadronMove, refitSquadron, setNavalTactic, splitSquadron, syncFleetTotals } from './core/naval';
import { SquadronInspector } from './components/europe/SquadronInspector';
import { PoliticsLayer } from './components/europe/PoliticsLayer';
import { ProvinceInspector } from './components/europe/ProvinceInspector';
import { SocietyLayer } from './components/europe/SocietyLayer';
import { TechLayer } from './components/europe/TechLayer';
import {
  DiplomacyFullLayer,
  MilitaryNavyLayer,
} from './components/europe/WarDiplomacyLayers';
import { FrontsLayer } from './components/europe/FrontsLayer';
import { IntroScreen, MainMenu, NewGameScreen, SplashScreen, TitleScreen } from './components/menu/MenuScreens';
import { deleteSlot, getActiveSlot, getSettings, saveSettings, setActiveSlot, type GameSettings } from './core/saveSlots';
import { setSoundEnabled } from './core/audio';
import { cancelArmyMarch, getFronts, getPlayerSide, landArmy, orderArmyMarch, retreatFromFront, setFrontTactic } from './core/fronts';
import { createInitialEuropeWorld } from './core/data/initialWorld';
import {
  acceptCulture,
  advanceSeason,
  applyDecisionChoice,
  arrangeMarriage,
  assignArmyCommander,
  assignCabinetMember,
  buildShip,
  calculateOrdersMax,
  cancelConstruction,
  cancelRegimeTransition,
  cancelWarJustification,
  constructBuilding,
  contestColonyOnMap,
  continueEndlessMode,
  createNewArmy,
  declareWarWithCasusBelli,
  diplomaticAction,
  DiplomaticActionType,
  distributeRelief,
  enactNationLaw,
  ensureEconomyDefaults,
  evaluateNationAchievements,
  executeNavalSkirmish,
  executePeaceTreaty,
  exileCharacter,
  formatDateLabel,
  getNationAvgLiteracy,
  getNationPopulation,
  getNationTotalArmyManpower,
  investColony,
  isAtWar,
  launchColonyExpedition,
  launchSpyMission,
  didLastSaveFail,
  loadWorld,
  pacifyColony,
  resolveAmphibiousConvoyClash,
  resolveColonialCrisisManual,
  purgeCharacter,
  recalcAllBudgets,
  recruitCharacter,
  appointCollateralHeir,
  recruitRegiment,
  reinforceArmy,
  setGarrisonExtra,
  repayDebt,
  respondToProposal,
  rewardCharacter,
  runElectionCampaign,
  runQuarantine,
  saveWorld,
  setColonyPolicy,
  spendOrder,
  startWarJustification,
  suppressStrike,
  switchRulingOption,
  toggleFactionGovernment,
  toggleNavalBlockade,
  tradeMarketGood,
  treatCharacter,
  updateCentralization,
  updateSpyBudget,
  updateTaxPolicy,
} from './core/simulation';
import {
  FrontTacticId,
  BuildingId,
  CabinetSlot,
  CasusBelliId,
  ColonyPolicy,
  GOOD_LABELS,
  GoodId,
  IdeologyId,
  LawCategory,
  LayerId,
  MapOverlay,
  PeaceTermSelection,
  Regiment,
  SEASON_LABELS,
  ShipClass,
  NavalTacticId,
  SpyOperationType,
  TaxPolicy,
  WEATHER_LABELS,
  WorldState,
} from './core/types';
import { sfx } from './core/audio';

const PLAYABLE_MAJORS = ['fra', 'gbr', 'ott', 'rus', 'qng', 'aut', 'pru', 'esp', 'usa'];

function cloneWorld(w: WorldState): WorldState {
  return structuredClone(w);
}

function GameView({ initialWorld, onExitToMenu }: { initialWorld: WorldState; onExitToMenu: (w: WorldState) => void }) {
  const [world, setWorld] = useState<WorldState>(() => initialWorld);

  const [layer, setLayer] = useState<LayerId>('map');
  const [overlay, setOverlay] = useState<MapOverlay>('political');
  const [selectedProvId, setSelectedProvId] = useState<string | null>(() => {
    return world.nations[world.playerNationId]?.capitalProvinceId ?? 'ile_de_france';
  });
  const [selectedColonyId, setSelectedColonyId] = useState<string | null>(null);
  const [selectedSquadronId, setSelectedSquadronId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showNationModal, setShowNationModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showAchievementsModal, setShowAchievementsModal] = useState(false);
  const [focusRequest, setFocusRequest] = useState<{ provinceId: string; zoom?: number; nonce: number } | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  // Mevsim raporu ve bildirimler
  const [showReport, setShowReport] = useState(false);
  const [reportMode, setReportMode] = useState<ReportMode>(() => loadReportMode());
  const [reportUnread, setReportUnread] = useState(false);
  const [unseenLayers, setUnseenLayers] = useState<LayerId[]>([]);
  // Danışmanlar meclisi (v0.22.5)
  // Yeni oyunun ilk mevsiminde danışmanlar kendini tanıtır
  const [showAdvisors, setShowAdvisors] = useState(() => !initialWorld.lastTurnReport && initialWorld.turn <= 1 && loadAdvisorMode() === 'auto');
  const [advisorMode, setAdvisorMode] = useState<AdvisorMode>(() => loadAdvisorMode());
  const advisorTips = useMemo(() => getAdvisorTips(world), [world]);
  const objectiveViews = useMemo(() => getObjectiveViews(world), [world]);
  const [diploFocus, setDiploFocus] = useState<{ nationId: string; nonce: number } | null>(null);

  useEffect(() => {
    setUnseenLayers((u) => (u.includes(layer) ? u.filter((x) => x !== layer) : u));
  }, [layer]);

  const openDiplomacyWith = (nationId: string) => {
    sfx.click();
    setDiploFocus({ nationId, nonce: Date.now() });
    setLayer('diplomacy');
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const commit = (next: WorldState) => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    saveWorld(next);
    setWorld(next);
  };

  const commitDebounced = (next: WorldState) => {
    setWorld(next);
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      saveWorld(next);
    }, 280);
  };

  const handleAdvanceSeason = () => {
    sfx.turn();
    const next = cloneWorld(world);
    const unlocked = advanceSeason(next);
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    saveWorld(next, true);
    setWorld(next);
    const rep = next.lastTurnReport;
    const mine = rep ? rep.items.filter((i) => i.category !== 'dunya') : [];
    setUnseenLayers(Array.from(new Set(mine.map((i) => i.layer).filter((l): l is LayerId => !!l && l !== 'map' && l !== layer))));
    const autoOpen =
      !!rep &&
      !next.gameOver &&
      (reportMode === 'always' || (reportMode === 'important' && reportHasNews(rep, 'important')) || (reportMode === 'critical' && reportHasNews(rep, 'critical')));
    setShowReport(autoOpen);
    setReportUnread(!autoOpen && mine.length > 0);
    if (unlocked.length > 0) {
      setToast(`Başarım açıldı: ${unlocked.join(', ')}`);
    } else if (!autoOpen && mine.length > 0) {
      setToast(`${formatDateLabel(next)} başladı · raporda ${mine.length} gelişme var.`);
    } else {
      setToast(`${formatDateLabel(next)} başladı.`);
    }
  };

  const startNewCampaign = (nationId: string) => {
    sfx.diplomacy();
    const fresh = createInitialEuropeWorld(nationId);
    ensureEconomyDefaults(fresh);
    const capId = fresh.nations[fresh.playerNationId]?.capitalProvinceId ?? 'ile_de_france';
    commit(fresh);
    setLayer('map');
    setSelectedColonyId(null);
    setSelectedProvId(capId);
    setFocusRequest({ provinceId: capId, zoom: 2.8, nonce: Date.now() });
    setShowNationModal(false);
    setToast(`1790 Kış — ${fresh.nations[fresh.playerNationId].shortName} ile yeni oyun başladı.`);
  };

  const handleReset = () => {
    onExitToMenu(world);
  };

  const handleSaveNow = () => {
    saveWorld(world, true);
    setToast(didLastSaveFail() ? 'Kayıt yapılamadı: tarayıcı depolaması dolu olabilir.' : `Oyun ${getActiveSlot()}. yuvaya kaydedildi.`);
  };

  const handleBuild = (provId: string, buildingId: BuildingId) => {
    const next = cloneWorld(world);
    const res = constructBuilding(next, provId, buildingId);
    if (res.ok) {
      sfx.build();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleMoveArmy = (armyId: string, targetProvId: string) => {
    const next = cloneWorld(world);
    const res = orderArmyMarch(next, armyId, targetProvId);
    if (res.ok) {
      sfx.move();
      commit(next);
    }
    setToast(res.msg);
  };

  // Taarruz: kara sınırı varsa düşman eyaletine yürüyüş emri; yoksa limandan limana deniz çıkarması
  const handleLaunchBattle = (armyId: string, targetProvId: string) => {
    const next = cloneWorld(world);
    const playerNat = next.nations[next.playerNationId];
    const army = next.armies[armyId];
    const curProv = army ? next.provinces[army.provinceId] : undefined;
    const targetProv = next.provinces[targetProvId];
    if (!army || !curProv || !targetProv) return;
    const holderId = targetProv.controllerId || targetProv.ownerId;
    if (holderId !== next.playerNationId && !isAtWar(next, next.playerNationId, holderId)) {
      setToast('Taarruz için önce Diplomasi ekranından savaş ilan etmelisiniz.');
      return;
    }
    if (curProv.neighbors.includes(targetProvId)) {
      const res = orderArmyMarch(next, armyId, targetProvId);
      if (res.ok) {
        sfx.attack();
        commit(next);
      }
      setToast(res.msg);
      return;
    }
    if (!curProv.hasPort || !targetProv.hasPort) {
      setToast('Kara sınırı olmayan eyalete yalnızca limandan limana deniz yoluyla sefer yapılabilir.');
      return;
    }
    if (army.frontId) {
      setToast(`${army.name} bir cephede çarpışıyor; önce geri çekilmesi gerekir.`);
      return;
    }
    // Deniz yoluyla sefer: ordu kıyıdaki filonun nakliyelerine biner, filo yol alır, varınca çıkarma yapar
    const res = orderSeaInvasion(next, armyId, targetProvId);
    if (res.ok) {
      void playerNat;
      sfx.attack();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleSetNavalTactic = (frontId: string, tactic: NavalTacticId) => navalAction((w) => setNavalTactic(w, frontId, tactic));

  const handleSetFrontTactic = (frontId: string, tactic: FrontTacticId) => {
    const next = cloneWorld(world);
    const res = setFrontTactic(next, frontId, tactic);
    if (res.ok) {
      sfx.click();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleFrontRetreat = (frontId: string) => {
    const next = cloneWorld(world);
    const res = retreatFromFront(next, frontId);
    if (res.ok) {
      sfx.move();
      recalcAllBudgets(next);
      commit(next);
    }
    setToast(res.msg);
  };

  const handleCancelMarch = (armyId: string) => {
    const next = cloneWorld(world);
    const res = cancelArmyMarch(next, armyId);
    if (res.ok) commit(next);
    setToast(res.msg);
  };

  const handleUpdateTax = (patch: Partial<TaxPolicy>) => {
    const next = cloneWorld(world);
    updateTaxPolicy(next, patch, true);
    commitDebounced(next);
  };

  const handleCancelConstruction = (projectId: string) => {
    const next = cloneWorld(world);
    const res = cancelConstruction(next, projectId);
    if (res.ok) {
      sfx.click();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleRepayDebt = (amount: number) => {
    const next = cloneWorld(world);
    const res = repayDebt(next, amount);
    if (res.ok) {
      sfx.build();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleTradeGood = (goodId: GoodId, side: 'buy' | 'sell', amount: number) => {
    const next = cloneWorld(world);
    const res = tradeMarketGood(next, goodId, side, amount);
    if (res.ok) {
      sfx.build();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleRelief = (provId: string) => {
    const next = cloneWorld(world);
    const res = distributeRelief(next, provId);
    if (res.ok) {
      sfx.diplomacy();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleQuarantine = (provId: string) => {
    const next = cloneWorld(world);
    const res = runQuarantine(next, provId);
    if (res.ok) {
      sfx.build();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleSuppressStrike = (provId: string) => {
    const next = cloneWorld(world);
    const res = suppressStrike(next, provId);
    if (res.ok) {
      sfx.attack();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleAcceptCulture = (cultureName: string) => {
    const next = cloneWorld(world);
    const res = acceptCulture(next, cultureName);
    if (res.ok) {
      sfx.diplomacy();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleEnactLaw = (cat: LawCategory['id'], optId: string) => {
    const next = cloneWorld(world);
    const res = enactNationLaw(next, cat, optId);
    if (res.ok) {
      sfx.diplomacy();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleAssignCabinet = (slot: CabinetSlot, charId: string | null) => {
    const next = cloneWorld(world);
    const res = assignCabinetMember(next, slot, charId);
    if (res.ok) {
      sfx.diplomacy();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleRewardChar = (charId: string) => {
    const next = cloneWorld(world);
    const res = rewardCharacter(next, charId);
    if (res.ok) {
      sfx.build();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleTreatChar = (charId: string) => {
    const next = cloneWorld(world);
    const res = treatCharacter(next, charId);
    if (res.ok) {
      sfx.build();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleExileChar = (charId: string) => {
    const next = cloneWorld(world);
    const res = exileCharacter(next, charId);
    if (res.ok) {
      sfx.diplomacy();
      commit(next);
    }
    setToast(res.msg);
  };

  const handlePurgeChar = (charId: string) => {
    const next = cloneWorld(world);
    const res = purgeCharacter(next, charId);
    if (res.ok) {
      sfx.attack();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleMarryChar = (charId: string, style: 'noble' | 'state') => {
    const next = cloneWorld(world);
    const res = arrangeMarriage(next, charId, style);
    if (res.ok) {
      sfx.diplomacy();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleAppointHeir = () => {
    const next = cloneWorld(world);
    const res = appointCollateralHeir(next);
    if (res.ok) {
      sfx.build();
      commit(next);
    }
    setToast(res.msg);
  };
  const handleRecruitChar = () => {
    const next = cloneWorld(world);
    const res = recruitCharacter(next);
    if (res.ok) {
      sfx.build();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleToggleFaction = (factionId: IdeologyId) => {
    const next = cloneWorld(world);
    const res = toggleFactionGovernment(next, factionId);
    if (res.ok) {
      sfx.diplomacy();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleCampaign = () => {
    const next = cloneWorld(world);
    const res = runElectionCampaign(next);
    if (res.ok) {
      sfx.diplomacy();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleCentralization = (value: number) => {
    const next = cloneWorld(world);
    updateCentralization(next, value, true);
    commitDebounced(next);
  };

  const handleSwitchRuling = (optionId: string) => {
    const next = cloneWorld(world);
    const res = switchRulingOption(next, optionId);
    if (res.ok) {
      sfx.diplomacy();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleCancelTransition = () => {
    const next = cloneWorld(world);
    const res = cancelRegimeTransition(next);
    if (res.ok) {
      sfx.click();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleSelectTech = (techId: string) => {
    const tech = TECH_ITEMS.find((t) => t.id === techId);
    const chk = tech ? canResearchTech(world.nations[world.playerNationId], tech) : { ok: false, reason: 'Teknoloji bulunamadı.' };
    if (!chk.ok) {
      setToast(chk.reason ?? 'Bu teknoloji araştırılamaz.');
      return;
    }
    const next = cloneWorld(world);
    next.nations[next.playerNationId].activeTechId = techId;
    sfx.tech();
    commit(next);
    setToast('Araştırma hedefi güncellendi.');
  };

  const handleSelectIdea = (ideaId: string) => {
    const idea = CULTURAL_IDEAS.find((i) => i.id === ideaId);
    const chk = idea ? canAdoptIdea(world, world.nations[world.playerNationId], idea) : { ok: false, reason: 'Fikir bulunamadı.' };
    if (!chk.ok) {
      setToast(chk.reason ?? 'Bu fikir benimsenemez.');
      return;
    }
    const next = cloneWorld(world);
    next.nations[next.playerNationId].activeIdeaId = ideaId;
    sfx.tech();
    commit(next);
    setToast('Kültürel fikir hedefi güncellendi.');
  };

  const handleDecisionChoice = (choiceId: string) => {
    if (!world.pendingDecision) return;
    const next = cloneWorld(world);
    if (next.pendingDecision) {
      applyDecisionChoice(next, next.pendingDecision, choiceId);
      sfx.diplomacy();
      commit(next);
    }
  };

  const handleLaunchExpedition = (colonyId: string) => {
    const next = cloneWorld(world);
    const res = launchColonyExpedition(next, colonyId);
    if (res.ok) {
      sfx.move();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleInvestColony = (colonyId: string) => {
    const next = cloneWorld(world);
    const res = investColony(next, colonyId);
    if (res.ok) {
      sfx.build();
      commit(next);
    }
    setToast(res.msg);
  };

  const handlePacifyColony = (colonyId: string) => {
    const next = cloneWorld(world);
    const res = pacifyColony(next, colonyId);
    if (res.ok) {
      sfx.attack();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleSetColonyPolicy = (colonyId: string, policy: ColonyPolicy) => {
    const next = cloneWorld(world);
    const res = setColonyPolicy(next, colonyId, policy);
    if (res.ok) {
      sfx.diplomacy();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleContestColony = (colonyId: string) => {
    const next = cloneWorld(world);
    const res = contestColonyOnMap(next, colonyId);
    if (res.ok) {
      sfx.attack();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleResolveColonyCrisis = (colonyId: string, mode: 'concede' | 'war') => {
    const next = cloneWorld(world);
    const res = resolveColonialCrisisManual(next, colonyId, mode);
    if (res.ok) {
      sfx.diplomacy();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleContinueEndless = () => {
    const next = cloneWorld(world);
    continueEndlessMode(next);
    sfx.diplomacy();
    commit(next);
    setToast('Serbest zaman çizgisi etkinleştirildi.');
  };

  const handleLaunchSpyMission = (targetNationId: string, opType: SpyOperationType) => {
    const next = cloneWorld(world);
    const res = launchSpyMission(next, targetNationId, opType);
    if (res.ok) {
      sfx.click();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleUpdateSpyBudget = (value: number) => {
    const next = cloneWorld(world);
    updateSpyBudget(next, value, true);
    commitDebounced(next);
  };

  const handleRecruitRegiment = (armyId: string, type: Regiment['type']) => {
    const next = cloneWorld(world);
    const res = recruitRegiment(next, armyId, type);
    if (res.ok) { sfx.build(); commit(next); }
    setToast(res.msg);
  };

  const handleCreateArmy = (provinceId: string) => {
    const next = cloneWorld(world);
    const res = createNewArmy(next, provinceId);
    if (res.ok) { sfx.move(); commit(next); }
    setToast(res.msg);
  };

  const handleAssignCommander = (armyId: string, charId: string | null) => {
    const next = cloneWorld(world);
    const res = assignArmyCommander(next, armyId, charId);
    if (res.ok) { sfx.click(); commit(next); }
    setToast(res.msg);
  };

  const handleAnnexVassal = (vassalId: string) => {
    const next = cloneWorld(world);
    const res = annexVassal(next, vassalId);
    if (res.ok) { sfx.build(); commit(next); }
    setToast(res.msg);
  };

  // Donanma emirleri: kopya dünyada uygula, başarılıysa kaydet
  const navalAction = (fn: (w: WorldState) => { ok: boolean; msg: string }, attack = false) => {
    const next = cloneWorld(world);
    const res = fn(next);
    if (res.ok) {
      syncFleetTotals(next);
      if (attack) sfx.attack();
      else sfx.click();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleAccelerateIntegration = (provinceId: string) => {
    const next = cloneWorld(world);
    const res = accelerateIntegration(next, provinceId);
    if (res.ok) commit(next);
    setToast(res.msg);
  };

  const handleSetGarrisonExtra = (provinceId: string, value: number) => {
    const next = cloneWorld(world);
    const res = setGarrisonExtra(next, provinceId, value);
    if (res.ok) commit(next);
    setToast(res.msg);
  };

  const handleReinforceArmy = (armyId: string) => {
    const next = cloneWorld(world);
    const res = reinforceArmy(next, armyId);
    if (res.ok) { sfx.build(); commit(next); }
    setToast(res.msg);
  };

  const handleBuildShip = (shipClass: ShipClass | 'merchant', provinceId: string, count: number) => {
    const next = cloneWorld(world);
    const res = buildShip(next, shipClass, provinceId, count);
    if (res.ok) { sfx.build(); commit(next); }
    setToast(res.msg);
  };

  const handleToggleBlockade = (targetNationId: string | null) => {
    const next = cloneWorld(world);
    const res = toggleNavalBlockade(next, targetNationId);
    if (res.ok) { sfx.diplomacy(); commit(next); }
    setToast(res.msg);
  };

  const handleNavalSkirmish = (targetNationId: string) => {
    const next = cloneWorld(world);
    const res = executeNavalSkirmish(next, targetNationId);
    if (res.ok) { sfx.attack(); commit(next); }
    setToast(res.msg);
  };

  const handleDiplomaticAction = (targetNationId: string, action: DiplomaticActionType) => {
    const next = cloneWorld(world);
    const res = diplomaticAction(next, targetNationId, action);
    if (res.ok) {
      if (action === 'declare_war') sfx.attack();
      else sfx.diplomacy();
      commit(next);
    }
    setToast(res.msg);
  };

  const handleStartJustification = (targetNationId: string, cbId: CasusBelliId) => {
    const next = cloneWorld(world);
    const res = startWarJustification(next, targetNationId, cbId);
    if (res.ok) { sfx.diplomacy(); commit(next); }
    setToast(res.msg);
  };

  const handleCancelJustification = (justificationId: string) => {
    const next = cloneWorld(world);
    const res = cancelWarJustification(next, justificationId);
    if (res.ok) { sfx.click(); commit(next); }
    setToast(res.msg);
  };

  const handleDeclareWarCB = (targetNationId: string, cbId: CasusBelliId, callAllies: boolean) => {
    const next = cloneWorld(world);
    const res = declareWarWithCasusBelli(next, next.playerNationId, targetNationId, cbId, callAllies);
    if (res.ok) { sfx.attack(); commit(next); }
    setToast(res.msg);
  };

  const handleExecutePeace = (warId: string, terms: PeaceTermSelection) => {
    const next = cloneWorld(world);
    const res = executePeaceTreaty(next, warId, next.playerNationId, terms);
    if (res.ok) { sfx.diplomacy(); commit(next); }
    setToast(res.msg);
  };

  const handleRespondProposal = (proposalId: string, accept: boolean) => {
    const next = cloneWorld(world);
    const res = respondToProposal(next, proposalId, accept);
    if (res.ok) { sfx.diplomacy(); commit(next); }
    setToast(res.msg);
  };

  const player = world.nations[world.playerNationId];
  const avgLit = getNationAvgLiteracy(world, player.id);
  const achList = evaluateNationAchievements(world, player.id);
  const achDoneCount = achList.filter((a) => a.done).length;
  const ordInfo = calculateOrdersMax(player);
  const ordersMax = player.ordersMax ?? ordInfo.total;
  const ordersRem = player.ordersRemaining ?? ordersMax;
  const polOrd = ordInfo.politicsMod ?? 0;
  const ordersTitle = `Emir Puanı · Temel ${ordInfo.base} · Bürokrasi ${ordInfo.bureaucracyMod >= 0 ? '+' : ''}${ordInfo.bureaucracyMod} · İstikrar ${ordInfo.stabilityMod >= 0 ? '+' : ''}${ordInfo.stabilityMod} · İç Politika ${polOrd >= 0 ? '+' : ''}${polOrd}`;

  const goodsStrip: GoodId[] = ['grain', 'timber', 'coal', 'iron', 'steel', 'cotton', 'textiles', 'arms'];
  const armyMp = getNationTotalArmyManpower(world, player.id);
  const shipCount = Object.values(player.fleet?.ships ?? {}).reduce((a, b) => a + (b as number), 0);
  const popK = getNationPopulation(world, player.id);
  const fmtBig = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace('.', ',')} M` : `${Math.round(n)} B`);
  const lb = player.lastBudget;
  const sgn = (v: number) => `${v >= 0 ? '+' : ''}${Math.round(v)}`;
  const treasuryTip = [
    'Hazine: devletin nakit parası. Mevsimlik net gelir parantez içinde.',
    `Toprak vergisi ${sgn(lb.landTax)} · Tüketim vergisi ${sgn(lb.consumptionTax)} · Gelir vergisi ${sgn(lb.incomeTax)}`,
    `Gümrük ${sgn(lb.tariff)} · Dış ticaret ${sgn(lb.tradeExport)}`,
    `Askerî -${Math.round(lb.militaryCost)} (ordu ${lb.armyUpkeep ?? '?'} · garnizon ${lb.garrisonUpkeep ?? '?'} · donanma ${lb.fleetUpkeep ?? '?'} · askerî bina ${lb.militaryBuildingUpkeep ?? '?'})`,
    `Bina bakımı -${Math.round(lb.buildingUpkeep ?? 0)} · Eğitim -${Math.round(lb.educationCost)} · Sağlık -${Math.round(lb.healthCost)} · Bürokrasi -${Math.round(lb.bureaucracyCost)}`,
    `Faiz -${Math.round(lb.debtInterest)} · İdari kayıp -${Math.round(lb.adminLoss)}`,
    'Ayrıntı için tıklayın (Ekonomi).',
  ].join('\n');
  const topStats: Array<{ key: string; label: string; value: string; tone?: string; title?: string; onClick: () => void }> = [
    {
      key: 'treasury',
      label: 'Hazine',
      value: `${Math.round(player.treasury)} (${player.lastBudget.net >= 0 ? '+' : ''}${player.lastBudget.net})`,
      tone: player.lastBudget.net >= 0 ? 'text-[#E7C27A]' : 'text-[#F0A58F]',
      title: treasuryTip,
      onClick: () => setLayer('economy'),
    },
    { key: 'debt', label: 'Borç', value: `${Math.round(player.debt)}`, title: `Devlet borcu. Faiz oranı %${player.interestRate} (mevsimlik faiz -${Math.round(lb.debtInterest)}).\nBorç, vergi gelirinin 12 katını aşarsa devlet iflas eder: istikrar, meşruiyet ve prestij düşer.`, onClick: () => setLayer('economy') },
    {
      key: 'stab',
      label: 'İstikrar',
      value: `%${player.stability}`,
      tone: player.stability < 35 ? 'text-[#F0A58F]' : 'text-[#F3E8CF]',
      title: `İstikrar: halkın ve elitlerin düzene bağlılığı.\n%35 altı tehlikeli: isyan, grev ve darbe riski artar, emir puanı düşer.\nMeşruiyet %${player.legitimacy} · Darbe riski %${player.coupRisk ?? 0}`,
      onClick: () => setLayer('politics'),
    },
    {
      key: 'orders',
      label: 'Emir',
      value: `${ordersRem}/${ordersMax}`,
      tone: ordersRem <= 0 ? 'text-[#F0A58F]' : ordersRem <= 3 ? 'text-[#E7C27A]' : 'text-[#A9C8EE]',
      title: ordersTitle,
      onClick: () => setLayer('politics'),
    },
    { key: 'pop', label: 'Nüfus', value: fmtBig(popK), title: 'Toplam nüfus. Vergi tabanını, asker kaynağını ve üretimi belirler.\nAyrıntı için tıklayın (Toplum).', onClick: () => setLayer('society') },
    { key: 'lit', label: 'Okuryazar', value: `%${avgLit}`, title: 'Ortalama okuryazarlık. Araştırma hızını ve sanayi verimini artırır, ama radikal fikirlerin yayılmasını da kolaylaştırır.\nOkul ve üniversite binalarıyla yükselir.', onClick: () => setLayer('society') },
    { key: 'army', label: 'Ordu', value: `${(armyMp / 1000).toFixed(1).replace('.', ',')} B`, title: 'Ordularınızdaki toplam asker (bin kişi). Bakım masrafı bütçeden düşer.\nAyrıntı için tıklayın (Ordu).', onClick: () => setLayer('military') },
    {
      key: 'manpower',
      label: 'Asker K.',
      value: `${Math.round((player.manpower ?? 0) / 1000)} B`,
      tone: (player.manpower ?? 0) < (player.manpowerMax ?? 1) * 0.2 ? 'text-[#F0A58F]' : 'text-[#F3E8CF]',
      title: `Asker kaynağı: ${Math.round(player.manpower ?? 0).toLocaleString('tr-TR')} / ${Math.round(player.manpowerMax ?? 0).toLocaleString('tr-TR')} kişi.\nAlay kurmak ve kayıpları yerine koymak bu havuzdan asker çeker; her mevsim yenilenir.\nEyalet garnizonları: ${getNationGarrisonTotal(world, player.id).toLocaleString('tr-TR')} kişi.`,
      onClick: () => setLayer('military'),
    },
    { key: 'navy', label: 'Donanma', value: `${shipCount}`, title: 'Toplam gemi sayısı. Abluka, deniz çıkarması ve ticaret güvenliği için gerekir.', onClick: () => setLayer('military') },
    { key: 'harvest', label: 'Hasat', value: WEATHER_LABELS[world.weather ?? 'normal'], title: 'Bu yılın hava ve hasat durumu. Kötü hasat tahıl üretimini düşürür, kıtlık ve huzursuzluk getirebilir. Her yıl başında yenilenir.', onClick: () => setLayer('economy') },
    ...goodsStrip.map((gid) => {
      const net = player.goodsNet?.[gid] ?? 0;
      return {
        key: `g_${gid}`,
        label: GOOD_LABELS[gid],
        value: `${Math.round(player.goodsStock?.[gid] ?? 0)} ${net > 0.4 ? '▲' : net < -0.4 ? '▼' : '·'}`,
        tone: net > 0.4 ? 'text-[#A9D48A]' : net < -0.4 ? 'text-[#F0A58F]' : 'text-[#F3E8CF]',
        title: `${GOOD_LABELS[gid]}: depodaki stok ${Math.round(player.goodsStock?.[gid] ?? 0)}.\nMevsimlik net ${net >= 0 ? '+' : ''}${net.toFixed(1)} (▲ artıyor, ▼ azalıyor).\nEksik mal dışarıdan alınır, fazlası ihraç edilir.`,
        onClick: () => setLayer('economy'),
      };
    }),
    ...((player.coupRisk ?? 0) >= 60
      ? [{ key: 'coup', label: 'Darbe', value: `%${player.coupRisk}`, tone: 'text-[#F0A58F]', title: 'Darbe riski çok yüksek! Ordunun sadakatini artırın, generalleri ödüllendirin ya da istikrarı yükseltin.', onClick: () => setLayer('politics') }]
      : []),
    ...((world.incomingProposals?.length ?? 0) > 0
      ? [{
          key: 'envoy',
          label: 'Elçi',
          title: 'Bekleyen diplomatik teklifler. Yanıtlamak için tıklayın (Diplomasi).',
          value: `${world.incomingProposals!.length}`,
          tone: 'text-[#E7C27A]',
          onClick: () => {
            sfx.click();
            setLayer('diplomacy');
          },
        }]
      : []),
  ];

  const attention = getAttentionCounts(world);
  const advisorUrgent = urgentTipCount(advisorTips);
  const goToTip = (t: AdvisorTip) => {
    setShowAdvisors(false);
    goToReportItem({ layer: t.layer, provinceId: t.provinceId });
  };
  const snoozeTip = (t: AdvisorTip) => {
    const next = cloneWorld(world);
    snoozeAdvisorTip(next, t.key, 4);
    commit(next);
  };
  const reportCount = world.lastTurnReport ? world.lastTurnReport.items.filter((i) => i.severity !== 'info').length : 0;
  const reportCritical = world.lastTurnReport ? world.lastTurnReport.items.some((i) => i.severity === 'critical') : false;
  const goToReportItem = (it: { layer?: LayerId; provinceId?: string }) => {
    setShowReport(false);
    if (it.provinceId && (!it.layer || it.layer === 'map')) {
      setLayer('map');
      setSelectedColonyId(null);
      setSelectedSquadronId(null);
      setSelectedProvId(it.provinceId);
      setFocusRequest({ provinceId: it.provinceId, zoom: 3.3, nonce: Date.now() });
    } else if (it.layer) {
      if (it.provinceId) setSelectedProvId(it.provinceId);
      setLayer(it.layer);
    }
  };

  const railItems: Array<{ id: LayerId; label: string; icon: typeof Globe2; tip: string }> = [
    { id: 'map', label: 'Harita', icon: Globe2, tip: 'Dünya haritası. Eyaletlere tıklayarak bilgi alın, ordularınıza emir verin.' },
    { id: 'society', label: 'Toplum', icon: Users, tip: 'Nüfus, toplumsal sınıflar, yaşam standardı, kültür ve din.' },
    { id: 'economy', label: 'Ekonomi', icon: Factory, tip: 'Bütçe, vergiler, üretim, binalar, pazar ve dış ticaret.' },
    { id: 'politics', label: 'Politika', icon: Crown, tip: 'Hükümdar, hanedan, kabine, siyasi gruplar ve yasalar.' },
    { id: 'tech', label: 'Teknoloji', icon: FlaskConical, tip: 'Araştırma ağacı. Yeni bina, birlik ve yasaların kilidini açar.' },
    { id: 'empire', label: 'Sömürge', icon: Compass, tip: 'Sömürge seferleri, imparatorluk olayları ve istihbarat operasyonları.' },
    { id: 'military', label: 'Ordu', icon: Swords, tip: 'Ordu kurma, alaylar, donanma ve savaş durumu.' },
    { id: 'diplomacy', label: 'Diplomasi', icon: Handshake, tip: 'İlişkiler, ittifaklar, ticaret anlaşmaları, ambargolar ve savaş ilanı.' },
  ];

  return (
    <div
      className="h-full w-full flex overflow-hidden bg-[#D8C8A2] text-[#2F2117]"
      style={{ paddingLeft: 'env(safe-area-inset-left, 0px)', paddingRight: 'env(safe-area-inset-right, 0px)' }}
    >
      <TooltipLayer />
      {/* Left vertical navigation rail */}
      <nav className="w-[64px] shrink-0 bg-[#2E1A12] border-r border-[#5A3522] flex flex-col items-stretch gap-0.5 py-1 px-1 overflow-y-auto z-20 [scrollbar-width:none]">
        {railItems.map((it) => {
          const Icon = it.icon;
          const active = layer === it.id;
          // Rozet: sayı = bekleyen iş, nokta = bu mevsim burada yeni bir gelişme var
          const count =
            it.id === 'diplomacy' ? attention.diplomacy : it.id === 'politics' ? attention.politics : it.id === 'economy' ? attention.economy : 0;
          const queued = it.id === 'military' ? attention.military : 0;
          const dot = !active && unseenLayers.includes(it.id);
          const badgeTip =
            it.id === 'diplomacy' && count > 0
              ? `\n${count} teklif yanıt bekliyor.`
              : it.id === 'politics' && count > 0
                ? `\n${count} konu bekliyor (isyan ya da karar).`
                : it.id === 'economy' && count > 0
                  ? '\nHazine eksiye düştü!'
                  : it.id === 'military' && queued > 0
                    ? `\nEğitimde ya da tersanede ${queued} iş sürüyor.`
                    : '';
          return (
            <button
              key={it.id}
              data-tip={`${it.tip}${badgeTip}${dot ? '\nBu mevsim burada yeni bir gelişme var.' : ''}`}
              onClick={() => {
                sfx.click();
                setLayer(it.id);
              }}
              className={`relative min-h-[40px] shrink-0 flex flex-col items-center justify-center rounded-xl text-[11px] font-medium cursor-pointer transition-colors ${
                active ? 'bg-[#5A3522] text-[#E7C27A]' : 'text-[#CDB993] hover:bg-[#452819]'
              }`}
            >
              <Icon className="w-[18px] h-[18px] shrink-0" />
              <span className="leading-tight">{it.label}</span>
              {count > 0 ? (
                <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#C9452F] text-white text-[10px] font-bold leading-4 text-center animate-pulse">
                  {it.id === 'economy' ? '!' : count}
                </span>
              ) : dot ? (
                <span className="absolute top-1 right-1.5 w-2.5 h-2.5 rounded-full bg-[#E7C27A] border border-[#2E1A12]" />
              ) : queued > 0 ? (
                <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#5A3522] text-[#E7C27A] text-[10px] font-bold leading-4 text-center border border-[#8A6440]">
                  {queued}
                </span>
              ) : null}
            </button>
          );
        })}
        {(() => {
          const myFronts = getFronts(world).filter((f) => getPlayerSide(world, f) !== null);
          const pending = myFronts.filter((f) => {
            const side = getPlayerSide(world, f);
            return f.seasons >= 0 && !(side === 'attacker' ? f.attackerTactic : f.defenderTactic);
          }).length;
          const marchingCount = Object.values(world.armies).filter((a) => a.ownerId === world.playerNationId && a.march && !a.frontId).length;
          const navalMine = getNavalFronts(world).filter((f) => getNavalPlayerSide(world, f) !== null);
          const navalPending = navalMine.filter((f) => !(getNavalPlayerSide(world, f) === 'attacker' ? f.attackerTactic : f.defenderTactic)).length;
          const atWarNow = world.wars.some((w) => w.attackerId === world.playerNationId || w.defenderId === world.playerNationId || w.attackerAllies?.includes(world.playerNationId) || w.defenderAllies?.includes(world.playerNationId));
          if (myFronts.length === 0 && marchingCount === 0 && navalMine.length === 0 && !atWarNow) return null;
          return (
            <button
              onClick={() => {
                sfx.click();
                setLayer('battle');
              }}
              data-tip={`Savaşlar ve cepheler: savaş özeti, ${myFronts.length} kara, ${navalMine.length} deniz cephesi (${pending + navalPending} cephede bu mevsim taktik seçilmedi) · yürüyüşteki ordular: ${marchingCount}`}
              className={`relative min-h-[46px] shrink-0 mt-auto flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium cursor-pointer ${
                layer === 'battle' ? 'bg-[#8E2B1E] text-white' : 'bg-[#6E2418] text-[#F7E2D9] hover:bg-[#8E2B1E]'
              }`}
            >
              <Swords className="w-5 h-5" />
              <span className="leading-none">Cephe {myFronts.length + navalMine.length}</span>
              {pending + navalPending > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#C9A24B] text-[#2E1A12] text-[10px] font-bold leading-4">{pending + navalPending}</span>
              )}
            </button>
          );
        })()}
      </nav>

      <div className="flex-1 min-w-0 flex flex-col">
      <div className="hidden portrait:flex sm:hidden items-center justify-center bg-[#452819] px-3 py-1 text-[11px] text-[#E7C27A] shrink-0">
        En iyi deneyim için cihazınızı yatay çevirin.
      </div>

      {/* Slim top bar: nation, date, key stats, actions */}
      <header className="h-12 shrink-0 bg-[#2E1A12] border-b border-[#5A3522] pl-2 pr-2 flex items-center gap-2 z-30 text-[#F3E8CF]">
        <button
          onClick={() => onExitToMenu(world)}
          data-tip="Ana menü: oyun kaydedilir; kayıt yuvaları, yeni oyun ve ayarlar"
          title="Ana menü"
          className="h-9 px-2 flex items-center gap-1.5 rounded-lg bg-[#452819] hover:bg-[#5A3522] cursor-pointer whitespace-nowrap shrink-0"
        >
          <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: player.color }} />
          <span className="text-[13px] font-medium">{player.shortName}</span>
        </button>
        <div className="shrink-0 leading-tight whitespace-nowrap" data-tip="Tarih ve tur. Her tur bir mevsimdir (3 ay); oyun 1900'de biter.">
          <div className="font-display text-[13px] font-bold text-[#E7C27A]">{formatDateLabel(world)}</div>
          <div className="text-[11px] text-[#CDB993] font-mono tabular-nums">Tur {world.turn}/{(world.endYear - 1790) * 4}</div>
        </div>

        <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none]">
          {topStats.map((st) => (
            <button
              key={st.key}
              onClick={st.onClick}
              title={st.title}
              className="h-9 min-w-[52px] shrink-0 px-1.5 flex flex-col justify-center items-start rounded-lg bg-[#452819] hover:bg-[#5A3522] cursor-pointer text-left"
            >
              <span className="text-[11px] leading-none text-[#CDB993] whitespace-nowrap">{st.label}</span>
              <span className={`text-[13px] leading-tight font-mono tabular-nums whitespace-nowrap ${st.tone ?? 'text-[#F3E8CF]'}`}>
                {st.value}
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => {
              sfx.click();
              setShowAdvisors(true);
            }}
            data-tip={`Danışmanlar meclisi: hedeflerin, ne yapmalısın, neye dikkat etmelisin, hangi fırsatlar var.${advisorUrgent > 0 ? `\n${advisorUrgent} önemli uyarı var.` : ''}`}
            className="relative h-9 px-2.5 flex items-center gap-1.5 rounded-lg text-[12px] font-semibold cursor-pointer whitespace-nowrap bg-[#452819] hover:bg-[#5A3522] text-[#E7C27A]"
          >
            <Landmark className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Danışman</span>
            {advisorUrgent > 0 && (
              <span
                className={`absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold leading-4 text-center ${
                  advisorTips.some((t) => t.kind === 'critical') ? 'bg-[#C9452F] text-white' : 'bg-[#C9A24B] text-[#2E1A12]'
                }`}
              >
                {advisorUrgent}
              </span>
            )}
          </button>
          {world.lastTurnReport && (
            <button
              onClick={() => {
                sfx.click();
                setShowReport(true);
                setReportUnread(false);
              }}
              data-tip={`Mevsim raporu: geçen turda neler oldu (araştırma, inşaat, teklifler, savaşlar, isyanlar…).${reportUnread ? '\nOkunmamış gelişmeler var.' : ''}`}
              className={`relative h-9 px-2.5 flex items-center gap-1.5 rounded-lg text-[12px] font-semibold cursor-pointer whitespace-nowrap ${
                reportUnread && reportCritical ? 'bg-[#8E2B1E] text-white animate-pulse' : reportUnread ? 'bg-[#6B4530] text-[#F3E8CF]' : 'bg-[#452819] hover:bg-[#5A3522] text-[#E7C27A]'
              }`}
            >
              <ScrollText className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Rapor</span>
              {reportUnread && reportCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#C9A24B] text-[#2E1A12] text-[10px] font-bold leading-4 text-center">{reportCount}</span>
              )}
            </button>
          )}
          <button
            onClick={() => {
              sfx.click();
              setShowAchievementsModal(true);
            }}
            title="Görevler & Yüzyıl Başarımları"
            className="h-9 px-2.5 flex items-center gap-1.5 rounded-lg bg-[#452819] hover:bg-[#5A3522] text-[#E7C27A] text-[12px] font-mono tabular-nums cursor-pointer whitespace-nowrap"
          >
            <Trophy className="w-4 h-4 shrink-0" />
            <span>{achDoneCount}/{achList.length}</span>
          </button>
          <div className="relative">
            <button
              onClick={() => setShowMoreMenu((v) => !v)}
              aria-label="Menü"
              className="w-9 h-9 flex items-center justify-center rounded-lg bg-[#452819] hover:bg-[#5A3522] text-[#F3E8CF] cursor-pointer"
            >
              <MoreVertical className="w-4 h-4" />
            </button>
            {showMoreMenu && (
              <div className="absolute right-0 top-11 z-50 w-44 rounded-xl bg-[#3A2116] border border-[#6B4530] shadow-2xl overflow-hidden">
                <button
                  onClick={() => {
                    setShowMoreMenu(false);
                    setShowHelpModal(true);
                  }}
                  className="w-full h-11 px-3 flex items-center gap-2 text-[13px] hover:bg-[#6B4530] cursor-pointer text-left"
                >
                  <HelpCircle className="w-4 h-4" /> Oyun rehberi
                </button>
                <button
                  onClick={() => {
                    setShowMoreMenu(false);
                    handleSaveNow();
                  }}
                  className="w-full h-11 px-3 flex items-center gap-2 text-[13px] hover:bg-[#6B4530] cursor-pointer text-left border-t border-[#6B4530]"
                >
                  <Save className="w-4 h-4" /> Şimdi kaydet ({getActiveSlot()}. yuva)
                </button>
                <button
                  onClick={() => {
                    setShowMoreMenu(false);
                    handleReset();
                  }}
                  className="w-full h-11 px-3 flex items-center gap-2 text-[13px] hover:bg-[#6B4530] cursor-pointer text-left border-t border-[#6B4530]"
                >
                  <RotateCcw className="w-4 h-4" /> Ana menü
                </button>
              </div>
            )}
          </div>
          <button
            onClick={handleAdvanceSeason}
            data-tip="Turu bitir ve bir sonraki mevsime geç (3 ay). Tüm ülkeler aynı anda hareket eder."
            disabled={!!world.gameOver}
            className="h-9 px-3 bg-[#C9A24B] hover:bg-[#D8B866] disabled:opacity-45 text-[#2E1A12] text-[13px] font-bold rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <span>Sonraki</span>
            <SkipForward className="w-4 h-4 fill-current" />
          </button>
        </div>
      </header>

      {/* Main Active Viewport */}
      <main className="relative flex-1 min-w-0 min-h-0 flex overflow-hidden">
        {layer === 'map' && (
          <>
            <div className="flex-1 min-w-0 h-full">
              <EuropeMap
                state={world}
                overlay={overlay}
                onChangeOverlay={(ov) => {
                  sfx.click();
                  setOverlay(ov);
                }}
                selectedProvinceId={selectedProvId}
                selectedColonyId={selectedColonyId}
                onSelectProvince={(id) => {
                  sfx.click();
                  setSelectedColonyId(null);
                  setSelectedSquadronId(null);
                  setSelectedProvId(id);
                }}
                onSelectColony={(cid) => {
                  sfx.click();
                  setSelectedProvId(null);
                  setSelectedSquadronId(null);
                  setSelectedColonyId(cid);
                }}
                selectedSquadronId={selectedSquadronId}
                onSelectSquadron={(sid) => {
                  sfx.click();
                  setSelectedProvId(null);
                  setSelectedColonyId(null);
                  setSelectedSquadronId(sid);
                }}
                focusRequest={focusRequest}
                onOpenEmpire={() => {
                  sfx.click();
                  setLayer('empire');
                }}
              />
            </div>
            {selectedProvId && (
              <ProvinceInspector
                state={world}
                provinceId={selectedProvId}
                onClose={() => setSelectedProvId(null)}
                onBuild={handleBuild}
                onCancelConstruction={handleCancelConstruction}
                onMoveArmy={handleMoveArmy}
                onLaunchBattle={handleLaunchBattle}
                onSetGarrisonExtra={handleSetGarrisonExtra}
                onAccelerateIntegration={handleAccelerateIntegration}
                onOpenDiplomacy={openDiplomacyWith}
              />
            )}
            {selectedSquadronId && !selectedProvId && world.squadrons?.[selectedSquadronId] && (
              <SquadronInspector
                state={world}
                squadronId={selectedSquadronId}
                onClose={() => setSelectedSquadronId(null)}
                onMove={(sid, zid) => navalAction((w) => orderSquadronMove(w, sid, zid))}
                onCancelMove={(sid) => navalAction((w) => cancelSquadronMove(w, sid))}
                onRefit={(sid) => navalAction((w) => refitSquadron(w, sid))}
                onSplit={(sid, take) => navalAction((w) => splitSquadron(w, sid, take))}
                onMerge={(a, b) => navalAction((w) => mergeSquadrons(w, a, b))}
                onLand={(sid, pid) => navalAction((w) => landCargo(w, sid, pid), true)}
              />
            )}
            {selectedColonyId && !selectedProvId && (
              <ColonyInspector
                state={world}
                colonyId={selectedColonyId}
                onClose={() => setSelectedColonyId(null)}
                onLaunchExpedition={handleLaunchExpedition}
                onInvestColony={handleInvestColony}
                onPacifyColony={handlePacifyColony}
                onSetColonyPolicy={handleSetColonyPolicy}
                onContestColony={handleContestColony}
                onResolveCrisis={handleResolveColonyCrisis}
              />
            )}
          </>
        )}

        {layer === 'society' && (
          <div className="flex-1 min-w-0">
            <SocietyLayer
              state={world}
              onOpenTechLayer={() => {
                sfx.click();
                setLayer('tech');
              }}
              onBuild={handleBuild}
              onRelief={handleRelief}
              onQuarantine={handleQuarantine}
              onSuppressStrike={handleSuppressStrike}
              onAcceptCulture={handleAcceptCulture}
            />
          </div>
        )}
        {layer === 'economy' && (
          <div className="flex-1 min-w-0">
            <EconomyLayer
              state={world}
              onUpdateTax={handleUpdateTax}
              onRepayDebt={handleRepayDebt}
              onTradeGood={handleTradeGood}
              onBuild={handleBuild}
              onCancelConstruction={handleCancelConstruction}
            />
          </div>
        )}
        {layer === 'politics' && (
          <div className="flex-1 min-w-0">
            <PoliticsLayer
              state={world}
              onEnactLaw={handleEnactLaw}
              onAssignCabinet={handleAssignCabinet}
              onRewardChar={handleRewardChar}
              onTreatChar={handleTreatChar}
              onExileChar={handleExileChar}
              onPurgeChar={handlePurgeChar}
              onMarryChar={handleMarryChar}
              onRecruitChar={handleRecruitChar}
              onAppointHeir={handleAppointHeir}
              onToggleFaction={handleToggleFaction}
              onCampaign={handleCampaign}
              onCentralization={handleCentralization}
              onSwitchRuling={handleSwitchRuling}
              onCancelTransition={handleCancelTransition}
              onAnnexVassal={handleAnnexVassal}
            />
          </div>
        )}
        {layer === 'tech' && (
          <div className="flex-1 min-w-0">
            <TechLayer
              state={world}
              onSelectTech={handleSelectTech}
              onSelectIdea={handleSelectIdea}
            />
          </div>
        )}
        {layer === 'empire' && (
          <div className="flex-1 min-w-0">
            <EmpireIntelLayer
              state={world}
              onLaunchExpedition={handleLaunchExpedition}
              onInvestColony={handleInvestColony}
              onPacifyColony={handlePacifyColony}
              onSetColonyPolicy={handleSetColonyPolicy}
              onLaunchSpyMission={handleLaunchSpyMission}
              onUpdateSpyBudget={handleUpdateSpyBudget}
            />
          </div>
        )}
        {layer === 'military' && (
          <div className="flex-1 min-w-0">
            <MilitaryNavyLayer
              state={world}
              onRefitArmy={() => {
                const next = cloneWorld(world);
                const res = refitLandArmy(next);
                if (res.ok) {
                  sfx.build();
                  commit(next);
                }
                setToast(res.msg);
              }}
              onLaunchBattle={handleLaunchBattle}
              onRecruitRegiment={handleRecruitRegiment}
              onCreateArmy={handleCreateArmy}
              onAssignCommander={handleAssignCommander}
              onReinforceArmy={handleReinforceArmy}
              onBuildShip={handleBuildShip}
              onShowSquadron={(sid) => {
                setSelectedProvId(null);
                setSelectedColonyId(null);
                setSelectedSquadronId(sid);
                setLayer('map');
              }}
              onToggleBlockade={handleToggleBlockade}
              onNavalSkirmish={handleNavalSkirmish}
            />
          </div>
        )}
        {layer === 'diplomacy' && (
          <div className="flex-1 min-w-0">
            <DiplomacyFullLayer
              state={world}
              onDiplomaticAction={handleDiplomaticAction}
              onStartJustification={handleStartJustification}
              onCancelJustification={handleCancelJustification}
              onDeclareWarCB={handleDeclareWarCB}
              onExecutePeace={handleExecutePeace}
              onRespondProposal={handleRespondProposal}
              focus={diploFocus}
            />
          </div>
        )}
        {layer === 'battle' && (
          <div className="flex-1 min-w-0">
            <FrontsLayer
              state={world}
              onOpenDiplomacy={openDiplomacyWith}
              onMobilize={() => {
                const next = cloneWorld(world);
                const res = declareMobilization(next);
                if (res.ok) {
                  sfx.diplomacy();
                  commit(next);
                }
                setToast(res.msg);
              }}
              onSetNavalTactic={handleSetNavalTactic}
              onShowSquadron={(sid) => {
                setSelectedProvId(null);
                setSelectedColonyId(null);
                setSelectedSquadronId(sid);
                setLayer('map');
              }}
              onSetTactic={handleSetFrontTactic}
              onRetreat={handleFrontRetreat}
              onSendArmy={handleMoveArmy}
              onCancelMarch={handleCancelMarch}
              onShowProvince={(id) => {
                setSelectedColonyId(null);
                setSelectedProvId(id);
                setLayer('map');
              }}
            />
          </div>
        )}

        {toast && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-40 px-4 py-1.5 bg-[#E6D9B8] border border-[#CDB78C] rounded-lg text-xs font-semibold text-[#2F2117] shadow-xl whitespace-nowrap">
            {toast}
          </div>
        )}
      </main>
      </div>


      {/* Historical Decision Card Modal */}
      {!world.gameOver && world.pendingDecision && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-xl atlas-panel-elevated p-5 space-y-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#8E2B1E]">
                <ScrollText className="w-3.5 h-3.5" />
                <span>{formatDateLabel(world)} · {world.pendingDecision.category}</span>
              </div>
              <h2 className="font-display text-xl font-bold text-[#2F2117]">{world.pendingDecision.title}</h2>
            </div>
            <p className="text-xs sm:text-sm leading-relaxed text-[#2F2117]">{world.pendingDecision.description}</p>
            <div className="space-y-2">
              {world.pendingDecision.choices.map((c) => (
                <button
                  key={c.id}
                  onClick={() => handleDecisionChoice(c.id)}
                  className="w-full text-left p-3 bg-[#F0E6CB] hover:bg-[#E2D3AE] border border-[#B89C6E] rounded-lg cursor-pointer transition-colors"
                >
                  <div className="text-xs sm:text-sm font-bold text-[#2F2117]">{c.label}</div>
                  <div className="text-[11px] font-semibold text-[#8E2B1E] mt-0.5 tabular-nums">{c.summary}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Playable Nation Selector Modal */}
      {showNationModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-2xl atlas-panel-elevated p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#8E2B1E]">1790 Devlet Seçimi</h2>
                <p className="text-xs text-[#6B573F] mt-0.5">
                  Bir büyük güç seçerek 1790 Kışından yeni bir kampanya başlatın (mevcut kayıt sıfırlanır).
                </p>
              </div>
              <button
                onClick={() => setShowNationModal(false)}
                aria-label="Kapat"
                className="p-1 text-[#6B573F] hover:text-[#2F2117] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {PLAYABLE_MAJORS.map((nid) => {
                const nat = world.nations[nid];
                if (!nat) return null;
                const active = nid === world.playerNationId;
                return (
                  <button
                    key={nid}
                    onClick={() => startNewCampaign(nid)}
                    className={`p-3 text-left rounded-lg border cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#E2D3AE] border-[#A6402F]'
                        : 'bg-[#F0E6CB] border-[#A88A5C] hover:bg-[#E2D3AE]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 border border-[#CDB78C] shrink-0" style={{ backgroundColor: nat.color }} />
                      <span className="text-xs font-bold text-[#2F2117] truncate">{nat.shortName}</span>
                    </div>
                    <div className="text-[10.5px] text-[#6B573F] mt-1 truncate">{nat.dynastyName}</div>
                    <div className="text-[10px] font-mono tabular-nums text-[#8E2B1E] font-semibold mt-0.5">
                      Hazine {Math.round(nat.treasury)} · İst %{nat.stability}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Quick Help Guide Modal */}
      {showHelpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-xl atlas-panel-elevated p-5 space-y-3.5 max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-display text-lg font-bold text-[#8E2B1E]">Crown of the Century — Kısa Rehber</h2>
              <button
                onClick={() => setShowHelpModal(false)}
                aria-label="Kapat"
                className="p-1 text-[#6B573F] hover:text-[#2F2117] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs leading-relaxed text-[#2F2117]">
              <div>
                <div className="font-bold text-[#8E2B1E] mb-0.5">Emir Puanı (Tur Limitleri)</div>
                <p>Her mevsim temel 10 Emir puanınız olur. Bürokrasi, istikrar, hükümdar ve kabine yeteneğine göre 6–15 arası değişir. İnşaat, yasa, sefer, casusluk ve ordu hareketleri 1 Emir harcar.</p>
              </div>
              <div>
                <div className="font-bold text-[#8E2B1E] mb-0.5">Savaş: Yürüyüş, Muharebe ve Kuşatma</div>
                <p>Ordular eyaletler arasında yürür; süre araziye, yola, demiryoluna ve mevsime bağlıdır. Düşman ordusuyla karşılaşınca meydan muharebesi, garnizonlu şehirde kuşatma başlar. Bunlar mevsimler boyu sürer ve oyun akışını durdurmaz: her cephede her tur bir taktik seçersiniz (1 emir), takviye gönderir ya da geri çekilirsiniz. Kazanılan eyaletler geçici işgal altına girer; kalıcı ilhak Barış Masasında yapılır.</p>
              </div>
              <div>
                <div className="font-bold text-[#8E2B1E] mb-0.5">Ekonomi ve Pazar Erişimi</div>
                <p>Nehir, liman, yol ve demiryolu eyaletin pazar erişimini yükseltir. Yüksek erişim üretim zinciri verimini ve vergi tahsilatını doğrudan artırır.</p>
              </div>
              <div>
                <div className="font-bold text-[#8E2B1E] mb-0.5">Hanedan, Parti ve Kaybetme Şartları</div>
                <p>Monarşide veliaht kalmazsa, cumhuriyette 4 yıllık seçim kaybedilirse, darbe riski %100 olursa veya tüm eyaletler kaybedilirse oyun biter.</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Achievements & Great Powers Modal */}
      {showReport && world.lastTurnReport && (
        <TurnReportModal
          report={world.lastTurnReport}
          mode={reportMode}
          onChangeMode={(m) => {
            setReportMode(m);
            saveReportMode(m);
          }}
          onGo={goToReportItem}
          onClose={() => {
            setShowReport(false);
            setReportUnread(false);
          }}
          advisorTips={advisorMode === 'auto' ? advisorTips : undefined}
          onGoTip={(t) => {
            setShowReport(false);
            setReportUnread(false);
            goToTip(t);
          }}
          onOpenAdvisors={() => {
            setShowReport(false);
            setReportUnread(false);
            setShowAdvisors(true);
          }}
        />
      )}

      {showAdvisors && (
        <AdvisorPanel
          objectives={objectiveViews}
          completedCount={world.objectives?.completed.length ?? 0}
          onGoObjective={(o) => goToTip({ key: o.id, advisor: 'gelisme', kind: 'suggestion', priority: 0, title: o.title, text: '', layer: o.layer, provinceId: o.provinceId })}
          tips={advisorTips}
          mode={advisorMode}
          onChangeMode={(m) => {
            setAdvisorMode(m);
            saveAdvisorMode(m);
          }}
          onGo={goToTip}
          onSnooze={snoozeTip}
          onClose={() => setShowAdvisors(false)}
        />
      )}

      {showAchievementsModal && (
        <AchievementsModal state={world} onClose={() => setShowAchievementsModal(false)} />
      )}

      {/* Game Over / 1900 Century Finale Modal */}
      {world.gameOver && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          {world.gameOver.category === 'yuzyil' ? (
            <div className="w-full max-w-3xl max-h-[90vh] atlas-panel-elevated border border-[#A6402F] p-5 sm:p-6 flex flex-col gap-4 overflow-hidden text-[#2F2117]">
              <div className="text-center space-y-1 shrink-0">
                <div className="text-xs font-mono font-bold text-[#8E2B1E] tabular-nums">
                  {world.gameOver.year} · {SEASON_LABELS[world.gameOver.season]} · Yüzyıl Sonu Karnesi
                </div>
                <h2 className="font-display text-2xl font-bold text-[#2F2117]">{world.gameOver.title}</h2>
                {world.gameOver.honorTitle && (
                  <div className="text-sm font-bold text-[#2E6B3A]">{world.gameOver.honorTitle}</div>
                )}
                <p className="text-xs sm:text-sm text-[#6B573F]">{world.gameOver.reason}</p>
                <div className="pt-1 font-mono text-xs font-bold tabular-nums text-[#8E2B1E]">
                  Küresel Sıra #{world.gameOver.rank ?? 1} · Toplam Puan {world.gameOver.score ?? 0}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 flex-1 min-h-0 overflow-hidden">
                <div className="atlas-well p-3 flex flex-col min-h-0 overflow-hidden">
                  <div className="text-xs font-bold text-[#2E6B3A] pb-1.5 border-b border-[#B89C6E] shrink-0">
                    Tamamlanan Başarımlar ({world.gameOver.completedAchievements?.length ?? 0})
                  </div>
                  <div className="flex-1 overflow-y-auto pt-2 space-y-1.5 text-xs">
                    {(world.gameOver.completedAchievements ?? []).length === 0 ? (
                      <div className="text-[#6B573F]">Henüz tamamlanan başarım yok.</div>
                    ) : (
                      world.gameOver.completedAchievements!.map((item, i) => (
                        <div key={i} className="p-2 bg-[#F0E6CB] border border-[#4F7A3E]/50 rounded-lg">
                          <div className="font-bold text-[#2F2117]">{item.title}</div>
                          <div className="text-[11px] text-[#6B573F]">
                            {item.scope === 'national' ? 'Ulusal Hedef' : 'Evrensel Başarım'} · {item.year}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="atlas-well p-3 flex flex-col min-h-0 overflow-hidden">
                  <div className="text-xs font-bold text-[#8E2B1E] pb-1.5 border-b border-[#B89C6E] shrink-0">
                    Gerçekleşmeyen Hedefler ({world.gameOver.missedAchievements?.length ?? 0})
                  </div>
                  <div className="flex-1 overflow-y-auto pt-2 space-y-1.5 text-xs">
                    {(world.gameOver.missedAchievements ?? []).length === 0 ? (
                      <div className="text-[#2E6B3A] font-semibold">Tüm hedefler kusursuzca tamamlandı!</div>
                    ) : (
                      world.gameOver.missedAchievements!.map((item, i) => (
                        <div key={i} className="p-2 bg-[#F0E6CB] border border-[#A6402F]/40 rounded-lg">
                          <div className="font-bold text-[#2F2117]">{item.title}</div>
                          <div className="text-[11px] text-[#8E2B1E] font-mono tabular-nums">{item.progressText}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 shrink-0">
                <button
                  onClick={handleContinueEndless}
                  className="py-2.5 px-4 bg-[#4F7A3E] hover:bg-[#CFE8DA] text-[#2F2117] border border-[#CDB78C] text-xs sm:text-sm font-bold rounded-lg cursor-pointer transition-colors"
                >
                  1900 Ötesine Devam Et (Serbest Mod)
                </button>
                <button
                  onClick={handleReset}
                  className="py-2.5 px-4 bg-[#E6D9B8] hover:bg-[#E2D3AE] text-[#2F2117] border border-[#CDB78C] text-xs sm:text-sm font-bold rounded-lg cursor-pointer transition-colors"
                >
                  Ana Menü (yeni oyun)
                </button>
              </div>
            </div>
          ) : (
            <div className="w-full max-w-md atlas-panel-elevated border border-[#A6402F] p-6 space-y-4 text-center">
              <div className="text-xs font-mono font-bold text-[#8E2B1E]">
                {world.gameOver.year} · {SEASON_LABELS[world.gameOver.season]} · Oyun Bitti
              </div>
              <h2 className="font-display text-2xl font-bold text-[#2F2117]">{world.gameOver.title}</h2>
              <p className="text-xs sm:text-sm leading-relaxed text-[#6B573F]">{world.gameOver.reason}</p>
              <button
                onClick={handleReset}
                className="w-full py-2.5 bg-[#E6D9B8] hover:bg-[#E2D3AE] text-[#2F2117] border border-[#CDB78C] text-sm font-bold rounded-lg cursor-pointer transition-colors"
              >
                Ana Menü (yeni oyun)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}


// ───────────────────────── Uygulama kabuğu: açılış kartları → başlık → menü → yeni oyun → giriş → oyun ─────────────────────────
type Screen = 'splash' | 'title' | 'menu' | 'newgame' | 'intro' | 'game';

export default function App() {
  const [settings, setSettings] = useState<GameSettings>(() => getSettings());
  const [screen, setScreen] = useState<Screen>('splash');
  const toTitle = useCallback(() => setScreen((s) => (s === 'splash' ? 'title' : s)), []);
  const [session, setSession] = useState<{ world: WorldState; key: number } | null>(null);
  const [menuError, setMenuError] = useState<string | null>(null);

  useEffect(() => {
    setSoundEnabled(settings.sound);
    saveSettings(settings);
  }, [settings]);

  const openSlot = (slot: number) => {
    const w = loadWorld(slot);
    if (!w) {
      setMenuError(`${slot}. yuvadaki kayıt açılamadı.`);
      return;
    }
    setActiveSlot(slot);
    setSession({ world: w, key: Date.now() });
    setScreen('game');
  };

  const startNew = (nationId: string, slot: number) => {
    const fresh = createInitialEuropeWorld(nationId);
    ensureEconomyDefaults(fresh);
    setActiveSlot(slot);
    saveWorld(fresh, true);
    setSession({ world: fresh, key: Date.now() });
    setScreen('intro');
  };

  const exitToMenu = (w: WorldState) => {
    saveWorld(w, true);
    setSession({ world: w, key: session?.key ?? Date.now() });
    setScreen('menu');
  };

  const scale = settings.uiScale || 1;
  return (
    <div
      style={{ zoom: scale, width: `${100 / scale}vw`, height: `${100 / scale}dvh`, overflow: 'hidden' } as React.CSSProperties}
      className="bg-[#2E1A12]"
    >
      {screen === 'splash' && <SplashScreen onDone={toTitle} />}
      {screen === 'title' && <TitleScreen onContinue={() => setScreen('menu')} />}
      {screen === 'menu' && (
        <>
          <MainMenu
            settings={settings}
            onChangeSettings={setSettings}
            onContinue={openSlot}
            onNewGame={() => setScreen('newgame')}
            onDeleteSlot={(n) => {
              deleteSlot(n);
              if (session && getActiveSlot() === n) setSession(null);
              setMenuError(null);
            }}
            hasRunningGame={!!session}
            onResume={() => setScreen('game')}
          />
          {menuError && (
            <div className="fixed bottom-4 left-1/2 -translate-x-1/2 px-4 py-2 bg-[#8E2B1E] text-[#FBF5E6] rounded-lg text-sm">{menuError}</div>
          )}
        </>
      )}
      {screen === 'newgame' && <NewGameScreen onBack={() => setScreen('menu')} onChoose={startNew} />}
      {screen === 'intro' && session && <IntroScreen world={session.world} onStart={() => setScreen('game')} />}
      {screen === 'game' && session && <GameView key={session.key} initialWorld={session.world} onExitToMenu={exitToMenu} />}
    </div>
  );
}
