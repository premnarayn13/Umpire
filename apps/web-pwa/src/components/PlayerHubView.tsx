import { useMemo, useState } from 'react';
import { Calendar, ChevronDown, Play, Plus, Search, Trophy, Users } from 'lucide-react';
import { MatchRecord, Player, PlayerRole, Team, Tournament } from '../data/types';
import { initials } from '../data/seedStore';
import { computePlayerMultiTeamStats } from '../engine/playerStatsEngine';
import { replayStoreInnings } from '../engine/matchHelpers';
import { formatOvers } from '../engine/scoringEngine';

interface Props {
  players: Player[];
  teams: Team[];
  matches: MatchRecord[];
  tournaments: Tournament[];
  onCreatePlayer: (player: Player) => void;
  onTogglePlayerTeam: (playerId: string, teamId: string) => void;
  onOpenMatch: (matchId: string, mode: 'score' | 'match') => void;
}

export function PlayerHubView({ players, teams, matches, tournaments, onCreatePlayer, onTogglePlayerTeam, onOpenMatch }: Props) {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(players[0]?.playerId ?? '');
  const [showForm, setShowForm] = useState(false);
  const [showTeamPicker, setShowTeamPicker] = useState(false);
  const [fullName, setFullName] = useState('');
  const [jersey, setJersey] = useState('10');
  const [bat, setBat] = useState<'RIGHT_HAND' | 'LEFT_HAND'>('RIGHT_HAND');
  const [role, setRole] = useState<PlayerRole>('ALL_ROUNDER');

  const filtered = players.filter((p) => p.fullName.toLowerCase().includes(query.toLowerCase()));
  const hero = players.find((p) => p.playerId === selectedId) ?? players[0];

  const computed = useMemo(
    () => (hero ? computePlayerMultiTeamStats(hero.playerId, matches, players, teams) : null),
    [hero, matches, players, teams]
  );

  const memberTeams = teams.filter((t) => hero && t.playerIds.includes(hero.playerId));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    const created: Player = {
      playerId: `p-${Date.now()}`,
      fullName: fullName.trim(),
      jerseyNumber: Number(jersey) || 0,
      battingStyle: bat,
      bowlingStyle: role === 'BOWLER' || role === 'ALL_ROUNDER' ? 'RIGHT_ARM_MEDIUM' : 'NONE',
      primaryRole: role,
      matches: 0,
      runs: 0,
      strikeRate: 0,
      wickets: 0,
      economy: 0,
      highScore: '0',
    };
    onCreatePlayer(created);
    setSelectedId(created.playerId);
    setFullName('');
    setShowForm(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Clean Light-Green Editorial Player Hero Card */}
      {hero && computed && (
        <div className="hero-pitch-banner" style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div className="avatar-circle sandal" style={{ width: 52, height: 52, fontSize: 17 }}>
              {initials(hero.fullName)}
            </div>
            <div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginBottom: 4 }}>
                <span className="badge badge-dark">{hero.primaryRole.replace('_', ' ')}</span>
                <span className="badge badge-light num">#{hero.jerseyNumber}</span>
                <span className="badge badge-sandal">{memberTeams.length} team{memberTeams.length === 1 ? '' : 's'}</span>
              </div>
              <h3 className="h-big" style={{ fontSize: 21 }}>{hero.fullName}</h3>
              <p className="muted-text" style={{ marginTop: 2 }}>
                {hero.battingStyle === 'LEFT_HAND' ? 'Left-hand bat' : 'Right-hand bat'}
                {hero.bowlingStyle !== 'NONE' ? ` · ${hero.bowlingStyle.replaceAll('_', ' ')}` : ''}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
            <div className="dropdown-wrap">
              <button className="btn btn-outline" onClick={() => setShowTeamPicker((s) => !s)}>
                <Users size={13} /> Manage Teams <ChevronDown size={13} />
              </button>
              {showTeamPicker && (
                <div className="dropdown-menu" style={{ minWidth: 220 }}>
                  <div className="muted-text" style={{ padding: '4px 8px' }}>Assign player to multiple teams:</div>
                  {teams.map((t) => {
                    const checked = t.playerIds.includes(hero.playerId);
                    return (
                      <label key={t.teamId} className="dropdown-item" style={{ cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => onTogglePlayerTeam(hero.playerId, t.teamId)}
                        />
                        <span>{t.name}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {[
                ['LIVE M', computed.overall.matches],
                ['RUNS', computed.overall.runs],
                ['WKTS', computed.overall.wickets],
                ['C/ST/RO', `${computed.overall.catches}/${computed.overall.stumpings}/${computed.overall.runOuts}`],
              ].map(([lbl, val]) => (
                <div key={String(lbl)} className="card" style={{ padding: '6px 11px', minWidth: 64, textAlign: 'center' }}>
                  <div className="num" style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-dark-green)' }}>{val}</div>
                  <div className="muted-text" style={{ fontSize: 9.5, fontWeight: 600 }}>{lbl}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Multi-Team Breakdown Table (Per-Team + Overall Combined!) */}
      {hero && computed && (
        <div className="card">
          <div className="section-heading">
            <span>Career Stats by Team &amp; Overall</span>
            <span className="muted-text">Computed directly from recorded match balls (Super Overs excluded)</span>
          </div>
          {computed.byTeam.length === 0 ? (
            <div className="muted-text">No recorded balls yet for {hero.fullName} in current matches. Score a match to populate per-team stats!</div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Team</th><th>M</th><th>Inn</th><th>Runs</th><th>HS</th><th>SR</th><th>Ov</th><th>Wkts</th><th>Eco</th><th>C / St / RO</th>
                  </tr>
                </thead>
                <tbody>
                  {computed.byTeam.map((row) => (
                    <tr key={row.teamId}>
                      <td><span className="player-link">{row.teamName}</span></td>
                      <td className="num">{row.matches}</td>
                      <td className="num">{row.inningsBatted}</td>
                      <td className="num">{row.runs}</td>
                      <td className="num">{row.highScore}{row.highScoreNotOut && row.highScore > 0 ? '*' : ''}</td>
                      <td className="num">{row.ballsFaced > 0 ? ((row.runs * 100) / row.ballsFaced).toFixed(1) : '-'}</td>
                      <td className="num">{formatOvers(row.legalBallsBowled)}</td>
                      <td className="num">{row.wickets}</td>
                      <td className="num">{row.legalBallsBowled > 0 ? ((row.runsConceded * 6) / row.legalBallsBowled).toFixed(2) : '-'}</td>
                      <td className="num">{row.catches} / {row.stumpings} / {row.runOuts}</td>
                    </tr>
                  ))}
                  {/* Overall Combined Row */}
                  <tr style={{ background: 'var(--color-sandal-soft)', fontWeight: 700 }}>
                    <td><strong style={{ color: 'var(--color-dark-green)' }}>Overall Career (All Teams)</strong></td>
                    <td className="num">{computed.overall.matches}</td>
                    <td className="num">{computed.overall.inningsBatted}</td>
                    <td className="num">{computed.overall.runs}</td>
                    <td className="num">{computed.overall.highScore}{computed.overall.highScoreNotOut && computed.overall.highScore > 0 ? '*' : ''}</td>
                    <td className="num">{computed.overall.ballsFaced > 0 ? ((computed.overall.runs * 100) / computed.overall.ballsFaced).toFixed(1) : '-'}</td>
                    <td className="num">{formatOvers(computed.overall.legalBallsBowled)}</td>
                    <td className="num">{computed.overall.wickets}</td>
                    <td className="num">{computed.overall.legalBallsBowled > 0 ? ((computed.overall.runsConceded * 6) / computed.overall.legalBallsBowled).toFixed(2) : '-'}</td>
                    <td className="num">{computed.overall.catches} / {computed.overall.stumpings} / {computed.overall.runOuts}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* === PLAYER MATCH HISTORY (DATE + TEAM PLAYED FOR), UPCOMING MATCHES & TOURNAMENTS === */}
      {hero && (() => {
        const playerTeamIds = new Set(memberTeams.map((t) => t.teamId));
        const previousPerformances = matches
          .filter((m) => (m.innings?.length ?? 0) > 0)
          .flatMap((m) => {
            const perTeamRows: { key: string; matchId: string; dateLabel: string; title: string; status: MatchRecord['status']; teamName: string; batText: string; bowlText: string }[] = [];
            const seenTeams = new Map<string, { bat?: string; bowl?: string }>();
            for (const inn of m.innings ?? []) {
              if (inn.isSuperOver) continue;
              const st = replayStoreInnings(inn, m, players, teams);
              const bat = st.batters[hero.playerId];
              const bowl = st.bowlers[hero.playerId];
              if (bat && (bat.ballsFaced > 0 || bat.out)) {
                const cur = seenTeams.get(inn.battingTeamId) ?? {};
                cur.bat = `${bat.runs}${bat.out ? '' : '*'} (${bat.ballsFaced}b)`;
                seenTeams.set(inn.battingTeamId, cur);
              }
              if (bowl && bowl.legalBalls > 0) {
                const cur = seenTeams.get(inn.bowlingTeamId) ?? {};
                cur.bowl = `${formatOvers(bowl.legalBalls)}-${bowl.maidens}-${bowl.runsConceded}-${bowl.wickets}`;
                seenTeams.set(inn.bowlingTeamId, cur);
              }
            }
            seenTeams.forEach((perf, tId) => {
              const tName = teams.find((t) => t.teamId === tId)?.name ?? 'Team';
              perTeamRows.push({
                key: `${m.matchId}-${tId}`,
                matchId: m.matchId,
                dateLabel: m.dateLabel,
                title: m.title,
                status: m.status,
                teamName: tName,
                batText: perf.bat ?? 'DNB',
                bowlText: perf.bowl ?? '-',
              });
            });
            return perTeamRows;
          });

        const upcomingForPlayer = matches.filter(
          (m) => (m.status === 'UPCOMING' || m.status === 'LIVE') && (playerTeamIds.has(m.teamAId) || playerTeamIds.has(m.teamBId))
        );
        const participatedTours = tournaments.filter((tr) => tr.teamIds.some((id) => playerTeamIds.has(id)));
        const yetToParticipateTours = tournaments.filter((tr) => !tr.teamIds.some((id) => playerTeamIds.has(id)));

        return (
          <>
            <div className="card">
              <div className="section-heading">
                <span>Match Performances by Date &amp; Team ({previousPerformances.length})</span>
                <span className="muted-text">Tap any match to open Scorecard</span>
              </div>
              {previousPerformances.length === 0 ? (
                <div className="muted-text">No recorded match appearances yet for {hero.fullName}.</div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr><th>Date</th><th>Match</th><th>Played For</th><th>Batting</th><th>Bowling</th></tr>
                    </thead>
                    <tbody>
                      {previousPerformances.map((row) => (
                        <tr key={row.key} style={{ cursor: 'pointer' }} onClick={() => onOpenMatch(row.matchId, 'match')}>
                          <td><span className="muted-text">{row.dateLabel}</span></td>
                          <td><span className="player-link">{row.title}</span></td>
                          <td><span className="badge badge-sandal">{row.teamName}</span></td>
                          <td className="num"><strong>{row.batText}</strong></td>
                          <td className="num">{row.bowlText}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="grid-2">
              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="section-heading" style={{ marginBottom: 0 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Calendar size={14} /> Upcoming &amp; Live Matches ({upcomingForPlayer.length})</span>
                </div>
                {upcomingForPlayer.length === 0 ? (
                  <div className="muted-text">No upcoming matches scheduled for {hero.fullName}&apos;s teams.</div>
                ) : (
                  upcomingForPlayer.map((m) => (
                    <div key={m.matchId} className="card card-light-green" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <div>
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 2 }}>
                          <span className={m.status === 'LIVE' ? 'badge badge-live' : 'badge badge-sandal'}>{m.status}</span>
                          <span className="muted-text">{m.dateLabel}</span>
                        </div>
                        <div className="sub-heading">{m.title}</div>
                        <div className="muted-text">{m.venue}</div>
                      </div>
                      <button className="btn btn-primary" style={{ minHeight: 30, padding: '0 10px', fontSize: 11.5 }} onClick={() => onOpenMatch(m.matchId, m.status === 'LIVE' ? 'score' : 'match')}>
                        <Play /> {m.status === 'LIVE' ? 'Score' : 'View'}
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="section-heading" style={{ marginBottom: 0 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Trophy size={14} /> Tournaments</span>
                </div>
                <div className="sub-heading" style={{ fontSize: 11.5, color: 'var(--wa-dark)' }}>Participated / Ongoing ({participatedTours.length})</div>
                {participatedTours.length === 0 ? (
                  <div className="muted-text">Not in any ongoing tournaments.</div>
                ) : (
                  participatedTours.map((tr) => (
                    <div key={tr.id} className="card card-light-green" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div className="sub-heading">{tr.name}</div>
                        <div className="muted-text">{tr.format.replace('_', ' ')} · {tr.venue}</div>
                      </div>
                      <span className={tr.status === 'UPCOMING' ? 'badge badge-sandal' : 'badge badge-grass'}>{tr.status ?? 'ONGOING'}</span>
                    </div>
                  ))
                )}
                <div className="sub-heading" style={{ fontSize: 11.5, color: 'var(--sandal-text)', marginTop: 4 }}>Yet To Participate ({yetToParticipateTours.length})</div>
                {yetToParticipateTours.length === 0 ? (
                  <div className="muted-text">Entered in all active tournaments.</div>
                ) : (
                  yetToParticipateTours.map((tr) => (
                    <div key={tr.id} className="card card-sandal" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div className="sub-heading">{tr.name}</div>
                        <div className="muted-text">{tr.format.replace('_', ' ')} · {tr.venue}</div>
                      </div>
                      <span className="badge badge-light">Yet To Join</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </>
        );
      })()}

      {/* Search & Create Row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 320 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--color-text-muted)' }} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search players…" style={{ width: '100%', paddingLeft: 32 }} />
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm((s) => !s)}>
          <Plus size={14} /> Add Player
        </button>
      </div>

      {showForm && (
        <form className="card card-light-green" onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="sub-heading">New Player Profile</div>
          <div className="grid-4">
            <div className="form-field"><label>Full Name</label><input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Surya Kumar" required /></div>
            <div className="form-field"><label>Jersey #</label><input type="number" value={jersey} onChange={(e) => setJersey(e.target.value)} /></div>
            <div className="form-field"><label>Batting Style</label><select value={bat} onChange={(e) => setBat(e.target.value as 'RIGHT_HAND' | 'LEFT_HAND')}><option value="RIGHT_HAND">Right-hand</option><option value="LEFT_HAND">Left-hand</option></select></div>
            <div className="form-field"><label>Role</label><select value={role} onChange={(e) => setRole(e.target.value as PlayerRole)}><option value="BATTER">Batter</option><option value="BOWLER">Bowler</option><option value="ALL_ROUNDER">All-rounder</option><option value="WICKETKEEPER">Wicketkeeper</option></select></div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="submit" className="btn btn-primary">Save Player</button>
            <button type="button" className="btn btn-outline" onClick={() => setShowForm(false)}>Cancel</button>
          </div>
        </form>
      )}

      {/* Player Directory */}
      <div className="card table-wrap" style={{ padding: 0, overflow: 'hidden' }}>
        <table className="data-table">
          <thead>
            <tr><th>Player</th><th>Teams</th><th>Role</th><th>M</th><th>Runs</th><th>SR</th><th>Wkts</th></tr>
          </thead>
          <tbody>
            {filtered.map((p) => {
              const tCount = teams.filter((t) => t.playerIds.includes(p.playerId)).length;
              return (
                <tr key={p.playerId} onClick={() => setSelectedId(p.playerId)} style={{ cursor: 'pointer', background: p.playerId === hero?.playerId ? 'var(--bg-light-green)' : undefined }}>
                  <td>
                    <div className="player-link">{p.fullName}</div>
                    <div className="muted-text num">#{p.jerseyNumber} · {p.battingStyle === 'LEFT_HAND' ? 'LHB' : 'RHB'}</div>
                  </td>
                  <td><span className="badge badge-sandal">{tCount} team{tCount === 1 ? '' : 's'}</span></td>
                  <td><span className="badge badge-light">{p.primaryRole.replace('_', ' ')}</span></td>
                  <td className="num">{p.matches}</td>
                  <td className="num">{p.runs}</td>
                  <td className="num">{p.strikeRate.toFixed(1)}</td>
                  <td className="num">{p.wickets}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
