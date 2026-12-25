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
