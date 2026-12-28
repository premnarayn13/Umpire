import { useState } from 'react';
import { LogIn, ShieldCheck, UserPlus, Wifi, WifiOff } from 'lucide-react';
import { apiUrl } from '../config/api';
import { UserSession } from '../data/types';

interface Props {
  backendOnline: boolean;
  onAuthenticated: (session: UserSession) => void;
}

function makeFallbackUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return '00000000-0000-4000-8000-' + Date.now().toString(16).padStart(12, '0');
}

export function LoginView({ backendOnline, onAuthenticated }: Props) {
  const [mode, setMode] = useState<'LOGIN' | 'REGISTER'>('LOGIN');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [guestName, setGuestName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = mode === 'LOGIN' ? '/api/v1/auth/login' : '/api/v1/auth/register';
      const payload =
        mode === 'LOGIN'
          ? { email: email.trim(), password }
          : { displayName: displayName.trim(), email: email.trim(), password };

      const res = await fetch(apiUrl(endpoint), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.detail || body.message || 'Authentication failed. Check your details.');
        setLoading(false);
        return;
      }

      onAuthenticated({
        userId: body.user.userId,
        displayName: body.user.displayName,
        email: body.user.email ?? undefined,
        isGuest: Boolean(body.user.isGuest),
        accessToken: body.accessToken,
        refreshToken: body.refreshToken,
        loggedInAt: new Date().toISOString(),
      });
    } catch {
      setError('Cannot reach server right now. Check connection or use Guest Mode offline.');
    } finally {
      setLoading(false);
    }
  };

  const handleGuest = async () => {
    setError(null);
    setLoading(true);
    const localGuestId = makeFallbackUuid();
    const label = guestName.trim() || 'Guest Scorer';
    try {
      const res = await fetch(apiUrl('/api/v1/auth/guest'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ guestUserId: localGuestId, displayName: label }),
      });
      if (res.ok) {
        const body = await res.json();
        onAuthenticated({
          userId: body.user.userId,
          displayName: body.user.displayName,
          isGuest: true,
          accessToken: body.accessToken,
          refreshToken: body.refreshToken,
          loggedInAt: new Date().toISOString(),
        });
        return;
      }
    } catch {
      // Offline street cricket fallback
    } finally {
      setLoading(false);
    }
    onAuthenticated({
      userId: localGuestId,
      displayName: label,
      isGuest: true,
      loggedInAt: new Date().toISOString(),
    });
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-hero">
          <div className="brand-mark" style={{ width: 46, height: 46, borderRadius: 12 }}>
            <img src="/images/app-logo.png" alt="Umpier logo" className="brand-logo-img" />
          </div>
          <div>
            <h1 className="h-big" style={{ color: '#ffffff', fontSize: 22 }}>Umpier</h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
              <span style={{ fontSize: 11, color: '#d8f3bd', fontWeight: 600 }}>Cricket Scoring &amp; Match Platform</span>
              <span className="badge" style={{ background: 'rgba(255,255,255,0.16)', color: '#fff', fontSize: 9.5 }}>
                {backendOnline ? <><Wifi size={10} /> DB Ready</> : <><WifiOff size={10} /> Offline Ready</>}
              </span>
            </div>
          </div>
        </div>

        <div style={{ padding: '16px 18px 18px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="segmented" style={{ width: '100%' }}>
            <button
              type="button"
              className={`seg-btn ${mode === 'LOGIN' ? 'active' : ''}`}
              style={{ flex: 1 }}
              onClick={() => { setMode('LOGIN'); setError(null); }}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`seg-btn ${mode === 'REGISTER' ? 'active' : ''}`}
              style={{ flex: 1 }}
              onClick={() => { setMode('REGISTER'); setError(null); }}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="card-sandal" style={{ padding: '8px 10px', borderRadius: 8, color: '#991b1b', fontSize: 12, fontWeight: 600 }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {mode === 'REGISTER' && (
              <div className="form-field">
                <label>Full Name</label>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Arjun Karthik"
                  minLength={2}
                  required
                />
              </div>
            )}
            <div className="form-field">
