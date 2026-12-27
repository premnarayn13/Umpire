import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  ChevronDown,
  CloudRain,
  Lock,
  Mic,
  MoreHorizontal,
  RotateCcw,
  Trophy,
  Unlock,
  UserMinus,
  Zap,
} from 'lucide-react';
import {
  applyDelivery,
  AuditEntry,
  computeNextStrike,
  currentRunRate,
  DeliveryEvent,
  DISMISSAL_MATRIX,
  DismissalType,
  effectiveMaxWickets,
  evaluateMatchResult,
  ExtraType,
  formatOvers,
  OverBallToken,
  projectedScore,
  requiredRunRate,
} from '../engine/scoringEngine';
import {
  buildNameResolver,
  ensureInningsRecord,
  makeDeliveryId,
  replayStoreInnings,
  rulesFromMatch,
} from '../engine/matchHelpers';
import { ParsedVoiceAction, parseVoiceCommand } from '../engine/voiceParser';
import { calculateRainRevision, RainRevisionResult } from '../engine/dlsCalculator';
import { InningsStoreRecord, MatchRecord, Player, Team } from '../data/types';
import { PlayerBallLogModal } from './PlayerBallLogModal';

interface Props {
  match: MatchRecord;
  teams: Team[];
  players: Player[];
  onUpdateMatch: (updated: MatchRecord) => void;
  onOpenScorecard: () => void;
  onNotify: (msg: string) => void;
}

function ballClass(kind: OverBallToken['kind']): string {
  switch (kind) {
    case 'FOUR': return 'four';
    case 'SIX': return 'six';
    case 'WICKET': return 'wicket';
    case 'WIDE': return 'wide';
    case 'NO_BALL': return 'noball';
    case 'BYE': return 'bye';
    case 'LEG_BYE': return 'legbye';
    case 'DEAD_BALL': return 'dead';
    case 'DOT': return 'dot';
    default: return 'run';
  }
}

export function LiveScoringView({ match, teams, players, onUpdateMatch, onOpenScorecard, onNotify }: Props) {
  const rules = useMemo(() => rulesFromMatch(match), [match]);
  const resolveName = useMemo(() => buildNameResolver(players, teams), [players, teams]);
  const inningsList = useMemo(() => ensureInningsRecord(match, players, teams), [match, players, teams]);
  const activeInnNo = match.activeInningsNo ?? inningsList[inningsList.length - 1].inningsNo;
  const activeRecord = inningsList.find((i) => i.inningsNo === activeInnNo) ?? inningsList[0];
  const state = useMemo(() => replayStoreInnings(activeRecord, match, players, teams), [activeRecord, match, players, teams]);

  const battingTeam = teams.find((t) => t.teamId === activeRecord.battingTeamId);
  const bowlingTeam = teams.find((t) => t.teamId === activeRecord.bowlingTeamId);
  const battingPool = players.filter((p) => battingTeam?.playerIds.includes(p.playerId));
  const bowlingPool = players.filter((p) => bowlingTeam?.playerIds.includes(p.playerId));
  const effBatPool = battingPool.length >= 2 ? battingPool : players;
  const effBowlPool = bowlingPool.length >= 2 ? bowlingPool : players;

  const [locked, setLocked] = useState(false);
  const [rightTab, setRightTab] = useState<'LOG' | 'CARD' | 'AUDIT'>('LOG');
  const [showOptionsMenu, setShowOptionsMenu] = useState(false);
  const [extraPopover, setExtraPopover] = useState<'WIDE' | 'NO_BALL' | 'BYE' | 'LEG_BYE' | null>(null);
  const [showMoreRuns, setShowMoreRuns] = useState(false);
  const [showNoteInput, setShowNoteInput] = useState(false);
  const [showMobileFeed, setShowMobileFeed] = useState(false);
  const [showWicketModal, setShowWicketModal] = useState(false);
  const [showMoreDismissals, setShowMoreDismissals] = useState(false);
  const [showReplaceBowler, setShowReplaceBowler] = useState(false);
  const [replaceBowlerId, setReplaceBowlerId] = useState('');
  const [bowlerOverrideId, setBowlerOverrideId] = useState('');
  const [bowlerChoice, setBowlerChoice] = useState('');
  const [manualSwapFlip, setManualSwapFlip] = useState(false);
  const [manualNote, setManualNote] = useState('');

  // Edit delivery state
  const [editToken, setEditToken] = useState<OverBallToken | null>(null);
  const [editRuns, setEditRuns] = useState(0);
  const [editIsFour, setEditIsFour] = useState(false);
  const [editIsSix, setEditIsSix] = useState(false);
  const [editComment, setEditComment] = useState('');

  // Voice & DLS (cleanly opened from Options dropdown)
  const [showVoicePanel, setShowVoicePanel] = useState(false);
  const [voiceInput, setVoiceInput] = useState('');
  const [pendingVoice, setPendingVoice] = useState<ParsedVoiceAction | null>(null);
  const [showDlsModal, setShowDlsModal] = useState(false);
  const [dlsMode, setDlsMode] = useState<'MANUAL_OVERRIDE' | 'STANDARD_RESOURCE_ESTIMATE'>('STANDARD_RESOURCE_ESTIMATE');
  const [dlsRevisedOvers, setDlsRevisedOvers] = useState(String(rules.oversPerInnings ? Math.max(5, rules.oversPerInnings - 4) : 16));
  const [dlsManualTarget, setDlsManualTarget] = useState('');
  const [dlsPreview, setDlsPreview] = useState<RainRevisionResult | null>(null);

  // Wicket modal state
  const [wType, setWType] = useState<DismissalType>('CAUGHT');
  const [wOutId, setWOutId] = useState('');
  const [wFielder1, setWFielder1] = useState('');
  const [wFielder2, setWFielder2] = useState('');
  const [wCompleted, setWCompleted] = useState(0);
  const [wEnd, setWEnd] = useState<'STRIKER' | 'NON_STRIKER'>('STRIKER');
  const [wCrossed, setWCrossed] = useState(false);
  const [wOneTip, setWOneTip] = useState(false);
  const [wDirectHit, setWDirectHit] = useState(false);
  const [wNote, setWNote] = useState('');
  const [wIncoming, setWIncoming] = useState('');
  const [wExtraType, setWExtraType] = useState<'NONE' | 'WIDE' | 'NO_BALL'>('NONE');
  const [inspectPlayer, setInspectPlayer] = useState<{ mode: 'BATTER' | 'BOWLER'; playerId: string } | null>(null);

  // Next innings / Super Over state
  const [inn2Striker, setInn2Striker] = useState(effBowlPool[0]?.playerId ?? '');
  const [inn2NonStriker, setInn2NonStriker] = useState(effBowlPool[1]?.playerId ?? effBowlPool[0]?.playerId ?? '');
  const [inn2Bowler, setInn2Bowler] = useState(effBatPool[0]?.playerId ?? '');

  const currentStrikerId = manualSwapFlip ? state.nonStrikerId : state.strikerId;
  const currentNonStrikerId = manualSwapFlip ? state.strikerId : state.nonStrikerId;
  const activeBowlerId = state.awaitingNewBowler
    ? (bowlerChoice || '')
    : (bowlerOverrideId || state.currentBowlerId || effBowlPool[0]?.playerId || '');

  const quotaBalls = rules.oversPerInnings === null ? null : rules.oversPerInnings * rules.ballsPerOver;
  const crr = currentRunRate(state.totalRuns, state.legalBalls, rules.ballsPerOver);
  const rrr = requiredRunRate(state.targetRuns, state.totalRuns, state.legalBalls, quotaBalls, rules.ballsPerOver);
  const proj = projectedScore(state.totalRuns, state.legalBalls, quotaBalls, rules.ballsPerOver);
  const currentOverNo = Math.floor(state.legalBalls / rules.ballsPerOver) + 1;
  const inPowerplay =
    (rules.format === 'T20' && currentOverNo <= 6) ||
    (rules.format === 'ODI' && currentOverNo <= 10);

  const availableIncoming = useMemo(() => {
    const retired = effBatPool.filter((p) => state.retiredHurtQueue.includes(p.playerId));
    const fresh = effBatPool.filter(
      (p) => !state.batters[p.playerId]?.out
        && p.playerId !== currentStrikerId
        && p.playerId !== currentNonStrikerId
        && !state.retiredHurtQueue.includes(p.playerId)
    );
    return [...retired, ...fresh];
  }, [effBatPool, state, currentStrikerId, currentNonStrikerId]);

  // Live strike preview inside Wicket Modal (handles MCC 18.11, run-out crossing, wide+stumping, end-of-over swap!)
  const wicketStrikePreview = useMemo(() => {
    if (!showWicketModal) return null;
    const isLegalBall = wExtraType === 'NONE';
    const endsOver = isLegalBall && (state.currentOverLegalBalls + 1 === rules.ballsPerOver);
    return computeNextStrike({
      strikerId: currentStrikerId,
      nonStrikerId: currentNonStrikerId,
      completedRuns: wCompleted,
      isBoundaryFour: false,
      isBoundarySix: false,
      isOverthrow: false,
      battersCrossed: wCrossed,
      wicket: {
        playerOutId: wOutId || currentStrikerId,
        dismissalType: wType,
        endDismissed: wType === 'RUN_OUT' ? wEnd : 'STRIKER',
        incomingBatterId: wIncoming || '__NEW__',
      },
      mcc2022NewBatterTakesStrikeOnCatch: rules.mcc2022NewBatterTakesStrikeOnCatch,
      endOfOver: endsOver,
      lastManSoloMode: state.lastManSoloMode,
    });
  }, [showWicketModal, wType, wOutId, wEnd, wCompleted, wCrossed, wIncoming, wExtraType, state.currentOverLegalBalls, state.lastManSoloMode, rules, currentStrikerId, currentNonStrikerId]);

  const isTie = match.status === 'COMPLETED' && match.resultText?.toLowerCase().includes('tied');

  const commitEvent = (ev: DeliveryEvent, auditEntry?: AuditEntry) => {
    const test = applyDelivery(state, ev, rules, resolveName);
    if (!test.ok) {
      onNotify(test.message);
      return false;
    }
    const nextEvents = [...activeRecord.events, ev];
    const nextInningsList: InningsStoreRecord[] = inningsList.map((i) =>
      i.inningsNo === activeRecord.inningsNo ? { ...i, events: nextEvents } : i
    );
    const updatedState = test.state;
    const isMatchDone = updatedState.status === 'COMPLETED' && activeRecord.inningsNo >= 2 && !activeRecord.isSuperOver;
    let resultText = match.resultText;
    if (isMatchDone && inningsList[0]) {
      const inn1State = replayStoreInnings(inningsList[0], match, players, teams);
      const res = evaluateMatchResult({
        teamAName: resolveName(inningsList[0].battingTeamId),
        teamBName: resolveName(activeRecord.battingTeamId),
        teamARuns: inn1State.totalRuns,
        teamBRuns: updatedState.totalRuns,
        teamBWicketsLost: updatedState.wicketsLost,
        maxWickets: effectiveMaxWickets(rules),
        ballsRemaining: Math.max(0, (quotaBalls ?? updatedState.legalBalls) - updatedState.legalBalls),
      });
      resultText = res.summary;
    }

    onUpdateMatch({
      ...match,
      status: isMatchDone ? 'COMPLETED' : 'LIVE',
      scoreA: activeRecord.inningsNo === 1 ? `${updatedState.totalRuns}/${updatedState.wicketsLost}` : match.scoreA,
      oversA: activeRecord.inningsNo === 1 ? formatOvers(updatedState.legalBalls, rules.ballsPerOver) : match.oversA,
      scoreB: activeRecord.inningsNo === 2 ? `${updatedState.totalRuns}/${updatedState.wicketsLost}` : match.scoreB,
      oversB: activeRecord.inningsNo === 2 ? formatOvers(updatedState.legalBalls, rules.ballsPerOver) : match.oversB,
      crr: currentRunRate(updatedState.totalRuns, updatedState.legalBalls, rules.ballsPerOver).toFixed(2),
      projected: projectedScore(updatedState.totalRuns, updatedState.legalBalls, quotaBalls, rules.ballsPerOver) ?? undefined,
      resultText,
      innings: nextInningsList,
      auditLog: auditEntry ? [auditEntry, ...(match.auditLog ?? [])] : (match.auditLog ?? []),
    });
    setManualSwapFlip(false);
    setManualNote('');
    setExtraPopover(null);
    setShowMoreRuns(false);
    setBowlerOverrideId('');
    if (updatedState.warnings.length > 0) onNotify(updatedState.warnings[0]);
    if (updatedState.awaitingNewBowler) setBowlerChoice('');
    return true;
  };

  const recordNormal = (runs: number, allRun = false) => {
    if (state.status !== 'LIVE' || locked) return;
    if (state.awaitingNewBowler && !bowlerChoice) { onNotify('Select the next bowler first.'); return; }
    commitEvent({
      clientEventId: makeDeliveryId(),
      strikerId: currentStrikerId,
      nonStrikerId: currentNonStrikerId,
      bowlerId: activeBowlerId,
      batRuns: runs,
      isBoundaryFour: runs === 4 && !allRun,
      isBoundarySix: runs === 6 && !allRun,
      completedRuns: (runs === 4 || runs === 6) && !allRun ? 0 : runs,
      battersCrossed: false,
      isOverthrow: allRun,
      isDeadBall: false,
      extras: [],
      manualCommentary: manualNote.trim() || undefined,
    });
  };

  const recordExtra = (type: ExtraType, extraRuns: number, batRuns = 0) => {
    if (state.status !== 'LIVE' || locked) return;
    if (state.awaitingNewBowler && !bowlerChoice) { onNotify('Select the next bowler first.'); return; }
    const extras =
      type === 'WIDE' ? [{ type: 'WIDE' as const, penaltyRuns: rules.widePenaltyRuns, runPart: extraRuns }]
      : type === 'NO_BALL' ? [{ type: 'NO_BALL' as const, penaltyRuns: rules.noBallPenaltyRuns, runPart: 0 }]
      : [{ type, penaltyRuns: 0, runPart: extraRuns }];

    commitEvent({
      clientEventId: makeDeliveryId(),
      strikerId: currentStrikerId,
      nonStrikerId: currentNonStrikerId,
      bowlerId: activeBowlerId,
      batRuns,
      isBoundaryFour: batRuns === 4,
      isBoundarySix: batRuns === 6,
      completedRuns: type === 'NO_BALL' ? (batRuns === 4 || batRuns === 6 ? 0 : batRuns) : extraRuns,
      battersCrossed: false,
      isOverthrow: false,
      isDeadBall: false,
      extras,
      manualCommentary: manualNote.trim() || undefined,
    });
  };

  const recordDeadBall = () => {
    if (state.status !== 'LIVE' || locked) return;
    commitEvent({
      clientEventId: makeDeliveryId(),
      strikerId: currentStrikerId,
      nonStrikerId: currentNonStrikerId,
      bowlerId: activeBowlerId || state.lastCompletedBowlerId || effBowlPool[0]?.playerId || '',
      batRuns: 0, isBoundaryFour: false, isBoundarySix: false, completedRuns: 0,
      battersCrossed: false, isOverthrow: false, isDeadBall: true, extras: [],
    });
  };

  const undoLast = () => {
    if (activeRecord.events.length === 0) { onNotify('Nothing to undo.'); return; }
    const nextEvents = activeRecord.events.slice(0, -1);
    const nextInnings = inningsList.map((i) => (i.inningsNo === activeRecord.inningsNo ? { ...i, events: nextEvents } : i));
    const replayed = replayStoreInnings(nextInnings.find((i) => i.inningsNo === activeRecord.inningsNo)!, { ...match, innings: nextInnings }, players, teams);
    const audit: AuditEntry = {
      auditId: `aud-${Date.now()}`,
      action: 'UNDO_LAST',
      label: `Undid event #${activeRecord.events.length} → ${replayed.totalRuns}/${replayed.wicketsLost}`,
      timestamp: new Date().toLocaleTimeString(),
    };
    onUpdateMatch({
      ...match,
      status: 'LIVE',
      resultText: undefined,
      scoreA: activeRecord.inningsNo === 1 ? `${replayed.totalRuns}/${replayed.wicketsLost}` : match.scoreA,
      oversA: activeRecord.inningsNo === 1 ? formatOvers(replayed.legalBalls, rules.ballsPerOver) : match.oversA,
      scoreB: activeRecord.inningsNo === 2 ? `${replayed.totalRuns}/${replayed.wicketsLost}` : match.scoreB,
      oversB: activeRecord.inningsNo === 2 ? formatOvers(replayed.legalBalls, rules.ballsPerOver) : match.oversB,
      innings: nextInnings,
      auditLog: [audit, ...(match.auditLog ?? [])],
    });
    setManualSwapFlip(false);
    onNotify(`Undone → ${replayed.totalRuns}/${replayed.wicketsLost} (${formatOvers(replayed.legalBalls)})`);
  };

  const openWicket = (preset?: 'WD_STUMP' | 'WD_RO' | 'NB_RO' | 'RETIRED_HURT') => {
    const wkPlayer = effBowlPool.find((p) => p.primaryRole === 'WICKETKEEPER')?.playerId ?? effBowlPool[0]?.playerId ?? '';
    setWOutId(currentStrikerId);
    setWFielder1(wkPlayer);
    setWFielder2('');
    setWCompleted(0);
    setWEnd('STRIKER');
    setWCrossed(false);
    setWOneTip(false);
    setWDirectHit(false);
    setWNote('');
    setWIncoming(availableIncoming[0]?.playerId ?? '');
    setShowMoreDismissals(preset === 'RETIRED_HURT');
    if (preset === 'WD_STUMP') { setWType('STUMPED'); setWExtraType('WIDE'); }
    else if (preset === 'WD_RO') { setWType('RUN_OUT'); setWExtraType('WIDE'); setWCompleted(1); }
    else if (preset === 'NB_RO') { setWType('RUN_OUT'); setWExtraType('NO_BALL'); setWCompleted(0); }
    else if (preset === 'RETIRED_HURT') { setWType('RETIRED_HURT'); setWExtraType('NONE'); }
    else { setWType(state.nextBallFreeHit ? 'RUN_OUT' : 'CAUGHT'); setWExtraType('NONE'); }
    setShowWicketModal(true);
    setShowOptionsMenu(false);
  };

  const confirmWicket = () => {
    const meta = DISMISSAL_MATRIX[wType];
    const extras =
      wExtraType === 'WIDE' ? [{ type: 'WIDE' as const, penaltyRuns: rules.widePenaltyRuns, runPart: wCompleted }]
      : wExtraType === 'NO_BALL' ? [{ type: 'NO_BALL' as const, penaltyRuns: rules.noBallPenaltyRuns, runPart: 0 }]
      : [];
    const ok = commitEvent({
      clientEventId: makeDeliveryId(),
      strikerId: currentStrikerId,
      nonStrikerId: currentNonStrikerId,
      bowlerId: activeBowlerId,
      batRuns: wType === 'RUN_OUT' && wExtraType !== 'WIDE' ? wCompleted : 0,
      isBoundaryFour: false,
      isBoundarySix: false,
      completedRuns: wCompleted,
      battersCrossed: wCrossed,
      isOverthrow: false,
      isDeadBall: false,
      extras,
      wicket: {
        playerOutId: wOutId || currentStrikerId,
        dismissalType: wType,
        fielder1Id: wType === 'CAUGHT_AND_BOWLED' ? activeBowlerId : (meta.requiresFielder ? wFielder1 : undefined),
        fielder2Id: wType === 'RUN_OUT' && !wDirectHit && wFielder2 ? wFielder2 : undefined,
        endDismissed: wType === 'RUN_OUT' ? wEnd : 'STRIKER',
        incomingBatterId: wIncoming || undefined,
        oneTipOneHand: wType === 'CAUGHT' ? wOneTip : false,
        isDirectHit: wType === 'RUN_OUT' ? wDirectHit : false,
        note: wNote.trim() || undefined,
      },
      manualCommentary: manualNote.trim() || undefined,
    });
    if (ok) setShowWicketModal(false);
  };

  const saveEdit = () => {
    if (!editToken) return;
    const nextEvents = activeRecord.events.map((e) =>
      e.clientEventId === editToken.clientEventId
        ? { ...e, batRuns: editRuns, isBoundaryFour: editIsFour, isBoundarySix: editIsSix, completedRuns: editIsFour || editIsSix ? 0 : editRuns, manualCommentary: editComment.trim() || undefined }
        : e
    );
    const nextInnings = inningsList.map((i) => (i.inningsNo === activeRecord.inningsNo ? { ...i, events: nextEvents } : i));
    const replayed = replayStoreInnings(nextInnings.find((i) => i.inningsNo === activeRecord.inningsNo)!, { ...match, innings: nextInnings }, players, teams);
    onUpdateMatch({
      ...match,
      scoreA: activeRecord.inningsNo === 1 ? `${replayed.totalRuns}/${replayed.wicketsLost}` : match.scoreA,
      oversA: activeRecord.inningsNo === 1 ? formatOvers(replayed.legalBalls, rules.ballsPerOver) : match.oversA,
      scoreB: activeRecord.inningsNo === 2 ? `${replayed.totalRuns}/${replayed.wicketsLost}` : match.scoreB,
      oversB: activeRecord.inningsNo === 2 ? formatOvers(replayed.legalBalls, rules.ballsPerOver) : match.oversB,
      innings: nextInnings,
      auditLog: [{
        auditId: `aud-${Date.now()}`,
        action: 'EDIT_DELIVERY',
        label: `Edited ${editToken.ballLabel} → ${editRuns} run(s) (${replayed.totalRuns}/${replayed.wicketsLost})`,
        timestamp: new Date().toLocaleTimeString(),
      }, ...(match.auditLog ?? [])],
    });
    setEditToken(null);
    onNotify('Delivery updated & replayed');
  };

  const startSecondInnings = () => {
    const newInn: InningsStoreRecord = {
      inningsNo: 2,
      battingTeamId: activeRecord.bowlingTeamId,
      bowlingTeamId: activeRecord.battingTeamId,
      targetRuns: state.totalRuns + 1,
      openingStrikerId: inn2Striker || effBowlPool[0]?.playerId || 'p7',
      openingNonStrikerId: inn2NonStriker || effBowlPool[1]?.playerId || 'p8',
      openingBowlerId: inn2Bowler || effBatPool[0]?.playerId || 'p1',
      events: [],
    };
    onUpdateMatch({
      ...match,
      status: 'LIVE',
      activeInningsNo: 2,
      scoreB: '0/0',
      oversB: '0.0',
      innings: [...inningsList, newInn],
    });
    onNotify(`2nd Innings started · Target ${state.totalRuns + 1}`);
  };

  const startSuperOver = () => {
    const nextNo = Math.max(101, ...inningsList.map((i) => i.inningsNo + 1));
    const soInn: InningsStoreRecord = {
      inningsNo: nextNo,
      battingTeamId: activeRecord.battingTeamId, // team batting 2nd bats 1st in Super Over
      bowlingTeamId: activeRecord.bowlingTeamId,
      targetRuns: null,
      openingStrikerId: effBatPool[0]?.playerId ?? 'p1',
      openingNonStrikerId: effBatPool[1]?.playerId ?? 'p2',
      openingBowlerId: effBowlPool[0]?.playerId ?? 'p8',
      events: [],
      isSuperOver: true,
    };
    onUpdateMatch({
      ...match,
      status: 'LIVE',
      oversPerInnings: 1,
      activeInningsNo: nextNo,
      innings: [...inningsList, soInn],
    });
    onNotify('Super Over started (1 over, excluded from career stats)');
  };

  const declareInnings = () => {
    setShowOptionsMenu(false);
    if (activeRecord.inningsNo === 1) startSecondInnings();
    else onUpdateMatch({ ...match, status: 'COMPLETED', resultText: `${battingTeam?.name} declared` });
  };

  const applyVoiceAction = (action: ParsedVoiceAction) => {
    if (action.kind === 'RUN') recordNormal(action.runs, action.allRun);
    else if (action.kind === 'WIDE') recordExtra('WIDE', action.extraRuns);
    else if (action.kind === 'NO_BALL') recordExtra('NO_BALL', 0, action.batRuns);
    else if (action.kind === 'BYE') recordExtra('BYE', action.runs);
    else if (action.kind === 'LEG_BYE') recordExtra('LEG_BYE', action.runs);
    else if (action.kind === 'UNDO') undoLast();
    else if (action.kind === 'WICKET') { openWicket(); setWType(action.suggestedType); }
    setPendingVoice(null);
    setVoiceInput('');
  };

  // Windows Keyboard Hotkeys
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (showWicketModal || editToken || showDlsModal || state.status !== 'LIVE') return;
      if (e.code === 'Space') { e.preventDefault(); setLocked((l) => !l); return; }
      if (locked) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undoLast(); return; }
      if (['0', '1', '2', '3', '4', '5', '6'].includes(e.key)) recordNormal(Number(e.key));
      else if (e.key.toLowerCase() === 'w') openWicket();
      else if (e.key.toLowerCase() === 'i') setExtraPopover('WIDE');
      else if (e.key.toLowerCase() === 'n') setExtraPopover('NO_BALL');
      else if (e.key.toLowerCase() === 'b') setExtraPopover('BYE');
      else if (e.key.toLowerCase() === 'l') setExtraPopover('LEG_BYE');
      else if (e.key.toLowerCase() === 'd') recordDeadBall();
      else if (e.key.toLowerCase() === 's') { setManualSwapFlip((f) => !f); onNotify('Strike swapped'); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const strikerStats = state.batters[currentStrikerId];
  const nonStrikerStats = state.batters[currentNonStrikerId];
  const bowlerStats = activeBowlerId ? state.bowlers[activeBowlerId] : undefined;
  const activePartnership = state.partnerships[state.partnerships.length - 1];

  return (
    <div className="scoring-wrap">
      {state.nextBallFreeHit && (
        <div className="free-hit-banner" style={{ padding: '4px 10px', fontSize: 11 }}>
          <Zap size={12} /> FREE HIT — Only Run Out / Obstructing / Hit Twice allowed
        </div>
      )}

      {showVoicePanel && (
        <div className="card card-light-green" style={{ padding: '7px 9px', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <input value={voiceInput} onChange={(e) => setVoiceInput(e.target.value)} placeholder='Say/type: "four", "wide two", "wicket caught"' style={{ flex: 1, minWidth: 170, padding: '5px 8px' }} />
            <button className="btn btn-primary" style={{ padding: '5px 10px' }} onClick={() => setPendingVoice(parseVoiceCommand(voiceInput))}><Mic /> Parse</button>
            <button className="btn btn-ghost" style={{ padding: '4px 7px' }} onClick={() => { setShowVoicePanel(false); setPendingVoice(null); }}>✕</button>
          </div>
          {pendingVoice && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, background: 'var(--color-sandal-soft)', border: '1px solid var(--color-sandal-border)', borderRadius: 6, padding: '5px 8px' }}>
              <span style={{ fontSize: 11.5 }}><strong>{pendingVoice.label}</strong> {pendingVoice.needsConfirm && <span className="badge badge-sandal" style={{ marginLeft: 4 }}>Confirm</span>}</span>
              <div style={{ display: 'flex', gap: 5 }}>
                <button className="btn btn-outline" style={{ padding: '3px 8px', fontSize: 11 }} onClick={() => setPendingVoice(null)}>No</button>
                {pendingVoice.kind !== 'UNKNOWN' && <button className="btn btn-primary" style={{ padding: '3px 8px', fontSize: 11 }} onClick={() => applyVoiceAction(pendingVoice)}>Apply</button>}
              </div>
            </div>
          )}
        </div>
      )}

      {state.status === 'COMPLETED' && (
        <div className="card card-sandal" style={{ padding: '9px 10px', display: 'flex', flexDirection: 'column', gap: 7 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <div>
              <div className="sub-heading" style={{ color: 'var(--dark-green)' }}>
                {match.resultText ?? `${battingTeam?.name} complete (${state.endReason?.replace('_', ' ')})`}
              </div>
              <div className="muted-text num">
                {state.totalRuns}/{state.wicketsLost} ({formatOvers(state.legalBalls, rules.ballsPerOver)} ov){activeRecord.inningsNo === 1 && ` · Target ${state.totalRuns + 1}`}
              </div>
            </div>
            {isTie && <button className="btn btn-primary" onClick={startSuperOver}>Start Super Over</button>}
          </div>
          {activeRecord.inningsNo === 1 && (
            <div className="grid-4" style={{ alignItems: 'end', gap: 6 }}>
              <div className="form-field"><label>Striker</label><select value={inn2Striker} onChange={(e) => setInn2Striker(e.target.value)}>{effBowlPool.map((p) => <option key={p.playerId} value={p.playerId}>{p.fullName}</option>)}</select></div>
              <div className="form-field"><label>Non-Striker</label><select value={inn2NonStriker} onChange={(e) => setInn2NonStriker(e.target.value)}>{effBowlPool.map((p) => <option key={p.playerId} value={p.playerId}>{p.fullName}</option>)}</select></div>
              <div className="form-field"><label>Bowler</label><select value={inn2Bowler} onChange={(e) => setInn2Bowler(e.target.value)}>{effBatPool.map((p) => <option key={p.playerId} value={p.playerId}>{p.fullName}</option>)}</select></div>
              <button className="btn btn-primary" onClick={startSecondInnings}>Start 2nd Inn →</button>
            </div>
          )}
        </div>
      )}

      {/* === PRIORITY-INVERTED ZERO-SCROLL SCORING COCKPIT === */}
      <div className="score-split">
        <div className="score-board-compact" style={{ position: 'relative' }}>
          {locked && (
            <div className="lock-overlay">
              <Lock size={22} />
              <div className="h-side">Pad Locked</div>
              <button className="btn btn-primary" onClick={() => setLocked(false)}><Unlock /> Unlock [Space]</button>
            </div>
          )}

          {/* 1. Readable Live Score Header (Team matchup + big score + overs + CRR/Target) */}
          <div className="score-hero-strip">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                <span className={state.status === 'LIVE' ? 'badge badge-live' : 'badge badge-sandal'} style={{ padding: '2px 6px', fontSize: 9.5 }}>
                  {state.status === 'LIVE' ? '● LIVE' : 'DONE'}
                </span>
                <span className="score-team-matchup">
                  {match.title}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                <button className="btn btn-outline" style={{ padding: '4px 8px', fontSize: 11, background: 'rgba(255,255,255,0.94)' }} onClick={onOpenScorecard} title="Scorecard">
                  <BarChart3 size={13} /> Card
                </button>
                <div className="dropdown-wrap">
                  <button className="btn btn-light" style={{ padding: '4px 7px', fontSize: 11 }} onClick={() => setShowOptionsMenu((o) => !o)} aria-label="More options">
                    <ChevronDown size={13} />
                  </button>
                  {showOptionsMenu && (
                    <div className="dropdown-menu">
                      <button className="dropdown-item" onClick={() => { setShowVoicePanel((v) => !v); setShowOptionsMenu(false); }}><Mic /> Voice Scoring</button>
                      <button className="dropdown-item" onClick={() => { setDlsPreview(null); setShowDlsModal(true); setShowOptionsMenu(false); }}><CloudRain /> Rain / DLS Target</button>
                      <button className="dropdown-item" onClick={() => openWicket('RETIRED_HURT')}><UserMinus /> Retire Batter Hurt</button>
                      <button className="dropdown-item" onClick={() => { setReplaceBowlerId(''); setShowReplaceBowler(true); setShowOptionsMenu(false); }}><ArrowLeftRight /> Replace Bowler</button>
                      <button className="dropdown-item" onClick={() => { setLocked((l) => !l); setShowOptionsMenu(false); }}>{locked ? <Unlock /> : <Lock />} {locked ? 'Unlock' : 'Lock Pad'}</button>
                      <button className="dropdown-item" onClick={declareInnings}><Trophy /> Declare / Close Inn</button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="score-main-row">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#d8f3bd', letterSpacing: '0.02em' }}>
                  {battingTeam?.name ?? 'Batting Team'} · {activeRecord.isSuperOver ? 'Super Over' : `Innings ${activeRecord.inningsNo}`}
                  {inPowerplay && state.status === 'LIVE' ? ' · Powerplay' : ''}
                </span>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 9 }}>
                  <span className="score-total-lg">{state.totalRuns}/{state.wicketsLost}</span>
                  <span className="score-overs-lg">
                    ({formatOvers(state.legalBalls, rules.ballsPerOver)}{rules.oversPerInnings ? ` / ${rules.oversPerInnings}` : ''} ov)
                  </span>
                </div>
              </div>

              <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: 1 }}>
                {state.targetRuns !== null ? (
                  <>
                    <span className="num" style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--chartreuse)' }}>
                      Need {Math.max(0, state.targetRuns - state.totalRuns)}
                    </span>
                    <span className="num" style={{ fontSize: 11, color: '#e2f9cc' }}>
                      Tgt {state.targetRuns}{rrr !== null ? ` · RRR ${rrr.toFixed(1)}` : ''}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="num" style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--chartreuse)' }}>
                      CRR {crr.toFixed(2)}
                    </span>
                    {proj !== null && (
                      <span className="num" style={{ fontSize: 11, color: '#e2f9cc' }}>
                        Proj {proj}
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* 2. Large Readable 2-Up Batters Row (WhatsApp-Mint Striker vs Cream Non-Striker!) */}
          <div className="crease-2up">
            <div className="crease-cell striker" onClick={() => setInspectPlayer({ mode: 'BATTER', playerId: currentStrikerId })} title="Tap to view balls faced">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                <span className="strike-pill">● On Strike</span>
                <span className="batter-name-lg" style={{ color: '#0a3b1e' }}>
                  {resolveName(currentStrikerId)}
                </span>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div className="batter-score-lg" style={{ color: 'var(--wa-dark)' }}>
                  {strikerStats?.runs ?? 0}*
                </div>
                <div className="batter-balls-sm" style={{ color: '#0f5132' }}>
                  ({strikerStats?.ballsFaced ?? 0}b)
                </div>
              </div>
            </div>

            <div className="crease-cell nonstriker" onClick={() => { if (!state.lastManSoloMode) setInspectPlayer({ mode: 'BATTER', playerId: currentNonStrikerId }); }} title="Tap to view balls faced">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                <span className="nonstrike-pill" style={{ color: 'var(--sandal-text)', opacity: 0.75 }}>{state.lastManSoloMode ? 'Solo Mode' : 'Non-Striker'}</span>
                <span className="batter-name-lg" style={{ color: 'var(--sandal-text)' }}>
                  {state.lastManSoloMode ? 'Last Man' : resolveName(currentNonStrikerId)}
                </span>
              </div>
              {!state.lastManSoloMode && (
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div className="batter-score-lg" style={{ color: 'var(--sandal-text)' }}>
                    {nonStrikerStats?.runs ?? 0}
                  </div>
                  <div className="batter-balls-sm" style={{ color: 'var(--sandal-text)' }}>
                    ({nonStrikerStats?.ballsFaced ?? 0}b)
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 3. Clear Bowler Line (switches inline to picker when over ends) */}
          <div className="crease-bowl-strip">
            {state.awaitingNewBowler ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%' }}>
                <strong style={{ fontSize: 11.5, whiteSpace: 'nowrap', color: 'var(--dark-green)' }}>NEXT BOWLER:</strong>
                <select value={bowlerChoice} onChange={(e) => setBowlerChoice(e.target.value)} style={{ flex: 1, padding: '5px 8px', fontSize: 12.5 }}>
                  <option value="">Choose bowler…</option>
                  {effBowlPool.map((p) => {
                    const bl = state.bowlers[p.playerId];
                    const consec = p.playerId === state.lastCompletedBowlerId && !rules.allowConsecutiveOvers;
                    const maxed = rules.maxOversPerBowler !== null && bl && bl.legalBalls >= rules.maxOversPerBowler * rules.ballsPerOver;
                    return (
                      <option key={p.playerId} value={p.playerId} disabled={Boolean(consec || maxed)}>
                        {p.fullName} {consec ? '(last)' : maxed ? '(max)' : ''}
                      </option>
                    );
                  })}
                </select>
              </div>
            ) : (
              <>
                <button
                  onClick={() => activeBowlerId && setInspectPlayer({ mode: 'BOWLER', playerId: activeBowlerId })}
                  style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0, textAlign: 'left' }}
                  title="Tap to inspect bowler overs"
                >
                  <span style={{ fontSize: 10, fontWeight: 800, textTransform: 'uppercase', color: 'var(--moss-green)' }}>Bowl</span>
                  <strong style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--dark-green)' }}>
                    {resolveName(activeBowlerId)}
                  </strong>
                  <span className="num" style={{ fontSize: 13, fontWeight: 700, color: 'var(--dark-green)', flexShrink: 0 }}>
                    {formatOvers(bowlerStats?.legalBalls ?? 0)}-{bowlerStats?.maidens ?? 0}-{bowlerStats?.runsConceded ?? 0}-{bowlerStats?.wickets ?? 0}
                  </span>
                </button>
                {activePartnership && (
                  <span className="num" style={{ fontSize: 11.5, fontWeight: 700, flexShrink: 0, color: 'var(--sandal-text)' }}>
                    P's {activePartnership.runs}({activePartnership.legalBalls})
                  </span>
                )}
              </>
            )}
          </div>

          {/* 4. Compact Over Chips Strip */}
          <div className="over-inline-strip" style={{ padding: '4px 8px' }}>
            <span className="sub-heading" style={{ fontSize: 10, color: 'var(--moss-green)', marginRight: 2, flexShrink: 0 }}>Ov {currentOverNo}:</span>
            {state.currentOverHistory.length === 0 ? (
              <span className="muted-text" style={{ fontSize: 10.5 }}>New over</span>
            ) : (
              state.currentOverHistory.map((t) => (
                <button key={t.clientEventId} className={`pill-ball ${ballClass(t.kind)}`} onClick={() => {
                  const ev = activeRecord.events.find((e) => e.clientEventId === t.clientEventId);
                  if (!ev) return;
                  setEditToken(t); setEditRuns(ev.batRuns); setEditIsFour(ev.isBoundaryFour); setEditIsSix(ev.isBoundarySix); setEditComment(ev.manualCommentary ?? '');
                }}>
                  {t.label}
                </button>
              ))
            )}
          </div>

          {/* Inline Extras Popover */}
          {extraPopover && (
            <div className="card-sandal" style={{ margin: '6px 10px 0', padding: '7px 9px', borderRadius: 8, display: 'flex', flexDirection: 'column', gap: 5 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="sub-heading" style={{ fontSize: 11.5 }}>{extraPopover === 'BYE' ? 'BYE / LEG BYE' : extraPopover.replace('_', ' ')}</span>
                <button className="btn btn-ghost" style={{ padding: '0 4px', fontSize: 12 }} onClick={() => setExtraPopover(null)}>✕</button>
              </div>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                {extraPopover === 'WIDE' && [0, 1, 2, 3, 4].map((r) => (
                  <button key={r} className="btn btn-outline" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => recordExtra('WIDE', r)}>{r === 0 ? 'WD (1)' : `WD+${r}`}</button>
                ))}
                {extraPopover === 'WIDE' && (
                  <>
                    <button className="btn btn-danger" style={{ padding: '6px 10px', fontSize: 11.5 }} onClick={() => { setExtraPopover(null); openWicket('WD_STUMP'); }}>WD+Stump</button>
                    <button className="btn btn-danger" style={{ padding: '6px 10px', fontSize: 11.5 }} onClick={() => { setExtraPopover(null); openWicket('WD_RO'); }}>WD+Run Out</button>
                  </>
                )}
                {extraPopover === 'NO_BALL' && [0, 1, 2, 3, 4, 6].map((r) => (
                  <button key={r} className="btn btn-outline" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => recordExtra('NO_BALL', 0, r)}>{r === 0 ? 'NB (1)' : `NB+${r}`}</button>
                ))}
                {extraPopover === 'NO_BALL' && (
                  <button className="btn btn-danger" style={{ padding: '6px 10px', fontSize: 11.5 }} onClick={() => { setExtraPopover(null); openWicket('NB_RO'); }}>NB+Run Out</button>
                )}
                {(extraPopover === 'BYE' || extraPopover === 'LEG_BYE') && [1, 2, 3, 4].map((r) => (
                  <button key={r} className="btn btn-primary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => recordExtra('BYE', r)}>B{r}</button>
                ))}
                {(extraPopover === 'BYE' || extraPopover === 'LEG_BYE') && [1, 2, 3, 4].map((r) => (
                  <button key={`lb-${r}`} className="btn btn-light" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => recordExtra('LEG_BYE', r)}>LB{r}</button>
                ))}
              </div>
            </div>
          )}

          {/* 5. MODERN TACTILE 4x3 KEYPAD (Uniform equal-size elevated keys with sub-labels!) */}
          <div className="scoring-keypad-uniform">
            {/* Row 1: 0 · 1 · 2 · 3 */}
            <button className="kp-u dot" disabled={state.status !== 'LIVE'} onClick={() => recordNormal(0)}>
              <span className="hotkey-cap">0</span><span>0</span><span className="kp-sub">Dot</span>
            </button>
            <button className="kp-u" disabled={state.status !== 'LIVE'} onClick={() => recordNormal(1)}>
              <span className="hotkey-cap">1</span><span>1</span><span className="kp-sub">Run</span>
            </button>
            <button className="kp-u" disabled={state.status !== 'LIVE'} onClick={() => recordNormal(2)}>
              <span className="hotkey-cap">2</span><span>2</span><span className="kp-sub">Runs</span>
            </button>
            <button className="kp-u" disabled={state.status !== 'LIVE'} onClick={() => recordNormal(3)}>
              <span className="hotkey-cap">3</span><span>3</span><span className="kp-sub">Runs</span>
            </button>

            {/* Row 2: 4 · 6 · WD · NB */}
            <button className="kp-u four" disabled={state.status !== 'LIVE'} onClick={() => recordNormal(4)}>
              <span className="hotkey-cap" style={{ color: '#fff' }}>4</span><span>4</span><span className="kp-sub">Four</span>
            </button>
            <button className="kp-u six" disabled={state.status !== 'LIVE'} onClick={() => recordNormal(6)}>
              <span className="hotkey-cap" style={{ color: '#052e16' }}>6</span><span>6</span><span className="kp-sub">Six</span>
            </button>
            <button className="kp-u extra" disabled={state.status !== 'LIVE'} onClick={() => setExtraPopover(extraPopover === 'WIDE' ? null : 'WIDE')}>
              <span className="hotkey-cap">I</span><span>WD</span><span className="kp-sub">Wide</span>
            </button>
            <button className="kp-u extra" disabled={state.status !== 'LIVE'} onClick={() => setExtraPopover(extraPopover === 'NO_BALL' ? null : 'NO_BALL')}>
              <span className="hotkey-cap">N</span><span>NB</span><span className="kp-sub">No Ball</span>
            </button>

            {/* Row 3: B/LB · OUT · SWAP · UNDO */}
            <button className="kp-u extra" disabled={state.status !== 'LIVE'} onClick={() => setExtraPopover(extraPopover === 'BYE' ? null : 'BYE')}>
              <span className="hotkey-cap">B</span><span>B / LB</span><span className="kp-sub">Byes</span>
            </button>
            <button className="kp-u out" disabled={state.status !== 'LIVE'} onClick={() => openWicket()}>
              <span className="hotkey-cap" style={{ color: '#fff' }}>W</span><span>OUT</span><span className="kp-sub">Wicket</span>
            </button>
            <button className="kp-u util" onClick={() => { setManualSwapFlip((f) => !f); onNotify('Strike swapped'); }}>
              <ArrowLeftRight /><span>Swap</span>
            </button>
            <button className="kp-u util" onClick={undoLast} disabled={activeRecord.events.length === 0}>
              <RotateCcw /><span>Undo</span>
            </button>
          </div>

          <div className="kp-sub-bar">
            <button className="kp-sub-btn" onClick={() => setShowMoreRuns((m) => !m)}><MoreHorizontal /> More</button>
            <button className="kp-sub-btn" onClick={() => setShowNoteInput((n) => !n)}>Note</button>
            <button className="kp-sub-btn" onClick={onOpenScorecard}><BarChart3 /> Scorecard</button>
          </div>

          {showMoreRuns && (
            <div className="card-light-green" style={{ margin: '0 10px 8px', padding: '6px 8px', borderRadius: 6, display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              <button className="btn btn-outline" style={{ padding: '4px 8px', fontSize: 11 }} onClick={() => recordNormal(4, true)}>All-Run 4</button>
              <button className="btn btn-outline" style={{ padding: '4px 8px', fontSize: 11 }} onClick={() => recordNormal(5, true)}>5 / OT</button>
              <button className="btn btn-outline" style={{ padding: '4px 8px', fontSize: 11 }} onClick={recordDeadBall}>Dead [D]</button>
              <button className="btn btn-outline" style={{ padding: '4px 8px', fontSize: 11 }} onClick={() => recordExtra('PENALTY_FIELDING', 5)}>+5 Pen</button>
            </div>
          )}

          {showNoteInput && (
            <div style={{ display: 'flex', gap: 5, padding: '0 10px 8px' }}>
              <input value={manualNote} onChange={(e) => setManualNote(e.target.value)} placeholder="Optional note for next ball…" style={{ flex: 1, height: 30, fontSize: 11.5 }} autoFocus />
              <button className="btn btn-outline" style={{ padding: '4px 8px', fontSize: 11 }} onClick={() => setShowNoteInput(false)}>Done</button>
            </div>
          )}
        </div>

        {/* Mobile collapsed feed toggle */}
        <button className="btn btn-light mobile-log-toggle" style={{ justifyContent: 'space-between', width: '100%' }} onClick={() => setShowMobileFeed((f) => !f)}>
          <span>Recent Balls ({state.allBallHistory.length}) &amp; Mini Card</span>
          <ChevronDown style={{ transform: showMobileFeed ? 'rotate(180deg)' : 'none', transition: 'transform 120ms' }} />
        </button>

        {/* RIGHT (Desktop, fills exact same viewport height with internal scroll!) */}
        <div className={`card side-feed-panel ${showMobileFeed ? '' : 'collapsed-mobile'}`}>
          <div className="segmented" style={{ width: '100%', flexShrink: 0 }}>
            {(['LOG', 'CARD', 'AUDIT'] as const).map((t) => (
              <button key={t} className={`seg-btn ${rightTab === t ? 'active' : ''}`} style={{ flex: 1, padding: '4px 6px', fontSize: 10.5 }} onClick={() => setRightTab(t)}>{t}</button>
            ))}
          </div>

          <div className="side-feed-scroll">
            {rightTab === 'LOG' && (
              <>
                {state.allBallHistory.length === 0 ? (
                  <div className="muted-text" style={{ padding: 6 }}>Tap 0–6 to record ball 1.</div>
                ) : (
                  state.allBallHistory.slice(0, 24).map((t) => (
                    <button key={t.clientEventId} onClick={() => {
                      const ev = activeRecord.events.find((e) => e.clientEventId === t.clientEventId);
                      if (!ev) return;
                      setEditToken(t); setEditRuns(ev.batRuns); setEditIsFour(ev.isBoundaryFour); setEditIsSix(ev.isBoundarySix); setEditComment(ev.manualCommentary ?? '');
                    }} style={{ display: 'flex', gap: 7, alignItems: 'center', textAlign: 'left', padding: '4px 3px', borderBottom: '1px solid #d1e7c0' }}>
                      <span className={`pill-ball ${ballClass(t.kind)}`}>{t.label}</span>
                      <div style={{ minWidth: 0 }}>
                        <span className="num" style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--cricket-green)', marginRight: 5 }}>{t.ballLabel}</span>
                        <span className="desc-text" style={{ fontSize: 11.5 }}>{t.commentary}</span>
                      </div>
                    </button>
                  ))
                )}
              </>
            )}

            {rightTab === 'CARD' && (
              <table className="data-table">
                <thead><tr><th>Batter (tap for balls)</th><th>R</th><th>B</th><th>SR</th></tr></thead>
                <tbody>
                  {Object.values(state.batters).map((b) => (
                    <tr key={b.playerId} style={{ cursor: 'pointer' }} onClick={() => setInspectPlayer({ mode: 'BATTER', playerId: b.playerId })}>
                      <td><span className="player-link" style={{ fontSize: 11.5 }}>{resolveName(b.playerId)}{!b.out && b.playerId === currentStrikerId ? '*' : ''}</span></td>
                      <td className="num">{b.runs}</td><td className="num">{b.ballsFaced}</td>
                      <td className="num">{b.ballsFaced ? ((b.runs * 100) / b.ballsFaced).toFixed(0) : '-'}</td>
                    </tr>
                  ))}
                  {Object.values(state.bowlers).length > 0 && (
                    <tr><th colSpan={4} style={{ textAlign: 'left', fontSize: 9.5 }}>Bowlers (tap for overs)</th></tr>
                  )}
                  {Object.values(state.bowlers).map((bw) => (
                    <tr key={`bw-${bw.playerId}`} style={{ cursor: 'pointer' }} onClick={() => setInspectPlayer({ mode: 'BOWLER', playerId: bw.playerId })}>
                      <td><span className="player-link" style={{ fontSize: 11.5 }}>{resolveName(bw.playerId)}</span></td>
                      <td className="num">{formatOvers(bw.legalBalls, rules.ballsPerOver)}</td>
                      <td className="num">{bw.runsConceded}</td>
                      <td className="num">{bw.wickets}W</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {rightTab === 'AUDIT' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {(match.auditLog ?? []).length === 0 ? (
                  <div className="muted-text" style={{ padding: 6 }}>No edits/undos yet.</div>
                ) : (
                  (match.auditLog ?? []).map((a) => (
                    <div key={a.auditId} style={{ padding: '5px 7px', background: 'var(--color-sandal-soft)', borderRadius: 6, fontSize: 11, border: '1px solid var(--color-sandal-border)' }}>
                      <strong>{a.action}</strong> · {a.timestamp} — {a.label}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* === REDESIGNED STRUCTURED WICKET MODAL === */}
      {showWicketModal && (() => {
        const primaryDismissals: DismissalType[] = ['BOWLED', 'CAUGHT', 'LBW', 'RUN_OUT', 'STUMPED', 'CAUGHT_AND_BOWLED'];
        const extraDismissals: DismissalType[] = (Object.keys(DISMISSAL_MATRIX) as DismissalType[]).filter(
          (dt) => !primaryDismissals.includes(dt)
        );
        const renderDismissalBtn = (dt: DismissalType) => {
          const meta = DISMISSAL_MATRIX[dt];
          const disabled =
            (state.nextBallFreeHit && !meta.allowedOnFreeHit)
            || (wExtraType === 'WIDE' && !meta.allowedOnWide)
            || (wExtraType === 'NO_BALL' && !meta.allowedOnNoBall);
          return (
            <button
              key={dt}
              disabled={disabled}
              onClick={() => setWType(dt)}
              className={`dismissal-choice ${wType === dt ? 'active' : ''}`}
            >
              {meta.label}
            </button>
          );
        };
        return (
          <div className="modal-backdrop" onClick={() => setShowWicketModal(false)}>
            <div className="modal-sheet" onClick={(e) => e.stopPropagation()} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {/* Modal Header */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #c3dfb0', paddingBottom: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="badge badge-live" style={{ fontSize: 10.5, padding: '3px 8px' }}>OUT</span>
                  <h3 className="h-big" style={{ fontSize: 17, color: 'var(--color-wicket)' }}>Record Wicket</h3>
                </div>
                <button className="btn btn-ghost" style={{ fontSize: 15, padding: '2px 7px' }} onClick={() => setShowWicketModal(false)} aria-label="Close">✕</button>
              </div>

              {/* Section 1: Who is Out? */}
              <div className="wicket-section">
                <div className="wicket-section-lbl">1. Who is Out?</div>
                <div className="grid-2" style={{ gap: 7 }}>
                  <button
                    type="button"
                    className={`who-out-card ${wOutId === currentStrikerId ? 'active' : ''}`}
                    onClick={() => setWOutId(currentStrikerId)}
                  >
                    <span style={{ fontSize: 9.5, fontWeight: 800, color: 'var(--cricket-green)', textTransform: 'uppercase' }}>● Striker</span>
                    <span className="batter-name-lg" style={{ color: 'var(--dark-green)', fontSize: 13.5 }}>{resolveName(currentStrikerId)}</span>
                    <span className="num muted-text" style={{ fontSize: 11 }}>{strikerStats?.runs ?? 0} ({strikerStats?.ballsFaced ?? 0}b)</span>
                  </button>
                  <button
                    type="button"
                    disabled={state.lastManSoloMode}
                    className={`who-out-card ${wOutId === currentNonStrikerId ? 'active' : ''}`}
                    onClick={() => setWOutId(currentNonStrikerId)}
                  >
                    <span style={{ fontSize: 9.5, fontWeight: 700, color: 'var(--moss-green)', textTransform: 'uppercase' }}>Non-Striker</span>
                    <span className="batter-name-lg" style={{ color: 'var(--dark-green)', fontSize: 13.5 }}>
                      {state.lastManSoloMode ? 'None (Solo)' : resolveName(currentNonStrikerId)}
                    </span>
                    {!state.lastManSoloMode && (
                      <span className="num muted-text" style={{ fontSize: 11 }}>{nonStrikerStats?.runs ?? 0} ({nonStrikerStats?.ballsFaced ?? 0}b)</span>
                    )}
                  </button>
                </div>
              </div>

              {/* Section 2: How Out? */}
              <div className="wicket-section">
                <div className="wicket-section-lbl">2. How Out?</div>
                <div className="dismissal-grid-3">
                  {primaryDismissals.map(renderDismissalBtn)}
                </div>
                <button
                  type="button"
                  className="more-dismissals-btn"
                  onClick={() => setShowMoreDismissals((s) => !s)}
                >
                  {showMoreDismissals ? 'Hide rare dismissals ▴' : 'More dismissal types ▾'}
                </button>
                {showMoreDismissals && (
                  <div className="dismissal-grid-3" style={{ marginTop: 6 }}>
                    {extraDismissals.map(renderDismissalBtn)}
                  </div>
                )}
              </div>

              {/* Section 3: Conditional Details */}
              {(DISMISSAL_MATRIX[wType].requiresFielder || wType === 'RUN_OUT' || (wType === 'CAUGHT' && rules.customStreetEnabled && rules.oneTipOneHandOut)) && (
                <div className="wicket-section">
                  <div className="wicket-section-lbl">3. {wType === 'RUN_OUT' ? 'Run Out Details' : 'Fielder Details'}</div>
                  <div className="grid-2" style={{ gap: 8 }}>
                    {DISMISSAL_MATRIX[wType].requiresFielder && (
                      <div className="form-field" style={{ gridColumn: wType === 'RUN_OUT' ? undefined : '1 / -1' }}>
                        <label>{wType === 'STUMPED' ? 'Wicketkeeper' : 'Fielder'}</label>
                        <select value={wFielder1} onChange={(e) => setWFielder1(e.target.value)}>
                          {effBowlPool.map((p) => <option key={p.playerId} value={p.playerId}>{p.fullName}</option>)}
                        </select>
                      </div>
                    )}
                    {wType === 'RUN_OUT' && (
                      <>
                        <div className="form-field">
                          <label>End Dismissed</label>
                          <select value={wEnd} onChange={(e) => setWEnd(e.target.value as 'STRIKER' | 'NON_STRIKER')}>
                            <option value="STRIKER">Striker End</option>
                            <option value="NON_STRIKER">Non-Striker End</option>
                          </select>
                        </div>
                        <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12, paddingTop: 4 }}>
                          <input type="checkbox" checked={wDirectHit} onChange={(e) => setWDirectHit(e.target.checked)} />
                          <strong>Direct Hit</strong>
                        </label>
                        <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12, paddingTop: 4 }}>
                          <input type="checkbox" checked={wCrossed} onChange={(e) => setWCrossed(e.target.checked)} />
                          Batters Crossed?
                        </label>
                        {!wDirectHit && (
                          <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                            <label>Relay Fielder (optional)</label>
                            <select value={wFielder2} onChange={(e) => setWFielder2(e.target.value)}>
                              <option value="">None (single fielder)</option>
                              {effBowlPool.map((p) => <option key={p.playerId} value={p.playerId}>{p.fullName}</option>)}
                            </select>
                          </div>
                        )}
                        <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                          <label>Runs Completed Before Wicket</label>
                          <div className="runs-pill-row">
                            {[0, 1, 2, 3, 4].map((r) => (
                              <button
                                key={r}
                                type="button"
                                className={`runs-pill ${wCompleted === r ? 'active' : ''}`}
                                onClick={() => setWCompleted(r)}
                              >
                                {r}
                              </button>
                            ))}
                          </div>
                        </div>
                      </>
                    )}
                    {wType === 'CAUGHT' && rules.customStreetEnabled && rules.oneTipOneHandOut && (
                      <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12, gridColumn: '1 / -1' }}>
                        <input type="checkbox" checked={wOneTip} onChange={(e) => setWOneTip(e.target.checked)} /> One-Tip One-Hand (Street Rule)
                      </label>
                    )}
                  </div>
                </div>
              )}

              {/* Section 4: Delivery Type & Incoming Batter */}
              <div className="wicket-section" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div>
                  <div className="wicket-section-lbl">Delivery Type</div>
                  <div className="segmented" style={{ width: '100%' }}>
                    {([
                      { id: 'NONE', label: 'Legal Ball' },
                      { id: 'WIDE', label: `Wide (+${rules.widePenaltyRuns})` },
                      { id: 'NO_BALL', label: `No-Ball (+${rules.noBallPenaltyRuns})` },
                    ] as const).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className={`seg-btn ${wExtraType === opt.id ? 'active' : ''}`}
                        style={{ flex: 1 }}
                        onClick={() => setWExtraType(opt.id)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="form-field">
                  <label>Incoming Batter</label>
                  <select value={wIncoming} onChange={(e) => setWIncoming(e.target.value)}>
                    <option value="">Select later / Last man</option>
                    {availableIncoming.map((p) => (
                      <option key={p.playerId} value={p.playerId}>
                        {p.fullName}{state.retiredHurtQueue.includes(p.playerId) ? ' (Returning Retired Hurt)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-field">
                  <label>Note (optional)</label>
                  <input value={wNote} onChange={(e) => setWNote(e.target.value)} placeholder="e.g. diving catch at mid-on, direct hit" />
                </div>
              </div>

              {/* Live Strike Rotation Preview */}
              {wicketStrikePreview && (
                <div className="card-sandal" style={{ padding: '8px 10px', borderRadius: 8, fontSize: 12 }}>
                  <strong>Next ball:</strong> On strike: <strong>{wicketStrikePreview.strikerId === '__NEW__' ? 'New Batter' : resolveName(wicketStrikePreview.strikerId)}</strong> · Non-striker: <strong>{wicketStrikePreview.nonStrikerId === '__NEW__' ? 'New Batter' : resolveName(wicketStrikePreview.nonStrikerId)}</strong>
                  {wType === 'STUMPED' && wExtraType === 'WIDE' && <div className="muted-text" style={{ marginTop: 2 }}>Wide + Stumping: +1 wide run, bowler gets wicket, legal balls unchanged.</div>}
                  {wType === 'CAUGHT' && <div className="muted-text" style={{ marginTop: 2 }}>MCC Law 18.11: New batter takes strike (unless end of over).</div>}
                </div>
              )}

              {/* Footer Actions */}
              <div style={{ display: 'flex', gap: 8, marginTop: 2 }}>
                <button className="btn btn-outline" style={{ flex: 1, height: 40 }} onClick={() => setShowWicketModal(false)}>Cancel</button>
                <button className="btn btn-danger" style={{ flex: 1.5, height: 40, fontSize: 13 }} onClick={confirmWicket}>Confirm Wicket</button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* === EDIT DELIVERY MODAL === */}
      {editToken && (
        <div className="modal-backdrop" onClick={() => setEditToken(null)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <h3 className="h-side" style={{ marginBottom: 8 }}>Edit Delivery {editToken.ballLabel}</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="form-field"><label>Bat Runs</label><input type="number" min={0} max={7} value={editRuns} onChange={(e) => { const v = Number(e.target.value); setEditRuns(v); setEditIsFour(v === 4); setEditIsSix(v === 6); }} /></div>
              <div style={{ display: 'flex', gap: 14, fontSize: 12.5 }}>
                <label style={{ display: 'flex', gap: 5, alignItems: 'center' }}><input type="checkbox" checked={editIsFour} onChange={(e) => setEditIsFour(e.target.checked)} /> Boundary 4</label>
                <label style={{ display: 'flex', gap: 5, alignItems: 'center' }}><input type="checkbox" checked={editIsSix} onChange={(e) => setEditIsSix(e.target.checked)} /> Boundary 6</label>
              </div>
              <div className="form-field"><label>Note</label><input value={editComment} onChange={(e) => setEditComment(e.target.value)} /></div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button className="btn btn-outline" onClick={() => setEditToken(null)}>Cancel</button>
                <button className="btn btn-primary" onClick={saveEdit}>Save &amp; Replay</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* === REPLACE BOWLER MID-OVER MODAL === */}
      {showReplaceBowler && (
        <div className="modal-backdrop" onClick={() => setShowReplaceBowler(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <h3 className="h-side" style={{ marginBottom: 8 }}>Replace Bowler Mid-Over</h3>
            <p className="muted-text" style={{ marginBottom: 10 }}>Remaining legal balls of the current over will be bowled by the replacement bowler.</p>
            <select value={replaceBowlerId} onChange={(e) => setReplaceBowlerId(e.target.value)} style={{ width: '100%', marginBottom: 12 }}>
              <option value="">Select replacement bowler…</option>
              {effBowlPool.filter((p) => p.playerId !== activeBowlerId).map((p) => (
                <option key={p.playerId} value={p.playerId}>{p.fullName}</option>
              ))}
            </select>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button className="btn btn-outline" onClick={() => setShowReplaceBowler(false)}>Cancel</button>
              <button className="btn btn-primary" disabled={!replaceBowlerId} onClick={() => {
                setBowlerOverrideId(replaceBowlerId);
                setShowReplaceBowler(false);
                onNotify(`Bowler replaced with ${resolveName(replaceBowlerId)}`);
              }}>Confirm Replacement</button>
            </div>
          </div>
        </div>
      )}

      {/* === RAIN / DLS MODAL === */}
      {showDlsModal && (
        <div className="modal-backdrop" onClick={() => setShowDlsModal(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <h3 className="h-side" style={{ marginBottom: 8 }}>Rain Interruption / DLS</h3>
            <div className="segmented" style={{ marginBottom: 12 }}>
              <button className={`seg-btn ${dlsMode === 'STANDARD_RESOURCE_ESTIMATE' ? 'active' : ''}`} onClick={() => setDlsMode('STANDARD_RESOURCE_ESTIMATE')}>Standard Est.</button>
              <button className={`seg-btn ${dlsMode === 'MANUAL_OVERRIDE' ? 'active' : ''}`} onClick={() => setDlsMode('MANUAL_OVERRIDE')}>Manual Official</button>
            </div>
            <div className="grid-2" style={{ gap: 8, marginBottom: 10 }}>
              <div className="form-field"><label>Revised Overs</label><input type="number" min={1} max={50} value={dlsRevisedOvers} onChange={(e) => setDlsRevisedOvers(e.target.value)} /></div>
              {dlsMode === 'MANUAL_OVERRIDE' && <div className="form-field"><label>Official Target</label><input type="number" min={1} value={dlsManualTarget} onChange={(e) => setDlsManualTarget(e.target.value)} /></div>}
            </div>
            <button className="btn btn-light" style={{ width: '100%', marginBottom: 10 }} onClick={() => {
              const inn1Runs = inningsList[0] ? replayStoreInnings(inningsList[0], match, players, teams).totalRuns : state.totalRuns;
              setDlsPreview(calculateRainRevision({
                mode: dlsMode, team1Runs: inn1Runs, team1ScheduledOvers: rules.oversPerInnings ?? 20,
                team2RevisedOvers: Number(dlsRevisedOvers) || 10,
                team2WicketsLostAtStoppage: activeRecord.inningsNo === 2 ? state.wicketsLost : 0,
                manualRevisedTarget: dlsManualTarget ? Number(dlsManualTarget) : undefined,
              }));
            }}>Preview Revised Target</button>
            {dlsPreview && (
              <div className="card-sandal" style={{ padding: 10, borderRadius: 8, marginBottom: 10 }}>
                <div className="sub-heading">Revised: {dlsPreview.revisedOvers} ov · Target {dlsPreview.revisedTarget} (Par {dlsPreview.parScore})</div>
                <div className="muted-text">{dlsPreview.disclaimer}</div>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button className="btn btn-outline" onClick={() => setShowDlsModal(false)}>Close</button>
              <button className="btn btn-primary" disabled={!dlsPreview} onClick={() => {
                if (!dlsPreview) return;
                const nextInnings = inningsList.map((i) => i.inningsNo === activeRecord.inningsNo ? { ...i, targetRuns: activeRecord.inningsNo >= 2 ? dlsPreview.revisedTarget : i.targetRuns } : i);
                onUpdateMatch({ ...match, oversPerInnings: dlsPreview.revisedOvers, innings: nextInnings });
                setShowDlsModal(false);
                onNotify(`Target revised: ${dlsPreview.revisedTarget} in ${dlsPreview.revisedOvers} ov`);
              }}>Apply Revision</button>
            </div>
          </div>
        </div>
      )}
      {/* === PLAYER BALL-BY-BALL HISTORY MODAL === */}
      {inspectPlayer && (
        <PlayerBallLogModal
          mode={inspectPlayer.mode}
          playerId={inspectPlayer.playerId}
          allBalls={state.allBallHistory}
          batterLine={state.batters[inspectPlayer.playerId]}
          bowlerLine={state.bowlers[inspectPlayer.playerId]}
          ballsPerOver={rules.ballsPerOver}
          resolveName={resolveName}
          onClose={() => setInspectPlayer(null)}
        />
      )}
    </div>
  );
}
