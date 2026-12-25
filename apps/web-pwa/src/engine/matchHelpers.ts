import {
  createInitialInningsState,
  DeliveryEvent,
  EngineRules,
  InningsState,
  replayInnings,
} from './scoringEngine';
import { InningsStoreRecord, MatchRecord, Player, Team } from '../data/types';

export function rulesFromMatch(match: MatchRecord): EngineRules {
  const street = match.format === 'STREET_GULLY_6' || match.format === 'BOX_CRICKET_8'
    || Boolean(match.customRules?.oneTipOneHand || match.customRules?.lastManBatting || match.customRules?.retireAtScore);
  return {
    format: match.format,
    inningsCount: match.format === 'TEST' ? 4 : 2,
    oversPerInnings: match.oversPerInnings,
    ballsPerOver: 6,
    playersPerTeam: match.playersPerTeam,
    maxWickets: Math.max(1, match.playersPerTeam - 1),
    allowConsecutiveOvers: false,
    maxOversPerBowler:
      match.format === 'T20' ? 4
      : match.format === 'ODI' ? 10
      : match.oversPerInnings ? Math.max(1, Math.ceil(match.oversPerInnings / 5))
      : null,
    widePenaltyRuns: 1,
    noBallPenaltyRuns: 1,
    freeHitEnabled: match.customRules?.freeHit ?? match.format !== 'TEST',
    freeHitOnWideOfFreeHit: true,
    mcc2022NewBatterTakesStrikeOnCatch: true,
    customStreetEnabled: street,
    oneTipOneHandOut: Boolean(match.customRules?.oneTipOneHand),
    lastManBatting: Boolean(match.customRules?.lastManBatting),
    retireAtScore: match.customRules?.retireAtScore ?? null,
  };
}

export function buildNameResolver(players: Player[], teams: Team[]) {
  const map = new Map<string, string>();
  players.forEach((p) => map.set(p.playerId, p.fullName));
  teams.forEach((t) => map.set(t.teamId, t.name));
  return (id?: string | null) => (id ? map.get(id) ?? id : 'Player');
}

export function ensureInningsRecord(match: MatchRecord, players: Player[], teams: Team[]): InningsStoreRecord[] {
  if (match.innings && match.innings.length > 0) return match.innings;
  const teamA = teams.find((t) => t.teamId === match.teamAId);
  const teamB = teams.find((t) => t.teamId === match.teamBId);
  const batFirst = match.tossWinnerId && match.tossDecision
    ? (match.tossDecision === 'BAT' ? match.tossWinnerId : (match.tossWinnerId === match.teamAId ? match.teamBId : match.teamAId))
    : match.teamAId;
  const bowlFirst = batFirst === match.teamAId ? match.teamBId : match.teamAId;
  const batTeam = batFirst === match.teamAId ? teamA : teamB;
  const bowlTeam = bowlFirst === match.teamAId ? teamA : teamB;

  const s1 = match.openingStrikerId ?? batTeam?.playerIds[0] ?? players[0]?.playerId ?? 'p1';
  const s2 = match.openingNonStrikerId ?? batTeam?.playerIds[1] ?? players[1]?.playerId ?? 'p2';
  const bw = match.openingBowlerId ?? bowlTeam?.playerIds[0] ?? players[7]?.playerId ?? 'p8';

  return [{
    inningsNo: 1,
    battingTeamId: batFirst,
    bowlingTeamId: bowlFirst,
    targetRuns: null,
    openingStrikerId: s1,
    openingNonStrikerId: s2,
    openingBowlerId: bw,
    events: [],
  }];
}

export function replayStoreInnings(
  record: InningsStoreRecord,
  match: MatchRecord,
  players: Player[],
  teams: Team[]
): InningsState {
  const init = createInitialInningsState({
    inningsId: `${match.matchId}-inn-${record.inningsNo}`,
    inningsNo: record.inningsNo,
    battingTeamId: record.battingTeamId,
    bowlingTeamId: record.bowlingTeamId,
    targetRuns: record.targetRuns,
    openingStrikerId: record.openingStrikerId,
    openingNonStrikerId: record.openingNonStrikerId,
    openingBowlerId: record.openingBowlerId,
  });
  const rules = rulesFromMatch(match);
  const res = replayInnings(init, record.events, rules, buildNameResolver(players, teams));
  return res.ok ? res.state : init;
}

export function makeDeliveryId(): string {
  return `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function makeSampleEvents(): DeliveryEvent[] {
  return [
    { clientEventId: 'demo-1', strikerId: 'p1', nonStrikerId: 'p2', bowlerId: 'p8', batRuns: 1, isBoundaryFour: false, isBoundarySix: false, completedRuns: 1, battersCrossed: false, isOverthrow: false, isDeadBall: false, extras: [] },
    { clientEventId: 'demo-2', strikerId: 'p2', nonStrikerId: 'p1', bowlerId: 'p8', batRuns: 4, isBoundaryFour: true, isBoundarySix: false, completedRuns: 0, battersCrossed: false, isOverthrow: false, isDeadBall: false, extras: [] },
    { clientEventId: 'demo-3', strikerId: 'p2', nonStrikerId: 'p1', bowlerId: 'p8', batRuns: 0, isBoundaryFour: false, isBoundarySix: false, completedRuns: 0, battersCrossed: false, isOverthrow: false, isDeadBall: false, extras: [] },
    { clientEventId: 'demo-4', strikerId: 'p2', nonStrikerId: 'p1', bowlerId: 'p8', batRuns: 0, isBoundaryFour: false, isBoundarySix: false, completedRuns: 0, battersCrossed: false, isOverthrow: false, isDeadBall: false, extras: [{ type: 'WIDE', penaltyRuns: 1, runPart: 0 }] },
    { clientEventId: 'demo-5', strikerId: 'p2', nonStrikerId: 'p1', bowlerId: 'p8', batRuns: 6, isBoundaryFour: false, isBoundarySix: true, completedRuns: 0, battersCrossed: false, isOverthrow: false, isDeadBall: false, extras: [] },
    { clientEventId: 'demo-6', strikerId: 'p2', nonStrikerId: 'p1', bowlerId: 'p8', batRuns: 0, isBoundaryFour: false, isBoundarySix: false, completedRuns: 0, battersCrossed: false, isOverthrow: false, isDeadBall: false, extras: [], wicket: { playerOutId: 'p2', dismissalType: 'CAUGHT', fielder1Id: 'p10', endDismissed: 'STRIKER', incomingBatterId: 'p3' } },
    { clientEventId: 'demo-7', strikerId: 'p3', nonStrikerId: 'p1', bowlerId: 'p8', batRuns: 2, isBoundaryFour: false, isBoundarySix: false, completedRuns: 2, battersCrossed: false, isOverthrow: false, isDeadBall: false, extras: [] },
    { clientEventId: 'demo-8', strikerId: 'p1', nonStrikerId: 'p3', bowlerId: 'p9', batRuns: 4, isBoundaryFour: true, isBoundarySix: false, completedRuns: 0, battersCrossed: false, isOverthrow: false, isDeadBall: false, extras: [] },
    { clientEventId: 'demo-9', strikerId: 'p1', nonStrikerId: 'p3', bowlerId: 'p9', batRuns: 1, isBoundaryFour: false, isBoundarySix: false, completedRuns: 1, battersCrossed: false, isOverthrow: false, isDeadBall: false, extras: [] },
    { clientEventId: 'demo-10', strikerId: 'p3', nonStrikerId: 'p1', bowlerId: 'p9', batRuns: 0, isBoundaryFour: false, isBoundarySix: false, completedRuns: 0, battersCrossed: false, isOverthrow: false, isDeadBall: false, extras: [{ type: 'NO_BALL', penaltyRuns: 1, runPart: 0 }] },
    { clientEventId: 'demo-11', strikerId: 'p3', nonStrikerId: 'p1', bowlerId: 'p9', batRuns: 4, isBoundaryFour: true, isBoundarySix: false, completedRuns: 0, battersCrossed: false, isOverthrow: false, isDeadBall: false, extras: [] },
  ];
}

