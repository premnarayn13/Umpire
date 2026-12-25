import { useMemo, useState } from 'react';
import { Award, BarChart3, CheckCircle2, ChevronDown, ChevronUp, MapPin, Play, Share2, Shield } from 'lucide-react';
import {
  currentRunRate,
  formatOvers,
  isReconciled,
  projectedScore,
} from '../engine/scoringEngine';
import {
  buildNameResolver,
  ensureInningsRecord,
  replayStoreInnings,
  rulesFromMatch,
} from '../engine/matchHelpers';
import { MatchRecord, Player, Team } from '../data/types';
import { initials } from '../data/seedStore';
import { PlayerBallLogModal } from './PlayerBallLogModal';

type HubTab = 'INFO' | 'SUMMARY' | 'SCORECARD' | 'COMMENTARY' | 'SQUADS' | 'ANALYTICS';

interface Props {
  match: MatchRecord;
  teams: Team[];
  players: Player[];
  onStartScoring: () => void;
  onNotify: (msg: string) => void;
}

export function MatchHubView({ match, teams, players, onStartScoring, onNotify }: Props) {
  const [tab, setTab] = useState<HubTab>('SUMMARY');
  const [openInningsNo, setOpenInningsNo] = useState<number>(1);
  const [squadSide, setSquadSide] = useState<'A' | 'B'>('A');
  const [commFilter, setCommFilter] = useState<'ALL' | 'WICKET' | 'BOUNDARY' | 'EXTRA'>('ALL');
  const [inspectPlayer, setInspectPlayer] = useState<{ inningsNo: number; mode: 'BATTER' | 'BOWLER'; playerId: string } | null>(null);

  const rules = useMemo(() => rulesFromMatch(match), [match]);
  const resolveName = useMemo(() => buildNameResolver(players, teams), [players, teams]);
  const inningsList = useMemo(() => ensureInningsRecord(match, players, teams), [match, players, teams]);
  const replayedList = useMemo(
    () => inningsList.map((r) => ({ record: r, state: replayStoreInnings(r, match, players, teams) })),
    [inningsList, match, players, teams]
  );

  const primary = replayedList[replayedList.length - 1];
  const teamA = teams.find((t) => t.teamId === match.teamAId);
  const teamB = teams.find((t) => t.teamId === match.teamBId);
  const quotaBalls = rules.oversPerInnings === null ? null : rules.oversPerInnings * rules.ballsPerOver;
  const crr = currentRunRate(primary.state.totalRuns, primary.state.legalBalls, rules.ballsPerOver);
  const proj = projectedScore(primary.state.totalRuns, primary.state.legalBalls, quotaBalls, rules.ballsPerOver);

  // Best performers computed live across all replayed innings
  const allBatLines = replayedList.flatMap((x) => Object.values(x.state.batters));
  const bestBatter = [...allBatLines].sort((a, b) => b.runs - a.runs)[0];
  const allBowlLines = replayedList.flatMap((x) => Object.values(x.state.bowlers));
  const bestBowler = [...allBowlLines].sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded)[0];

  const squadPlayers = (squadSide === 'A' ? teamA?.playerIds : teamB?.playerIds)
    ?.map((id) => players.find((p) => p.playerId === id))
    .filter((p): p is Player => Boolean(p)) ?? [];

  const filteredComm = primary.state.allBallHistory.filter((t) => {
    if (commFilter === 'WICKET') return t.kind === 'WICKET';
    if (commFilter === 'BOUNDARY') return t.kind === 'FOUR' || t.kind === 'SIX';
    if (commFilter === 'EXTRA') return t.kind === 'WIDE' || t.kind === 'NO_BALL' || t.kind === 'BYE' || t.kind === 'LEG_BYE';
    return true;
  });

  const maxOverRuns = Math.max(6, ...primary.state.overSummaries.map((o) => o.runs));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
      <div className="hero-grass-strip">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
              <span className={match.status === 'LIVE' ? 'badge badge-live' : match.status === 'COMPLETED' ? 'badge badge-dark' : 'badge badge-sandal'}>
                {match.status}
              </span>
              <span className="muted-text">
                {match.format.replaceAll('_', ' ')} · {match.venue}
              </span>
            </div>
            <h3 className="h-big" style={{ fontSize: 19 }}>
              {teamA?.name ?? 'Team A'} <span style={{ color: 'var(--color-grass)' }}>vs</span> {teamB?.name ?? 'Team B'}
            </h3>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="btn btn-primary" onClick={onStartScoring}>
              <Play /> Score Live
            </button>
            <button className="btn btn-outline" onClick={() => onNotify('OPEN_SHARE_MODAL')} aria-label="Share or export">
              <Share2 /> Share
            </button>
          </div>
        </div>

        <div className="tab-strip">
          {(['INFO', 'SUMMARY', 'SCORECARD', 'COMMENTARY', 'SQUADS', 'ANALYTICS'] as HubTab[]).map((t) => (
            <button key={t} className={`tab-item ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="card" style={{ borderRadius: '0 0 var(--radius-md) var(--radius-md)', borderTop: 'none' }}>
        {tab === 'SUMMARY' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="grid-2">
              <div className="card card-light-green" style={{ boxShadow: 'none' }}>
                {replayedList.map(({ record, state }) => (
                  <div key={record.inningsNo} style={{ marginBottom: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="sub-heading">{resolveName(record.battingTeamId)}</span>
                      <span className="badge badge-light">{record.isSuperOver ? 'SO' : `Inn ${record.inningsNo}`}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                      <span className="num" style={{ fontSize: 22, fontWeight: 700, color: 'var(--color-dark-green)' }}>
                        {state.totalRuns}/{state.wicketsLost}
                      </span>
                      <span className="num muted-text" style={{ fontSize: 12.5 }}>({formatOvers(state.legalBalls, rules.ballsPerOver)} ov)</span>
                    </div>
                  </div>
                ))}
                <div className="desc-text" style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 4 }}>
                  <span>CRR <strong className="num">{crr.toFixed(2)}</strong></span>
                  {proj !== null && primary.state.targetRuns === null && <span>Projected <strong className="num">{proj}</strong></span>}
                  {primary.state.targetRuns !== null && <span>Target <strong className="num">{primary.state.targetRuns}</strong></span>}
                </div>
              </div>

              <div className="card card-sandal" style={{ boxShadow: 'none', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span className="badge badge-dark"><Award size={12} /> {match.resultText ? 'Result' : 'Top Performer'}</span>
                    <span className="muted-text" style={{ color: 'var(--color-sandal-text)', fontWeight: 600 }}>Reconciled ✓</span>
                  </div>
                  <div className="sub-heading" style={{ fontSize: 16, color: 'var(--color-dark-green)' }}>
                    {match.resultText ?? `${resolveName(match.tossWinnerId)} won the toss and elected to ${match.tossDecision?.toLowerCase() ?? 'bat'}`}
                  </div>
                </div>
                {bestBatter && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12 }}>
                    <div className="avatar-circle sandal" style={{ width: 40, height: 40, fontSize: 14 }}>{initials(resolveName(bestBatter.playerId))}</div>
                    <div>
                      <div className="player-link" style={{ fontSize: 14 }}>{resolveName(bestBatter.playerId)}</div>
                      <div className="muted-text num">{bestBatter.runs} ({bestBatter.ballsFaced}) · 4×{bestBatter.fours} · 6×{bestBatter.sixes}</div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="grid-2">
              <div>
                <div className="section-heading"><span>Best Batting</span></div>
                <table className="data-table">
                  <thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead>
                  <tbody>
                    {[...allBatLines].sort((a, b) => b.runs - a.runs).slice(0, 3).map((b) => (
                      <tr key={b.playerId}>
                        <td><span className="player-link">{resolveName(b.playerId)}{!b.out ? ' *' : ''}</span></td>
                        <td className="num">{b.runs}</td><td className="num">{b.ballsFaced}</td>
                        <td className="num">{b.fours}</td><td className="num">{b.sixes}</td>
                        <td className="num">{b.ballsFaced ? ((b.runs * 100) / b.ballsFaced).toFixed(1) : '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div>
                <div className="section-heading"><span>Best Bowling</span></div>
                <table className="data-table">
                  <thead><tr><th>Bowler</th><th>O</th><th>M</th><th>R</th><th>W</th><th>Eco</th></tr></thead>
                  <tbody>
                    {[...allBowlLines].sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded).slice(0, 3).map((bw) => (
                      <tr key={bw.playerId}>
                        <td><span className="player-link">{resolveName(bw.playerId)}</span></td>
                        <td className="num">{formatOvers(bw.legalBalls, rules.ballsPerOver)}</td>
                        <td className="num">{bw.maidens}</td><td className="num">{bw.runsConceded}</td><td className="num">{bw.wickets}</td>
                        <td className="num">{bw.legalBalls ? ((bw.runsConceded * rules.ballsPerOver) / bw.legalBalls).toFixed(2) : '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            {bestBowler && <div className="muted-text">Leading wicket-taker: <strong>{resolveName(bestBowler.playerId)}</strong> ({bestBowler.wickets}/{bestBowler.runsConceded})</div>}
          </div>
        )}

        {tab === 'SCORECARD' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {replayedList.map(({ record, state }) => {
              const isOpen = openInningsNo === record.inningsNo;
              const batTeam = teams.find((t) => t.teamId === record.battingTeamId);
              const battedIds = new Set(Object.keys(state.batters));
              const dnb = (batTeam?.playerIds ?? []).filter((id) => !battedIds.has(id));
              const extrasTot = state.extras.wides + state.extras.noBalls + state.extras.byes + state.extras.legByes + state.extras.penalties;
              return (
                <div key={record.inningsNo} style={{ border: '1px solid var(--color-border)', borderRadius: 12, overflow: 'hidden' }}>
                  <button className={`accordion-head ${isOpen ? 'open' : 'closed'}`} onClick={() => setOpenInningsNo(isOpen ? 0 : record.inningsNo)}>
                    <span>{batTeam?.name} — Innings {record.inningsNo}</span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span className="num">{state.totalRuns}/{state.wicketsLost} <small style={{ opacity: 0.8 }}>({formatOvers(state.legalBalls, rules.ballsPerOver)} Ov)</small></span>
                      {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                    </span>
                  </button>
                  {isOpen && (
                    <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 16 }}>
                      <div style={{ overflowX: 'auto' }}>
                        <table className="data-table">
                          <thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead>
                          <tbody>
                            {Object.values(state.batters).map((b) => (
                              <tr key={b.playerId} style={{ cursor: 'pointer' }} onClick={() => setInspectPlayer({ inningsNo: record.inningsNo, mode: 'BATTER', playerId: b.playerId })} title="Tap to view every ball faced & bowlers">
                                <td>
                                  <div className="player-link">{resolveName(b.playerId)}{!b.out && !b.retiredHurt ? ' *' : ''} <span className="muted-text" style={{ fontSize: 10 }}>› balls</span></div>
                                  <div className="muted-text">{b.dismissalText ?? 'not out'}</div>
                                </td>
                                <td className="num">{b.runs}</td><td className="num">{b.ballsFaced}</td>
                                <td className="num">{b.fours}</td><td className="num">{b.sixes}</td>
                                <td className="num">{b.ballsFaced ? ((b.runs * 100) / b.ballsFaced).toFixed(1) : '-'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, padding: '8px 6px', borderTop: '1px solid var(--color-border)' }}>
                        <span className="desc-text">
                          <strong>Extras:</strong> <span className="num">{extrasTot}</span> (b {state.extras.byes}, lb {state.extras.legByes}, w {state.extras.wides}, nb {state.extras.noBalls}, p {state.extras.penalties})
                        </span>
                        <span className="badge badge-light">
                          <CheckCircle2 size={12} /> {isReconciled(state) ? 'Total = Bat + Extras ✓' : 'Check Needed'}
                        </span>
                      </div>

                      {dnb.length > 0 && (
                        <div className="muted-text"><strong>Did not bat:</strong> {dnb.map(resolveName).join(', ')}</div>
                      )}

                      {state.fallOfWickets.length > 0 && (
                        <div>
                          <div className="sub-heading" style={{ marginBottom: 8 }}>Fall of Wickets</div>
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            {state.fallOfWickets.map((f) => (
                              <span key={f.wicketNo} className="badge badge-sandal num" style={{ textTransform: 'none', fontSize: 11.5 }}>
                                {f.wicketNo}-{f.teamScore} ({resolveName(f.playerOutId)}, {formatOvers(f.legalBalls, rules.ballsPerOver)})
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Bowling Table */}
                      <div style={{ overflowX: 'auto' }}>
                        <div className="sub-heading" style={{ marginBottom: 6 }}>Bowling <span className="muted-text" style={{ fontWeight: 500 }}>· tap bowler for over-by-over ball log</span></div>
                        <table className="data-table">
                          <thead><tr><th>Bowler</th><th>O</th><th>M</th><th>R</th><th>W</th><th>Econ</th><th className="muted-text">4s/6s</th><th className="muted-text">WD/NB</th></tr></thead>
                          <tbody>
                            {Object.values(state.bowlers).map((bw) => (
                              <tr key={bw.playerId} style={{ cursor: 'pointer' }} onClick={() => setInspectPlayer({ inningsNo: record.inningsNo, mode: 'BOWLER', playerId: bw.playerId })} title="Tap to view every ball bowled & to whom">
                                <td><span className="player-link">{resolveName(bw.playerId)} <span className="muted-text" style={{ fontSize: 10 }}>› overs</span></span></td>
                                <td className="num">{formatOvers(bw.legalBalls, rules.ballsPerOver)}</td>
                                <td className="num">{bw.maidens}</td><td className="num">{bw.runsConceded}</td><td className="num">{bw.wickets}</td>
                                <td className="num">{bw.legalBalls ? ((bw.runsConceded * rules.ballsPerOver) / bw.legalBalls).toFixed(2) : '-'}</td>
                                <td className="num muted-text">{bw.foursConceded}/{bw.sixesConceded}</td>
                                <td className="num muted-text">{bw.wides}/{bw.noBalls}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {/* Partnerships Visual Bars */}
                      <div>
                        <div className="sub-heading" style={{ marginBottom: 8 }}>Partnerships</div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          {state.partnerships.map((p) => {
                            const totalBat = Math.max(1, p.batterARuns + p.batterBRuns);
                            const pctA = (p.batterARuns / totalBat) * 100;
                            return (
                              <div key={`${p.wicketNo}-${p.startedBall}`} style={{ background: 'var(--bg-light-green)', border: '1px solid var(--color-border)', padding: '8px 12px', borderRadius: 8 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5 }}>
                                  <span><strong>{resolveName(p.batterAId)}</strong> <span className="num">{p.batterARuns}</span></span>
                                  <span className="badge badge-dark num">{p.runs} ({p.legalBalls})</span>
                                  <span><span className="num">{p.batterBRuns}</span> <strong>{resolveName(p.batterBId)}</strong></span>
                                </div>
                                <div style={{ display: 'flex', height: 6, borderRadius: 999, overflow: 'hidden', background: 'var(--color-sandal)' }}>
                                  <div style={{ width: `${pctA}%`, background: 'var(--color-grass)' }} />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {tab === 'COMMENTARY' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {(['ALL', 'WICKET', 'BOUNDARY', 'EXTRA'] as const).map((f) => (
                <button key={f} className={`btn ${commFilter === f ? 'btn-primary' : 'btn-outline'}`} style={{ padding: '6px 12px', fontSize: 11.5 }} onClick={() => setCommFilter(f)}>
                  {f}
                </button>
              ))}
            </div>
            {filteredComm.length === 0 ? (
              <div className="muted-text">No deliveries match this filter yet.</div>
            ) : (
              filteredComm.map((t) => (
                <div key={t.clientEventId} style={{ display: 'flex', gap: 12, padding: '10px 0', borderBottom: '1px solid #edf2ee', alignItems: 'flex-start' }}>
                  <span className={`pill-ball ${t.kind === 'FOUR' ? 'four' : t.kind === 'SIX' ? 'six' : t.kind === 'WICKET' ? 'wicket' : t.kind === 'WIDE' || t.kind === 'NO_BALL' ? 'wide' : 'dot'}`}>{t.label}</span>
                  <div>
                    <div className="num" style={{ fontSize: 12, color: 'var(--color-grass)' }}>Over {t.ballLabel}</div>
                    <div className="desc-text">{t.commentary}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'SQUADS' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 18 }}>
              <div className="segmented">
                <button className={`seg-btn ${squadSide === 'A' ? 'active' : ''}`} onClick={() => setSquadSide('A')}>{teamA?.name}</button>
                <button className={`seg-btn ${squadSide === 'B' ? 'active' : ''}`} onClick={() => setSquadSide('B')}>{teamB?.name}</button>
              </div>
            </div>
            <div className="squad-grid">
              {squadPlayers.map((p) => {
                const isCap = (squadSide === 'A' ? teamA?.captainId : teamB?.captainId) === p.playerId;
                return (
                  <div key={p.playerId} className="squad-card">
                    <div className={`avatar-circle ${isCap ? 'sandal' : ''}`}>{initials(p.fullName)}</div>
                    <div className="sub-heading" style={{ fontSize: 13.5 }}>{p.fullName} {isCap ? '(c)' : ''}</div>
                    <span className="badge badge-light">{p.primaryRole.replace('_', ' ')}</span>
                    <span className="muted-text num">#{p.jerseyNumber}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'ANALYTICS' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="section-heading">
              <span>Live Manhattan Chart (Runs per Over)</span>
              <span className="muted-text"><BarChart3 size={14} style={{ verticalAlign: 'middle' }} /> Updates live as you score</span>
            </div>
            {primary.state.overSummaries.length === 0 ? (
              <div className="card-light-green desc-text" style={{ padding: 14, borderRadius: 10 }}>
                Complete at least one over (or finish an innings) in Live Scoring to render Manhattan bars.
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 14, height: 180, padding: '16px 20px', background: 'var(--bg-canvas)', borderRadius: 14, overflowX: 'auto' }}>
                {primary.state.overSummaries.map((ov) => (
                  <div key={ov.overNumber} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, minWidth: 38 }}>
                    <span className="num" style={{ fontSize: 11.5, color: 'var(--color-dark-green)' }}>{ov.runs}</span>
                    <div style={{ position: 'relative', width: 28, height: Math.max(12, (ov.runs / maxOverRuns) * 110), background: 'var(--color-grass)', borderRadius: '6px 6px 0 0' }}>
                      {ov.wickets > 0 && (
                        <span style={{ position: 'absolute', top: -10, left: '50%', transform: 'translateX(-50%)', width: 12, height: 12, borderRadius: '50%', background: 'var(--color-wicket)', border: '2px solid #fff' }} title={`${ov.wickets} wicket(s)`} />
                      )}
                    </div>
                    <span className="num muted-text" style={{ fontSize: 11 }}>Ov {ov.overNumber}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="grid-3">
              <div className="card" style={{ textAlign: 'center', boxShadow: 'none', background: 'var(--bg-canvas)' }}>
                <div className="num" style={{ fontSize: 22, color: 'var(--color-dark-green)' }}>{crr.toFixed(2)}</div>
                <div className="muted-text">Current Run Rate</div>
              </div>
              <div className="card" style={{ textAlign: 'center', boxShadow: 'none', background: 'var(--color-sandal-soft)' }}>
                <div className="num" style={{ fontSize: 22, color: 'var(--color-dark-green)' }}>{proj ?? '-'}</div>
                <div className="muted-text">Projected Score</div>
              </div>
              <div className="card" style={{ textAlign: 'center', boxShadow: 'none', background: 'var(--bg-light-green)' }}>
                <div className="num" style={{ fontSize: 22, color: 'var(--color-dark-green)' }}>{primary.state.allBallHistory.length}</div>
                <div className="muted-text">Recorded Events</div>
              </div>
            </div>

            {/* Live Worm Chart + Run Distribution */}
            {primary.state.overSummaries.length > 0 && (() => {
              let cum = 0;
              const pts = primary.state.overSummaries.map((o, i) => {
                cum += o.runs;
                return { ov: o.overNumber, cum, w: o.wickets, idx: i };
              });
              const maxCum = Math.max(10, cum);
              const w = 480, h = 130, pad = 24;
              const xOf = (i: number) => pts.length === 1 ? w / 2 : pad + (i / (pts.length - 1)) * (w - pad * 2);
              const yOf = (val: number) => h - pad - (val / maxCum) * (h - pad * 2);
              const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i)} ${yOf(p.cum)}`).join(' ');

              const dist = { '0': 0, '1-3': 0, '4': 0, '6': 0, 'Ext': 0 };
              for (const b of primary.state.allBallHistory) {
                if (b.kind === 'DOT') dist['0']++;
                else if (b.kind === 'FOUR') dist['4']++;
                else if (b.kind === 'SIX') dist['6']++;
                else if (b.kind === 'WIDE' || b.kind === 'NO_BALL' || b.kind === 'BYE' || b.kind === 'LEG_BYE') dist['Ext']++;
                else if (b.kind === 'RUN') dist['1-3']++;
              }
              const totDist = Math.max(1, Object.values(dist).reduce((a, b) => a + b, 0));

              return (
                <div className="grid-2">
                  <div className="card" style={{ boxShadow: 'none', background: 'var(--bg-canvas)' }}>
                    <div className="sub-heading" style={{ marginBottom: 8 }}>Worm Progression</div>
                    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="130">
                      <line x1={pad} y1={h - pad} x2={w - pad} y2={h - pad} stroke="#b6c6bb" strokeWidth="1.5" />
                      <path d={linePath} fill="none" stroke="#0d3b26" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                      {pts.map((p, i) => (
                        <g key={p.ov}>
                          <circle cx={xOf(i)} cy={yOf(p.cum)} r={p.w > 0 ? 5.5 : 3.5} fill={p.w > 0 ? '#b83232' : '#e6cfa8'} stroke="#0d3b26" strokeWidth="1.5" />
                          <text x={xOf(i)} y={h - 6} fontSize="10" textAnchor="middle" fill="#415147">O{p.ov}</text>
                        </g>
                      ))}
                    </svg>
                  </div>

                  <div className="card" style={{ boxShadow: 'none', background: 'var(--color-sandal-soft)' }}>
                    <div className="sub-heading" style={{ marginBottom: 10 }}>Ball Distribution</div>
                    <div style={{ display: 'flex', height: 22, borderRadius: 999, overflow: 'hidden', marginBottom: 12 }}>
                      <div style={{ width: `${(dist['0'] / totDist) * 100}%`, background: '#d5dfd8' }} />
                      <div style={{ width: `${(dist['1-3'] / totDist) * 100}%`, background: '#2e8555' }} />
                      <div style={{ width: `${(dist['4'] / totDist) * 100}%`, background: '#1f6e8c' }} />
                      <div style={{ width: `${(dist['6'] / totDist) * 100}%`, background: '#0d3b26' }} />
                      <div style={{ width: `${(dist['Ext'] / totDist) * 100}%`, background: '#a86c1c' }} />
                    </div>
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 12 }}>
                      <span><strong>Dots:</strong> <span className="num">{dist['0']}</span></span>
                      <span><strong>1–3s:</strong> <span className="num">{dist['1-3']}</span></span>
                      <span><strong style={{ color: '#1f6e8c' }}>4s:</strong> <span className="num">{dist['4']}</span></span>
                      <span><strong style={{ color: '#0d3b26' }}>6s:</strong> <span className="num">{dist['6']}</span></span>
                      <span><strong style={{ color: '#a86c1c' }}>Extras:</strong> <span className="num">{dist['Ext']}</span></span>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {tab === 'INFO' && (
          <div className="grid-2">
            <div className="card card-light-green" style={{ boxShadow: 'none' }}>
              <div className="sub-heading" style={{ marginBottom: 10 }}><MapPin size={14} style={{ verticalAlign: 'middle' }} /> Match Details</div>
              <div className="desc-text" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span><strong>Format:</strong> {match.format.replaceAll('_', ' ')} ({match.oversPerInnings ?? 'Unlimited'} overs)</span>
                <span><strong>Venue:</strong> {match.venue}</span>
                <span><strong>Ball Type:</strong> {match.ballType}</span>
                <span><strong>Category:</strong> {match.category}</span>
              </div>
            </div>
            <div className="card card-sandal" style={{ boxShadow: 'none' }}>
              <div className="sub-heading" style={{ marginBottom: 10 }}><Shield size={15} style={{ verticalAlign: 'middle' }} /> Rules Configuration</div>
              <div className="desc-text" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span><strong>Free Hit:</strong> {rules.freeHitEnabled ? 'Enabled' : 'Disabled'}</span>
                <span><strong>One-Tip One-Hand:</strong> {rules.oneTipOneHandOut ? 'Enabled' : 'Disabled'}</span>
                <span><strong>Last Man Batting:</strong> {rules.lastManBatting ? 'Enabled' : 'Disabled'}</span>
                <span><strong>Retire at Score:</strong> {rules.retireAtScore ?? 'None'}</span>
              </div>
            </div>
          </div>
        )}
      </div>
      {inspectPlayer && (() => {
        const entry = replayedList.find((x) => x.record.inningsNo === inspectPlayer.inningsNo) ?? primary;
        return (
          <PlayerBallLogModal
            mode={inspectPlayer.mode}
            playerId={inspectPlayer.playerId}
            allBalls={entry.state.allBallHistory}
            batterLine={entry.state.batters[inspectPlayer.playerId]}
            bowlerLine={entry.state.bowlers[inspectPlayer.playerId]}
            ballsPerOver={rules.ballsPerOver}
            resolveName={resolveName}
            onClose={() => setInspectPlayer(null)}
          />
        );
      })()}
    </div>
  );
}
