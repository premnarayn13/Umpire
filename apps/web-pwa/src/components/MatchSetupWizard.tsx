import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Coins, ChevronDown } from 'lucide-react';
import { MatchFormat, MatchRecord, Player, Team } from '../data/types';
import { findMatchTeamOverlap } from '../engine/playerStatsEngine';

interface Props {
  teams: Team[];
  players: Player[];
  onCreated: (match: MatchRecord) => void;
}

const formatDefaults: Record<MatchFormat, { label: string; overs: number | null; players: number; freeHit: boolean; street: boolean }> = {
  T20: { label: 'T20 (20 Ov)', overs: 20, players: 11, freeHit: true, street: false },
  ODI: { label: 'ODI (50 Ov)', overs: 50, players: 11, freeHit: true, street: false },
  TEST: { label: 'Test (4 Inn)', overs: null, players: 11, freeHit: false, street: false },
  STREET_GULLY_6: { label: 'Street (6 Ov)', overs: 6, players: 6, freeHit: false, street: true },
  BOX_CRICKET_8: { label: 'Box (8 Ov)', overs: 8, players: 7, freeHit: true, street: true },
};

export function MatchSetupWizard({ teams, players, onCreated }: Props) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [title, setTitle] = useState('');
  const [teamAId, setTeamAId] = useState(teams[0]?.teamId ?? '');
  const [teamBId, setTeamBId] = useState(teams[1]?.teamId ?? teams[0]?.teamId ?? '');
  const [venue, setVenue] = useState('Marina Turf Ground');
  const [format, setFormat] = useState<MatchFormat>('T20');
  const [overs, setOvers] = useState('20');
  const [playersPerTeam, setPlayersPerTeam] = useState('11');
  const [ballType, setBallType] = useState<MatchRecord['ballType']>('TENNIS');
  const [category, setCategory] = useState<MatchRecord['category']>('FRIENDLY');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [oneTipOneHand, setOneTipOneHand] = useState(false);
  const [lastManBatting, setLastManBatting] = useState(false);
  const [freeHit, setFreeHit] = useState(true);
  const [retireAt, setRetireAt] = useState('');
  const [tossWinnerId, setTossWinnerId] = useState(teams[0]?.teamId ?? '');
  const [tossDecision, setTossDecision] = useState<'BAT' | 'BOWL'>('BAT');
  const [strikerId, setStrikerId] = useState(players[0]?.playerId ?? '');
  const [nonStrikerId, setNonStrikerId] = useState(players[1]?.playerId ?? '');
  const [bowlerId, setBowlerId] = useState(players[7]?.playerId ?? players[2]?.playerId ?? '');

  const teamA = teams.find((t) => t.teamId === teamAId);
  const teamB = teams.find((t) => t.teamId === teamBId);
  const overlapIds = teamA && teamB ? findMatchTeamOverlap(teamA.playerIds, teamB.playerIds) : [];
  const overlapNames = overlapIds.map((id) => players.find((p) => p.playerId === id)?.fullName ?? id);

  const selectFormat = (f: MatchFormat) => {
    setFormat(f);
    const d = formatDefaults[f];
    setOvers(d.overs === null ? '' : String(d.overs));
    setPlayersPerTeam(String(d.players));
    setFreeHit(d.freeHit);
    setOneTipOneHand(d.street);
    setLastManBatting(d.street);
  };

  const finish = () => {
    if (teamAId === teamBId) return;
    onCreated({
      matchId: `m-${Date.now()}`,
      title: title.trim() || `${teamA?.name ?? 'Team A'} vs ${teamB?.name ?? 'Team B'}`,
      teamAId, teamBId, venue: venue.trim() || 'Local Ground',
      format, oversPerInnings: format === 'TEST' ? null : Number(overs) || 20,
      playersPerTeam: Number(playersPerTeam) || 11,
      ballType, category, status: 'LIVE',
      tossWinnerId, tossDecision, dateLabel: 'Just Started',
      scoreA: '0/0', oversA: '0.0', crr: '0.00',
      openingStrikerId: strikerId, openingNonStrikerId: nonStrikerId, openingBowlerId: bowlerId,
      customRules: { oneTipOneHand, lastManBatting, freeHit, retireAtScore: retireAt ? Number(retireAt) : null },
