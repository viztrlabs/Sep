'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { signIn } from 'next-auth/react';
import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { normalizeUserRole, getDefaultDashboard } from '@/lib/rbac';

function isSafeRelativeCallback(url: string | null): url is string {
  if (!url) return false;
  if (!url.startsWith('/') || url.startsWith('//')) return false;
  if (url.startsWith('/login') || url.startsWith('/client-access')) return false;
  return true;
}

function LoginContent() {
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get('callbackUrl');
  const urlError = searchParams.get('error');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(
    urlError === 'unauthorized_access'
      ? 'Access restricted: your current account role cannot view that workspace.'
      : urlError === 'admin_only'
      ? 'Access restricted: Admin or Super Admin privileges are required.'
      : urlError === 'forbidden'
      ? 'Access denied for this project or resource.'
      : ''
  );
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setNotice(
        'Supabase authentication is not configured in this environment. Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and NEXTAUTH_SECRET to enable live sign-in.'
      );
    }
  }, []);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);

    try {
      const result = await signIn('credentials', {
        email: email.trim(),
        password,
        redirect: false,
      });

      if (result?.error) {
        setBusy(false);
        setError('Invalid email or password. Please verify your account credentials.');
        return;
      }

      let destination = '/app/dashboard';
      try {
        const res = await fetch('/api/auth/session', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          const userRole = normalizeUserRole(data?.user?.role);
          destination = isSafeRelativeCallback(callbackUrl)
            ? callbackUrl
            : getDefaultDashboard(userRole);
        }
      } catch {
        destination = '/app/dashboard';
      }

      setBusy(false);
      window.location.assign(destination);
    } catch {
      setBusy(false);
      setError('Authentication service is temporarily unavailable.');
    }
  };

  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-[#F3F0E9] dark:bg-[#101316] text-[#14171A] dark:text-[#F4F6F8] px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            prefetch={false}
            className="inline-flex items-center gap-1.5 text-xs font-mono text-neutral-500 hover:text-[#14171A] dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to VizTR
          </Link>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.18em] text-[#0B7A8C] dark:text-[#63D7E8]">
            <ShieldCheck className="w-3.5 h-3.5" />
            RBAC Portal
          </span>
        </div>

        <div className="rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#161A1E] p-7 space-y-5">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#0B7A8C]/10 dark:bg-[#63D7E8]/10 text-[#0B7A8C] dark:text-[#63D7E8] flex items-center justify-center">
                <Lock className="w-4 h-4" />
              </div>
              <span className="text-lg font-display font-bold tracking-tight">VizTR Workspace</span>
            </div>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-2">
              Sign in with your organization account to access your role-scoped Studio, XR World, or Client dashboard.
            </p>
          </div>

          {notice && (
            <div className="text-xs font-mono text-amber-800 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg p-3 leading-relaxed">
              {notice}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="text-xs font-mono text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg p-3 leading-relaxed"
            >
              {error}
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-[10px] font-mono uppercase tracking-wider text-neutral-500 mb-1.5"
              >
                Work Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full rounded-lg bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 px-3.5 py-2.5 text-sm focus:border-[#0B7A8C] dark:focus:border-[#63D7E8] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-[10px] font-mono uppercase tracking-wider text-neutral-500 mb-1.5"
              >
                Password
              </label>
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-lg bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 px-3.5 py-2.5 text-sm focus:border-[#0B7A8C] dark:focus:border-[#63D7E8] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-[#0B7A8C] dark:bg-[#63D7E8] text-white dark:text-[#0B0E11] font-mono font-semibold text-xs py-3 disabled:opacity-50 hover:opacity-90 transition-opacity cursor-pointer"
            >
              {busy ? 'Authenticating…' : 'Sign In to Workspace'}
            </button>
          </form>

          <div className="pt-2 border-t border-black/10 dark:border-white/10 flex items-center justify-between text-xs font-mono text-neutral-500">
            <Link href="/signup" className="text-[#0B7A8C] dark:text-[#63D7E8] hover:underline">
              Create account
            </Link>
            <Link href="/app/dashboard" className="hover:text-[#14171A] dark:hover:text-white transition-colors">
              Workspace Hub
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}

function LoginLoading() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-[#F3F0E9] dark:bg-[#101316] text-neutral-500">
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
