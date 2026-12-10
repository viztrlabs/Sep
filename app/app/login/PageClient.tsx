'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Mail, Lock, Eye, EyeOff, Loader2 } from 'lucide-react';
import { normalizeUserRole, getDefaultDashboard } from '@/lib/rbac';
import { clearPreviewRoleCookie } from '@/lib/frontend/preview-session';
import { createClient as createSupabaseBrowserClient, isSupabaseBrowserAuthReady } from '@/lib/supabase/client';

function isSafeRelativeCallback(url: string | null): url is string {
  if (!url) return false;
  if (!url.startsWith('/') || url.startsWith('//')) return false;
  if (url.startsWith('/login') || url.startsWith('/app/login') || url.startsWith('/client-access')) return false;
  return true;
}

function AppLoginContent() {
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get('callbackUrl');
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [oauthBusy, setOauthBusy] = useState(false);
  const supabaseAuthReady = isSupabaseBrowserAuthReady();

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);

    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError || !data.user) {
        setBusy(false);
        setError('Invalid email or password (or email not yet verified).');
        return;
      }

      clearPreviewRoleCookie();
      let destination = '/app/dashboard';
      let role = normalizeUserRole(
        typeof data.user.app_metadata?.role === 'string'
          ? data.user.app_metadata.role
          : 'client'
      );
      try {
        const { data: profile } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', data.user.id)
          .maybeSingle();
        if (profile?.role) role = normalizeUserRole(profile.role);
      } catch {}
      destination = isSafeRelativeCallback(callbackUrl) ? callbackUrl : getDefaultDashboard(role);

      setBusy(false);
      window.location.assign(destination);
    } catch {
      setBusy(false);
      setError('Unable to reach authentication service.');
    }
  };

  const handleGoogleOAuth = async () => {
    setError('');
    setOauthBusy(true);
    try {
      clearPreviewRoleCookie();
      const supabase = createSupabaseBrowserClient();
      const nextTarget = isSafeRelativeCallback(callbackUrl) ? callbackUrl : '/app/dashboard';
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextTarget)}`,
        },
      });
      if (oauthErr) {
        setError(oauthErr.message);
        setOauthBusy(false);
      }
    } catch {
      setOauthBusy(false);
      setError('Unable to start Google sign-in right now.');
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center p-6">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold font-display">Welcome Back</h1>
          <p className="text-zinc-400 text-sm">Sign in to your VizTR account</p>
        </div>

        {error && (
          <div
            role="alert"
            className="text-xs font-mono text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg p-3"
          >
            {error}
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="app-login-email" className="text-xs font-mono text-zinc-400 uppercase tracking-wider">
              Email
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input
                id="app-login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@studio.com"
                className="w-full pl-10 pr-4 py-3 bg-zinc-900 border border-zinc-800 rounded-lg text-white placeholder-zinc-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="app-login-password" className="text-xs font-mono text-zinc-400 uppercase tracking-wider">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input
                id="app-login-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-10 py-3 bg-zinc-900 border border-zinc-800 rounded-lg text-white placeholder-zinc-500 focus:border-cyan-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-sm">
            <Link href="/login" className="text-zinc-400 hover:text-white">
              Workspace portal login
            </Link>
            <Link href="/app/forgot-password" className="text-cyan-400 hover:text-cyan-300">
              Forgot password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={busy || oauthBusy}
            className="w-full py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white font-semibold transition-all flex items-center justify-center gap-2"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {busy ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        {supabaseAuthReady && (
          <button
            type="button"
            disabled={busy || oauthBusy}
            onClick={handleGoogleOAuth}
            className="w-full py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-white font-medium transition-all flex items-center justify-center gap-2"
          >
            {oauthBusy && <Loader2 className="w-4 h-4 animate-spin" />}
            {oauthBusy ? 'Redirecting…' : 'Continue with Google'}
          </button>
        )}

        <div className="text-center text-sm text-zinc-400">
          Don&apos;t have an account?{' '}
          <Link href="/app/register" className="text-cyan-400 hover:text-cyan-300 font-semibold">
            Start a Project
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-zinc-950 text-zinc-400 flex items-center justify-center text-xs font-mono">Loading…</div>}>
      <AppLoginContent />
    </Suspense>
  );
}
