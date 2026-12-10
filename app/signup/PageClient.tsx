'use client';

import { Suspense, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { ViztrLogoMark } from '@/components/ui/Logo';

const AuthSpatialCanvas = dynamic(() => import('@/components/auth/AuthSpatialCanvas'), {
  ssr: false,
  loading: () => <div className="w-full h-full bg-[#090d16]" />,
});

function SignupContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get('callbackUrl');
  const { previewEnabled, setPreviewRole, updateUserProfile } = useFrontendData();

  const [fullName, setFullName] = useState('');
  const [orgName, setOrgName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(false);
  const [createdLive, setCreatedLive] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setBusy(true);

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          fullName: fullName.trim(),
          organization: orgName.trim(),
          email: email.trim(),
          password,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        configured?: boolean;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(
          data?.error || 'Account registration is not enabled in this environment yet.'
        );
      }
      if (data.configured) {
        setCreatedLive(true);
      } else if (previewEnabled) {
        updateUserProfile('user', {
          name: fullName.trim() || 'VizTR Studio Member',
          organization: orgName.trim() || 'Architecture Partner Studio',
        });
        setPreviewRole('user');
      }
      setCreated(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to create your account right now. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  };

  const inputClass =
    'w-full bg-[var(--vz-bg-canvas)] text-sm text-[var(--vz-text-primary)] pl-10 pr-4 py-3 rounded-lg border border-[var(--vz-border)] placeholder:text-[var(--vz-text-tertiary)] focus:outline-none focus:border-[var(--vz-accent)] transition-colors';

  return (
    <main className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)]">
      {/* Left Interactive Spatial Preview Column */}
      <div className="lg:col-span-6 relative h-[300px] sm:h-[380px] lg:h-auto lg:min-h-screen border-b lg:border-b-0 lg:border-r border-[var(--vz-border)]">
        <AuthSpatialCanvas
          title="Built For Design & Property Teams"
          subtitle="Create a workspace account to collaborate on visualization schedules, review drafts, and publish interactive 3D project links."
          fallbackImage="/images/viztr/hero-pavilion.jpg"
        />
      </div>

      {/* Right Onboarding Form Column — Harmonized with /client-access */}
      <div className="lg:col-span-6 flex flex-col justify-center px-5 sm:px-10 lg:px-14 py-10 sm:py-14">
        <div className="w-full max-w-lg mx-auto space-y-6">
          {/* Top Navigation Bar */}
          <div className="flex items-center justify-between">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to VizTR Home
            </Link>
            <div className="inline-flex items-center gap-2 text-xs font-mono text-[var(--vz-accent)] font-semibold">
              <ViztrLogoMark className="w-4 h-4" variant="cyan" />
              <span>Studio Onboarding</span>
            </div>
          </div>

          {/* Headline & Subtitle Positioned Directly Above Card */}
          <div className="space-y-2">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--vz-text-primary)]">
              Create Your Studio Account
            </h1>
            <p className="text-sm text-[var(--vz-text-secondary)] leading-relaxed">
              Collaborate on visual commissions, track milestone stages, and inspect interactive 3D
              reviews.
            </p>
          </div>

          {/* ONBOARDING CARD */}
          <div className="p-6 sm:p-8 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-6">
            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400"
              >
                {error}
              </div>
            )}

            {!created ? (
              <form onSubmit={onSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="signup-name"
                    className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5"
                  >
                    Full Name *
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[var(--vz-text-tertiary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="signup-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Elena Rostova"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="signup-org"
                    className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5"
                  >
                    Studio or Organization *
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-[var(--vz-text-tertiary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="signup-org"
                      type="text"
                      required
                      value={orgName}
                      onChange={(e) => setOrgName(e.target.value)}
                      placeholder="Kengo & Partners Architecture"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="signup-email"
                    className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5"
                  >
                    Work Email *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[var(--vz-text-tertiary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="signup-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@studio.com"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="signup-password"
                    className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5"
                  >
                    Password *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[var(--vz-text-tertiary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="signup-password"
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a secure password"
                      className={inputClass}
                    />
                  </div>
                  <p className="text-xs text-[var(--vz-text-tertiary)] mt-1.5">
                    Minimum 8 characters required for workspace encryption.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-3.5 px-5 rounded-lg bg-[var(--vz-accent)] hover:bg-[var(--vz-accent-hover)] text-[var(--vz-accent-fg)] font-display font-bold text-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <span>{busy ? 'Creating account…' : 'Create Workspace Account'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <div className="space-y-4 py-2">
                <div className="flex items-center gap-2 text-[var(--vz-success)]">
                  <CheckCircle2 className="w-5 h-5" />
                  <span className="text-sm font-semibold">Workspace profile ready</span>
                </div>
                <p className="text-xs text-[var(--vz-text-secondary)] leading-relaxed">
                  {createdLive ? (
                    <>
                      Your VizTR account for{' '}
                      <span className="font-mono text-[var(--vz-text-primary)]">{email}</span> has
                      been registered. Verify your email or sign in below to open your workspace.
                    </>
                  ) : (
                    <>
                      Your frontend workspace profile for{' '}
                      <span className="font-mono text-[var(--vz-text-primary)]">{email}</span> has
                      been initialized in local preview mode.
                    </>
                  )}
                </p>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => router.push(callbackUrl || '/app/account')}
                    className="flex-1 py-3 px-4 rounded-lg bg-[var(--vz-accent)] hover:bg-[var(--vz-accent-hover)] text-[var(--vz-accent-fg)] font-display font-bold text-xs transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>Open Account Workspace</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => router.push('/login')}
                    className="py-3 px-4 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] hover:border-[var(--vz-accent)] text-xs font-semibold text-[var(--vz-text-primary)] transition-colors cursor-pointer"
                  >
                    Sign In
                  </button>
                </div>
              </div>
            )}

            {/* FOOTER UTILITY ROW */}
            <div className="pt-4 border-t border-[var(--vz-border)] flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--vz-text-secondary)]">
              <span>
                Already registered?{' '}
                <Link href="/login" className="text-[var(--vz-accent)] font-semibold hover:underline">
                  Sign in
                </Link>
              </span>
              <Link href="/client-access" className="hover:text-[var(--vz-accent)] transition-colors">
                Client Code Access →
              </Link>
            </div>
          </div>

          {/* COMPLIANCE & CONFIDENTIALITY SHIELD NOTE */}
          <div className="flex items-start gap-3 px-2 text-xs text-[var(--vz-text-tertiary)]">
            <ShieldCheck className="w-4 h-4 text-[var(--vz-accent)] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Client portals and studio accounts are private and project-scoped under NDA.
              Production assets remain strictly confidential.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}

function SignupLoading() {
  return (
    <div className="min-h-screen bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)]" />
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<SignupLoading />}>
      <SignupContent />
    </Suspense>
  );
}
