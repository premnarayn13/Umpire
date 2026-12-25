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
