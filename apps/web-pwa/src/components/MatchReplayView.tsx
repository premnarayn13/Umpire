import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react';
import { createInitialInningsState, formatOvers, replayInnings } from '../engine/scoringEngine';
import { buildNameResolver, ensureInningsRecord, rulesFromMatch } from '../engine/matchHelpers';
import { MatchRecord, Player, Team } from '../data/types';

interface Props {
  match: MatchRecord;
  teams: Team[];
  players: Player[];
}

export function MatchReplayView({ match, teams, players }: Props) {
  const rules = useMemo(() => rulesFromMatch(match), [match]);
  const resolveName = useMemo(() => buildNameResolver(players, teams), [players, teams]);
  const inningsList = useMemo(() => ensureInningsRecord(match, players, teams), [match, players, teams]);
  const [innIdx, setInnIdx] = useState(0);
  const activeRec = inningsList[innIdx] ?? inningsList[0];
  const totalEvents = activeRec.events.length;

  const [cursor, setCursor] = useState(totalEvents);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<1 | 2 | 4>(1);

  useEffect(() => { setCursor(totalEvents); setPlaying(false); }, [innIdx, totalEvents]);

  useEffect(() => {
    if (!playing) return;
    const ms = speed === 4 ? 320 : speed === 2 ? 620 : 1100;
    const id = setInterval(() => {
      setCursor((c) => {
        if (c >= totalEvents) {
          setPlaying(false);
          return totalEvents;
        }
        return c + 1;
      });
    }, ms);
    return () => clearInterval(id);
  }, [playing, speed, totalEvents]);

  const frame = useMemo(() => {
    const init = createInitialInningsState({
      inningsId: `${match.matchId}-replay-${activeRec.inningsNo}`,
      inningsNo: activeRec.inningsNo,
      battingTeamId: activeRec.battingTeamId,
      bowlingTeamId: activeRec.bowlingTeamId,
      targetRuns: activeRec.targetRuns,
      openingStrikerId: activeRec.openingStrikerId,
      openingNonStrikerId: activeRec.openingNonStrikerId,
      openingBowlerId: activeRec.openingBowlerId,
    });
    const res = replayInnings(init, activeRec.events.slice(0, cursor), rules, resolveName);
    return res.ok ? res : { ok: true as const, state: init, commentary: 'Start of innings.' };
  }, [match, activeRec, cursor, rules, resolveName]);

  const s = frame.state;
  const lastBall = s.allBallHistory[0];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="hero-pitch-banner" style={{ padding: '16px 18px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <span className="badge badge-sandal">REPLAY · EVENT {cursor}/{totalEvents}</span>
            <h3 className="h-big" style={{ marginTop: 5 }}>
              {resolveName(activeRec.battingTeamId)}
            </h3>
          </div>
          {inningsList.length > 1 && (
            <div className="segmented">
              {inningsList.map((r, i) => (
                <button key={r.inningsNo} className={`seg-btn ${innIdx === i ? 'active' : ''}`} onClick={() => setInnIdx(i)}>
                  Inn {r.inningsNo}
                </button>
              ))}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 8 }}>
          <span className="num" style={{ fontSize: 30, fontWeight: 700, color: 'var(--color-dark-green)', lineHeight: 1 }}>
            {s.totalRuns}/{s.wicketsLost}
          </span>
          <span className="num muted-text" style={{ fontSize: 14 }}>
            ({formatOvers(s.legalBalls, rules.ballsPerOver)} ov)
          </span>
        </div>

        <div style={{ marginTop: 10, padding: '8px 12px', borderRadius: 8, background: 'rgba(255,255,255,0.86)', border: '1px solid var(--color-border-strong)', color: 'var(--color-text)', fontSize: 12.5 }}>
          {lastBall ? <><strong>{lastBall.ballLabel} [{lastBall.label}]:</strong> {lastBall.commentary}</> : 'Ready at start of innings — press Play or scrub the timeline.'}
        </div>
      </div>

      {/* Timeline Scrubber */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <input
          type="range"
          min={0}
          max={totalEvents}
          value={cursor}
          onChange={(e) => { setPlaying(false); setCursor(Number(e.target.value)); }}
          style={{ width: '100%', accentColor: '#1b5e3c', padding: 0, border: 'none' }}
          aria-label="Replay delivery scrubber"
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-outline" onClick={() => { setPlaying(false); setCursor(0); }} title="Restart"><RotateCcw size={15} /></button>
            <button className="btn btn-outline" onClick={() => { setPlaying(false); setCursor((c) => Math.max(0, c - 1)); }}><ChevronLeft size={16} /></button>
            <button className="btn btn-primary" onClick={() => { if (cursor >= totalEvents) setCursor(0); setPlaying((p) => !p); }}>
              {playing ? <Pause size={16} /> : <Play size={16} />} {playing ? 'Pause' : 'Play'}
            </button>
            <button className="btn btn-outline" onClick={() => { setPlaying(false); setCursor((c) => Math.min(totalEvents, c + 1)); }}><ChevronRight size={16} /></button>
          </div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <span className="muted-text">Speed:</span>
            {([1, 2, 4] as const).map((sp) => (
              <button key={sp} className={`btn ${speed === sp ? 'btn-primary' : 'btn-outline'}`} style={{ padding: '5px 10px', fontSize: 12 }} onClick={() => setSpeed(sp)}>
                {sp}×
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Snapshot Crease State */}
      <div className="grid-2">
        <div className="card card-light-green" style={{ boxShadow: 'none' }}>
          <div className="sub-heading" style={{ marginBottom: 8 }}>Crease at Event {cursor}</div>
          <div className="desc-text" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span><strong>{resolveName(s.strikerId)} *</strong></span>
              <span className="num">{s.batters[s.strikerId]?.runs ?? 0} ({s.batters[s.strikerId]?.ballsFaced ?? 0})</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>{resolveName(s.nonStrikerId)}</span>
              <span className="num">{s.batters[s.nonStrikerId]?.runs ?? 0} ({s.batters[s.nonStrikerId]?.ballsFaced ?? 0})</span>
            </div>
          </div>
        </div>
        <div className="card card-sandal" style={{ boxShadow: 'none' }}>
          <div className="sub-heading" style={{ marginBottom: 8 }}>This Over</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {s.currentOverHistory.length === 0 ? (
              <span className="muted-text">Between overs / Start</span>
            ) : (
              s.currentOverHistory.map((t) => (
                <span key={t.clientEventId} className={`pill-ball ${t.kind === 'FOUR' ? 'four' : t.kind === 'SIX' ? 'six' : t.kind === 'WICKET' ? 'wicket' : t.kind === 'WIDE' || t.kind === 'NO_BALL' ? 'wide' : 'dot'}`}>
                  {t.label}
                </span>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

