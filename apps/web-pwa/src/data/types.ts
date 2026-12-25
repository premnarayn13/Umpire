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
