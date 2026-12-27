import { useState } from 'react';
import { Calendar, Play, Plus, Trash2, Trophy, Users } from 'lucide-react';
import { MatchRecord, Player, Team, Tournament } from '../data/types';
import { initials } from '../data/seedStore';

interface Props {
  teams: Team[];
  players: Player[];
  matches: MatchRecord[];
  tournaments: Tournament[];
  onCreateTeam: (team: Team) => void;
  onDeleteTeam: (teamId: string) => void;
  onTogglePlayerTeam: (playerId: string, teamId: string) => void;
  onOpenMatch: (matchId: string, mode: 'score' | 'match') => void;
}

export function TeamSquadView({ teams, players, matches, tournaments, onCreateTeam, onDeleteTeam, onTogglePlayerTeam, onOpenMatch }: Props) {
  const [selectedId, setSelectedId] = useState<string>(teams[0]?.teamId ?? '');
  const [matchTab, setMatchTab] = useState<'ALL' | 'LIVE' | 'UPCOMING' | 'PAST'>('ALL');
  const [showForm, setShowForm] = useState(false);
  const [showAddMember, setShowAddMember] = useState(false);
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [ground, setGround] = useState('');
  const [category, setCategory] = useState<Team['category']>('CLUB');

  const activeTeam = teams.find((t) => t.teamId === selectedId) ?? teams[0];
  const squad = (activeTeam?.playerIds ?? [])
    .map((id) => players.find((p) => p.playerId === id))
    .filter((p): p is Player => Boolean(p));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const created: Team = {
      teamId: `t-${Date.now()}`,
      name: name.trim(),
      shortName: (shortName.trim() || initials(name)).toUpperCase().slice(0, 5),
      homeGround: ground.trim() || 'Local Ground',
      category,
      playerIds: players.slice(0, 4).map((p) => p.playerId),
      captainId: players[0]?.playerId,
    };
    onCreateTeam(created);
    setSelectedId(created.teamId);
    setName(''); setShortName(''); setGround(''); setShowForm(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="section-heading">
        <span>Teams &amp; Squads ({teams.length})</span>
        <button className="btn btn-primary" onClick={() => setShowForm((s) => !s)}><Plus /> Create Team</button>
      </div>

      {showForm && (
        <form className="card card-light-green" onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="grid-4">
            <div className="form-field"><label>Team Name</label><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Chennai Warriors" required /></div>
            <div className="form-field"><label>Short</label><input value={shortName} onChange={(e) => setShortName(e.target.value)} placeholder="CW" maxLength={6} /></div>
            <div className="form-field"><label>Home Ground</label><input value={ground} onChange={(e) => setGround(e.target.value)} placeholder="Marina Turf" /></div>
            <div className="form-field"><label>Category</label><select value={category} onChange={(e) => setCategory(e.target.value as Team['category'])}><option value="CLUB">Club</option><option value="COLLEGE">College</option><option value="SCHOOL">School</option><option value="STREET">Street</option><option value="CORPORATE">Corporate</option></select></div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="submit" className="btn btn-primary">Save Team</button>
            <button type="button" className="btn btn-outline" onClick={() => setShowForm(false)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="grid-3">
        {teams.map((t) => {
          const active = t.teamId === activeTeam?.teamId;
          return (
            <button
              key={t.teamId}
              className={active ? 'card card-accent-border' : 'card'}
              onClick={() => setSelectedId(t.teamId)}
              style={{
                textAlign: 'left',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <div className={`avatar-circle ${active ? 'sandal' : ''}`} style={{ width: 34, height: 34, fontSize: 11 }}>{t.shortName.slice(0, 3)}</div>
                <span className="badge badge-light">{t.category}</span>
              </div>
              <div className="h-side">{t.name}</div>
              <div className="muted-text" style={{ marginTop: 3, display: 'flex', alignItems: 'center', gap: 4 }}>
                <Users size={12} /> {t.playerIds.length} players · {t.homeGround}
              </div>
            </button>
          );
        })}
      </div>

      {activeTeam && (
        <div className="card">
          <div className="section-heading">
            <span>{activeTeam.name} — Roster</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn btn-light" onClick={() => setShowAddMember((s) => !s)}><Plus /> Add/Remove Players</button>
              {teams.length > 1 && (
                <button className="btn btn-ghost" style={{ color: 'var(--color-wicket)' }} onClick={() => onDeleteTeam(activeTeam.teamId)}><Trash2 /> Archive</button>
              )}
            </div>
          </div>

          {showAddMember && (
            <div className="card-sandal" style={{ padding: 10, borderRadius: 8, marginBottom: 12 }}>
              <div className="muted-text" style={{ marginBottom: 6 }}>Players can belong to multiple teams — stats stay separate per team &amp; rolled up overall.</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {players.map((p) => {
                  const inTeam = activeTeam.playerIds.includes(p.playerId);
                  return (
                    <label key={p.playerId} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#fff', border: '1px solid var(--color-border-strong)', padding: '4px 8px', borderRadius: 6, fontSize: 12, cursor: 'pointer' }}>
                      <input type="checkbox" checked={inTeam} onChange={() => onTogglePlayerTeam(p.playerId, activeTeam.teamId)} />
                      {p.fullName}
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="squad-grid">
            {squad.map((p) => {
              const isCap = p.playerId === activeTeam.captainId;
              const multi = teams.filter((t) => t.playerIds.includes(p.playerId)).length > 1;
              return (
                <div key={p.playerId} className="squad-card">
                  <div className={`avatar-circle ${isCap ? 'sandal' : ''}`}>{initials(p.fullName)}</div>
                  <div className="sub-heading">{p.fullName}{isCap ? ' (C)' : ''}</div>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'center' }}>
                    <span className="badge badge-light">{p.primaryRole.replace('_', ' ')}</span>
                    {multi && <span className="badge badge-sandal">Multi</span>}
                  </div>
                  <div className="muted-text num">#{p.jerseyNumber}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* === TEAM MATCHES: LIVE, UPCOMING & PAST === */}
      {activeTeam && (() => {
        const teamMatches = matches.filter((m) => m.teamAId === activeTeam.teamId || m.teamBId === activeTeam.teamId);
        const filteredTeamMatches = teamMatches.filter((m) => {
          if (matchTab === 'LIVE') return m.status === 'LIVE' || m.status === 'SETUP';
          if (matchTab === 'UPCOMING') return m.status === 'UPCOMING';
          if (matchTab === 'PAST') return m.status === 'COMPLETED';
          return true;
        });
        const participated = tournaments.filter((tr) => tr.teamIds.includes(activeTeam.teamId));
        const yetToParticipate = tournaments.filter((tr) => !tr.teamIds.includes(activeTeam.teamId));

        return (
          <div className="grid-2">
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="section-heading" style={{ marginBottom: 0 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Calendar size={14} /> {activeTeam.shortName} Matches ({teamMatches.length})</span>
                <div className="segmented">
                  {(['ALL', 'LIVE', 'UPCOMING', 'PAST'] as const).map((t) => (
                    <button key={t} className={`seg-btn ${matchTab === t ? 'active' : ''}`} style={{ padding: '3px 8px', fontSize: 10.5 }} onClick={() => setMatchTab(t)}>
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {filteredTeamMatches.length === 0 ? (
                <div className="muted-text">No {matchTab.toLowerCase()} matches for {activeTeam.name}.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {filteredTeamMatches.map((m) => (
                    <div key={m.matchId} className="card card-light-green" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                          <span className={m.status === 'LIVE' ? 'badge badge-live' : m.status === 'COMPLETED' ? 'badge badge-dark' : 'badge badge-sandal'}>{m.status}</span>
                          <span className="muted-text">{m.dateLabel}</span>
                        </div>
                        <div className="sub-heading">{m.title}</div>
                        <div className="muted-text">{m.resultText ?? `${m.venue} · ${m.scoreA ?? '-'}${m.scoreB ? ` vs ${m.scoreB}` : ''}`}</div>
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                        {(m.status === 'LIVE' || m.status === 'UPCOMING') && (
                          <button className="btn btn-primary" style={{ minHeight: 30, padding: '0 10px', fontSize: 11.5 }} onClick={() => onOpenMatch(m.matchId, 'score')}><Play /> Score</button>
                        )}
                        <button className="btn btn-outline" style={{ minHeight: 30, padding: '0 10px', fontSize: 11.5 }} onClick={() => onOpenMatch(m.matchId, 'match')}>Card</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="section-heading" style={{ marginBottom: 0 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Trophy size={14} /> Tournaments</span>
              </div>
              <div>
                <div className="sub-heading" style={{ fontSize: 11.5, color: 'var(--wa-dark)', marginBottom: 6 }}>
                  Participated / Ongoing ({participated.length})
                </div>
                {participated.length === 0 ? (
                  <div className="muted-text">Not entered in any active tournaments yet.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {participated.map((tr) => (
                      <div key={tr.id} className="card card-light-green" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div className="sub-heading">{tr.name}</div>
                          <div className="muted-text">{tr.format.replace('_', ' ')} · {tr.overs} ov · {tr.venue}</div>
                        </div>
                        <span className={tr.status === 'UPCOMING' ? 'badge badge-sandal' : 'badge badge-grass'}>{tr.status ?? 'ONGOING'}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <div className="sub-heading" style={{ fontSize: 11.5, color: 'var(--sandal-text)', marginBottom: 6 }}>
                  Yet To Participate ({yetToParticipate.length})
                </div>
                {yetToParticipate.length === 0 ? (
                  <div className="muted-text">Participating in all listed tournaments.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {yetToParticipate.map((tr) => (
                      <div key={tr.id} className="card card-sandal" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div className="sub-heading">{tr.name}</div>
                          <div className="muted-text">{tr.format.replace('_', ' ')} · {tr.overs} ov · {tr.venue}</div>
                        </div>
                        <span className="badge badge-light">Available</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
