'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, UserPlus } from 'lucide-react';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { Button, Input, Surface } from '@/components/ui';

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
        throw new Error(data?.error || 'Account registration is not enabled in this environment yet.');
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

  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to VizTR
          </Link>
          <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-[var(--vz-accent)]">
            Studio Onboarding
          </span>
        </div>

        <Surface padding="lg" className="space-y-6">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[var(--vz-radius-md)] bg-[var(--vz-accent)]/12 text-[var(--vz-accent)] flex items-center justify-center">
              <UserPlus className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-lg font-display font-semibold tracking-tight text-[var(--vz-text-primary)]">
                Create your VizTR account
              </h1>
              <p className="text-xs text-[var(--vz-text-secondary)]">
                Collaborate on architectural commissions and XR reviews
              </p>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="text-xs font-mono text-[var(--vz-danger)] bg-[var(--vz-danger)]/10 border border-[var(--vz-danger)]/30 rounded-[var(--vz-radius-md)] p-3"
            >
              {error}
            </div>
          )}

          {!created ? (
            <form onSubmit={onSubmit} className="space-y-4">
              <Input
                id="signup-name"
                label="Full Name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Elena Rostova"
              />
              <Input
                id="signup-org"
                label="Studio or Organization"
                required
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="Kengo & Partners Architecture"
              />
              <Input
                id="signup-email"
                label="Work Email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@studio.com"
              />
              <Input
                id="signup-password"
                label="Password"
                type="password"
                required
                minLength={8}
                hint="Minimum 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a secure password"
              />

              <Button type="submit" loading={busy} className="w-full">
                {busy ? 'Creating account…' : 'Create Workspace Account'}
              </Button>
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
              <div className="flex flex-wrap gap-2">
                <Button
                  onClick={() => router.push(callbackUrl || '/app/account')}
                  className="flex-1"
                >
                  Open Account Workspace
                </Button>
                <Button variant="secondary" onClick={() => router.push('/login')}>
                  Sign In
                </Button>
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-[var(--vz-border)] text-center text-xs font-mono text-[var(--vz-text-secondary)]">
            Already have an account?{' '}
            <Link href="/login" className="text-[var(--vz-accent)] hover:underline">
              Sign in
            </Link>
          </div>
        </Surface>
      </div>
    </main>
  );
}

function SignupLoading() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-[var(--vz-bg-canvas)] text-[var(--vz-text-secondary)]">
      <div className="text-xs font-mono">Loading onboarding…</div>
    </main>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<SignupLoading />}>
      <SignupContent />
    </Suspense>
  );
}
