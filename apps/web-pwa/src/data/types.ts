import { AuditEntry, DeliveryEvent, InningsState } from '../engine/scoringEngine';

export type PlayerRole = 'BATTER' | 'BOWLER' | 'ALL_ROUNDER' | 'WICKETKEEPER';

export interface InningsStoreRecord {
  inningsNo: number;
  battingTeamId: string;
  bowlingTeamId: string;
  targetRuns: number | null;
  openingStrikerId: string;
  openingNonStrikerId: string;
  openingBowlerId: string;
  events: DeliveryEvent[];
  manualSwaps?: number[];
  isSuperOver?: boolean;
}

export interface Player {
  playerId: string;
  fullName: string;
  jerseyNumber: number;
  battingStyle: 'RIGHT_HAND' | 'LEFT_HAND';
  bowlingStyle: string;
  primaryRole: PlayerRole;
  matches: number;
  runs: number;
  strikeRate: number;
  wickets: number;
  economy: number;
  highScore: string;
}

export interface Team {
  teamId: string;
  name: string;
  shortName: string;
  homeGround: string;
  category: 'CLUB' | 'COLLEGE' | 'SCHOOL' | 'STREET' | 'CORPORATE';
  playerIds: string[];
  captainId?: string;
  viceCaptainId?: string;
}

export type MatchFormat = 'T20' | 'ODI' | 'TEST' | 'STREET_GULLY_6' | 'BOX_CRICKET_8';

export interface MatchRecord {
  matchId: string;
  title: string;
  teamAId: string;
  teamBId: string;
  venue: string;
  format: MatchFormat;
  oversPerInnings: number | null;
  playersPerTeam: number;
  ballType: 'TENNIS' | 'LEATHER' | 'OTHER';
  category: 'FRIENDLY' | 'TOURNAMENT' | 'PRACTICE';
  status: 'SETUP' | 'LIVE' | 'COMPLETED' | 'UPCOMING';
  tossWinnerId?: string;
  tossDecision?: 'BAT' | 'BOWL';
  resultText?: string;
  dateLabel: string;
  customRules?: {
    oneTipOneHand: boolean;
    lastManBatting: boolean;
    freeHit: boolean;
    retireAtScore: number | null;
  };
  scoreA?: string;
  oversA?: string;
  scoreB?: string;
  oversB?: string;
  crr?: string;
  projected?: number;
  openingStrikerId?: string;
  openingNonStrikerId?: string;
  openingBowlerId?: string;
  innings?: InningsStoreRecord[];
  activeInningsNo?: number;
  auditLog?: AuditEntry[];
  _unusedState?: InningsState;
}

export interface UserSession {
  userId: string;
  displayName: string;
  email?: string;
  isGuest: boolean;
  accessToken?: string;
  refreshToken?: string;
  loggedInAt?: string;
}

export interface TournamentFixture {
  id: string;
  round: number;
  stage: string;
  teamAId: string;
  teamBId: string;
  dateLabel: string;
  venue: string;
  status: 'COMPLETED' | 'UPCOMING';
  runsA?: number;
  ballsA?: number;
  allOutA?: boolean;
  runsB?: number;
  ballsB?: number;
  allOutB?: boolean;
  winnerId?: string;
}

export interface Tournament {
  id: string;
  name: string;
  format: 'LEAGUE' | 'KNOCKOUT' | 'GROUP_KNOCKOUT';
  overs: number;
  venue: string;
  status?: 'ONGOING' | 'UPCOMING' | 'COMPLETED';
  teamIds: string[];
  fixtures: TournamentFixture[];
}

