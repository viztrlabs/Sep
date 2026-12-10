'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Eye, Lock, ShieldCheck } from 'lucide-react';
import { normalizeUserRole, getDefaultDashboard } from '@/lib/rbac';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { clearPreviewRoleCookie, PREVIEW_ROLE_OPTIONS } from '@/lib/frontend/preview-session';
import { createClient as createSupabaseBrowserClient, isSupabaseBrowserAuthReady } from '@/lib/supabase/client';
import type { PreviewRole } from '@/lib/frontend/types';
import { Button, Input, Surface } from '@/components/ui';

function isSafeRelativeCallback(url: string | null): url is string {
  if (!url) return false;
  if (!url.startsWith('/') || url.startsWith('//')) return false;
  if (url.startsWith('/login') || url.startsWith('/client-access')) return false;
  return true;
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get('callbackUrl');
  const urlError = searchParams.get('error');
  const { previewEnabled, setPreviewRole } = useFrontendData();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(
    urlError === 'unauthorized_access'
      ? 'Access restricted: your current account role cannot view that workspace.'
      : urlError === 'admin_only'
      ? 'Access restricted: Admin or Super Admin privileges are required.'
      : urlError === 'forbidden'
      ? 'Access denied for this project or resource.'
      : urlError === 'auth_callback_failed'
      ? 'Sign-in verification link expired or could not be completed. Please sign in again.'
      : urlError === 'email_verification_failed'
      ? 'Email verification failed or link expired. Try signing in or requesting a new link.'
      : ''
  );
  const [busy, setBusy] = useState(false);
  const [oauthBusy, setOauthBusy] = useState(false);
  const supabaseAuthReady = isSupabaseBrowserAuthReady();

  const handleEnterPreviewRole = (role: PreviewRole, defaultRoute: string) => {
    setPreviewRole(role);
    const destination =
      isSafeRelativeCallback(callbackUrl) && role === 'super_admin'
        ? callbackUrl
        : defaultRoute;
    router.push(destination);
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
        setError('Invalid email or password (or email not yet confirmed).');
        return;
      }

      clearPreviewRoleCookie();

      let destination = '/app/dashboard';
      let userRole = normalizeUserRole(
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
        if (profile?.role) userRole = normalizeUserRole(profile.role);
      } catch {}
      destination = isSafeRelativeCallback(callbackUrl)
        ? callbackUrl
        : getDefaultDashboard(userRole);

      setBusy(false);
      window.location.assign(destination);
    } catch {
      setBusy(false);
      setError('Authentication service is not connected yet. Use Frontend Preview Mode below.');
    }
  };

  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] px-4 py-12">
      <div className="w-full max-w-lg space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            prefetch={false}
            className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to VizTR
          </Link>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.16em] text-[var(--vz-accent)]">
            <ShieldCheck className="w-3.5 h-3.5" />
            Workspace Portal
          </span>
        </div>

        <Surface padding="lg" className="space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-[var(--vz-radius-md)] bg-[var(--vz-accent)]/12 text-[var(--vz-accent)] flex items-center justify-center">
                <Lock className="w-4 h-4" />
              </div>
              <div>
                <h1 className="text-lg font-display font-semibold tracking-tight text-[var(--vz-text-primary)]">
                  Sign in to VizTR
                </h1>
                <p className="text-xs text-[var(--vz-text-secondary)]">
                  Studio, XR World, Builder, and Client Portal access
                </p>
              </div>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="text-xs font-mono text-[var(--vz-danger)] bg-[var(--vz-danger)]/10 border border-[var(--vz-danger)]/30 rounded-[var(--vz-radius-md)] p-3 leading-relaxed"
            >
              {error}
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-4">
            <Input
              id="login-email"
              label="Work Email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@studio.com"
            />

            <Input
              id="login-password"
              label="Password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
            />

            <Button type="submit" loading={busy} className="w-full">
              {busy ? 'Authenticating…' : 'Sign In to Workspace'}
            </Button>
          </form>

          {supabaseAuthReady && (
            <div className="space-y-3">
              <div className="relative flex items-center justify-center">
                <div className="w-full border-t border-[var(--vz-border)]" />
                <span className="px-3 text-[10px] font-mono uppercase tracking-[0.16em] text-[var(--vz-text-tertiary)] bg-[var(--vz-bg-surface)]">
                  or
                </span>
                <div className="w-full border-t border-[var(--vz-border)]" />
              </div>
              <Button
                type="button"
                variant="secondary"
                loading={oauthBusy}
                onClick={handleGoogleOAuth}
                className="w-full"
              >
                {oauthBusy ? 'Redirecting to Google…' : 'Continue with Google'}
              </Button>
            </div>
          )}

          <div className="pt-4 border-t border-[var(--vz-border)] flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[var(--vz-text-secondary)]">
            <Link href="/signup" className="text-[var(--vz-accent)] hover:underline">
              Create account
            </Link>
            <Link href="/app/forgot-password" className="hover:text-[var(--vz-text-primary)] transition-colors">
              Forgot password?
            </Link>
            <Link href="/client-access" className="hover:text-[var(--vz-text-primary)] transition-colors">
              Client access code
            </Link>
          </div>
        </Surface>

        {previewEnabled && (
          <Surface elevated padding="md" className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.14em] text-[var(--vz-accent)]">
                  <Eye className="w-3.5 h-3.5" />
                  Frontend Preview Mode
                </div>
                <p className="text-xs text-[var(--vz-text-secondary)] leading-relaxed">
                  Open any role-scoped VizTR dashboard with local mock data before backend credentials are configured.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PREVIEW_ROLE_OPTIONS.map((option) => (
                <button
                  key={option.role}
                  type="button"
                  onClick={() => handleEnterPreviewRole(option.role, option.defaultRoute)}
                  className="text-left p-3 rounded-[var(--vz-radius-md)] border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] hover:border-[var(--vz-accent)] transition-colors cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--vz-text-primary)]">
                      {option.label}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--vz-text-tertiary)] group-hover:text-[var(--vz-accent)] transition-colors" />
                  </div>
                  <p className="text-[11px] font-mono text-[var(--vz-text-tertiary)] mt-1">
                    {option.personaName}
                  </p>
                </button>
              ))}
            </div>
          </Surface>
        )}
      </div>
    </main>
  );
}

function LoginLoading() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-[var(--vz-bg-canvas)] text-[var(--vz-text-secondary)]">
      <div className="text-xs font-mono">Loading authentication portal…</div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginLoading />}>
      <LoginContent />
    </Suspense>
  );
}
