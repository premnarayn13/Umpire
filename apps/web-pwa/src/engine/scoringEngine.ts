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
