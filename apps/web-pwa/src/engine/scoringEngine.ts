export type ExtraType =
  | 'WIDE'
  | 'NO_BALL'
  | 'BYE'
  | 'LEG_BYE'
  | 'PENALTY_BATTING'
  | 'PENALTY_FIELDING';

export type DismissalType =
  | 'BOWLED'
  | 'CAUGHT'
  | 'CAUGHT_AND_BOWLED'
  | 'LBW'
  | 'STUMPED'
  | 'HIT_WICKET'
  | 'RUN_OUT'
  | 'OBSTRUCTING_FIELD'
  | 'HIT_BALL_TWICE'
  | 'TIMED_OUT'
  | 'RETIRED_OUT'
  | 'RETIRED_HURT';

export interface DismissalMeta {
  label: string;
  creditedToBowler: boolean;
  countsAsTeamWicket: boolean;
  requiresFielder: boolean;
  allowedOnFreeHit: boolean;
  allowedOnWide: boolean;
  allowedOnNoBall: boolean;
}

export const DISMISSAL_MATRIX: Record<DismissalType, DismissalMeta> = {
  BOWLED:            { label: 'Bowled',            creditedToBowler: true,  countsAsTeamWicket: true,  requiresFielder: false, allowedOnFreeHit: false, allowedOnWide: false, allowedOnNoBall: false },
  CAUGHT:            { label: 'Caught',            creditedToBowler: true,  countsAsTeamWicket: true,  requiresFielder: true,  allowedOnFreeHit: false, allowedOnWide: false, allowedOnNoBall: false },
  CAUGHT_AND_BOWLED: { label: 'Caught & Bowled',   creditedToBowler: true,  countsAsTeamWicket: true,  requiresFielder: false, allowedOnFreeHit: false, allowedOnWide: false, allowedOnNoBall: false },
  LBW:               { label: 'LBW',               creditedToBowler: true,  countsAsTeamWicket: true,  requiresFielder: false, allowedOnFreeHit: false, allowedOnWide: false, allowedOnNoBall: false },
  STUMPED:           { label: 'Stumped',           creditedToBowler: true,  countsAsTeamWicket: true,  requiresFielder: true,  allowedOnFreeHit: false, allowedOnWide: true,  allowedOnNoBall: false },
  HIT_WICKET:        { label: 'Hit Wicket',        creditedToBowler: true,  countsAsTeamWicket: true,  requiresFielder: false, allowedOnFreeHit: false, allowedOnWide: true,  allowedOnNoBall: false },
  RUN_OUT:           { label: 'Run Out',           creditedToBowler: false, countsAsTeamWicket: true,  requiresFielder: true,  allowedOnFreeHit: true,  allowedOnWide: true,  allowedOnNoBall: true  },
  OBSTRUCTING_FIELD: { label: 'Obstructing Field', creditedToBowler: false, countsAsTeamWicket: true,  requiresFielder: false, allowedOnFreeHit: true,  allowedOnWide: true,  allowedOnNoBall: true  },
  HIT_BALL_TWICE:    { label: 'Hit Ball Twice',    creditedToBowler: false, countsAsTeamWicket: true,  requiresFielder: false, allowedOnFreeHit: true,  allowedOnWide: false, allowedOnNoBall: true  },
  TIMED_OUT:         { label: 'Timed Out',         creditedToBowler: false, countsAsTeamWicket: true,  requiresFielder: false, allowedOnFreeHit: false, allowedOnWide: false, allowedOnNoBall: false },
  RETIRED_OUT:       { label: 'Retired Out',       creditedToBowler: false, countsAsTeamWicket: true,  requiresFielder: false, allowedOnFreeHit: true,  allowedOnWide: true,  allowedOnNoBall: true  },
  RETIRED_HURT:      { label: 'Retired Hurt',      creditedToBowler: false, countsAsTeamWicket: false, requiresFielder: false, allowedOnFreeHit: true,  allowedOnWide: true,  allowedOnNoBall: true  },
};

export interface EngineRules {
  format: string;
  inningsCount: number;
  oversPerInnings: number | null;
  ballsPerOver: number;
  playersPerTeam: number;
  maxWickets: number;
  allowConsecutiveOvers: boolean;
  maxOversPerBowler: number | null;
  widePenaltyRuns: number;
  noBallPenaltyRuns: number;
  freeHitEnabled: boolean;
  freeHitOnWideOfFreeHit: boolean;
  mcc2022NewBatterTakesStrikeOnCatch: boolean;
  customStreetEnabled: boolean;
  oneTipOneHandOut: boolean;
  lastManBatting: boolean;
  retireAtScore: number | null;
}

export interface ExtraInput {
  type: ExtraType;
  penaltyRuns: number;
  runPart: number;
}

export interface WicketInput {
  playerOutId: string;
  dismissalType: DismissalType;
  fielder1Id?: string;
  fielder2Id?: string;
  endDismissed?: 'STRIKER' | 'NON_STRIKER';
  incomingBatterId?: string;
  oneTipOneHand?: boolean;
  isDirectHit?: boolean;
  note?: string;
}

export interface DeliveryEvent {
  clientEventId: string;
  strikerId: string;
  nonStrikerId: string;
  bowlerId: string;
  batRuns: number;
  isBoundaryFour: boolean;
  isBoundarySix: boolean;
  completedRuns: number;
  battersCrossed: boolean;
  isOverthrow: boolean;
  isDeadBall: boolean;
  extras: ExtraInput[];
  wicket?: WicketInput | null;
  manualCommentary?: string;
  recordedAt?: string;
}

export interface BatterLine {
  playerId: string;
  runs: number;
  ballsFaced: number;
  fours: number;
  sixes: number;
  dots: number;
  out: boolean;
  retiredHurt: boolean;
  dismissalText: string | null;
}

export interface BowlerLine {
  playerId: string;
  legalBalls: number;
  maidens: number;
  runsConceded: number;
  wickets: number;
  wides: number;
  noBalls: number;
  dots: number;
  foursConceded: number;
  sixesConceded: number;
}

export interface PartnershipRecord {
  wicketNo: number;
  batterAId: string;
  batterBId: string;
  runs: number;
  legalBalls: number;
  batterARuns: number;
  batterBRuns: number;
  extrasRuns: number;
  active: boolean;
  startedBall: number;
  endedBall: number | null;
}

export interface FallOfWicketRecord {
  wicketNo: number;
  playerOutId: string;
  teamScore: number;
  legalBalls: number;
  clientEventId: string;
}

export interface OverBallToken {
  clientEventId: string;
  label: string;
  kind: 'DOT' | 'RUN' | 'FOUR' | 'SIX' | 'WICKET' | 'WIDE' | 'NO_BALL' | 'BYE' | 'LEG_BYE' | 'DEAD_BALL' | 'PENALTY';
  teamRuns: number;
  batRuns: number;
  legal: boolean;
  overNumber: number;
  ballLabel: string;
  commentary: string;
  strikerId: string;
  bowlerId: string;
  isWide?: boolean;
  isNoBall?: boolean;
  isFour?: boolean;
  isSix?: boolean;
}

export interface OverSummary {
  overNumber: number;
  bowlerId: string;
  runs: number;
  wickets: number;
  tokens: OverBallToken[];
}

export interface AuditEntry {
  auditId: string;
  action: 'UNDO_LAST' | 'EDIT_DELIVERY' | 'SWAP_STRIKE' | 'DECLARE' | 'REPLACE_BOWLER';
  label: string;
  timestamp: string;
}

export interface InningsState {
  inningsId: string;
  inningsNo: number;
  battingTeamId: string;
  bowlingTeamId: string;
  status: 'LIVE' | 'COMPLETED' | 'DECLARED';
  endReason: 'TARGET_REACHED' | 'ALL_OUT' | 'OVERS_COMPLETED' | 'DECLARED' | null;
  targetRuns: number | null;
  seqNo: number;
  totalRuns: number;
  wicketsLost: number;
  legalBalls: number;
  currentOverLegalBalls: number;
  currentOverBowlerRuns: number;
  currentOverHistory: OverBallToken[];
  allBallHistory: OverBallToken[];
  overSummaries: OverSummary[];
  strikerId: string;
  nonStrikerId: string;
  currentBowlerId: string | null;
  lastCompletedBowlerId: string | null;
  awaitingNewBatter: boolean;
  awaitingNewBowler: boolean;
  nextBallFreeHit: boolean;
  lastManSoloMode: boolean;
  extras: {
    wides: number;
    noBalls: number;
    byes: number;
    legByes: number;
    penalties: number;
  };
  batters: Record<string, BatterLine>;
  bowlers: Record<string, BowlerLine>;
  partnerships: PartnershipRecord[];
  fallOfWickets: FallOfWicketRecord[];
  retiredHurtQueue: string[];
  warnings: string[];
}

export type NameResolver = (id?: string | null) => string;

export function effectiveMaxWickets(rules: EngineRules): number {
  return rules.customStreetEnabled && rules.lastManBatting ? rules.playersPerTeam : rules.maxWickets;
}

export function formatOvers(legalBalls: number, ballsPerOver = 6): string {
  const completed = Math.floor(legalBalls / ballsPerOver);
  const rem = legalBalls % ballsPerOver;
  return `${completed}.${rem}`;
}

export function currentRunRate(totalRuns: number, legalBalls: number, ballsPerOver = 6): number {
  return legalBalls <= 0 ? 0 : (totalRuns * ballsPerOver) / legalBalls;
}

export function requiredRunRate(
  targetRuns: number | null,
  totalRuns: number,
  legalBalls: number,
  quotaBalls: number | null,
  ballsPerOver = 6
): number | null {
  if (targetRuns === null || quotaBalls === null) return null;
  const rem = quotaBalls - legalBalls;
  if (rem <= 0) return null;
  return (Math.max(0, targetRuns - totalRuns) * ballsPerOver) / rem;
}

export function projectedScore(totalRuns: number, legalBalls: number, quotaBalls: number | null, ballsPerOver = 6): number | null {
  if (quotaBalls === null || legalBalls < ballsPerOver) return null;
  return Math.round((totalRuns / legalBalls) * quotaBalls);
}

export function isReconciled(state: InningsState): boolean {
  const batSum = Object.values(state.batters).reduce((acc, b) => acc + b.runs, 0);
  const extSum = state.extras.wides + state.extras.noBalls + state.extras.byes + state.extras.legByes + state.extras.penalties;
  return state.totalRuns === batSum + extSum;
}

export function emptyBatter(playerId: string): BatterLine {
  return { playerId, runs: 0, ballsFaced: 0, fours: 0, sixes: 0, dots: 0, out: false, retiredHurt: false, dismissalText: null };
}

export function emptyBowler(playerId: string): BowlerLine {
  return { playerId, legalBalls: 0, maidens: 0, runsConceded: 0, wickets: 0, wides: 0, noBalls: 0, dots: 0, foursConceded: 0, sixesConceded: 0 };
}

export function createInitialInningsState(opts: {
  inningsId: string;
  inningsNo: number;
  battingTeamId: string;
  bowlingTeamId: string;
  targetRuns: number | null;
  openingStrikerId: string;
  openingNonStrikerId: string;
  openingBowlerId: string;
}): InningsState {
  return {
    inningsId: opts.inningsId,
    inningsNo: opts.inningsNo,
    battingTeamId: opts.battingTeamId,
    bowlingTeamId: opts.bowlingTeamId,
    status: 'LIVE',
    endReason: null,
    targetRuns: opts.targetRuns,
    seqNo: 0,
    totalRuns: 0,
    wicketsLost: 0,
    legalBalls: 0,
    currentOverLegalBalls: 0,
    currentOverBowlerRuns: 0,
    currentOverHistory: [],
    allBallHistory: [],
    overSummaries: [],
    strikerId: opts.openingStrikerId,
    nonStrikerId: opts.openingNonStrikerId,
    currentBowlerId: opts.openingBowlerId,
    lastCompletedBowlerId: null,
    awaitingNewBatter: false,
    awaitingNewBowler: false,
    nextBallFreeHit: false,
    lastManSoloMode: false,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalties: 0 },
    batters: {
      [opts.openingStrikerId]: emptyBatter(opts.openingStrikerId),
      [opts.openingNonStrikerId]: emptyBatter(opts.openingNonStrikerId),
    },
    bowlers: {
      [opts.openingBowlerId]: emptyBowler(opts.openingBowlerId),
    },
    partnerships: [{
      wicketNo: 1,
      batterAId: opts.openingStrikerId,
      batterBId: opts.openingNonStrikerId,
      runs: 0,
      legalBalls: 0,
      batterARuns: 0,
      batterBRuns: 0,
      extrasRuns: 0,
      active: true,
      startedBall: 0,
      endedBall: null,
    }],
    fallOfWickets: [],
    retiredHurtQueue: [],
    warnings: [],
  };
}

function formatDismissal(w: WicketInput, bowlerId: string, resolveName: NameResolver): string {
  const b = resolveName(bowlerId);
  const f1 = resolveName(w.fielder1Id);
  const f2 = resolveName(w.fielder2Id);
  const suffix = w.note?.trim() ? ` [${w.note.trim()}]` : '';
  switch (w.dismissalType) {
    case 'BOWLED': return `b ${b}${suffix}`;
    case 'CAUGHT': return `${w.oneTipOneHand ? 'c (1T1H)' : 'c'} ${f1} b ${b}${suffix}`;
    case 'CAUGHT_AND_BOWLED': return `c & b ${b}${suffix}`;
    case 'LBW': return `lbw b ${b}${suffix}`;
    case 'STUMPED': return `st ${f1} b ${b}${suffix}`;
    case 'HIT_WICKET': return `hit wicket b ${b}${suffix}`;
    case 'RUN_OUT':
      if (w.isDirectHit) return `run out (Direct Hit — ${f1})${suffix}`;
      return w.fielder2Id ? `run out (${f1} / ${f2})${suffix}` : `run out (${f1})${suffix}`;
    case 'OBSTRUCTING_FIELD': return `obstructing the field${suffix}`;
    case 'HIT_BALL_TWICE': return `hit the ball twice${suffix}`;
    case 'TIMED_OUT': return `timed out${suffix}`;
    case 'RETIRED_OUT': return `retired out${suffix}`;
    case 'RETIRED_HURT': return `retired hurt${suffix}`;
  }
}

export function computeNextStrike(opts: {
  strikerId: string;
  nonStrikerId: string;
  completedRuns: number;
  isBoundaryFour: boolean;
  isBoundarySix: boolean;
  isOverthrow: boolean;
  battersCrossed: boolean;
  wicket?: WicketInput | null;
  mcc2022NewBatterTakesStrikeOnCatch: boolean;
  endOfOver: boolean;
  lastManSoloMode: boolean;
}): { strikerId: string; nonStrikerId: string } {
  if (opts.lastManSoloMode) {
    return { strikerId: opts.strikerId, nonStrikerId: opts.strikerId };
  }
  let s = opts.strikerId;
  let ns = opts.nonStrikerId;

  if (opts.wicket) {
    const incoming = opts.wicket.incomingBatterId ?? '__PENDING__';
    const outIsStriker = opts.wicket.playerOutId === opts.strikerId;
    const survivor = outIsStriker ? opts.nonStrikerId : opts.strikerId;
    const t = opts.wicket.dismissalType;

    if (t === 'CAUGHT' || t === 'CAUGHT_AND_BOWLED') {
      if (opts.mcc2022NewBatterTakesStrikeOnCatch || !opts.battersCrossed) {
        s = incoming; ns = survivor;
      } else {
        s = survivor; ns = incoming;
      }
    } else if (t === 'BOWLED' || t === 'LBW' || t === 'STUMPED' || t === 'HIT_WICKET' || t === 'HIT_BALL_TWICE') {
      s = incoming; ns = survivor;
    } else if (t === 'RUN_OUT') {
      let survivorAtStriker: boolean;
      if (opts.wicket.endDismissed) {
        survivorAtStriker = opts.wicket.endDismissed === 'NON_STRIKER';
      } else {
        const crossedTotal = (opts.completedRuns % 2 === 1) !== opts.battersCrossed;
        survivorAtStriker = outIsStriker ? crossedTotal : !crossedTotal;
      }
      if (survivorAtStriker) { s = survivor; ns = incoming; }
      else { s = incoming; ns = survivor; }
    } else {
      if (outIsStriker) { s = incoming; ns = survivor; }
      else { s = survivor; ns = incoming; }
    }
  } else {
    const runsForSwap = opts.isOverthrow || (!opts.isBoundaryFour && !opts.isBoundarySix) ? opts.completedRuns : 0;
    if (Math.abs(runsForSwap) % 2 === 1) {
      [s, ns] = [ns, s];
    }
  }

  if (opts.endOfOver) {
    [s, ns] = [ns, s];
  }

  return { strikerId: s, nonStrikerId: ns };
}

export type ApplyResult =
  | { ok: true; state: InningsState; commentary: string }
  | { ok: false; code: string; message: string };

export function applyDelivery(
  current: InningsState,
  input: DeliveryEvent,
  rules: EngineRules,
  resolveName: NameResolver = (id) => id ?? 'Player'
): ApplyResult {
  if (current.status !== 'LIVE') {
    return { ok: false, code: 'INNINGS_NOT_LIVE', message: `Innings is ${current.status}.` };
  }
  if (current.awaitingNewBatter) {
    return { ok: false, code: 'AWAITING_NEW_BATTER', message: 'Select the incoming batter first.' };
  }
  if (current.awaitingNewBowler && input.bowlerId === current.lastCompletedBowlerId && !rules.allowConsecutiveOvers) {
    return { ok: false, code: 'CONSECUTIVE_BOWLER', message: 'Same bowler cannot bowl consecutive overs.' };
  }
  const prevBowler = current.bowlers[input.bowlerId] ?? emptyBowler(input.bowlerId);
  if (rules.maxOversPerBowler !== null && prevBowler.legalBalls >= rules.maxOversPerBowler * rules.ballsPerOver) {
    return { ok: false, code: 'BOWLER_MAX_OVERS_EXCEEDED', message: 'Bowler has completed maximum overs quota.' };
  }

  const overNo = Math.floor(current.legalBalls / rules.ballsPerOver);
  const ballLabel = `${overNo}.${current.currentOverLegalBalls + (input.isDeadBall ? 0 : 1)}`;

  // Dead ball short-circuit (preserves Free Hit)
  if (input.isDeadBall) {
    const token: OverBallToken = {
      clientEventId: input.clientEventId,
      label: 'DB',
      kind: 'DEAD_BALL',
      teamRuns: 0,
      batRuns: 0,
      legal: false,
      overNumber: overNo,
      ballLabel,
      strikerId: input.strikerId,
      bowlerId: input.bowlerId,
      commentary: input.manualCommentary || `${resolveName(input.bowlerId)} to ${resolveName(input.strikerId)}, dead ball.`,
    };
    return {
      ok: true,
      commentary: token.commentary,
      state: {
        ...current,
        seqNo: current.seqNo + 1,
        currentBowlerId: input.bowlerId,
        awaitingNewBowler: false,
        currentOverHistory: [...current.currentOverHistory, token],
        allBallHistory: [token, ...current.allBallHistory],
      },
    };
  }

  // Classify extras
  let hasWide = false;
  let hasNoBall = false;
  let wideRuns = 0, nbPenalty = 0, byeRuns = 0, legByeRuns = 0, penaltyRuns = 0;
  let bowlerExtraRuns = 0;
  let physicalExtraRuns = 0;

  for (const ex of input.extras) {
    const tot = ex.penaltyRuns + ex.runPart;
    if (ex.type === 'WIDE') {
      hasWide = true;
      wideRuns += tot;
      bowlerExtraRuns += tot;
      physicalExtraRuns += ex.runPart;
    } else if (ex.type === 'NO_BALL') {
      hasNoBall = true;
      const p = ex.penaltyRuns > 0 ? ex.penaltyRuns : rules.noBallPenaltyRuns;
      nbPenalty += p;
      bowlerExtraRuns += p;
      physicalExtraRuns += ex.runPart;
    } else if (ex.type === 'BYE') {
      byeRuns += tot;
      physicalExtraRuns += ex.runPart;
    } else if (ex.type === 'LEG_BYE') {
      legByeRuns += tot;
      physicalExtraRuns += ex.runPart;
    } else {
      penaltyRuns += tot;
    }
  }

  const isLegal = !hasWide && !hasNoBall;
  const wasFreeHit = current.nextBallFreeHit;
  const wicket = input.wicket ?? null;

  // Validate dismissal matrix
  if (wicket) {
    const meta = DISMISSAL_MATRIX[wicket.dismissalType];
    if (wasFreeHit && !meta.allowedOnFreeHit) {
      return { ok: false, code: 'INVALID_DISMISSAL_ON_FREE_HIT', message: `${meta.label} is not allowed on a Free Hit.` };
    }
    if (hasWide && !meta.allowedOnWide) {
      return { ok: false, code: 'INVALID_DISMISSAL_ON_WIDE', message: `${meta.label} is not allowed on a Wide.` };
    }
    if (hasNoBall && !meta.allowedOnNoBall) {
      return { ok: false, code: 'INVALID_DISMISSAL_ON_NO_BALL', message: `${meta.label} is not allowed on a No-Ball.` };
    }
  }

  const extraTotal = wideRuns + nbPenalty + byeRuns + legByeRuns + penaltyRuns;
  const teamRunsAdded = input.batRuns + extraTotal;
  const bowlerRunsAdded = input.batRuns + bowlerExtraRuns;

  // Batter stats (No-ball counts ball faced; Wide does not)
  const batters = { ...current.batters };
  const sLine = batters[input.strikerId] ?? emptyBatter(input.strikerId);
  if (!batters[input.nonStrikerId]) batters[input.nonStrikerId] = emptyBatter(input.nonStrikerId);

  batters[input.strikerId] = {
    ...sLine,
    runs: sLine.runs + input.batRuns,
    ballsFaced: sLine.ballsFaced + (hasWide ? 0 : 1),
    fours: sLine.fours + (input.isBoundaryFour ? 1 : 0),
    sixes: sLine.sixes + (input.isBoundarySix ? 1 : 0),
    dots: sLine.dots + (!hasWide && input.batRuns === 0 ? 1 : 0),
    retiredHurt: false,
  };

  // Bowler stats
  const bowlers = { ...current.bowlers };
  const newLegalBalls = current.legalBalls + (isLegal ? 1 : 0);
  const newOverLegal = current.currentOverLegalBalls + (isLegal ? 1 : 0);
  const newOverBowlerRuns = current.currentOverBowlerRuns + bowlerRunsAdded;
  const overCompleted = isLegal && newOverLegal === rules.ballsPerOver;
  const bowlerWicket = wicket ? DISMISSAL_MATRIX[wicket.dismissalType].creditedToBowler : false;

  bowlers[input.bowlerId] = {
    ...prevBowler,
    legalBalls: prevBowler.legalBalls + (isLegal ? 1 : 0),
    maidens: prevBowler.maidens + (overCompleted && newOverBowlerRuns === 0 ? 1 : 0),
    runsConceded: prevBowler.runsConceded + bowlerRunsAdded,
    wickets: prevBowler.wickets + (bowlerWicket ? 1 : 0),
    wides: prevBowler.wides + (hasWide ? 1 : 0),
    noBalls: prevBowler.noBalls + (hasNoBall ? 1 : 0),
    dots: prevBowler.dots + (isLegal && bowlerRunsAdded === 0 ? 1 : 0),
    foursConceded: prevBowler.foursConceded + (input.isBoundaryFour ? 1 : 0),
    sixesConceded: prevBowler.sixesConceded + (input.isBoundarySix ? 1 : 0),
  };

  const nextExtras = {
    wides: current.extras.wides + wideRuns,
    noBalls: current.extras.noBalls + nbPenalty,
    byes: current.extras.byes + byeRuns,
    legByes: current.extras.legByes + legByeRuns,
    penalties: current.extras.penalties + penaltyRuns,
  };

  const newTotalRuns = current.totalRuns + teamRunsAdded;
  let newWicketsLost = current.wicketsLost;
  const fow = [...current.fallOfWickets];
  const partnerships = current.partnerships.map((p) => ({ ...p }));
  let retiredQueue = [...current.retiredHurtQueue];
  const warnings: string[] = [];

  if (partnerships.length > 0) {
    const active = partnerships[partnerships.length - 1];
    active.runs += teamRunsAdded;
    active.legalBalls += isLegal ? 1 : 0;
    active.extrasRuns += extraTotal;
    if (input.strikerId === active.batterAId) active.batterARuns += input.batRuns;
    else if (input.strikerId === active.batterBId) active.batterBRuns += input.batRuns;
  }

  let awaitingNewBatter = false;
  let lastManSoloMode = current.lastManSoloMode;

  if (wicket) {
    const outLine = batters[wicket.playerOutId] ?? emptyBatter(wicket.playerOutId);
    const dText = formatDismissal(wicket, input.bowlerId, resolveName);
    if (wicket.dismissalType === 'RETIRED_HURT') {
      batters[wicket.playerOutId] = { ...outLine, out: false, retiredHurt: true, dismissalText: 'retired hurt' };
      if (!retiredQueue.includes(wicket.playerOutId)) retiredQueue.push(wicket.playerOutId);
    } else {
      newWicketsLost += 1;
      batters[wicket.playerOutId] = { ...outLine, out: true, retiredHurt: false, dismissalText: dText };
      fow.push({
        wicketNo: newWicketsLost,
        playerOutId: wicket.playerOutId,
        teamScore: newTotalRuns,
        legalBalls: newLegalBalls,
        clientEventId: input.clientEventId,
      });
    }

    if (partnerships.length > 0) {
      const closed = partnerships[partnerships.length - 1];
      closed.active = false;
      closed.endedBall = newLegalBalls;
    }

    const maxW = effectiveMaxWickets(rules);
    if (rules.customStreetEnabled && rules.lastManBatting && newWicketsLost === rules.playersPerTeam - 1 && !lastManSoloMode) {
      lastManSoloMode = true;
    } else if (!wicket.incomingBatterId && newWicketsLost < maxW) {
      awaitingNewBatter = true;
    } else if (wicket.incomingBatterId && newWicketsLost < maxW) {
      if (!batters[wicket.incomingBatterId]) batters[wicket.incomingBatterId] = emptyBatter(wicket.incomingBatterId);
      retiredQueue = retiredQueue.filter((id) => id !== wicket.incomingBatterId);
      const survivor = wicket.playerOutId === input.strikerId ? input.nonStrikerId : input.strikerId;
      partnerships.push({
        wicketNo: newWicketsLost + 1,
        batterAId: survivor,
        batterBId: wicket.incomingBatterId,
        runs: 0,
        legalBalls: 0,
        batterARuns: 0,
        batterBRuns: 0,
        extrasRuns: 0,
        active: true,
        startedBall: newLegalBalls,
        endedBall: null,
      });
    }
  }

  // Retire-at-score street prompt
  if (rules.customStreetEnabled && rules.retireAtScore !== null) {
    const after = batters[input.strikerId];
    if (after && !after.out && after.runs >= rules.retireAtScore && sLine.runs < rules.retireAtScore) {
      warnings.push(`${resolveName(input.strikerId)} reached ${rules.retireAtScore} — mandatory retire rule triggered.`);
    }
  }

  let nextFreeHit = false;
  if (rules.freeHitEnabled) {
    if (hasNoBall) nextFreeHit = true;
    else if (wasFreeHit && hasWide && rules.freeHitOnWideOfFreeHit) nextFreeHit = true;
  }

  const runsForStrike = input.completedRuns > 0 ? input.completedRuns : (physicalExtraRuns > 0 ? physicalExtraRuns : input.batRuns);
  const crease = computeNextStrike({
    strikerId: input.strikerId,
    nonStrikerId: input.nonStrikerId,
    completedRuns: runsForStrike,
    isBoundaryFour: input.isBoundaryFour,
    isBoundarySix: input.isBoundarySix,
    isOverthrow: input.isOverthrow,
    battersCrossed: input.battersCrossed,
    wicket,
    mcc2022NewBatterTakesStrikeOnCatch: rules.mcc2022NewBatterTakesStrikeOnCatch,
    endOfOver: overCompleted,
    lastManSoloMode,
  });

  // Check innings completion FIRST
  const quotaBalls = rules.oversPerInnings === null ? null : rules.oversPerInnings * rules.ballsPerOver;
  let status: InningsState['status'] = current.status;
  let endReason: InningsState['endReason'] = null;
  if (current.targetRuns !== null && newTotalRuns >= current.targetRuns) {
    status = 'COMPLETED'; endReason = 'TARGET_REACHED'; awaitingNewBatter = false;
  } else if (newWicketsLost >= effectiveMaxWickets(rules)) {
    status = 'COMPLETED'; endReason = 'ALL_OUT'; awaitingNewBatter = false;
  } else if (quotaBalls !== null && newLegalBalls >= quotaBalls) {
    status = 'COMPLETED'; endReason = 'OVERS_COMPLETED'; awaitingNewBatter = false;
  }

  const awaitingNewBowler = overCompleted && status === 'LIVE';

  const label = wicket
    ? `${hasWide ? 'WD+' : hasNoBall ? 'NB+' : ''}W`
    : hasWide
      ? (teamRunsAdded > 1 ? `WD+${teamRunsAdded - 1}` : 'WD')
      : hasNoBall
        ? (teamRunsAdded > 1 ? `NB+${teamRunsAdded - 1}` : 'NB')
        : byeRuns > 0 ? `B${byeRuns}`
        : legByeRuns > 0 ? `LB${legByeRuns}`
        : penaltyRuns > 0 && input.batRuns === 0 ? `P+${penaltyRuns}`
        : String(teamRunsAdded);

  const kind: OverBallToken['kind'] = wicket ? 'WICKET'
    : hasWide ? 'WIDE'
    : hasNoBall ? 'NO_BALL'
    : byeRuns > 0 ? 'BYE'
    : legByeRuns > 0 ? 'LEG_BYE'
    : penaltyRuns > 0 && input.batRuns === 0 ? 'PENALTY'
    : input.isBoundarySix ? 'SIX'
    : input.isBoundaryFour ? 'FOUR'
    : teamRunsAdded === 0 ? 'DOT' : 'RUN';

  const bName = resolveName(input.bowlerId);
  const sName = resolveName(input.strikerId);
  let autoText = '';
  if (wicket) {
    const outName = resolveName(wicket.playerOutId);
    const outScore = batters[wicket.playerOutId]?.runs ?? 0;
    const outBalls = batters[wicket.playerOutId]?.ballsFaced ?? 0;
    autoText = `WICKET! ${outName} ${formatDismissal(wicket, input.bowlerId, resolveName)} ${outScore} (${outBalls}).`;
  } else if (hasWide) {
    autoText = `WIDE! ${bName} to ${sName}, +${teamRunsAdded} extra(s).`;
  } else if (hasNoBall) {
    autoText = `NO BALL! ${bName} to ${sName}, ${input.batRuns} off the bat${rules.freeHitEnabled ? ' — FREE HIT coming up!' : '.'}`;
  } else if (byeRuns > 0) {
    autoText = `${bName} to ${sName}, ${byeRuns} bye(s).`;
  } else if (legByeRuns > 0) {
    autoText = `${bName} to ${sName}, ${legByeRuns} leg bye(s).`;
  } else if (input.isBoundarySix) {
    autoText = `SIX! ${sName} launches ${bName} over the boundary!`;
  } else if (input.isBoundaryFour) {
    autoText = `FOUR! ${sName} punches ${bName} to the fence.`;
  } else if (teamRunsAdded === 0) {
    autoText = `${bName} to ${sName}, no run.`;
  } else {
    autoText = `${bName} to ${sName}, ${teamRunsAdded} run${teamRunsAdded === 1 ? '' : 's'}.`;
  }

  if (status === 'LIVE' && batters[input.strikerId].runs >= 50 && sLine.runs < 50) {
    autoText += ` MILESTONE: ${sName} reaches 50 (${batters[input.strikerId].ballsFaced})!`;
  } else if (status === 'LIVE' && batters[input.strikerId].runs >= 100 && sLine.runs < 100) {
    autoText += ` CENTURY: ${sName} brings up 100 (${batters[input.strikerId].ballsFaced})!`;
  }

  if (status === 'COMPLETED') {
    autoText += ` Innings ends at ${newTotalRuns}/${newWicketsLost} (${formatOvers(newLegalBalls, rules.ballsPerOver)} ov).`;
  } else if (overCompleted) {
    autoText += ` End of over ${newLegalBalls / rules.ballsPerOver}.`;
  }

  const commentary = input.manualCommentary ? `${input.manualCommentary} — ${autoText}` : autoText;

  const token: OverBallToken = {
    clientEventId: input.clientEventId,
    label,
    kind,
    teamRuns: teamRunsAdded,
    batRuns: input.batRuns,
    legal: isLegal,
    overNumber: overNo,
    ballLabel: `${overNo}.${isLegal ? current.currentOverLegalBalls + 1 : current.currentOverLegalBalls}`,
    commentary,
    strikerId: input.strikerId,
    bowlerId: input.bowlerId,
    isWide: hasWide,
    isNoBall: hasNoBall,
    isFour: input.isBoundaryFour,
    isSix: input.isBoundarySix,
  };

  const overTokensNow = [...current.currentOverHistory, token];
  const overSummaries = [...current.overSummaries];
  if (overCompleted) {
    overSummaries.push({
      overNumber: overNo + 1,
      bowlerId: input.bowlerId,
      runs: overTokensNow.reduce((acc, t) => acc + t.teamRuns, 0),
      wickets: overTokensNow.filter((t) => t.kind === 'WICKET').length,
      tokens: overTokensNow,
    });
  } else if (status === 'COMPLETED') {
    overSummaries.push({
      overNumber: overNo + 1,
      bowlerId: input.bowlerId,
      runs: overTokensNow.reduce((acc, t) => acc + t.teamRuns, 0),
      wickets: overTokensNow.filter((t) => t.kind === 'WICKET').length,
      tokens: overTokensNow,
    });
  }

  return {
    ok: true,
    commentary,
    state: {
      ...current,
      status,
      endReason,
      seqNo: current.seqNo + 1,
      totalRuns: newTotalRuns,
      wicketsLost: newWicketsLost,
      legalBalls: newLegalBalls,
      currentOverLegalBalls: overCompleted ? 0 : newOverLegal,
      currentOverBowlerRuns: overCompleted ? 0 : newOverBowlerRuns,
      currentOverHistory: overCompleted ? [] : overTokensNow,
      allBallHistory: [token, ...current.allBallHistory],
      overSummaries,
      strikerId: crease.strikerId,
      nonStrikerId: crease.nonStrikerId,
      currentBowlerId: overCompleted ? null : input.bowlerId,
      lastCompletedBowlerId: overCompleted ? input.bowlerId : current.lastCompletedBowlerId,
      awaitingNewBatter,
      awaitingNewBowler,
      nextBallFreeHit: nextFreeHit,
      lastManSoloMode,
      extras: nextExtras,
      batters,
      bowlers,
      partnerships,
      fallOfWickets: fow,
      retiredHurtQueue: retiredQueue,
      warnings,
    },
  };
}

export function replayInnings(
  initialState: InningsState,
  events: DeliveryEvent[],
  rules: EngineRules,
  resolveName: NameResolver
): ApplyResult {
  let state = initialState;
  let lastCommentary = '';
  for (const ev of events) {
    const res = applyDelivery(state, ev, rules, resolveName);
    if (!res.ok) return res;
    state = res.state;
    lastCommentary = res.commentary;
  }
  return { ok: true, state, commentary: lastCommentary };
}

export function evaluateMatchResult(opts: {
  teamAName: string;
  teamBName: string;
  teamARuns: number;
  teamBRuns: number;
  teamBWicketsLost: number;
  maxWickets: number;
  ballsRemaining: number;
}): { type: 'RUNS' | 'WICKETS' | 'TIE'; summary: string } {
  if (opts.teamBRuns > opts.teamARuns) {
    const wk = Math.max(0, opts.maxWickets - opts.teamBWicketsLost);
    return {
      type: 'WICKETS',
      summary: `${opts.teamBName} won by ${wk} wicket${wk === 1 ? '' : 's'} (${opts.ballsRemaining} ball${opts.ballsRemaining === 1 ? '' : 's'} left)`,
    };
  }
  if (opts.teamARuns > opts.teamBRuns) {
    const diff = opts.teamARuns - opts.teamBRuns;
    return { type: 'RUNS', summary: `${opts.teamAName} won by ${diff} run${diff === 1 ? '' : 's'}` };
  }
  return { type: 'TIE', summary: 'Match tied' };
}

