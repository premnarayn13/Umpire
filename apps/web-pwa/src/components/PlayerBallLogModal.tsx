import { X } from 'lucide-react';
import { BatterLine, BowlerLine, formatOvers, NameResolver, OverBallToken } from '../engine/scoringEngine';

interface Props {
  mode: 'BATTER' | 'BOWLER';
  playerId: string;
  allBalls: OverBallToken[]; // chronological or reverse-chronological
  batterLine?: BatterLine;
  bowlerLine?: BowlerLine;
  ballsPerOver?: number;
  resolveName: NameResolver;
  onClose: () => void;
}

function ballClass(kind: OverBallToken['kind']): string {
  switch (kind) {
    case 'FOUR': return 'four';
    case 'SIX': return 'six';
    case 'WICKET': return 'wicket';
    case 'WIDE': return 'wide';
    case 'NO_BALL': return 'noball';
    case 'BYE': return 'bye';
    case 'LEG_BYE': return 'legbye';
    case 'DEAD_BALL': return 'dead';
    case 'DOT': return 'dot';
    default: return 'run';
  }
}

export function PlayerBallLogModal({
  mode,
  playerId,
  allBalls,
  batterLine,
  bowlerLine,
  ballsPerOver = 6,
  resolveName,
  onClose,
}: Props) {
  // Always display chronological order (ball 0.1 -> latest)
  const chronological = [...allBalls].reverse();

  const playerBalls = mode === 'BATTER'
    ? chronological.filter((b) => b.strikerId === playerId && !b.isWide)
    : chronological.filter((b) => b.bowlerId === playerId);

  // Group by over number (1-indexed display)
  const oversMap = new Map<number, OverBallToken[]>();
  for (const b of playerBalls) {
    const ov = b.overNumber + 1;
    const list = oversMap.get(ov) ?? [];
    list.push(b);
    oversMap.set(ov, list);
  }
  const overEntries = [...oversMap.entries()].sort((a, b) => a[0] - b[0]);

  // Quick matchup breakdown for batter ("vs whom") or bowler ("to whom")
  const matchupMap = new Map<string, { runs: number; balls: number; outs: number }>();
  for (const b of playerBalls) {
    const oppId = mode === 'BATTER' ? b.bowlerId : b.strikerId;
    const m = matchupMap.get(oppId) ?? { runs: 0, balls: 0, outs: 0 };
    m.runs += mode === 'BATTER' ? b.batRuns : b.teamRuns;
    if (b.legal || (mode === 'BATTER' && !b.isWide)) m.balls += 1;
    if (b.kind === 'WICKET') m.outs += 1;
    matchupMap.set(oppId, m);
  }
  const matchups = [...matchupMap.entries()];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" style={{ maxWidth: 540 }} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 10 }}>
          <div>
            <span className={`badge ${mode === 'BATTER' ? 'badge-grass' : 'badge-sandal'}`}>
              {mode === 'BATTER' ? 'BATTER BALL-BY-BALL' : 'BOWLER OVER-BY-OVER'}
            </span>
            <h3 className="h-big" style={{ fontSize: 18, marginTop: 4 }}>{resolveName(playerId)}</h3>
            {mode === 'BATTER' && batterLine?.dismissalText && (
              <div className="muted-text">{batterLine.dismissalText}</div>
            )}
          </div>
          <button className="btn btn-outline" style={{ padding: '4px 7px' }} onClick={onClose} aria-label="Close">
            <X size={14} />
          </button>
        </div>

        {/* Summary KPI Strip */}
        {mode === 'BATTER' && batterLine && (
          <div className="grid-4" style={{ gap: 6, marginBottom: 10 }}>
            {[
              ['R (B)', `${batterLine.runs} (${batterLine.ballsFaced})`],
              ['SR', batterLine.ballsFaced ? ((batterLine.runs * 100) / batterLine.ballsFaced).toFixed(1) : '-'],
              ['4s / 6s', `${batterLine.fours} / ${batterLine.sixes}`],
              ['OVERS', `${overEntries.length} ov`],
            ].map(([lbl, val]) => (
              <div key={String(lbl)} className="card-light-green" style={{ padding: '6px 8px', borderRadius: 7, textAlign: 'center' }}>
                <div className="num" style={{ fontSize: 14, fontWeight: 700, color: 'var(--dark-green)' }}>{val}</div>
                <div className="muted-text" style={{ fontSize: 9.5, fontWeight: 700 }}>{lbl}</div>
              </div>
            ))}
          </div>
        )}

        {mode === 'BOWLER' && bowlerLine && (
          <div className="grid-4" style={{ gap: 6, marginBottom: 10 }}>
            {[
              ['O-M-R-W', `${formatOvers(bowlerLine.legalBalls, ballsPerOver)}-${bowlerLine.maidens}-${bowlerLine.runsConceded}-${bowlerLine.wickets}`],
              ['ECON', bowlerLine.legalBalls ? ((bowlerLine.runsConceded * ballsPerOver) / bowlerLine.legalBalls).toFixed(2) : '-'],
              ['EXTRAS', `WD ${bowlerLine.wides} · NB ${bowlerLine.noBalls}`],
              ['BOUNDARIES', `4s ${bowlerLine.foursConceded} · 6s ${bowlerLine.sixesConceded}`],
            ].map(([lbl, val]) => (
              <div key={String(lbl)} className="card-sandal" style={{ padding: '6px 8px', borderRadius: 7, textAlign: 'center' }}>
                <div className="num" style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--dark-green)' }}>{val}</div>
                <div className="muted-text" style={{ fontSize: 9.5, fontWeight: 700 }}>{lbl}</div>
              </div>
            ))}
          </div>
        )}

        {/* Opponent Matchup Summary ("From Whom" / "To Whom") */}
        {matchups.length > 0 && (
          <div style={{ marginBottom: 10 }}>
            <div className="sub-heading" style={{ fontSize: 11.5, marginBottom: 5 }}>
              {mode === 'BATTER' ? 'Faced vs Bowlers' : 'Bowled to Batters'}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
              {matchups.map(([oppId, st]) => (
                <span key={oppId} className="badge badge-light num" style={{ textTransform: 'none', fontSize: 11 }}>
                  {resolveName(oppId)}: {st.runs}({st.balls}){st.outs > 0 ? ` · ${st.outs}W` : ''}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Over-by-Over Ball History */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 330, overflowY: 'auto' }}>
          {overEntries.length === 0 ? (
            <div className="muted-text">No deliveries recorded for this player in this innings yet.</div>
          ) : (
            overEntries.map(([ovNo, balls]) => (
              <div key={ovNo} style={{ border: '1px solid var(--avocado-green)', borderRadius: 8, overflow: 'hidden' }}>
                <div style={{ background: 'var(--avocado-green)', color: '#fff', padding: '4px 10px', display: 'flex', justifyContent: 'space-between', fontSize: 11.5, fontWeight: 700 }}>
                  <span>Over {ovNo}</span>
                  <span className="num">{balls.length} ball{balls.length === 1 ? '' : 's'} · {balls.reduce((a, b) => a + (mode === 'BATTER' ? b.batRuns : b.teamRuns), 0)} runs</span>
                </div>
                <div style={{ padding: '4px 8px', background: '#f5fcf0', display: 'flex', flexDirection: 'column', gap: 3 }}>
                  {balls.map((b) => (
                    <div key={b.clientEventId} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 2px', borderBottom: '1px solid #d4eac4' }}>
                      <span className="num" style={{ fontSize: 11, fontWeight: 700, color: 'var(--moss-green)', minWidth: 28 }}>{b.ballLabel}</span>
                      <span className={`pill-ball ${ballClass(b.kind)}`} style={{ minWidth: 26, height: 22, fontSize: 10 }}>{b.label}</span>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--dark-green)' }}>
                          {mode === 'BATTER' ? `from ${resolveName(b.bowlerId)}` : `to ${resolveName(b.strikerId)}`}
                        </div>
                        <div className="muted-text" style={{ fontSize: 11 }}>{b.commentary}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

