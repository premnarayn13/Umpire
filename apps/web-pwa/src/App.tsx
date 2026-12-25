import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  History,
  Home,
  Palette,
  Play,
  Plus,
  Shield,
  Trophy,
  UserCircle2,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  defaultGuestSession,
  initialMatches,
  initialPlayers,
  initialTeams,
  loadState,
  saveState,
} from './data/seedStore';
import { MatchRecord, Player, Team, UserSession } from './data/types';
import { MatchHubView } from './components/MatchHubView';
import { LiveScoringView } from './components/LiveScoringView';
import { TeamSquadView } from './components/TeamSquadView';
import { PlayerHubView } from './components/PlayerHubView';
import { MatchSetupWizard } from './components/MatchSetupWizard';
import { DesignSystemView } from './components/DesignSystemView';
import { TournamentsView } from './components/TournamentsView';
import { ShareExportModal } from './components/ShareExportModal';
import { MatchReplayView } from './components/MatchReplayView';

type Tab = 'home' | 'score' | 'match' | 'replay' | 'teams' | 'players' | 'tournaments' | 'setup' | 'design';

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [session, setSession] = useState<UserSession>(() => loadState('umpier_v2_session', defaultGuestSession));
  const [teams, setTeams] = useState<Team[]>(() => loadState('umpier_v2_teams', initialTeams));
  const [players, setPlayers] = useState<Player[]>(() => loadState('umpier_v2_players', initialPlayers));
  const [matches, setMatches] = useState<MatchRecord[]>(() => {
    const saved = loadState('umpier_v2_matches', initialMatches);
    const existingIds = new Set(saved.map((m) => m.matchId));
    const missingSeeds = initialMatches.filter((m) => !existingIds.has(m.matchId));
    return missingSeeds.length > 0 ? [...saved, ...missingSeeds] : saved;
  });
  const [selectedMatchId, setSelectedMatchId] = useState<string>(matches[0]?.matchId ?? 'm1');
  const [toast, setToast] = useState<string | null>(null);
  const [backendOnline, setBackendOnline] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [spectatorMode, setSpectatorMode] = useState(() => new URLSearchParams(window.location.search).has('live'));
  const [overlayMode, setOverlayMode] = useState(false);
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');

  useEffect(() => saveState('umpier_v2_teams', teams), [teams]);
  useEffect(() => saveState('umpier_v2_players', players), [players]);
  useEffect(() => saveState('umpier_v2_matches', matches), [matches]);
  useEffect(() => saveState('umpier_v2_session', session), [session]);

  useEffect(() => {
    fetch('/api/v1/health')
      .then((r) => setBackendOnline(r.ok))
      .catch(() => setBackendOnline(false));
  }, []);

  const notify = (msg: string) => {
    if (msg === 'OPEN_SHARE_MODAL') {
      setShowShareModal(true);
      return;
    }
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  };

  const togglePlayerTeam = (playerId: string, teamId: string) => {
    setTeams((prev) =>
      prev.map((t) => {
        if (t.teamId !== teamId) return t;
        const exists = t.playerIds.includes(playerId);
        return {
          ...t,
          playerIds: exists ? t.playerIds.filter((id) => id !== playerId) : [...t.playerIds, playerId],
        };
      })
    );
    notify('Team roster updated');
  };

  const selectedMatch = matches.find((m) => m.matchId === selectedMatchId) ?? matches[0];
  const liveMatches = matches.filter((m) => m.status === 'LIVE');
  const formatSwitchLabel = (m: MatchRecord) => {
    const a = teams.find((t) => t.teamId === m.teamAId)?.shortName ?? 'A';
    const b = teams.find((t) => t.teamId === m.teamBId)?.shortName ?? 'B';
    return `${a} vs ${b} (${m.scoreA ?? '0/0'})`;
  };

  const pageMeta: Record<Tab, { title: string; subtitle: string }> = {
    home: { title: 'Dashboard', subtitle: 'Overview of live games, squads & recent results' },
    score: { title: 'Live Scoring', subtitle: 'Ball-by-ball scorer · Hotkeys: 0–6, W, I, N, B, L, D, S, Ctrl+Z' },
    match: { title: 'Match Hub', subtitle: 'Scorecard, partnerships, commentary & charts' },
    replay: { title: 'Match Replay', subtitle: 'Delivery-by-delivery timeline reconstruction' },
    teams: { title: 'Teams & Squads', subtitle: 'Multi-team player memberships & combinations' },
    players: { title: 'Players', subtitle: 'Per-team & overall combined career statistics' },
    tournaments: { title: 'Tournaments', subtitle: 'Fixtures, brackets & exact ICC Net Run Rate' },
    setup: { title: 'New Match', subtitle: 'Configure format, rules, toss & openers' },
    design: { title: 'Design System', subtitle: 'Light Green / Grass Green / Sandal & 3-level font scale' },
  };

  const navItems: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: 'Dashboard', icon: <Home /> },
    { id: 'score', label: 'Live Scoring', icon: <Play /> },
    { id: 'match', label: 'Match Hub', icon: <Activity /> },
    { id: 'replay', label: 'Replay', icon: <History /> },
    { id: 'tournaments', label: 'Tournaments', icon: <Trophy /> },
    { id: 'teams', label: 'Teams', icon: <Shield /> },
    { id: 'players', label: 'Players', icon: <Users /> },
    { id: 'design', label: 'Theme', icon: <Palette /> },
  ];

  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!authName.trim()) return;
    setSession({
      userId: `u-${Date.now()}`,
      displayName: authName.trim(),
      email: authEmail.trim() || undefined,
      isGuest: false,
    });
    setShowAuthModal(false);
    notify(`Signed in as ${authName.trim()}`);
  };

  return (
    <div className="app-shell">
      {/* === LIGHT GREEN PROFESSIONAL SIDEBAR === */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">U</div>
          <div className="brand-text">
            <h1>Umpier</h1>
            <span>CRICKET PLATFORM</span>
          </div>
        </div>

        <nav className="nav-list">
          {navItems.map((item) => (
            <button
              key={item.id}
              className={`nav-btn ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => setActiveTab(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
            {backendOnline ? <Wifi size={12} color="#23864b" /> : <WifiOff size={12} color="#74531f" />}
            <span>{backendOnline ? 'PostgreSQL API Live' : 'Offline Local Store'}</span>
          </div>
          <button
            className="btn btn-outline"
            style={{ width: '100%', justifyContent: 'flex-start' }}
            onClick={() => setShowAuthModal(true)}
          >
            <UserCircle2 /> {session.isGuest ? 'Guest · Sign In' : session.displayName}
          </button>
        </div>
      </aside>

      {/* === MOBILE HEADER === */}
      <div className="main-area">
        {/* === CLEAN SOLID MOBILE HEADER (Always visible on ALL pages including Live Scoring!) === */}
        <header className="mobile-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
            {activeTab !== 'home' ? (
              <button className="nav-back-btn" onClick={() => setActiveTab('home')} aria-label="Back to Dashboard">
                <ArrowLeft />
              </button>
            ) : (
              <div className="brand-mark" style={{ width: 26, height: 26, fontSize: 13, flexShrink: 0 }}>U</div>
            )}
            <div style={{ minWidth: 0 }}>
              <div className="font-1" style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.05, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {activeTab === 'home' ? 'Umpier' : pageMeta[activeTab].title}
              </div>
              <div className="muted-text" style={{ fontSize: 10, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {activeTab === 'home'
                  ? `${liveMatches.length} Live Match${liveMatches.length === 1 ? '' : 'es'}`
                  : (selectedMatch?.title ?? 'Cricket Platform')}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexShrink: 0 }}>
            {liveMatches.length > 1 && activeTab === 'score' && (
              <select
                className="nav-select"
                style={{ maxWidth: 118, padding: '4px 6px', fontSize: 10.5 }}
                value={selectedMatchId}
                onChange={(e) => setSelectedMatchId(e.target.value)}
                aria-label="Switch live match"
              >
                {liveMatches.map((m) => (
                  <option key={m.matchId} value={m.matchId}>{formatSwitchLabel(m)}</option>
                ))}
              </select>
            )}
            {activeTab !== 'setup' && activeTab !== 'score' && (
              <button className="btn" style={{ padding: '4px 9px', fontSize: 11, background: 'var(--lawn-green)', color: 'var(--dark-green)', borderColor: 'transparent' }} onClick={() => setActiveTab('setup')}>
                <Plus /> Match
              </button>
            )}
            <button className="btn btn-outline" style={{ padding: '4px 7px' }} onClick={() => setShowAuthModal(true)} aria-label="Account">
              <UserCircle2 />
            </button>
          </div>
        </header>

        {/* === CLEAN SOLID DARK GREEN TOPBAR === */}
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            {activeTab !== 'home' && (
              <button className="nav-back-btn" onClick={() => setActiveTab('home')} aria-label="Back to Dashboard">
                <ArrowLeft />
              </button>
            )}
            <div className="topbar-title" style={{ minWidth: 0 }}>
              <h2>{pageMeta[activeTab].title}</h2>
              <p>{pageMeta[activeTab].subtitle}</p>
            </div>
          </div>
          <div className="topbar-actions">
            {liveMatches.length > 0 && (
              <select
                className="nav-select"
                value={liveMatches.some((m) => m.matchId === selectedMatchId) ? selectedMatchId : liveMatches[0].matchId}
                onChange={(e) => {
                  setSelectedMatchId(e.target.value);
                  if (activeTab === 'home') setActiveTab('score');
                }}
                aria-label="Switch live match"
              >
                {liveMatches.map((m) => (
                  <option key={m.matchId} value={m.matchId}>
                    LIVE: {formatSwitchLabel(m)}
                  </option>
                ))}
              </select>
            )}
            <span className="badge" style={{ background: backendOnline ? 'rgba(124,252,0,0.2)' : 'rgba(255,255,255,0.12)', color: backendOnline ? 'var(--lawn-green)' : 'rgba(255,255,255,0.85)', borderColor: 'rgba(255,255,255,0.2)' }}>
              {backendOnline ? 'API Live' : 'Offline'}
            </span>
            {activeTab !== 'setup' && (
              <button className="btn btn-primary" onClick={() => setActiveTab('setup')}>
                <Plus /> New Match
              </button>
            )}
          </div>
        </header>

        <main className={`page-content ${activeTab === 'score' ? 'compact-scoring' : ''}`}>
          {activeTab === 'home' && (
