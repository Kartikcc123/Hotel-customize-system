import React, { useState } from 'react';
import { ArrowLeft, Database, KeyRound, Loader2, ShieldCheck, UserPlus } from 'lucide-react';
import { api } from '../../lib/api';
import type { AuthSessionResponse, AuthUser } from '../../types/platform';

interface AdminAuthGateProps {
  session: AuthSessionResponse;
  onAuthenticated: (user: AuthUser) => void;
  onBackToSite: () => void;
}

export const AdminAuthGate: React.FC<AdminAuthGateProps> = ({
  session,
  onAuthenticated,
  onBackToSite,
}) => {
  const [mode, setMode] = useState<'setup' | 'signin' | 'register'>(
    session.needsAdminSetup ? 'setup' : 'signin'
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (mode === 'setup') {
        const res = await api.setupAdmin({
          name: name.trim(),
          email: email.trim(),
          password,
        });
        onAuthenticated(res.user);
      } else if (mode === 'register') {
        const res = await api.register({
          name: name.trim(),
          email: email.trim(),
          password,
        });
        onAuthenticated(res.user);
      } else {
        const res = await api.signIn({
          email: email.trim(),
          password,
        });
        onAuthenticated(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-stone-100 text-stone-900 flex flex-col justify-center px-4 py-12">
      <div className="max-w-md w-full mx-auto space-y-6">
        <button
          type="button"
          onClick={onBackToSite}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 hover:text-stone-900"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Live Hotel Website
        </button>

        <div className="bg-white border border-stone-200 rounded-lg p-7 md:p-8 shadow-sm space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs text-stone-500">
              <span className="uppercase tracking-widest font-medium text-amber-800">
                AtithiOS · Auth.js Security
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                <Database className="w-3 h-3" />
                {session.dbMode === 'mongodb' ? 'MongoDB' : 'Document Store'}
              </span>
            </div>
            <h1
              className="text-2xl font-semibold text-stone-900"
              style={{ fontFamily: '"Cormorant Garamond", Georgia, serif' }}
            >
              {mode === 'setup'
                ? 'Initialize Super Admin Account'
                : mode === 'register'
                  ? 'Register Hospitality Staff'
                  : 'Sign In to Super Admin Studio'}
            </h1>
            <p className="text-sm text-stone-600 leading-relaxed">
              {mode === 'setup'
                ? 'First-run security setup: create your encrypted Super Admin credentials to unlock the 22-module Hotel Website Builder & CRM.'
                : mode === 'register'
                  ? 'Create a staff account with Auth.js salted password hashing and signed JWT session verification.'
                  : 'Authenticate with your Auth.js credentials to manage regional themes, pages, rooms, reservations, and CRM.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode !== 'signin' ? (
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Full Name</label>
                <input
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Vikramaditya Rathore"
                  className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-md focus:outline-none focus:border-stone-900"
                />
              </div>
            ) : null}

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">Work Email</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="director@suryagarhvilas.in"
                className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-md focus:outline-none focus:border-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Password <span className="text-stone-400 font-normal">(min. 8 characters)</span>
              </label>
              <input
                required
                minLength={8}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-md focus:outline-none focus:border-stone-900"
              />
            </div>

            {error ? (
              <div className="p-3 text-xs border border-red-200 bg-red-50 text-red-700 rounded-md">
                {error}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-stone-900 text-white text-sm font-medium rounded-md hover:bg-stone-800 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : mode === 'setup' ? (
                <ShieldCheck className="w-4 h-4" />
              ) : mode === 'register' ? (
                <UserPlus className="w-4 h-4" />
              ) : (
                <KeyRound className="w-4 h-4" />
              )}
              {mode === 'setup'
                ? 'Create Super Admin & Enter Studio'
                : mode === 'register'
                  ? 'Create Staff Account'
                  : 'Sign In'}
            </button>
          </form>

          {!session.needsAdminSetup ? (
            <div className="pt-4 border-t border-stone-200 flex items-center justify-between text-xs text-stone-600">
              <span>{mode === 'signin' ? 'Need a staff account?' : 'Already have an account?'}</span>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setMode(mode === 'signin' ? 'register' : 'signin');
                }}
                className="font-medium text-stone-900 underline"
              >
                {mode === 'signin' ? 'Register Staff' : 'Sign In Instead'}
              </button>
            </div>
          ) : null}

          <div className="pt-2 text-[11px] text-stone-500 leading-relaxed">
            Session security: HttpOnly SameSite cookie + in-memory JWT Bearer token (Auth.js v5 / JOSE HS256).
            {session.providers.find((p) => p.id === 'google')?.enabled
              ? ' Google OAuth provider configured.'
              : ' Configure AUTH_GOOGLE_ID in environment variables to enable Google SSO.'}
          </div>
        </div>
      </div>
    </div>
  );
};
