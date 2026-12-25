import { MatchRecord, Player, Team } from '../data/types';
import { ensureInningsRecord, replayStoreInnings } from './matchHelpers';

export interface PlayerTeamBreakdown {
  teamId: string;
  teamName: string;
  matches: number;
  inningsBatted: number;
  runs: number;
  ballsFaced: number;
  fours: number;
  sixes: number;
  highScore: number;
  highScoreNotOut: boolean;
  dismissals: number;
  legalBallsBowled: number;
  runsConceded: number;
  wickets: number;
  maidens: number;
  catches: number;
  stumpings: number;
  runOuts: number;
}

export interface PlayerCareerComputed {
  playerId: string;
  overall: PlayerTeamBreakdown;
  byTeam: PlayerTeamBreakdown[];
  teamsPlayedForCount: number;
}

function emptyBreakdown(teamId: string, teamName: string): PlayerTeamBreakdown {
  return {
    teamId, teamName, matches: 0, inningsBatted: 0, runs: 0, ballsFaced: 0,
    fours: 0, sixes: 0, highScore: 0, highScoreNotOut: false, dismissals: 0,
    legalBallsBowled: 0, runsConceded: 0, wickets: 0, maidens: 0,
    catches: 0, stumpings: 0, runOuts: 0,
  };
}

function addInto(target: PlayerTeamBreakdown, src: PlayerTeamBreakdown) {
  target.matches += src.matches;
  target.inningsBatted += src.inningsBatted;
  target.runs += src.runs;
  target.ballsFaced += src.ballsFaced;
  target.fours += src.fours;
  target.sixes += src.sixes;
  target.dismissals += src.dismissals;
  if (src.highScore > target.highScore || (src.highScore === target.highScore && src.highScoreNotOut)) {
    target.highScore = src.highScore;
    target.highScoreNotOut = src.highScoreNotOut;
  }
  target.legalBallsBowled += src.legalBallsBowled;
  target.runsConceded += src.runsConceded;
  target.wickets += src.wickets;
  target.maidens += src.maidens;
  target.catches += src.catches;
  target.stumpings += src.stumpings;
  target.runOuts += src.runOuts;
}

/**
 * Computes REAL per-team stats + overall combined career stats for a player.
 * Correctly separates stats when a player switches teams across different matches!
 * (Excludes Super Over innings from career stats per MCC/ICC convention.)
 */
export function computePlayerMultiTeamStats(
  playerId: string,
  matches: MatchRecord[],
  players: Player[],
  teams: Team[]
): PlayerCareerComputed {
  const teamName = (id: string) => teams.find((t) => t.teamId === id)?.name ?? 'Team';
  const perTeam = new Map<string, PlayerTeamBreakdown>();
  const getBucket = (tid: string) => {
    let b = perTeam.get(tid);
    if (!b) {
      b = emptyBreakdown(tid, teamName(tid));
      perTeam.set(tid, b);
    }
    return b;
  };

  for (const match of matches) {
    const inns = ensureInningsRecord(match, players, teams).filter((i) => !i.isSuperOver);
    const countedTeamsInMatch = new Set<string>();

    for (const inn of inns) {
      const state = replayStoreInnings(inn, match, players, teams);

      // Batting belongs to the BATTING team of that innings
      const batLine = state.batters[playerId];
      if (batLine && (batLine.ballsFaced > 0 || batLine.runs > 0 || batLine.out || batLine.retiredHurt)) {
        const b = getBucket(inn.battingTeamId);
        if (!countedTeamsInMatch.has(inn.battingTeamId)) {
          b.matches += 1;
          countedTeamsInMatch.add(inn.battingTeamId);
        }
        b.inningsBatted += 1;
        b.runs += batLine.runs;
        b.ballsFaced += batLine.ballsFaced;
        b.fours += batLine.fours;
        b.sixes += batLine.sixes;
        if (batLine.out) b.dismissals += 1;
        if (batLine.runs > b.highScore || (batLine.runs === b.highScore && !batLine.out)) {
          b.highScore = batLine.runs;
          b.highScoreNotOut = !batLine.out;
        }
      }

      // Bowling belongs to the BOWLING team of that innings
      const bowlLine = state.bowlers[playerId];
      if (bowlLine && (bowlLine.legalBalls > 0 || bowlLine.wides > 0 || bowlLine.noBalls > 0)) {
        const b = getBucket(inn.bowlingTeamId);
        if (!countedTeamsInMatch.has(inn.bowlingTeamId)) {
          b.matches += 1;
          countedTeamsInMatch.add(inn.bowlingTeamId);
        }
        b.legalBallsBowled += bowlLine.legalBalls;
        b.runsConceded += bowlLine.runsConceded;
        b.wickets += bowlLine.wickets;
        b.maidens += bowlLine.maidens;
      }

      // Fielding (catches, stumpings, run-outs) belongs to the BOWLING team
      for (const ev of inn.events) {
        if (!ev.wicket) continue;
        const w = ev.wicket;
        if (w.dismissalType === 'CAUGHT' && w.fielder1Id === playerId) {
          getBucket(inn.bowlingTeamId).catches += 1;
        } else if (w.dismissalType === 'CAUGHT_AND_BOWLED' && ev.bowlerId === playerId) {
          getBucket(inn.bowlingTeamId).catches += 1;
        } else if (w.dismissalType === 'STUMPED' && w.fielder1Id === playerId) {
          getBucket(inn.bowlingTeamId).stumpings += 1;
        } else if (w.dismissalType === 'RUN_OUT' && (w.fielder1Id === playerId || w.fielder2Id === playerId)) {
          getBucket(inn.bowlingTeamId).runOuts += 1;
        }
      }
    }
  }

  const byTeam = [...perTeam.values()].sort((a, b) => b.matches - a.matches || b.runs - a.runs);
  const overall = emptyBreakdown('ALL', 'Overall Career');
  for (const row of byTeam) addInto(overall, row);

  return { playerId, overall, byTeam, teamsPlayedForCount: byTeam.length };
}

/**
 * Prevents the same player from playing for BOTH teams inside the exact same match
 * while still allowing them to switch teams across DIFFERENT matches!
 */
export function findMatchTeamOverlap(teamAPlayerIds: string[], teamBPlayerIds: string[]): string[] {
  const setB = new Set(teamBPlayerIds);
  return teamAPlayerIds.filter((id) => setB.has(id));
}

export function computeMvpScore(opts: {
  runs: number;
  fours: number;
  sixes: number;
  wickets: number;
  maidens: number;
  catches?: number;
  stumpings?: number;
  runOuts?: number;
}): number {
  return (
    opts.runs * 1 +
    opts.fours * 1 +
    opts.sixes * 2 +
    opts.wickets * 20 +
    opts.maidens * 6 +
    (opts.catches ?? 0) * 8 +
    (opts.stumpings ?? 0) * 10 +
    (opts.runOuts ?? 0) * 8
  );
}

