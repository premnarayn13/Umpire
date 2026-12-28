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
  initialMatches,
  initialPlayers,
  initialTeams,
  initialTournaments,
  loadState,
  saveState,
} from './data/seedStore';
import { MatchRecord, Player, Team, Tournament, UserSession } from './data/types';
import { MatchHubView } from './components/MatchHubView';
import { LiveScoringView } from './components/LiveScoringView';
import { TeamSquadView } from './components/TeamSquadView';
import { PlayerHubView } from './components/PlayerHubView';
import { MatchSetupWizard } from './components/MatchSetupWizard';
import { DesignSystemView } from './components/DesignSystemView';
import { TournamentsView } from './components/TournamentsView';
import { ShareExportModal } from './components/ShareExportModal';
import { MatchReplayView } from './components/MatchReplayView';
import { LoginView } from './components/LoginView';
import { apiUrl, authFetch, readStoredSession, refreshStoredSession, saveStoredSession } from './config/api';

type Tab = 'home' | 'score' | 'matches' | 'match' | 'replay' | 'teams' | 'players' | 'tournaments' | 'setup' | 'design';

const DEMO_TEAM_IDS = new Set(['t1', 't2', 't3']);
const DEMO_PLAYER_IDS = new Set(['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9', 'p10', 'p11', 'p12']);
const DEMO_MATCH_IDS = new Set(['m1', 'm2', 'm3', 'm4']);
const DEMO_TOURNAMENT_IDS = new Set(['tr1', 'tr2']);

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [session, setSession] = useState<UserSession | null>(() => readStoredSession());
  const [teams, setTeams] = useState<Team[]>(() => loadState('umpier_v2_teams', initialTeams));
  const [players, setPlayers] = useState<Player[]>(() => loadState('umpier_v2_players', initialPlayers));
  const [matches, setMatches] = useState<MatchRecord[]>(() => {
    const saved = loadState('umpier_v2_matches', initialMatches);
    const existingIds = new Set(saved.map((m) => m.matchId));
    const missingSeeds = initialMatches.filter((m) => !existingIds.has(m.matchId));
    return missingSeeds.length > 0 ? [...saved, ...missingSeeds] : saved;
  });
  const [tournaments, setTournaments] = useState<Tournament[]>(() => loadState('umpier_v2_tournaments', initialTournaments));
  const [matchCategory, setMatchCategory] = useState<'ALL' | 'LIVE' | 'UNFINISHED' | 'UPCOMING' | 'COMPLETED'>('ALL');
  const [selectedMatchId, setSelectedMatchId] = useState<string>(matches[0]?.matchId ?? 'm1');
  const [toast, setToast] = useState<string | null>(null);
  const [backendOnline, setBackendOnline] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [spectatorMode, setSpectatorMode] = useState(() => new URLSearchParams(window.location.search).has('live'));
  const [overlayMode, setOverlayMode] = useState(false);

  useEffect(() => saveState('umpier_v2_teams', teams), [teams]);
  useEffect(() => saveState('umpier_v2_players', players), [players]);
  useEffect(() => saveState('umpier_v2_matches', matches), [matches]);
  useEffect(() => saveState('umpier_v2_tournaments', tournaments), [tournaments]);

  useEffect(() => {
    fetch(apiUrl('/api/v1/health'))
      .then((r) => {
        setBackendOnline(r.ok);
        if (r.ok && readStoredSession()?.refreshToken) {
          refreshStoredSession().then((updated) => {
            if (updated) setSession(updated);
          });
        }
      })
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
    home: { title: 'Dashboard', subtitle: 'Overview & quick workspace' },
    score: { title: 'Live Scoring', subtitle: 'Ball-by-ball scorer · Hotkeys: 0–6, W, I, N, B, L, D, S, Ctrl+Z' },
    matches: { title: 'Matches', subtitle: 'All live, upcoming & completed matches — tap any to open Match Hub' },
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
    { id: 'matches', label: 'Matches', icon: <Activity /> },
    { id: 'replay', label: 'Replay', icon: <History /> },
    { id: 'tournaments', label: 'Tournaments', icon: <Trophy /> },
    { id: 'teams', label: 'Teams', icon: <Shield /> },
    { id: 'players', label: 'Players', icon: <Users /> },
    { id: 'design', label: 'Theme', icon: <Palette /> },
  ];

  const handleLogout = () => {
    saveStoredSession(null);
    setSession(null);
    setShowAuthModal(false);
    setActiveTab('home');
  };

  const hasDemoData =
    teams.some((t) => DEMO_TEAM_IDS.has(t.teamId)) ||
    players.some((p) => DEMO_PLAYER_IDS.has(p.playerId)) ||
    matches.some((m) => DEMO_MATCH_IDS.has(m.matchId)) ||
    tournaments.some((tr) => DEMO_TOURNAMENT_IDS.has(tr.id));

  const handleClearDemo = async () => {
    if (!session) return;
    if (session.accessToken) {
      try {
        await authFetch('/api/v1/demo', { method: 'DELETE' });
      } catch {
        // Proceed with local clear if offline
      }
    }
    try {
      localStorage.setItem(`umpier_demo_cleared_${session.userId}`, '1');
    } catch {
      // ignore storage errors
    }
    setTeams((prev) => prev.filter((t) => !DEMO_TEAM_IDS.has(t.teamId)));
    setPlayers((prev) => prev.filter((p) => !DEMO_PLAYER_IDS.has(p.playerId)));
    setMatches((prev) => prev.filter((m) => !DEMO_MATCH_IDS.has(m.matchId)));
    setTournaments((prev) => prev.filter((tr) => !DEMO_TOURNAMENT_IDS.has(tr.id)));
    setShowAuthModal(false);
    notify('All demo data cleared for your account');
  };

  if (!session && !spectatorMode) {
    return (
      <LoginView
        backendOnline={backendOnline}
        onAuthenticated={(newSession) => {
          saveStoredSession(newSession);
          setSession(newSession);
          const alreadyCleared = (() => {
            try { return localStorage.getItem(`umpier_demo_cleared_${newSession.userId}`) === '1'; } catch { return false; }
          })();
          if (!alreadyCleared) {
            setTeams((prev) => {
              const ids = new Set(prev.map((x) => x.teamId));
              return [...prev, ...initialTeams.filter((x) => !ids.has(x.teamId))];
            });
            setPlayers((prev) => {
              const ids = new Set(prev.map((x) => x.playerId));
              return [...prev, ...initialPlayers.filter((x) => !ids.has(x.playerId))];
            });
            setMatches((prev) => {
              const ids = new Set(prev.map((x) => x.matchId));
              return [...prev, ...initialMatches.filter((x) => !ids.has(x.matchId))];
            });
            setTournaments((prev) => {
              const ids = new Set(prev.map((x) => x.id));
              return [...prev, ...initialTournaments.filter((x) => !ids.has(x.id))];
            });
          }
          setActiveTab('home');
          notify(`Welcome, ${newSession.displayName}`);
        }}
      />
    );
  }

  return (
    <div className="app-shell">
      {/* === LIGHT GREEN PROFESSIONAL SIDEBAR === */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><img src="/images/app-logo.png" alt="Umpier" className="brand-logo-img" /></div>
          <div className="brand-text">
            <h1>Umpier</h1>
            <span>CRICKET PLATFORM</span>
          </div>
        </div>

        <nav className="nav-list">
          {navItems.map((item) => (
            <button
              key={item.id}
              className={`nav-btn ${activeTab === item.id || (item.id === 'matches' && activeTab === 'match') ? 'active' : ''}`}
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
            <UserCircle2 /> {session?.displayName ?? 'Spectator'}
          </button>
        </div>
      </aside>

      {/* === MOBILE HEADER === */}
      <div className={`main-area ${activeTab === 'score' ? 'scoring-mode' : ''}`}>
        {/* === CLEAN SOLID MOBILE HEADER (Always visible on ALL pages including Live Scoring!) === */}
        <header className="mobile-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
            {activeTab !== 'home' ? (
              <button className="nav-back-btn" onClick={() => setActiveTab(activeTab === 'match' ? 'matches' : 'home')} aria-label="Back">
                <ArrowLeft />
              </button>
            ) : (
              <div className="brand-mark" style={{ width: 28, height: 28, flexShrink: 0 }}>
                <img src="/images/app-logo.png" alt="Umpier" className="brand-logo-img" />
              </div>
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
              <button className="nav-back-btn" onClick={() => setActiveTab(activeTab === 'match' ? 'matches' : 'home')} aria-label="Back">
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

        <main className={`page-content ${activeTab === 'score' ? 'compact-scoring' : activeTab === 'home' ? 'home-dashboard' : ''}`}>
          {activeTab === 'home' && (
            <>
              {/* 3/4 Viewport Animated Stadium Hero Stage */}
              <div className="dashboard-hero-stage">
                <div className="dashboard-hero-bg" />
                <div className="dashboard-hero-overlay" />
                <div className="dashboard-hero-content">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div className="brand-mark" style={{ width: 42, height: 42, borderRadius: 11 }}>
                      <img src="/images/app-logo.png" alt="Umpier" className="brand-logo-img" />
                    </div>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span className="badge badge-live">● {liveMatches.length} LIVE</span>
                        <span className="badge" style={{ background: 'rgba(255,255,255,0.16)', color: '#fff' }}>Umpier Pro</span>
                      </div>
                      <h2 className="h-big" style={{ color: '#ffffff', fontSize: 22, marginTop: 3 }}>
                        Score Every Ball. Own Every Match.
                      </h2>
                    </div>
                  </div>

                  <p className="desc-text" style={{ color: '#e2f9cc', maxWidth: 520 }}>
                    Ball-by-ball MCC scoring, multi-team career stats, ICC NRR tournaments &amp; live spectator sync.
                  </p>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 2 }}>
                    <button
                      className="btn"
                      style={{ background: 'var(--wa-green)', color: '#052e16', borderColor: '#15803d' }}
                      onClick={() => {
                        if (liveMatches[0]) setSelectedMatchId(liveMatches[0].matchId);
                        setActiveTab('score');
                      }}
                    >
                      <Play /> Score Live
                    </button>
                    <button className="btn btn-outline" style={{ background: 'rgba(255,255,255,0.92)', color: 'var(--dark-green)' }} onClick={() => setActiveTab('matches')}>
                      <Activity /> All Matches ({matches.length})
                    </button>
                    <button className="btn btn-sandal" onClick={() => setActiveTab('setup')}>
                      <Plus /> New Match
                    </button>
                  </div>
                </div>
              </div>

              {/* 4 Compact Quick-Nav Boxes (No Scrolling on Dashboard!) */}
              <section className="dashboard-workspace-bar">
                <div className="grid-4">
                  <button className="quick-tile" onClick={() => setActiveTab('teams')}>
                    <div className="tile-icon" style={{ background: 'var(--wa-tint)', color: 'var(--wa-dark)' }}><Shield /></div>
                    <div>
                      <div className="sub-heading">Teams</div>
                      <div className="muted-text">{teams.length} squads</div>
                    </div>
                  </button>
                  <button className="quick-tile" onClick={() => setActiveTab('players')}>
                    <div className="tile-icon" style={{ background: 'var(--color-sandal-soft)', color: 'var(--color-sandal-text)' }}><Users /></div>
                    <div>
                      <div className="sub-heading">Players</div>
                      <div className="muted-text">Career &amp; teams</div>
                    </div>
                  </button>
                  <button className="quick-tile" onClick={() => setActiveTab('tournaments')}>
                    <div className="tile-icon" style={{ background: 'var(--wa-tint)', color: 'var(--dark-green)' }}><Trophy /></div>
                    <div>
                      <div className="sub-heading">Tournaments</div>
                      <div className="muted-text">Fixtures &amp; NRR</div>
                    </div>
                  </button>
                  <button className="quick-tile" onClick={() => setActiveTab('replay')}>
                    <div className="tile-icon" style={{ background: 'var(--color-sandal-soft)', color: 'var(--color-dark-green)' }}><History /></div>
                    <div>
                      <div className="sub-heading">Replays</div>
                      <div className="muted-text">Ball timeline</div>
                    </div>
                  </button>
                </div>
              </section>
            </>
          )}

          {activeTab === 'matches' && (() => {
            const filteredMatches = matches.filter((m) => {
              if (matchCategory === 'LIVE') return m.status === 'LIVE';
              if (matchCategory === 'UNFINISHED') return m.status === 'LIVE' || m.status === 'SETUP';
              if (matchCategory === 'UPCOMING') return m.status === 'UPCOMING';
              if (matchCategory === 'COMPLETED') return m.status === 'COMPLETED';
              return true;
            });
            return (
            <>
              {/* Compact Aligned Shortcuts */}
              <section>
                <div className="section-heading"><span>Workspace</span></div>
                <div className="grid-4">
                  <button className="quick-tile" onClick={() => setActiveTab('teams')}>
                    <div className="tile-icon" style={{ background: 'var(--wa-tint)', color: 'var(--wa-dark)' }}><Shield /></div>
                    <div>
                      <div className="sub-heading">Teams</div>
                      <div className="muted-text">{teams.length} saved squads</div>
                    </div>
                  </button>
                  <button className="quick-tile" onClick={() => setActiveTab('players')}>
                    <div className="tile-icon" style={{ background: 'var(--color-sandal-soft)', color: 'var(--color-sandal-text)' }}><Users /></div>
                    <div>
                      <div className="sub-heading">Players</div>
                      <div className="muted-text">Per-team &amp; career</div>
                    </div>
                  </button>
                  <button className="quick-tile" onClick={() => setActiveTab('tournaments')}>
                    <div className="tile-icon" style={{ background: 'var(--wa-tint)', color: 'var(--dark-green)' }}><Trophy /></div>
                    <div>
                      <div className="sub-heading">Tournaments</div>
                      <div className="muted-text">Fixtures &amp; ICC NRR</div>
                    </div>
                  </button>
                  <button className="quick-tile" onClick={() => setActiveTab('replay')}>
                    <div className="tile-icon" style={{ background: 'var(--color-sandal-soft)', color: 'var(--color-dark-green)' }}><History /></div>
                    <div>
                      <div className="sub-heading">Replay</div>
                      <div className="muted-text">Ball timeline</div>
                    </div>
                  </button>
                </div>
              </section>

              {/* Unified Categorized Matches Section (Live, Unfinished, Upcoming, Completed) */}
              <section>
                <div className="section-heading">
                  <span>Matches ({filteredMatches.length})</span>
                  <select
                    value={matchCategory}
                    onChange={(e) => setMatchCategory(e.target.value as typeof matchCategory)}
                    style={{ minHeight: 32, padding: '3px 10px', fontSize: 12, fontWeight: 700, borderRadius: 8 }}
                    aria-label="Filter matches by status"
                  >
                    <option value="ALL">All Matches ({matches.length})</option>
                    <option value="LIVE">Live ({matches.filter((m) => m.status === 'LIVE').length})</option>
                    <option value="UNFINISHED">Unfinished ({matches.filter((m) => m.status === 'LIVE' || m.status === 'SETUP').length})</option>
                    <option value="UPCOMING">Upcoming ({matches.filter((m) => m.status === 'UPCOMING').length})</option>
                    <option value="COMPLETED">Completed ({matches.filter((m) => m.status === 'COMPLETED').length})</option>
                  </select>
                </div>
                <div className="grid-3">
                  {filteredMatches.map((m) => {
                    const tA = teams.find((t) => t.teamId === m.teamAId);
                    const tB = teams.find((t) => t.teamId === m.teamBId);
                    return (
                      <div
                        key={m.matchId}
                        className={m.status === 'LIVE' ? 'card card-accent-border' : m.status === 'UPCOMING' ? 'card card-sandal' : 'card'}
                        style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 8 }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span className={m.status === 'LIVE' ? 'badge badge-live' : m.status === 'COMPLETED' ? 'badge badge-dark' : 'badge badge-light'}>{m.status}</span>
                          <span className="muted-text">{m.dateLabel}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span className="sub-heading">{tA?.name ?? 'Team A'}</span>
                          <span className="num" style={{ fontWeight: 700, color: 'var(--color-dark-green)' }}>{m.scoreA ?? '-'}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span className="sub-heading">{tB?.name ?? 'Team B'}</span>
                          <span className="num" style={{ fontWeight: 700, color: 'var(--color-dark-green)' }}>{m.scoreB ?? '-'}</span>
                        </div>
                        <div className="muted-text" style={{ marginTop: 'auto', borderTop: '1px solid rgba(0, 100, 0, 0.12)', paddingTop: 6, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {m.resultText ?? `${m.venue} · ${m.format.replaceAll('_', ' ')}`}
                          </span>
                          <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                            {(m.status === 'LIVE' || m.status === 'UPCOMING' || m.status === 'SETUP') && (
                              <button className="btn btn-primary" style={{ minHeight: 28, padding: '0 9px', fontSize: 11 }} onClick={() => { setSelectedMatchId(m.matchId); setActiveTab('score'); }}>
                                <Play /> Score
                              </button>
                            )}
                            <button className="btn btn-outline" style={{ minHeight: 28, padding: '0 9px', fontSize: 11 }} onClick={() => { setSelectedMatchId(m.matchId); setActiveTab('match'); }}>
                              Card
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
            );
          })()}

          {activeTab === 'score' && selectedMatch && (
            <LiveScoringView
              match={selectedMatch}
              teams={teams}
              players={players}
              onUpdateMatch={(updated) => setMatches((prev) => prev.map((m) => (m.matchId === updated.matchId ? updated : m)))}
              onOpenScorecard={() => setActiveTab('match')}
              onNotify={notify}
            />
          )}

          {activeTab === 'match' && selectedMatch && (
            <MatchHubView
              match={selectedMatch}
              teams={teams}
              players={players}
              onStartScoring={() => setActiveTab('score')}
              onNotify={notify}
            />
          )}

          {activeTab === 'replay' && selectedMatch && (
            <MatchReplayView match={selectedMatch} teams={teams} players={players} />
          )}

          {activeTab === 'teams' && (
            <TeamSquadView
              teams={teams}
              players={players}
              matches={matches}
              tournaments={tournaments}
              onCreateTeam={(t) => {
                setTeams((prev) => [t, ...prev]);
                notify(`Team "${t.name}" saved`);
                if (session?.accessToken) {
                  authFetch('/api/v1/teams', {
                    method: 'POST',
                    body: JSON.stringify({
                      name: t.name,
                      shortName: t.shortName,
                      homeGround: t.homeGround,
                      category: t.category,
                    }),
                  }).catch(() => {});
                }
              }}
              onDeleteTeam={(id) => { setTeams((prev) => prev.filter((t) => t.teamId !== id)); notify('Team archived'); }}
              onTogglePlayerTeam={togglePlayerTeam}
              onOpenMatch={(id, mode) => { setSelectedMatchId(id); setActiveTab(mode); }}
            />
          )}

          {activeTab === 'players' && (
            <PlayerHubView
              players={players}
              teams={teams}
              matches={matches}
              tournaments={tournaments}
              onCreatePlayer={(p) => {
                setPlayers((prev) => [p, ...prev]);
                notify(`Player "${p.fullName}" added`);
                if (session?.accessToken) {
                  authFetch('/api/v1/players', {
                    method: 'POST',
                    body: JSON.stringify({
                      fullName: p.fullName,
                      battingStyle: p.battingStyle,
                      bowlingStyle: p.bowlingStyle,
                      primaryRole: p.primaryRole,
                      status: 'ACTIVE',
                    }),
                  }).catch(() => {});
                }
              }}
              onTogglePlayerTeam={togglePlayerTeam}
              onOpenMatch={(id, mode) => { setSelectedMatchId(id); setActiveTab(mode); }}
            />
          )}

          {activeTab === 'setup' && (
            <MatchSetupWizard
              teams={teams}
              players={players}
              onCreated={(m) => {
                setMatches((prev) => [m, ...prev]);
                setSelectedMatchId(m.matchId);
                setActiveTab('score');
                notify('Match created');
              }}
            />
          )}

          {activeTab === 'tournaments' && (
            <TournamentsView
              teams={teams}
              players={players}
              tournaments={tournaments}
              onChangeTournaments={setTournaments}
              onNotify={notify}
              onStartFixtureMatch={(teamAId, teamBId, title, venue, overs) => {
                const created: MatchRecord = {
                  matchId: `m-${Date.now()}`, title, teamAId, teamBId, venue,
                  format: overs === 20 ? 'T20' : overs === 50 ? 'ODI' : 'BOX_CRICKET_8',
                  oversPerInnings: overs, playersPerTeam: 11, ballType: 'TENNIS',
                  category: 'TOURNAMENT', status: 'LIVE', tossWinnerId: teamAId,
                  tossDecision: 'BAT', dateLabel: 'Fixture', scoreA: '0/0', oversA: '0.0', crr: '0.00',
                };
                setMatches((prev) => [created, ...prev]);
                setSelectedMatchId(created.matchId);
                setActiveTab('score');
                notify('Fixture started');
              }}
            />
          )}

          {activeTab === 'design' && <DesignSystemView />}
        </main>

        {/* === MOBILE BOTTOM NAV (Flex child inside main-area so labels are NEVER clipped!) === */}
        <nav className={`bottom-nav ${activeTab === 'score' ? 'hidden-scoring' : ''}`} aria-label="Primary navigation">
          {([
            { id: 'home', label: 'Home', icon: <Home /> },
            { id: 'score', label: 'Score', icon: <Play /> },
            { id: 'match', label: 'Hub', icon: <Activity /> },
            { id: 'teams', label: 'Teams', icon: <Shield /> },
            { id: 'players', label: 'Players', icon: <Users /> },
          ] as const).map((item) => (
            <button key={item.id} className={`bottom-tab ${activeTab === item.id ? 'active' : ''}`} onClick={() => setActiveTab(item.id)}>
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
      </div>

      {spectatorMode && selectedMatch && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, background: 'var(--bg-light-green)', color: 'var(--color-dark-green)', padding: '8px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 70, borderBottom: '2px solid var(--color-grass)' }}>
          <span className="desc-text"><strong>SPECTATOR (Read-Only):</strong> {selectedMatch.title} · <span className="num">{selectedMatch.scoreA ?? '0/0'}</span> ({selectedMatch.oversA ?? '0.0'})</span>
          <button className="btn btn-outline" onClick={() => setSpectatorMode(false)}>Exit</button>
        </div>
      )}

      {overlayMode && selectedMatch && (
        <div className="overlay-ticker">
          <span className="badge badge-live">● LIVE</span>
          <span className="h-side">{selectedMatch.title}</span>
          <span className="num" style={{ fontSize: 17, fontWeight: 700, color: 'var(--color-dark-green)' }}>{selectedMatch.scoreA ?? '0/0'}</span>
          <span className="num muted-text">({selectedMatch.oversA ?? '0.0'} ov)</span>
          <button className="btn btn-outline" onClick={() => setOverlayMode(false)}>Close</button>
        </div>
      )}

      {showShareModal && selectedMatch && (
        <ShareExportModal
          match={selectedMatch}
          teams={teams}
          players={players}
          onClose={() => setShowShareModal(false)}
          onEnterSpectator={() => { setActiveTab('match'); setSpectatorMode(true); }}
          onEnterOverlay={() => setOverlayMode(true)}
          onNotify={notify}
        />
      )}

      {showAuthModal && session && (
        <div className="modal-backdrop" onClick={() => setShowAuthModal(false)}>
          <div className="modal-sheet" style={{ maxWidth: 380 }} onClick={(e) => e.stopPropagation()}>
            <h3 className="h-big" style={{ fontSize: 18, marginBottom: 4 }}>Account Session</h3>
            <p className="muted-text" style={{ marginBottom: 12 }}>
              Your session stays active on this device until you log out.
            </p>
            <div className="card card-light-green" style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 }}>
              <div><strong style={{ fontSize: 14 }}>{session.displayName}</strong></div>
              <div className="muted-text">{session.email ?? 'Guest Scorer Mode'}</div>
              <div className="muted-text num" style={{ fontSize: 10.5 }}>User ID: {session.userId}</div>
              <div>
                <span className={session.accessToken ? 'badge badge-grass' : 'badge badge-sandal'}>
                  {session.accessToken ? 'Synced with Neon DB' : 'Offline Session'}
                </span>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {hasDemoData && (
                <button type="button" className="btn btn-sandal" style={{ width: '100%' }} onClick={handleClearDemo}>
                  Clear Demo Data
                </button>
              )}
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={() => setShowAuthModal(false)}>Close</button>
                <button type="button" className="btn btn-danger" style={{ flex: 1 }} onClick={handleLogout}>Log Out</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
