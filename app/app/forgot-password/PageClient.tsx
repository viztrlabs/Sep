'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Mail, ArrowRight, Sparkles, Loader2 } from 'lucide-react';
import { createClient as createSupabaseBrowserClient, isSupabaseBrowserAuthReady } from '@/lib/supabase/client';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!isSupabaseBrowserAuthReady()) {
      setError('Supabase Auth is not configured in this environment.');
      return;
    }

    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/callback?next=/app/reset-password`,
      });
      if (resetErr) {
        setError(resetErr.message);
      } else {
        setSubmitted(true);
      }
    } catch {
      setError('Unable to send password reset instructions right now.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center pt-20">
      <div className="max-w-md w-full mx-auto px-6">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-4">
            <Sparkles className="w-6 h-6 text-cyan-400" />
            <span className="text-xl font-bold">VizTR</span>
          </div>
          <h1 className="text-3xl font-bold font-display mb-2">Forgot Password</h1>
          <p className="text-zinc-400">Enter your email to receive a password reset link.</p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 text-xs font-mono text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg p-3"
          >
            {error}
          </div>
        )}

        {submitted ? (
          <div className="text-center py-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-emerald-500/20 mb-4">
              <Mail className="w-8 h-8 text-emerald-400" />
            </div>
            <h2 className="text-xl font-bold mb-2">Check Your Email</h2>
            <p className="text-zinc-400 mb-6">
              If an account exists for {email}, password reset instructions have been sent.
            </p>
            <Link href="/login" className="text-cyan-400 hover:underline">
              Back to login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="forgot-email" className="block text-sm font-medium mb-2">
                Email
              </label>
              <input
                id="forgot-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@studio.com"
                className="w-full px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-lg text-white placeholder-zinc-500 focus:border-cyan-500 focus:outline-none"
                required
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 px-4 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white font-semibold rounded-lg transition-all flex items-center justify-center gap-2"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {busy ? 'Sending…' : 'Send Reset Link'}
              {!busy && <ArrowRight className="w-4 h-4" />}
            </button>
            <div className="text-center pt-4">
              <Link href="/login" className="text-sm text-zinc-400 hover:text-white">
                Back to login
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
