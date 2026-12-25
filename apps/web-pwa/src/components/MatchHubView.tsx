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
