import { useMemo, useState } from 'react';
import { ChevronDown, Plus, Search, Users } from 'lucide-react';
import { MatchRecord, Player, PlayerRole, Team } from '../data/types';
import { initials } from '../data/seedStore';
import { computePlayerMultiTeamStats } from '../engine/playerStatsEngine';
import { formatOvers } from '../engine/scoringEngine';

interface Props {
  players: Player[];
  teams: Team[];
  matches: MatchRecord[];
  onCreatePlayer: (player: Player) => void;
  onTogglePlayerTeam: (playerId: string, teamId: string) => void;
}

export function PlayerHubView({ players, teams, matches, onCreatePlayer, onTogglePlayerTeam }: Props) {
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
