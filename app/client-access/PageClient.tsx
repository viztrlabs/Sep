'use client';

import React, { Suspense, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient as createSupabaseBrowserClient } from '@/lib/supabase/client';
import { useAppStore } from '@/lib/store';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { verifyClientAccessCodeRemote } from '@/lib/frontend/backend-bridge';

const AuthSpatialCanvas = dynamic(() => import('@/components/auth/AuthSpatialCanvas'), {
  ssr: false,
  loading: () => <div className="w-full h-full bg-[#090d16]" />,
});
import {
  KeyRound,
  ArrowLeft,
  ArrowRight,
  Building2,
  Mail,
  ShieldCheck,
  CheckCircle2,
  X,
} from 'lucide-react';
import { ViztrLogoMark } from '@/components/ui/Logo';

function ClientAccessInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser, showToast } = useAppStore();
  const { state, previewEnabled, setPreviewRole, verifyClientAccessCode } = useFrontendData();

  const [activeTab, setActiveTab] = useState<'accessCode' | 'email'>('accessCode');
  const [accessCode, setAccessCode] = useState(searchParams.get('code') || 'OBS-2026');
  const [email, setEmail] = useState('claire.beaumont@ateliernord.com');
  const [password, setPassword] = useState('••••••••');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showRecoveryModal, setShowRecoveryModal] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');

  const callbackUrl = searchParams.get('callbackUrl');

  const openClientWorkspace = (
    projectId: string | null,
    clientName: string,
    clientEmail: string,
    clientFirm: string,
    code?: string
  ) => {
    setPreviewRole('client');
    setUser({
      id: projectId ? `client-${projectId}` : `client-${clientEmail}`,
      name: clientName,
      email: clientEmail,
      role: 'CLIENT',
      clientFirm,
      accessCode: code,
    });
    const isSafeCallback =
      Boolean(callbackUrl) &&
      callbackUrl!.startsWith('/') &&
      !callbackUrl!.startsWith('//') &&
      !callbackUrl!.startsWith('/client-access') &&
      !callbackUrl!.startsWith('/login');

    const destination = isSafeCallback
      ? callbackUrl!
      : projectId
      ? `/app/client?project=${encodeURIComponent(projectId)}`
      : '/app/client';
    router.push(destination);
  };

  const handleAccessCodeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    const cleaned = accessCode.trim();
    if (!cleaned) {
      setErrorMessage('Enter your project access code or commission reference.');
      return;
    }

    setLoading(true);
    const remote = await verifyClientAccessCodeRemote(cleaned);

    if (remote.configured) {
      if (!remote.project) {
        setLoading(false);
        setErrorMessage(
          remote.error || 'Access code not recognized or expired. Verify your project key.'
        );
        showToast('Access code not recognized.', 'error');
        return;
      }

      showToast(
        `Access verified for ${remote.project.title}. Opening Client Workspace...`,
        'success'
      );
      openClientWorkspace(
        remote.project.id,
        remote.project.clientOrganization,
        '',
        remote.project.clientOrganization,
        remote.project.code
      );
      return;
    }

    const matchedProject =
      verifyClientAccessCode(cleaned) ||
      state.projects.find(
        (p) =>
          p.code.toUpperCase() === cleaned.toUpperCase() ||
          p.slug.toUpperCase() === cleaned.toUpperCase()
      ) ||
      null;

    if (!matchedProject) {
      setLoading(false);
      setErrorMessage(
        'Access code not recognized. Verify your project key or select one of the preview commissions below.'
      );
      showToast('Access code not recognized.', 'error');
      return;
    }

    showToast(`Access verified for ${matchedProject.title}. Opening Client Workspace...`, 'success');
    openClientWorkspace(
      matchedProject.id,
      matchedProject.clientContactName,
      matchedProject.clientContactEmail,
      matchedProject.clientOrganization,
      matchedProject.clientAccessCode
    );
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    if (!email.trim() || !email.includes('@')) {
      setErrorMessage('Enter a valid work email address.');
      return;
    }

    setLoading(true);

    if (!previewEnabled) {
      try {
        const supabase = createSupabaseBrowserClient();
        const authRes = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (authRes.error || !authRes.data.user) {
          setLoading(false);
          setErrorMessage('Invalid email or password. Please verify your client credentials.');
          return;
        }
        showToast('Signed in to Client Workspace.', 'success');
        router.push('/app/client');
        return;
      } catch {
        setLoading(false);
        setErrorMessage('Unable to sign in right now. Please try again.');
        return;
      }
    }

    const matchedByEmail =
      state.projects.find(
        (p) => p.clientContactEmail.toLowerCase() === email.trim().toLowerCase()
      ) || state.projects[0];

    showToast('Client workspace session ready.', 'success');
    openClientWorkspace(
      matchedByEmail?.id || null,
      matchedByEmail?.clientContactName || email.split('@')[0],
      email.trim(),
      matchedByEmail?.clientOrganization || 'Client Organization',
      matchedByEmail?.clientAccessCode
    );
  };

  const handleQuickEnter = (projectId: string) => {
    const proj = state.projects.find((p) => p.id === projectId);
    if (!proj) return;
    setAccessCode(proj.clientAccessCode);
    showToast(`Entering Client Workspace for ${proj.title}...`, 'success');
    openClientWorkspace(
      proj.id,
      proj.clientContactName,
      proj.clientContactEmail,
      proj.clientOrganization,
      proj.clientAccessCode
    );
  };

  const handleRecoverySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowRecoveryModal(false);
    showToast(
      `Access recovery instructions queued for ${recoveryEmail || 'your authorized firm email'}.`,
      'info'
    );
    setRecoveryEmail('');
  };

  const inputClass =
    'w-full bg-[var(--vz-bg-canvas)] text-sm text-[var(--vz-text-primary)] pl-10 pr-4 py-3 rounded-lg border border-[var(--vz-border)] placeholder:text-[var(--vz-text-tertiary)] focus:outline-none focus:border-[var(--vz-accent)] transition-colors';

  return (
    <main className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)]">
      {/* Left Interactive Spatial Preview Column */}
      <div className="lg:col-span-6 relative h-[300px] sm:h-[380px] lg:h-auto lg:min-h-screen border-b lg:border-b-0 lg:border-r border-[var(--vz-border)]">
        <AuthSpatialCanvas
          title="Private Client Review Portal"
          subtitle="Approve milestone previews, download high-resolution renders, and inspect your published 3D architectural scenes."
          fallbackImage="/images/viztr/studio-interior.jpg"
        />
      </div>

      {/* Right Client Portal Access Column */}
      <div className="lg:col-span-6 flex flex-col justify-center px-5 sm:px-10 lg:px-14 py-10 sm:py-14">
        <div className="w-full max-w-lg mx-auto space-y-6">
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
              <span>VizTR Client Portal</span>
            </div>
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--vz-text-primary)]">
              Access Your Project Workspace
            </h1>
            <p className="text-sm text-[var(--vz-text-secondary)] leading-relaxed">
              Review approved renders, track milestone stages, and open your project&apos;s live 3D
              and virtual tour links.
            </p>
          </div>

          {/* ACCESS CARD */}
          <div className="p-6 sm:p-8 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-6">
            {/* MODE SWITCHER */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)]">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('accessCode');
                  setErrorMessage('');
                }}
                className={`py-2.5 px-3 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  activeTab === 'accessCode'
                    ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-fg)]'
                    : 'text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)]'
                }`}
              >
                Project Access Code
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('email');
                  setErrorMessage('');
                }}
                className={`py-2.5 px-3 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  activeTab === 'email'
                    ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-fg)]'
                    : 'text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)]'
                }`}
              >
                Client Email Sign-In
              </button>
            </div>

            {errorMessage && (
              <div className="p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400">
                {errorMessage}
              </div>
            )}

            {activeTab === 'accessCode' ? (
              <form onSubmit={handleAccessCodeLogin} className="space-y-4">
                <div>
                  <label
                    htmlFor="client-access-code"
                    className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5"
                  >
                    Project Access Code *
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-[var(--vz-text-tertiary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="client-access-code"
                      type="text"
                      required
                      value={accessCode}
                      onChange={(e) => setAccessCode(e.target.value)}
                      placeholder="e.g. OBS-2026"
                      className={`${inputClass} font-mono uppercase`}
                    />
                  </div>
                  <p className="text-xs text-[var(--vz-text-tertiary)] mt-1.5">
                    Enter the project access code shared by your VizTR Project Director.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 px-5 rounded-lg bg-[var(--vz-accent)] hover:bg-[var(--vz-accent-hover)] text-[var(--vz-accent-fg)] font-display font-bold text-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <span>Open Client Workspace</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleEmailLogin} className="space-y-4">
                <div>
                  <label
                    htmlFor="client-email"
                    className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5"
                  >
                    Work Email *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[var(--vz-text-tertiary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="client-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="architect@firm.com"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="client-password"
                    className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5"
                  >
                    Password *
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[var(--vz-text-tertiary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="client-password"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className={inputClass}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 px-5 rounded-lg bg-[var(--vz-accent)] hover:bg-[var(--vz-accent-hover)] text-[var(--vz-accent-fg)] font-display font-bold text-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <span>Sign In to Client Workspace</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}

            {/* QUICK PREVIEW ACCESS CODES (NON-PRODUCTION) */}
            {previewEnabled && (
              <div className="pt-5 border-t border-[var(--vz-border)] space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-[var(--vz-text-tertiary)]">
                    Preview Commissions · Click to Open
                  </span>
                  <span className="text-[var(--vz-accent)] font-mono">Demo Workspace</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {state.projects.map((proj) => (
                    <button
                      key={proj.id}
                      type="button"
                      onClick={() => handleQuickEnter(proj.id)}
                      className="p-3 rounded-lg bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] hover:border-[var(--vz-accent)] text-left transition-colors cursor-pointer group"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-[var(--vz-accent)]">
                          {proj.clientAccessCode}
                        </span>
                        <span className="font-mono text-[11px] text-[var(--vz-text-tertiary)] tabular-nums">
                          {proj.progressPercent}%
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-[var(--vz-text-primary)] truncate mt-1 group-hover:text-[var(--vz-accent)] transition-colors">
                        {proj.title}
                      </div>
                      <div className="text-[11px] text-[var(--vz-text-tertiary)] truncate">
                        {proj.clientOrganization}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* FOOTER UTILITY ROW */}
            <div className="pt-4 border-t border-[var(--vz-border)] flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--vz-text-secondary)]">
              <button
                type="button"
                onClick={() => setShowRecoveryModal(true)}
                className="hover:text-[var(--vz-accent)] transition-colors cursor-pointer"
              >
                Forgot access code?
              </button>
              <div className="flex items-center gap-4">
                <Link href="/track-project" className="hover:text-[var(--vz-accent)] transition-colors">
                  Track Milestone →
                </Link>
                <Link href="/signup" className="text-[var(--vz-accent)] font-semibold hover:underline">
                  Create Account
                </Link>
              </div>
            </div>
          </div>

          {/* SECURITY NOTE */}
          <div className="flex items-start gap-3 px-2 text-xs text-[var(--vz-text-tertiary)]">
            <ShieldCheck className="w-4 h-4 text-[var(--vz-accent)] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Client portals are private and project-scoped under NDA. Only published deliverables and approved scenes assigned to your project appear here.
            </p>
          </div>
        </div>
      </div>

      {/* RECOVERY MODAL */}
      {showRecoveryModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="p-6 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] max-w-sm w-full space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[var(--vz-text-primary)]">
                Recover Project Access Code
              </h2>
              <button
                type="button"
                onClick={() => setShowRecoveryModal(false)}
                aria-label="Close modal"
                className="text-[var(--vz-text-tertiary)] hover:text-[var(--vz-text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[var(--vz-text-secondary)] leading-relaxed">
              Enter your registered work email and your Project Director will resend your scoped
              access code.
            </p>
            <form onSubmit={handleRecoverySubmit} className="space-y-4">
              <input
                type="email"
                required
                placeholder="architect@firm.com"
                value={recoveryEmail}
                onChange={(e) => setRecoveryEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-sm text-[var(--vz-text-primary)] focus:outline-none focus:border-[var(--vz-accent)]"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRecoveryModal(false)}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] text-xs font-bold cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Send Recovery Request</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}

export default function ClientAccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)]" />
      }
    >
      <ClientAccessInner />
    </Suspense>
  );
}
