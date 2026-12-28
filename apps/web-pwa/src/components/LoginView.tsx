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
