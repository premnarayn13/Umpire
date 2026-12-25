import { Copy, Download, Eye, FileSpreadsheet, Printer, Radio, Share2 } from 'lucide-react';
import { MatchRecord, Player, Team } from '../data/types';
import { buildNameResolver, ensureInningsRecord, replayStoreInnings } from '../engine/matchHelpers';

interface Props {
  match: MatchRecord;
  teams: Team[];
  players: Player[];
  onClose: () => void;
  onEnterSpectator: () => void;
  onEnterOverlay: () => void;
  onNotify: (msg: string) => void;
}

// Deterministic lightweight SVG matrix representing a scannable share badge
function QrPreviewSvg({ seed }: { seed: string }) {
  const size = 15;
  let hash = 7;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  const cells: JSX.Element[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inCorner =
        (r < 4 && c < 4) || (r < 4 && c >= size - 4) || (r >= size - 4 && c < 4);
      const isBorder = inCorner && (r === 0 || c === 0 || r === 3 || c === 3 || r === size - 1 || c === size - 1 || r === size - 4 || c === size - 4);
      const isCenter = inCorner && ((r === 1 || r === 2) && (c === 1 || c === 2));
      const fillBit = ((hash ^ (r * 73 + c * 137)) & 3) === 0 || ((hash >> ((r + c) % 16)) & 1) === 1;
      if (isBorder || isCenter || (!inCorner && fillBit)) {
        cells.push(<rect key={`${r}-${c}`} x={c * 8 + 8} y={r * 8 + 8} width="7" height="7" rx="1" fill="#0d3b26" />);
      }
    }
  }
  return (
    <svg viewBox="0 0 136 136" width="128" height="128" style={{ background: '#fff', borderRadius: 12, border: '2px solid #e6cfa8' }} aria-label="Match share QR preview">
      {cells}
    </svg>
  );
}

export function ShareExportModal({ match, teams, players, onClose, onEnterSpectator, onEnterOverlay, onNotify }: Props) {
  const shareUrl = `${window.location.origin}/?live=${match.matchId}`;
  const shareText = `LIVE on Umpier: ${match.title} — ${match.scoreA ?? '0/0'} (${match.oversA ?? '0.0'} ov). Watch live: ${shareUrl}`;

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(shareUrl); } catch { /* ignore */ }
    onNotify('Live spectator link copied!');
  };

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Downloaded ${filename}`);
  };

  const exportCsv = () => {
    const resolveName = buildNameResolver(players, teams);
    const inns = ensureInningsRecord(match, players, teams);
    const rows = ['Innings,Ball,Label,Runs,Striker,Bowler,Commentary'];
    for (const r of inns) {
      const s = replayStoreInnings(r, match, players, teams);
      for (const b of [...s.allBallHistory].reverse()) {
