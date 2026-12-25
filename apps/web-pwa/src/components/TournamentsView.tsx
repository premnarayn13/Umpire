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
              <label>Tournament Name</label>
              <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="College Premier League" required />
            </div>
            <div className="form-field">
              <label>Format</label>
              <select value={newFormat} onChange={(e) => setNewFormat(e.target.value as Tournament['format'])}>
                <option value="LEAGUE">League (Round-Robin)</option>
                <option value="GROUP_KNOCKOUT">Group + Knockout</option>
                <option value="KNOCKOUT">Knockout</option>
              </select>
            </div>
            <div className="form-field">
              <label>Overs / Match</label>
              <input type="number" value={newOvers} onChange={(e) => setNewOvers(e.target.value)} />
            </div>
            <div className="form-field">
              <label>Main Venue</label>
              <input value={newVenue} onChange={(e) => setNewVenue(e.target.value)} />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="submit" className="btn btn-primary">Generate Tournament &amp; Fixtures</button>
            <button type="button" className="btn btn-outline" onClick={() => setShowCreate(false)}>Cancel</button>
          </div>
        </form>
      )}

      {/* Active Tournament Banner */}
      <div className="hero-grass-strip">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 3 }}>
              <span className="badge badge-sandal"><Trophy /> {active.format.replace('_', ' + ')}</span>
              <span className="muted-text">{active.overs} Ov · {active.venue}</span>
            </div>
            <h3 className="h-big" style={{ fontSize: 19 }}>{active.name}</h3>
          </div>
          {tournaments.length > 1 && (
            <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
              {tournaments.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          )}
        </div>
        <div className="tab-strip">
          {([['TABLE', 'POINTS TABLE'], ['FIXTURES', 'FIXTURES'], ['BRACKET', 'BRACKET'], ['LEADERS', 'LEADERBOARDS']] as const).map(([k, lbl]) => (
            <button key={k} className={`tab-item ${tab === k ? 'active' : ''}`} onClick={() => setTab(k)}>{lbl}</button>
          ))}
        </div>
      </div>

      <div className="card" style={{ borderRadius: '0 0 var(--radius-md) var(--radius-md)', borderTop: 'none' }}>
        {tab === 'TABLE' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr><th>#</th><th>Team</th><th>P</th><th>W</th><th>L</th><th>T</th><th>NR</th><th>Pts</th><th>NRR</th><th>Form</th></tr>
                </thead>
                <tbody>
                  {standings.map((row, idx) => (
                    <tr key={row.id} style={{ borderLeft: idx < 2 ? '4px solid var(--color-grass)' : undefined }}>
                      <td className="num">{idx + 1}</td>
                      <td><span className="player-link">{teamName(row.id)}</span></td>
                      <td className="num">{row.p}</td><td className="num">{row.w}</td><td className="num">{row.l}</td>
                      <td className="num">{row.t}</td><td className="num">{row.nr}</td>
                      <td className="num" style={{ color: 'var(--color-dark-green)', fontWeight: 800 }}>{row.pts}</td>
                      <td className="num" style={{ color: row.nrr >= 0 ? 'var(--color-grass)' : 'var(--color-wicket)' }}>
                        {row.nrr >= 0 ? '+' : ''}{row.nrr.toFixed(3)}
                      </td>
                      <td>
                        <div style={{ display: 'inline-flex', gap: 4 }}>
                          {row.form.length === 0 ? <span className="muted-text">-</span> : row.form.map((f, i) => (
                            <span key={i} className={`badge ${f === 'W' ? 'badge-grass' : f === 'L' ? 'badge-live' : 'badge-sandal'}`} style={{ padding: '2px 6px', fontSize: 10 }}>{f}</span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="card-light-green desc-text" style={{ padding: '10px 14px', borderRadius: 10 }}>
              <strong>Exact ICC NRR Rule Active:</strong> Summed across all completed matches (`RR For - RR Against`). All-out innings use the full <strong className="num">{active.overs}.0</strong>-over quota in the denominator. Top 2 teams advance (emerald highlight).
            </div>
          </div>
        )}

        {tab === 'FIXTURES' && (
          <div className="grid-2">
            {active.fixtures.map((fx) => (
              <div key={fx.id} className={fx.status === 'COMPLETED' ? 'card card-light-green' : 'card'} style={{ boxShadow: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className={`badge ${fx.status === 'COMPLETED' ? 'badge-dark' : 'badge-sandal'}`}>{fx.stage}</span>
                  <span className="muted-text"><Calendar size={12} style={{ verticalAlign: 'middle' }} /> {fx.dateLabel}</span>
                </div>
                <div className="sub-heading" style={{ fontSize: 15 }}>
                  {teamName(fx.teamAId)} <span style={{ color: 'var(--color-grass)' }}>vs</span> {teamName(fx.teamBId)}
                </div>
                <div className="muted-text">{fx.venue}</div>
                {fx.status === 'COMPLETED' ? (
                  <div className="desc-text"><strong>Result:</strong> {teamName(fx.winnerId ?? '')} won</div>
                ) : (
                  <button
                    className="btn btn-primary"
                    style={{ alignSelf: 'flex-start', padding: '7px 12px', marginTop: 4 }}
                    onClick={() => onStartFixtureMatch(fx.teamAId, fx.teamBId, `${teamShort(fx.teamAId)} vs ${teamShort(fx.teamBId)} (${active.name})`, fx.venue, active.overs)}
                  >
                    <Play size={14} /> Start Scoring
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === 'BRACKET' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20, alignItems: 'center' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="badge badge-light" style={{ alignSelf: 'flex-start' }}>SEMI-FINALS</div>
              {[
                { label: 'SF 1', a: standings[0]?.id, b: standings[3]?.id ?? standings[1]?.id },
                { label: 'SF 2', a: standings[1]?.id, b: standings[2]?.id ?? standings[0]?.id },
              ].map((sf) => (
                <div key={sf.label} className="card" style={{ padding: 12, boxShadow: 'none', borderLeft: '4px solid var(--color-grass)' }}>
                  <div className="muted-text" style={{ marginBottom: 4 }}>{sf.label}</div>
                  <div className="sub-heading">{sf.a ? teamName(sf.a) : 'TBD'}</div>
                  <div className="muted-text" style={{ margin: '2px 0' }}>vs</div>
                  <div className="sub-heading">{sf.b ? teamName(sf.b) : 'TBD'}</div>
                </div>
              ))}
            </div>
            <div className="card card-light-green" style={{ padding: 16, textAlign: 'center', border: '1.5px solid var(--color-dark-green)' }}>
              <Trophy size={22} color="#14442b" style={{ marginBottom: 4 }} />
              <div><span className="badge badge-sandal" style={{ marginBottom: 6 }}>GRAND FINAL</span></div>
              <div className="h-side">Winner SF 1 vs Winner SF 2</div>
              <div className="muted-text" style={{ marginTop: 3 }}>{active.venue}</div>
            </div>
          </div>
        )}

        {tab === 'LEADERS' && (
          <div className="grid-2">
            <div>
              <div className="section-heading"><span><Award size={16} style={{ verticalAlign: 'middle' }} /> Orange Cap (Most Runs)</span></div>
              <table className="data-table">
                <thead><tr><th>Player</th><th>M</th><th>Runs</th><th>SR</th></tr></thead>
                <tbody>
                  {orangeCap.map((p) => (
                    <tr key={p.playerId}>
                      <td><span className="player-link">{p.fullName}</span></td>
                      <td className="num">{p.matches}</td>
                      <td className="num" style={{ color: 'var(--color-dark-green)' }}>{p.runs}</td>
                      <td className="num">{p.strikeRate.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div>
              <div className="section-heading"><span><Trophy size={16} style={{ verticalAlign: 'middle' }} /> Purple Cap (Most Wickets)</span></div>
              <table className="data-table">
                <thead><tr><th>Player</th><th>M</th><th>Wkts</th><th>Eco</th></tr></thead>
                <tbody>
                  {purpleCap.map((p) => (
                    <tr key={p.playerId}>
                      <td><span className="player-link">{p.fullName}</span></td>
                      <td className="num">{p.matches}</td>
                      <td className="num" style={{ color: 'var(--color-dark-green)' }}>{p.wickets}</td>
                      <td className="num">{p.economy ? p.economy.toFixed(2) : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

