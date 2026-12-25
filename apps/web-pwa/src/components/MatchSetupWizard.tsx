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
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="hero-pitch-banner" style={{ padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h3 className="h-big" style={{ fontSize: 18 }}>Match Setup Wizard</h3>
          <p className="muted-text">Configure teams, rules, toss, and opening players in 3 quick steps.</p>
        </div>
        <div className="segmented">
          {([[1, '1. Match'], [2, '2. Toss'], [3, '3. Openers']] as const).map(([n, lbl]) => (
            <button key={n} className={`seg-btn ${step === n ? 'active' : ''}`} onClick={() => setStep(n)}>
              {step > n && <CheckCircle2 size={11} style={{ marginRight: 3, verticalAlign: 'middle' }} />}{lbl}
            </button>
          ))}
        </div>
      </div>

      {overlapIds.length > 0 && (
        <div className="card card-sandal" style={{ padding: '10px 14px', display: 'flex', gap: 8, alignItems: 'center' }}>
          <AlertTriangle size={15} color="#74531f" />
          <span className="desc-text" style={{ color: 'var(--color-sandal-text)' }}>
            <strong>Multi-team player overlap in this match:</strong> {overlapNames.join(', ')} belong to both squads. Assign which single side they represent for today's match inside Scoring/Squads (their stats stay separated per team!).
          </span>
        </div>
      )}

      {step === 1 && (
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <div className="sub-heading" style={{ marginBottom: 8 }}>Format Preset</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {(Object.keys(formatDefaults) as MatchFormat[]).map((f) => (
                <button key={f} className={`btn ${format === f ? 'btn-primary' : 'btn-outline'}`} onClick={() => selectFormat(f)}>
                  {formatDefaults[f].label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid-2">
            <div className="form-field"><label>Team A</label><select value={teamAId} onChange={(e) => setTeamAId(e.target.value)}>{teams.map((t) => <option key={t.teamId} value={t.teamId}>{t.name}</option>)}</select></div>
            <div className="form-field"><label>Team B</label><select value={teamBId} onChange={(e) => setTeamBId(e.target.value)}>{teams.map((t) => <option key={t.teamId} value={t.teamId}>{t.name}</option>)}</select></div>
          </div>

          <div className="grid-4">
            <div className="form-field"><label>Title (optional)</label><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Weekend Final" /></div>
            <div className="form-field"><label>Venue</label><input value={venue} onChange={(e) => setVenue(e.target.value)} /></div>
            <div className="form-field"><label>Overs / Inn</label><input type="number" disabled={format === 'TEST'} value={overs} onChange={(e) => setOvers(e.target.value)} placeholder="Unlimited" /></div>
            <div className="form-field"><label>Players / Team</label><input type="number" value={playersPerTeam} onChange={(e) => setPlayersPerTeam(e.target.value)} /></div>
          </div>

          {/* Optional rules cleanly collapsed under dropdown toggle */}
          <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: 10 }}>
            <button className="btn btn-light" onClick={() => setShowAdvanced((s) => !s)}>
              Optional Rules &amp; Ball Type <ChevronDown size={13} style={{ transform: showAdvanced ? 'rotate(180deg)' : 'none', transition: 'transform 120ms' }} />
            </button>
            {showAdvanced && (
              <div className="card-light-green" style={{ marginTop: 10, padding: 12, borderRadius: 10, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="grid-3">
                  <div className="form-field"><label>Ball Type</label><select value={ballType} onChange={(e) => setBallType(e.target.value as MatchRecord['ballType'])}><option value="TENNIS">Tennis</option><option value="LEATHER">Leather</option><option value="OTHER">Other</option></select></div>
                  <div className="form-field"><label>Category</label><select value={category} onChange={(e) => setCategory(e.target.value as MatchRecord['category'])}><option value="FRIENDLY">Friendly</option><option value="TOURNAMENT">Tournament</option><option value="PRACTICE">Practice</option></select></div>
                  <div className="form-field"><label>Retire at Score</label><input type="number" value={retireAt} onChange={(e) => setRetireAt(e.target.value)} placeholder="None (e.g. 30)" /></div>
                </div>
                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 12.5 }}>
                  <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={freeHit} onChange={(e) => setFreeHit(e.target.checked)} /> Free Hit on No-Ball</label>
                  <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={oneTipOneHand} onChange={(e) => setOneTipOneHand(e.target.checked)} /> One-Tip One-Hand Out</label>
                  <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={lastManBatting} onChange={(e) => setLastManBatting(e.target.checked)} /> Last-Man Batting</label>
                </div>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button className="btn btn-primary" disabled={teamAId === teamBId} onClick={() => setStep(2)}>Next: Toss →</button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="sub-heading">Toss Winner</span>
            <button className="btn btn-sandal" onClick={() => setTossWinnerId(Math.random() < 0.5 ? teamAId : teamBId)}>
              <Coins size={13} /> Flip Coin
            </button>
          </div>
          <div className="grid-2">
            {[teamAId, teamBId].map((id) => {
              const t = teams.find((x) => x.teamId === id);
              const active = tossWinnerId === id;
              return (
                <button
                  key={id}
                  className="card"
                  onClick={() => setTossWinnerId(id)}
                  style={{
                    textAlign: 'left',
                    background: active ? 'var(--bg-light-green-strong)' : '#fff',
                    borderColor: active ? 'var(--color-dark-green)' : 'var(--color-border)',
                  }}
                >
                  <div className="h-side">{t?.name}</div>
                  <div className="muted-text">{active ? 'Won toss' : 'Tap to select'}</div>
                </button>
              );
            })}
          </div>
          <div>
            <div className="sub-heading" style={{ marginBottom: 6 }}>Decision</div>
            <div className="segmented">
              <button className={`seg-btn ${tossDecision === 'BAT' ? 'active' : ''}`} onClick={() => setTossDecision('BAT')}>Bat First</button>
              <button className={`seg-btn ${tossDecision === 'BOWL' ? 'active' : ''}`} onClick={() => setTossDecision('BOWL')}>Bowl First</button>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <button className="btn btn-outline" onClick={() => setStep(1)}>← Back</button>
            <button className="btn btn-primary" onClick={() => setStep(3)}>Next: Openers →</button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="grid-3">
            <div className="form-field"><label>Opening Striker</label><select value={strikerId} onChange={(e) => setStrikerId(e.target.value)}>{players.map((p) => <option key={p.playerId} value={p.playerId}>{p.fullName}</option>)}</select></div>
            <div className="form-field"><label>Opening Non-Striker</label><select value={nonStrikerId} onChange={(e) => setNonStrikerId(e.target.value)}>{players.map((p) => <option key={p.playerId} value={p.playerId}>{p.fullName}</option>)}</select></div>
            <div className="form-field"><label>Opening Bowler</label><select value={bowlerId} onChange={(e) => setBowlerId(e.target.value)}>{players.map((p) => <option key={p.playerId} value={p.playerId}>{p.fullName}</option>)}</select></div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <button className="btn btn-outline" onClick={() => setStep(2)}>← Back</button>
            <button className="btn btn-primary" onClick={finish}>Start Match</button>
          </div>
        </div>
      )}
    </div>
  );
}
