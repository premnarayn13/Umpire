import { MatchRecord, Player, Team, UserSession } from './types';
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
