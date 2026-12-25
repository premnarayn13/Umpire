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
