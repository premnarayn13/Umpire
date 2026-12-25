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

          {/* 2. Large Readable 2-Up Batters Row (Clear Name, Score & ON STRIKE indicator!) */}
          <div className="crease-2up">
            <div className="crease-cell striker" onClick={() => setInspectPlayer({ mode: 'BATTER', playerId: currentStrikerId })} title="Tap to view balls faced">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                <span className="strike-pill">● On Strike</span>
                <span className="batter-name-lg" style={{ color: '#ffffff' }}>
                  {resolveName(currentStrikerId)}
                </span>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div className="batter-score-lg" style={{ color: 'var(--lawn-green)' }}>
                  {strikerStats?.runs ?? 0}*
                </div>
                <div className="batter-balls-sm" style={{ color: '#d8efcb' }}>
                  ({strikerStats?.ballsFaced ?? 0}b)
                </div>
              </div>
            </div>

            <div className="crease-cell nonstriker" onClick={() => { if (!state.lastManSoloMode) setInspectPlayer({ mode: 'BATTER', playerId: currentNonStrikerId }); }} title="Tap to view balls faced">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                <span className="nonstrike-pill">{state.lastManSoloMode ? 'Solo Mode' : 'Non-Striker'}</span>
                <span className="batter-name-lg" style={{ color: 'var(--dark-green)' }}>
                  {state.lastManSoloMode ? 'Last Man' : resolveName(currentNonStrikerId)}
                </span>
              </div>
              {!state.lastManSoloMode && (
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div className="batter-score-lg" style={{ color: 'var(--dark-green)' }}>
                    {nonStrikerStats?.runs ?? 0}
                  </div>
                  <div className="batter-balls-sm" style={{ color: 'var(--moss-green)' }}>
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
