import { useMemo, useState } from 'react';
import { Award, Calendar, Play, Plus, Trophy } from 'lucide-react';
import { Player, Team } from '../data/types';

interface Fixture {
  id: string;
  round: number;
  stage: string;
  teamAId: string;
  teamBId: string;
  dateLabel: string;
  venue: string;
  status: 'COMPLETED' | 'UPCOMING';
  runsA?: number;
  ballsA?: number; // effective balls (all-out = full quota!)
  allOutA?: boolean;
  runsB?: number;
  ballsB?: number;
  allOutB?: boolean;
  winnerId?: string;
}

interface Tournament {
  id: string;
  name: string;
  format: 'LEAGUE' | 'KNOCKOUT' | 'GROUP_KNOCKOUT';
  overs: number;
  venue: string;
  teamIds: string[];
  fixtures: Fixture[];
}

interface Props {
  teams: Team[];
  players: Player[];
  onStartFixtureMatch: (teamAId: string, teamBId: string, title: string, venue: string, overs: number) => void;
  onNotify: (msg: string) => void;
}

// Circle Method balanced round-robin fixture generator
function generateRoundRobin(teamIds: string[], venue: string, overs: number): Fixture[] {
  const list = [...teamIds];
  if (list.length % 2 === 1) list.push('__BYE__');
  const n = list.length;
  const rounds = n - 1;
  const out: Fixture[] = [];
  let idx = 1;
  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < n / 2; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      if (a !== '__BYE__' && b !== '__BYE__') {
        out.push({
          id: `fx-${idx}`,
          round: r + 1,
          stage: `Round ${r + 1}`,
          teamAId: a,
          teamBId: b,
          dateLabel: `Day ${r + 1} · ${9 + (i % 2) * 5}:00`,
          venue,
          status: 'UPCOMING',
        });
        idx++;
      }
    }
    const fixed = list[0];
    const rest = list.slice(1);
    rest.unshift(rest.pop()!);
    list.splice(0, list.length, fixed, ...rest);
  }
  // Seed first match as completed to demonstrate exact ICC NRR calculation immediately
  if (out[0]) {
    const quota = overs * 6;
    out[0] = {
      ...out[0],
      status: 'COMPLETED',
      runsA: 142,
      ballsA: quota, // all-out uses full quota!
      allOutA: true,
      runsB: 145,
      ballsB: Math.max(6, Math.round(quota * 0.85)),
      winnerId: out[0].teamBId,
    };
  }
  return out;
}

function calcNrr(runsFor: number, ballsFor: number, runsAg: number, ballsAg: number): number {
  const rrF = ballsFor > 0 ? (runsFor * 6) / ballsFor : 0;
  const rrA = ballsAg > 0 ? (runsAg * 6) / ballsAg : 0;
