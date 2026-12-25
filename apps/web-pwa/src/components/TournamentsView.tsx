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
  return rrF - rrA;
}

export function TournamentsView({ teams, players, onStartFixtureMatch, onNotify }: Props) {
  const defaultTeamIds = teams.map((t) => t.teamId).slice(0, 4);
  const [tournaments, setTournaments] = useState<Tournament[]>([
    {
      id: 'tr-1',
      name: 'Emerald Cup T20 2026',
      format: 'GROUP_KNOCKOUT',
      overs: 20,
      venue: 'Marina Turf Ground',
      teamIds: defaultTeamIds,
      fixtures: generateRoundRobin(defaultTeamIds, 'Marina Turf Ground', 20),
    },
  ]);
  const [selectedId, setSelectedId] = useState('tr-1');
  const [tab, setTab] = useState<'TABLE' | 'FIXTURES' | 'BRACKET' | 'LEADERS'>('TABLE');
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newFormat, setNewFormat] = useState<Tournament['format']>('LEAGUE');
  const [newOvers, setNewOvers] = useState('10');
  const [newVenue, setNewVenue] = useState('City Stadium');

  const active = tournaments.find((t) => t.id === selectedId) ?? tournaments[0];
  const teamName = (id: string) => teams.find((t) => t.teamId === id)?.name ?? 'Team';
  const teamShort = (id: string) => teams.find((t) => t.teamId === id)?.shortName ?? 'TM';

  const standings = useMemo(() => {
    const quota = active.overs * 6;
    const stats = new Map<string, { id: string; p: number; w: number; l: number; t: number; nr: number; pts: number; rf: number; bf: number; ra: number; ba: number; form: string[] }>();
    active.teamIds.forEach((id) => stats.set(id, { id, p: 0, w: 0, l: 0, t: 0, nr: 0, pts: 0, rf: 0, bf: 0, ra: 0, ba: 0, form: [] }));

    for (const fx of active.fixtures) {
      if (fx.status !== 'COMPLETED' || fx.runsA === undefined || fx.runsB === undefined) continue;
      const a = stats.get(fx.teamAId);
      const b = stats.get(fx.teamBId);
      if (!a || !b) continue;
      // Exact ICC NRR rule: All-out uses FULL quota!
      const effBallsA = fx.allOutA ? quota : (fx.ballsA ?? quota);
      const effBallsB = fx.allOutB ? quota : (fx.ballsB ?? quota);
      a.p++; b.p++;
      a.rf += fx.runsA; a.bf += effBallsA; a.ra += fx.runsB; a.ba += effBallsB;
      b.rf += fx.runsB; b.bf += effBallsB; b.ra += fx.runsA; b.ba += effBallsA;
      if (fx.winnerId === fx.teamAId) { a.w++; a.pts += 2; a.form.push('W'); b.l++; b.form.push('L'); }
      else if (fx.winnerId === fx.teamBId) { b.w++; b.pts += 2; b.form.push('W'); a.l++; a.form.push('L'); }
      else { a.t++; b.t++; a.pts++; b.pts++; a.form.push('T'); b.form.push('T'); }
    }

    return [...stats.values()]
      .map((s) => ({ ...s, nrr: calcNrr(s.rf, s.bf, s.ra, s.ba) }))
      .sort((x, y) => y.pts - x.pts || y.nrr - x.nrr);
  }, [active]);

  const createTournament = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const ids = teams.map((t) => t.teamId);
    const created: Tournament = {
      id: `tr-${Date.now()}`,
      name: newName.trim(),
      format: newFormat,
      overs: Number(newOvers) || 10,
      venue: newVenue.trim() || 'Local Ground',
      teamIds: ids,
      fixtures: generateRoundRobin(ids, newVenue.trim() || 'Local Ground', Number(newOvers) || 10),
    };
    setTournaments((prev) => [created, ...prev]);
    setSelectedId(created.id);
    setNewName('');
    setShowCreate(false);
    onNotify(`Tournament "${created.name}" created with balanced fixtures!`);
  };

  const orangeCap = [...players].sort((a, b) => b.runs - a.runs).slice(0, 4);
  const purpleCap = [...players].sort((a, b) => b.wickets - a.wickets).slice(0, 4);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="section-heading">
        <span>Tournaments &amp; Standings</span>
        <button className="btn btn-primary" onClick={() => setShowCreate((s) => !s)}>
          <Plus size={16} /> New Tournament
        </button>
      </div>

      {showCreate && (
        <form className="card card-light-green" onSubmit={createTournament} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="sub-heading">Create Tournament</div>
          <div className="grid-4">
            <div className="form-field">
