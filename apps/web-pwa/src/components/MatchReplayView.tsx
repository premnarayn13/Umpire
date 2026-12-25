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

