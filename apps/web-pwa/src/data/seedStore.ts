import { MatchRecord, Player, Team, Tournament, UserSession } from './types';
import { makeSampleEvents } from '../engine/matchHelpers';

export const initialPlayers: Player[] = [
  { playerId: 'p1', fullName: 'Arjun Karthik', jerseyNumber: 7, battingStyle: 'RIGHT_HAND', bowlingStyle: 'RIGHT_ARM_MEDIUM', primaryRole: 'ALL_ROUNDER', matches: 34, runs: 1184, strikeRate: 146.2, wickets: 28, economy: 6.45, highScore: '86*' },
  { playerId: 'p2', fullName: 'Vivek Sundaram', jerseyNumber: 18, battingStyle: 'RIGHT_HAND', bowlingStyle: 'NONE', primaryRole: 'BATTER', matches: 41, runs: 1642, strikeRate: 138.9, wickets: 0, economy: 0, highScore: '104' },
  { playerId: 'p3', fullName: 'Pranav Nair', jerseyNumber: 24, battingStyle: 'LEFT_HAND', bowlingStyle: 'LEFT_ARM_ORTHODOX', primaryRole: 'ALL_ROUNDER', matches: 29, runs: 620, strikeRate: 129.4, wickets: 39, economy: 5.92, highScore: '61' },
  { playerId: 'p4', fullName: 'Rohan Menon', jerseyNumber: 1, battingStyle: 'RIGHT_HAND', bowlingStyle: 'NONE', primaryRole: 'WICKETKEEPER', matches: 32, runs: 890, strikeRate: 133.1, wickets: 0, economy: 0, highScore: '74*' },
  { playerId: 'p5', fullName: 'Siddharth Rao', jerseyNumber: 93, battingStyle: 'RIGHT_HAND', bowlingStyle: 'RIGHT_ARM_FAST', primaryRole: 'BOWLER', matches: 27, runs: 148, strikeRate: 102.0, wickets: 46, economy: 6.18, highScore: '23' },
  { playerId: 'p6', fullName: 'Karthik Iyer', jerseyNumber: 12, battingStyle: 'LEFT_HAND', bowlingStyle: 'RIGHT_ARM_OFF_SPIN', primaryRole: 'ALL_ROUNDER', matches: 22, runs: 540, strikeRate: 141.0, wickets: 17, economy: 6.80, highScore: '67' },
  { playerId: 'p7', fullName: 'Devansh Sharma', jerseyNumber: 45, battingStyle: 'RIGHT_HAND', bowlingStyle: 'NONE', primaryRole: 'BATTER', matches: 38, runs: 1320, strikeRate: 152.3, wickets: 2, economy: 8.5, highScore: '92*' },
  { playerId: 'p8', fullName: 'Aarav Patel', jerseyNumber: 9, battingStyle: 'LEFT_HAND', bowlingStyle: 'LEFT_ARM_FAST', primaryRole: 'BOWLER', matches: 25, runs: 195, strikeRate: 118.2, wickets: 41, economy: 6.02, highScore: '28*' },
  { playerId: 'p9', fullName: 'Harsh Verma', jerseyNumber: 33, battingStyle: 'RIGHT_HAND', bowlingStyle: 'RIGHT_ARM_LEG_SPIN', primaryRole: 'BOWLER', matches: 30, runs: 210, strikeRate: 110.4, wickets: 37, economy: 6.72, highScore: '31' },
  { playerId: 'p10', fullName: 'Kunal Deshmukh', jerseyNumber: 14, battingStyle: 'RIGHT_HAND', bowlingStyle: 'RIGHT_ARM_MEDIUM', primaryRole: 'WICKETKEEPER', matches: 26, runs: 730, strikeRate: 128.8, wickets: 1, economy: 7.0, highScore: '68' },
  { playerId: 'p11', fullName: 'Nikhil Joshi', jerseyNumber: 21, battingStyle: 'RIGHT_HAND', bowlingStyle: 'RIGHT_ARM_OFF_SPIN', primaryRole: 'ALL_ROUNDER', matches: 31, runs: 812, strikeRate: 135.4, wickets: 24, economy: 6.55, highScore: '79' },
  { playerId: 'p12', fullName: 'Manish Pillai', jerseyNumber: 55, battingStyle: 'LEFT_HAND', bowlingStyle: 'LEFT_ARM_MEDIUM', primaryRole: 'BOWLER', matches: 19, runs: 96, strikeRate: 98.0, wickets: 29, economy: 6.91, highScore: '19' },
];

export const initialTeams: Team[] = [
  {
    teamId: 't1',
    name: 'Emerald Warriors',
    shortName: 'EMW',
    homeGround: 'Marina Turf Ground',
    category: 'CLUB',
    playerIds: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'],
    captainId: 'p1',
    viceCaptainId: 'p2',
  },
  {
    teamId: 't2',
    name: 'Sandalwood Strikers',
    shortName: 'SWS',
    homeGround: 'Palace Oval',
    category: 'COLLEGE',
    playerIds: ['p7', 'p8', 'p9', 'p10', 'p11', 'p12'],
    captainId: 'p7',
    viceCaptainId: 'p11',
  },
  {
    teamId: 't3',
    name: 'Greenfield XI',
    shortName: 'GFXI',
    homeGround: 'Anna Nagar Nets',
    category: 'STREET',
    playerIds: ['p1', 'p3', 'p5', 'p7', 'p9', 'p11'],
    captainId: 'p3',
  },
];

export const initialMatches: MatchRecord[] = [
  {
    matchId: 'm1',
    title: 'Emerald Warriors vs Sandalwood Strikers',
    teamAId: 't1',
    teamBId: 't2',
    venue: 'Marina Turf Ground',
    format: 'T20',
    oversPerInnings: 20,
    playersPerTeam: 11,
    ballType: 'LEATHER',
    category: 'TOURNAMENT',
    status: 'LIVE',
    tossWinnerId: 't1',
    tossDecision: 'BAT',
    dateLabel: 'Live · Semi-Final',
    scoreA: '24/1',
    oversA: '1.2',
    crr: '18.00',
    projected: 144,
    activeInningsNo: 1,
    innings: [
      {
        inningsNo: 1,
        battingTeamId: 't1',
        bowlingTeamId: 't2',
        targetRuns: null,
        openingStrikerId: 'p1',
        openingNonStrikerId: 'p2',
        openingBowlerId: 'p8',
        events: makeSampleEvents(),
      },
    ],
    auditLog: [],
    customRules: { oneTipOneHand: false, lastManBatting: false, freeHit: true, retireAtScore: null },
  },
  {
    matchId: 'm2',
    title: 'Sandalwood Strikers vs Greenfield XI',
    teamAId: 't2',
    teamBId: 't3',
    venue: 'Palace Oval',
    format: 'BOX_CRICKET_8',
    oversPerInnings: 8,
    playersPerTeam: 7,
    ballType: 'TENNIS',
    category: 'FRIENDLY',
    status: 'COMPLETED',
    tossWinnerId: 't2',
    tossDecision: 'BAT',
    resultText: 'Greenfield XI won by 8 wickets (27 balls left)',
    dateLabel: 'Yesterday',
    scoreA: '15/1',
    oversA: '1.0',
    scoreB: '16/0',
    oversB: '0.3',
    crr: '15.00',
    activeInningsNo: 2,
    innings: [
      {
        inningsNo: 1,
        battingTeamId: 't2',
        bowlingTeamId: 't3',
        targetRuns: null,
        openingStrikerId: 'p7',
        openingNonStrikerId: 'p10',
        openingBowlerId: 'p1',
        events: [
          { clientEventId: 'm2-1', strikerId: 'p7', nonStrikerId: 'p10', bowlerId: 'p1', batRuns: 4, isBoundaryFour: true, isBoundarySix: false, completedRuns: 0, battersCrossed: false, isOverthrow: false, isDeadBall: false, extras: [] },
          { clientEventId: 'm2-2', strikerId: 'p7', nonStrikerId: 'p10', bowlerId: 'p1', batRuns: 0, isBoundaryFour: false, isBoundarySix: false, completedRuns: 0, battersCrossed: false, isOverthrow: false, isDeadBall: false, extras: [{ type: 'WIDE', penaltyRuns: 1, runPart: 0 }], wicket: { playerOutId: 'p7', dismissalType: 'STUMPED', fielder1Id: 'p3', endDismissed: 'STRIKER', incomingBatterId: 'p11' } },
          { clientEventId: 'm2-3', strikerId: 'p11', nonStrikerId: 'p10', bowlerId: 'p1', batRuns: 6, isBoundaryFour: false, isBoundarySix: true, completedRuns: 0, battersCrossed: false, isOverthrow: false, isDeadBall: false, extras: [] },
          { clientEventId: 'm2-4', strikerId: 'p11', nonStrikerId: 'p10', bowlerId: 'p1', batRuns: 2, isBoundaryFour: false, isBoundarySix: false, completedRuns: 2, battersCrossed: false, isOverthrow: false, isDeadBall: false, extras: [] },
          { clientEventId: 'm2-5', strikerId: 'p11', nonStrikerId: 'p10', bowlerId: 'p1', batRuns: 1, isBoundaryFour: false, isBoundarySix: false, completedRuns: 1, battersCrossed: false, isOverthrow: false, isDeadBall: false, extras: [] },
          { clientEventId: 'm2-6', strikerId: 'p10', nonStrikerId: 'p11', bowlerId: 'p1', batRuns: 1, isBoundaryFour: false, isBoundarySix: false, completedRuns: 1, battersCrossed: false, isOverthrow: false, isDeadBall: false, extras: [] },
          { clientEventId: 'm2-7', strikerId: 'p11', nonStrikerId: 'p10', bowlerId: 'p1', batRuns: 0, isBoundaryFour: false, isBoundarySix: false, completedRuns: 0, battersCrossed: false, isOverthrow: false, isDeadBall: false, extras: [] },
        ],
      },
      {
        inningsNo: 2,
        battingTeamId: 't3',
        bowlingTeamId: 't2',
        targetRuns: 16,
        openingStrikerId: 'p1',
        openingNonStrikerId: 'p3',
        openingBowlerId: 'p8',
        events: [
          { clientEventId: 'm2-8', strikerId: 'p1', nonStrikerId: 'p3', bowlerId: 'p8', batRuns: 6, isBoundaryFour: false, isBoundarySix: true, completedRuns: 0, battersCrossed: false, isOverthrow: false, isDeadBall: false, extras: [] },
          { clientEventId: 'm2-9', strikerId: 'p1', nonStrikerId: 'p3', bowlerId: 'p8', batRuns: 4, isBoundaryFour: true, isBoundarySix: false, completedRuns: 0, battersCrossed: false, isOverthrow: false, isDeadBall: false, extras: [] },
          { clientEventId: 'm2-10', strikerId: 'p1', nonStrikerId: 'p3', bowlerId: 'p8', batRuns: 6, isBoundaryFour: false, isBoundarySix: true, completedRuns: 0, battersCrossed: false, isOverthrow: false, isDeadBall: false, extras: [] },
        ],
      },
    ],
  },
  {
    matchId: 'm3',
    title: 'Emerald Warriors vs Greenfield XI',
    teamAId: 't1',
    teamBId: 't3',
    venue: 'Anna Nagar Nets',
    format: 'STREET_GULLY_6',
    oversPerInnings: 6,
    playersPerTeam: 6,
    ballType: 'TENNIS',
    category: 'PRACTICE',
    status: 'UPCOMING',
    dateLabel: 'Tomorrow · 6:30 AM',
    customRules: { oneTipOneHand: true, lastManBatting: true, freeHit: false, retireAtScore: 30 },
  },
  {
    matchId: 'm4',
    title: 'Greenfield XI vs Emerald Warriors',
    teamAId: 't3',
    teamBId: 't1',
    venue: 'Chepauk Nets',
    format: 'T20',
    oversPerInnings: 10,
    playersPerTeam: 11,
    ballType: 'TENNIS',
    category: 'FRIENDLY',
    status: 'LIVE',
    tossWinnerId: 't3',
    tossDecision: 'BAT',
    dateLabel: 'Live · Match 2',
    scoreA: '15/0',
    oversA: '0.4',
    crr: '22.50',
    projected: 225,
    activeInningsNo: 1,
    innings: [
      {
        inningsNo: 1,
        battingTeamId: 't3',
        bowlingTeamId: 't1',
        targetRuns: null,
        openingStrikerId: 'p7',
        openingNonStrikerId: 'p9',
        openingBowlerId: 'p5',
        events: [
          { clientEventId: 'm4-1', strikerId: 'p7', nonStrikerId: 'p9', bowlerId: 'p5', batRuns: 4, isBoundaryFour: true, isBoundarySix: false, completedRuns: 0, battersCrossed: false, isOverthrow: false, isDeadBall: false, extras: [] },
          { clientEventId: 'm4-2', strikerId: 'p7', nonStrikerId: 'p9', bowlerId: 'p5', batRuns: 1, isBoundaryFour: false, isBoundarySix: false, completedRuns: 1, battersCrossed: false, isOverthrow: false, isDeadBall: false, extras: [] },
          { clientEventId: 'm4-3', strikerId: 'p9', nonStrikerId: 'p7', bowlerId: 'p5', batRuns: 6, isBoundaryFour: false, isBoundarySix: true, completedRuns: 0, battersCrossed: false, isOverthrow: false, isDeadBall: false, extras: [] },
          { clientEventId: 'm4-4', strikerId: 'p9', nonStrikerId: 'p7', bowlerId: 'p5', batRuns: 4, isBoundaryFour: true, isBoundarySix: false, completedRuns: 0, battersCrossed: false, isOverthrow: false, isDeadBall: false, extras: [] },
        ],
      },
    ],
    auditLog: [],
    customRules: { oneTipOneHand: false, lastManBatting: false, freeHit: true, retireAtScore: null },
  },
];

export const initialTournaments: Tournament[] = [
  {
    id: 'tr1',
    name: 'Marina Turf Premier League',
    format: 'LEAGUE',
    overs: 20,
    venue: 'Marina Turf Ground',
    status: 'ONGOING',
    teamIds: ['t1', 't2', 't3'],
    fixtures: [
      { id: 'fx-1', round: 1, stage: 'League', teamAId: 't1', teamBId: 't2', dateLabel: 'Day 1 · 9:00', venue: 'Marina Turf Ground', status: 'COMPLETED', runsA: 164, ballsA: 120, allOutA: false, runsB: 152, ballsB: 120, allOutB: true, winnerId: 't1' },
      { id: 'fx-2', round: 2, stage: 'League', teamAId: 't2', teamBId: 't3', dateLabel: 'Day 2 · 14:00', venue: 'Palace Oval', status: 'COMPLETED', runsA: 140, ballsA: 120, allOutA: false, runsB: 144, ballsB: 108, allOutB: false, winnerId: 't3' },
      { id: 'fx-3', round: 3, stage: 'League', teamAId: 't1', teamBId: 't3', dateLabel: 'Day 3 · 16:00', venue: 'Marina Turf Ground', status: 'UPCOMING' },
    ],
  },
  {
    id: 'tr2',
    name: 'Summer Super 8 Knockout',
    format: 'KNOCKOUT',
    overs: 8,
    venue: 'Palace Oval',
    status: 'UPCOMING',
    teamIds: ['t1', 't2'],
    fixtures: [
      { id: 'fx-201', round: 1, stage: 'Semi-Final', teamAId: 't1', teamBId: 't2', dateLabel: 'Next Sat · 17:30', venue: 'Palace Oval', status: 'UPCOMING' },
    ],
  },
];

export const defaultGuestSession: UserSession = {
  userId: 'guest-local-01',
  displayName: 'Guest Scorer',
  isGuest: true,
};

export function loadState<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function saveState<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors in private browsing
  }
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

