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
