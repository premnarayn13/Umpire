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
