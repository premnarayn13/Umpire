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
