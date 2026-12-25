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
        const cleanComm = b.commentary.replaceAll('"', '""');
        rows.push(`${r.inningsNo},${b.ballLabel},${b.label},${b.teamRuns},"","${resolveName(s.currentBowlerId)}","${cleanComm}"`);
      }
    }
    downloadFile(`umpier-${match.matchId}-balls.csv`, rows.join('\n'), 'text/csv;charset=utf-8');
  };

  const exportJson = () => {
    downloadFile(`umpier-${match.matchId}-backup.json`, JSON.stringify(match, null, 2), 'application/json');
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" style={{ maxWidth: 540 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div>
            <h3 className="h-big" style={{ fontSize: 20, color: 'var(--color-dark-green)' }}>Live Sharing, Spectator &amp; Exports</h3>
            <p className="muted-text">Share read-only live score, open broadcast overlay, or export data.</p>
          </div>
          <button className="btn btn-ghost" onClick={onClose}>✕</button>
        </div>

        <div className="card card-light-green" style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap', marginBottom: 14 }}>
          <QrPreviewSvg seed={shareUrl} />
          <div style={{ flex: 1, minWidth: 200, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span className="badge badge-dark" style={{ alignSelf: 'flex-start' }}><Radio size={12} /> WebSocket Ready</span>
            <input readOnly value={shareUrl} style={{ fontSize: 12 }} />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="btn btn-primary" style={{ padding: '7px 12px', fontSize: 12 }} onClick={copyLink}><Copy size={13} /> Copy Link</button>
              <a className="btn btn-primary" style={{ padding: '7px 12px', fontSize: 12, textDecoration: 'none' }} href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noreferrer">
                <Share2 size={13} /> WhatsApp
              </a>
              <a className="btn btn-outline" style={{ padding: '7px 12px', fontSize: 12, textDecoration: 'none' }} href={`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(match.title)}`} target="_blank" rel="noreferrer">
                Telegram
              </a>
            </div>
          </div>
        </div>

        <div className="grid-2" style={{ gap: 10, marginBottom: 14 }}>
          <button className="btn btn-sandal" onClick={() => { onClose(); onEnterSpectator(); }}>
            <Eye size={15} /> Open Spectator Mode
          </button>
          <button className="btn btn-outline" onClick={() => { onClose(); onEnterOverlay(); }}>
            <Radio size={15} /> Broadcast / OBS Overlay
          </button>
        </div>

        <div className="sub-heading" style={{ marginBottom: 8 }}>Offline &amp; Official Exports</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-outline" style={{ padding: '8px 12px', fontSize: 12 }} onClick={() => { onClose(); setTimeout(() => window.print(), 120); }}>
            <Printer size={14} /> Print / Save PDF
          </button>
          <button className="btn btn-outline" style={{ padding: '8px 12px', fontSize: 12 }} onClick={exportCsv}>
            <FileSpreadsheet size={14} /> Export Ball-by-Ball CSV
          </button>
          <button className="btn btn-outline" style={{ padding: '8px 12px', fontSize: 12 }} onClick={exportJson}>
            <Download size={14} /> Backup Match JSON
          </button>
        </div>
      </div>
    </div>
  );
}

