import { useState } from 'react';
import { Plus, Trash2, Users } from 'lucide-react';
import { Player, Team } from '../data/types';
import { initials } from '../data/seedStore';

interface Props {
  teams: Team[];
  players: Player[];
  onCreateTeam: (team: Team) => void;
  onDeleteTeam: (teamId: string) => void;
  onTogglePlayerTeam: (playerId: string, teamId: string) => void;
}

export function TeamSquadView({ teams, players, onCreateTeam, onDeleteTeam, onTogglePlayerTeam }: Props) {
  const [selectedId, setSelectedId] = useState<string>(teams[0]?.teamId ?? '');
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
