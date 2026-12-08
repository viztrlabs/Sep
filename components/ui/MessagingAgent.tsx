'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Send,
  MessageSquare,
  Loader2,
  UserRound,
  ShieldCheck,
  ArrowUpRight,
} from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';

interface ChatMessage {
  id: string;
  conversationId: string;
  sender: 'user' | 'agent' | 'bot';
  text: string;
  status: 'sent' | 'delivered' | 'read' | 'failed';
  createdAt: string;
  metadata?: Record<string, unknown> | null;
}

interface StarterPrompt {
  id: string;
  label: string;
  prompt: string;
}

const SESSION_KEY = 'viztr_chat_session_id';

const STARTER_PROMPTS: StarterPrompt[] = [
  {
    id: 'renders-walkthroughs',
    label: 'Still Renders & Walkthroughs',
    prompt: 'Tell me about your Still Renders and Architectural Walkthrough deliverables.',
  },
  {
    id: 'vizsplat',
    label: 'VizSplat Gaussian Splats',
    prompt: 'How does VizSplat work for interactive 3D Gaussian splat scenes?',
  },
  {
    id: 'virtual-tours',
    label: '360° Virtual Tours',
    prompt: 'What features are included in your 360° Virtual Tours?',
  },
  {
    id: 'pricing-timelines',
    label: 'Pricing & Project Timelines',
    prompt: 'How do commission pricing and delivery timelines work?',
  },
];

function makeSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `VTR-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

function normalizeMessage(raw: Record<string, unknown>): ChatMessage {
  const senderValue = raw.sender;
  const sender: ChatMessage['sender'] =
    senderValue === 'user' || senderValue === 'agent' || senderValue === 'bot'
      ? senderValue
      : 'bot';
  const statusValue = raw.status;
  const status: ChatMessage['status'] =
    statusValue === 'sent' ||
    statusValue === 'delivered' ||
    statusValue === 'read' ||
    statusValue === 'failed'
      ? statusValue
      : 'sent';

  return {
    id: String(raw.id ?? ''),
    conversationId: String(raw.conversationId ?? raw.conversation_id ?? ''),
    sender,
    text: String(raw.text ?? ''),
    status,
    createdAt: String(raw.createdAt ?? raw.created_at ?? new Date().toISOString()),
    metadata:
      raw.metadata && typeof raw.metadata === 'object'
        ? (raw.metadata as Record<string, unknown>)
        : null,
  };
}


function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

interface MessagingAgentProps {
  hidden?: boolean;
}

export function MessagingAgent({ hidden = false }: MessagingAgentProps) {
  const pathname = usePathname() || '/';
  const { user, isAgentClosed, setAgentClosed } = useAppStore();
  const { createLead } = useFrontendData();

  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [mode, setMode] = useState<'ai' | 'human'>('ai');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [escalating, setEscalating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [initialized, setInitialized] = useState(false);
  const [leadPrompt, setLeadPrompt] = useState(false);
  const [leadName, setLeadName] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadError, setLeadError] = useState<string | null>(null);
  const [leadSaving, setLeadSaving] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const knownIds = useRef<Set<string>>(new Set());
  const sessionRef = useRef<string>('');

  const isPathHidden =
    pathname.startsWith('/explore') ||
    pathname.startsWith('/experience') ||
    pathname.startsWith('/editor') ||
    pathname.startsWith('/virtual-tour') ||
    pathname.startsWith('/xr-world/virtual-tour/tour-builder') ||
    pathname.startsWith('/xr-world/virtual-tour/editor');

  const isHidden = hidden || isAgentClosed || isPathHidden;

  const ensureSessionId = useCallback((): string => {
    if (sessionRef.current) return sessionRef.current;
    try {
      let stored = localStorage.getItem(SESSION_KEY);
      if (!stored) {
        stored = makeSessionId();
        localStorage.setItem(SESSION_KEY, stored);
      }
      sessionRef.current = stored;
      return stored;
    } catch {
      const fallback = makeSessionId();
      sessionRef.current = fallback;
      return fallback;
    }
  }, []);

  const mergeMessages = useCallback((incoming: unknown[]) => {
    if (!Array.isArray(incoming) || incoming.length === 0) return;
    const normalized = incoming
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map(normalizeMessage)
      .filter((m) => m.id && !m.id.startsWith('opt_'));
    const fresh = normalized.filter((m) => !knownIds.current.has(m.id));
    if (fresh.length === 0) return;
    fresh.forEach((m) => knownIds.current.add(m.id));
    setMessages((prev) => {
      const byId = new Map(prev.map((m) => [m.id, m] as const));
      for (const m of fresh) byId.set(m.id, m);
      return Array.from(byId.values()).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    });
  }, []);

  useEffect(() => {
    if (isHidden) return;
    ensureSessionId();
    setInitialized(true);
  }, [isHidden, ensureSessionId]);

  useEffect(() => {
    if (isHidden) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAgentClosed(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isHidden, setAgentClosed]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, leadPrompt, sending]);

  const sendPrompt = useCallback(
    async (rawText: string) => {
      const userMessage = rawText.trim();
      if (!userMessage || sending) return;

      const activeSession = ensureSessionId();
      setMessage('');
      setSending(true);
      setError(null);

      const optimisticId = `opt-user-${Date.now()}`;
      const userBubble: ChatMessage = {
        id: optimisticId,
        conversationId: conversationId || activeSession,
        sender: 'user',
        text: userMessage,
        status: 'delivered',
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userBubble]);

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId: activeSession,
            text: userMessage,
            sender: 'user',
            provider: 'web',
            clientName: user?.name || undefined,
            clientEmail: user?.email || undefined,
          }),
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.success) {
          if (data.conversationId) setConversationId(data.conversationId);
          if (data.mode) setMode(data.mode);
          if (data.handoff?.ok) setLeadPrompt(true);
          setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
          mergeMessages(data.messages || []);
        } else {
          setError(
            data?.error || 'Unable to get a response from Studio Desk right now. Please try again.'
          );
        }
      } catch {
        setError('Unable to reach VizTR Studio Desk. Please check your connection and try again.');
      } finally {
        setSending(false);
      }
    },
    [sending, ensureSessionId, conversationId, user, mergeMessages]
  );

  const handleSend = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      await sendPrompt(message);
    },
    [message, sendPrompt]
  );

  const handleRequestSpecialist = async () => {
    if (escalating || mode === 'human') return;
    const activeSession = ensureSessionId();
    setEscalating(true);
    setMode('human');
    setLeadPrompt(true);
    setLeadError(null);
    setMessages((prev) => [
      ...prev,
      {
        id: `sys-${Date.now()}`,
        conversationId: activeSession,
        sender: 'agent',
        text: 'Connected to VizTR Producer Desk. Share your contact details below for a direct follow-up.',
        status: 'delivered',
        createdAt: new Date().toISOString(),
        metadata: { system: true },
      },
    ]);
    setEscalating(false);
  };

  const handleLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = leadName.trim();
    const trimmedEmail = leadEmail.trim();
    if (!trimmedName && !trimmedEmail) {
      setLeadError('Please enter your name or email address.');
      return;
    }
    if (trimmedEmail && !isValidEmail(trimmedEmail)) {
      setLeadError('Please enter a valid email address.');
      return;
    }

    setLeadError(null);
    setLeadSaving(true);
    const activeSession = ensureSessionId();
    createLead({
      fullName: trimmedName || 'Website Visitor',
      company: 'Direct Studio Chat Enquiry',
      email: trimmedEmail || 'visitor@studio.example',
      requestedServices: ['still-renders', 'webxr'],
      projectTypology: 'Architectural Commission',
      budgetRange: 'To be scoped',
      targetTimeline: 'Upcoming quarter',
      notes: 'Submitted via VizTR Studio Desk chat widget.',
    });
    setLeadName('');
    setLeadEmail('');
    setLeadPrompt(false);
    setLeadSaving(false);
    setMessages((prev) => [
      ...prev,
      {
        id: `sys-lead-${Date.now()}`,
        conversationId: activeSession,
        sender: 'agent',
        text: `Thanks ${trimmedName || 'there'} — a VizTR producer has received your enquiry.`,
        status: 'delivered',
        createdAt: new Date().toISOString(),
        metadata: { system: true },
      },
    ]);
  };

  if (hidden || isPathHidden) return null;

  const humanMode = mode === 'human';

  return (
    <AnimatePresence mode="wait" initial={false}>
      {isAgentClosed ? (
        <motion.button
          key="studio-desk-launcher"
          type="button"
          initial={{ opacity: 0, y: 10, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.96 }}
          transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
          onClick={() => setAgentClosed(false)}
          aria-label="Open VizTR Studio Desk"
          aria-expanded={false}
          className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-[90] inline-flex items-center gap-2 h-10 px-4 rounded-full bg-[var(--glass-bg)] backdrop-blur-xl border border-[var(--vz-border-strong)] text-xs font-medium tracking-wide text-[var(--vz-text-primary)] shadow-[var(--vz-shadow-card)] hover:border-[var(--vz-accent)] hover:text-[var(--vz-accent)] hover:shadow-[var(--vz-shadow-hover)] transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vz-accent)]"
        >
          <MessageSquare className="w-4 h-4 text-[var(--vz-accent)] shrink-0" />
          <span>Studio Desk</span>
        </motion.button>
      ) : (
        <motion.div
          key="studio-desk-card"
          role="dialog"
          aria-label="VizTR Studio Desk"
          initial={{ opacity: 0, y: 12, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.97 }}
          transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
          className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-[100] w-[min(calc(100vw-2rem),384px)] max-h-[min(560px,calc(100vh-5.5rem))] flex flex-col rounded-2xl overflow-hidden bg-[var(--glass-bg)] backdrop-blur-xl border border-[var(--vz-border-strong)] shadow-[var(--vz-shadow-hover)]"
        >
          {/* Adaptive Glass Header */}
          <div className="flex items-center justify-between gap-2 px-4 py-3.5 border-b border-[var(--vz-border)] bg-[var(--vz-bg-elevated)]/85">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[var(--vz-accent-subtle)] text-[var(--vz-accent)] border border-[var(--vz-border)]/70 flex items-center justify-center shrink-0">
                {humanMode ? (
                  <UserRound className="w-4 h-4" />
                ) : (
                  <MessageSquare className="w-4 h-4" />
                )}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-display font-semibold tracking-tight text-[var(--vz-text-primary)] truncate">
                  VizTR Studio Desk
                </span>
                <span className="text-[11px] text-[var(--vz-text-secondary)] truncate">
                  {humanMode ? 'Producer handoff active' : 'Architectural & XR concierge'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {!humanMode && (
                <button
                  type="button"
                  onClick={handleRequestSpecialist}
                  disabled={escalating}
                  className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)]/80 text-[11px] font-medium text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] hover:border-[var(--vz-accent)] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vz-accent)]"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[var(--vz-accent)] shrink-0" />
                  <span>Producer</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setAgentClosed(true)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] hover:bg-[var(--vz-bg-surface)] transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vz-accent)]"
                aria-label="Close Studio Desk"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Conversation Stream & Suggested Starters */}
          <div className="flex-1 min-h-[260px] overflow-y-auto p-4 flex flex-col gap-3 bg-[var(--vz-bg-canvas)]/60">
            {!initialized ? (
              <div className="self-center py-6 text-xs text-[var(--vz-text-tertiary)]">
                Initializing Studio Desk…
              </div>
            ) : (
              <>
                {messages.length === 0 && (
                  <div className="flex flex-col gap-3.5">
                    <div className="self-start max-w-[92%] rounded-xl rounded-bl-sm bg-[var(--vz-bg-surface)]/95 border border-[var(--vz-border)] px-3.5 py-3">
                      <p className="text-[13px] text-[var(--vz-text-primary)] leading-relaxed">
                        Welcome to VizTR. Ask about Still Renders, Architectural Walkthroughs, WebXR, WebAR, 360° Virtual Tours, or VizSplat commissions.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <p className="text-[11px] font-medium text-[var(--vz-text-tertiary)] px-0.5">
                        Suggested topics
                      </p>
                      <div className="flex flex-col gap-1.5">
                        {STARTER_PROMPTS.map((starter) => (
                          <button
                            key={starter.id}
                            type="button"
                            disabled={sending}
                            onClick={() => sendPrompt(starter.prompt)}
                            className="w-full flex items-center justify-between gap-2 text-left px-3 py-2.5 rounded-xl bg-[var(--vz-bg-surface)]/85 hover:bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] hover:border-[var(--vz-accent)] text-xs font-medium text-[var(--vz-text-primary)] transition-colors cursor-pointer group disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vz-accent)]"
                          >
                            <span className="truncate">{starter.label}</span>
                            <ArrowUpRight className="w-3.5 h-3.5 text-[var(--vz-text-tertiary)] group-hover:text-[var(--vz-accent)] transition-colors shrink-0" />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {messages.map((msg) => {
                  const isSystem = Boolean(msg.metadata?.system);
                  if (isSystem) {
                    return (
                      <div key={msg.id} className="self-center max-w-[94%] text-center">
                        <p className="text-[11px] text-[var(--vz-text-secondary)] bg-[var(--vz-bg-elevated)]/80 border border-[var(--vz-border)]/75 rounded-lg px-3 py-1.5 leading-relaxed">
                          {msg.text}
                        </p>
                      </div>
                    );
                  }
                  return (
                    <div
                      key={msg.id}
                      className={`max-w-[86%] px-3.5 py-2.5 text-[13px] leading-relaxed ${
                        msg.sender === 'user'
                          ? 'self-end rounded-xl rounded-br-sm bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] font-medium'
                          : 'self-start rounded-xl rounded-bl-sm bg-[var(--vz-bg-surface)]/95 border border-[var(--vz-border)] text-[var(--vz-text-primary)]'
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                    </div>
                  );
                })}

                {leadPrompt && (
                  <form
                    onSubmit={handleLeadSubmit}
                    noValidate
                    className="self-start w-full bg-[var(--vz-bg-surface)]/95 border border-[var(--vz-border)] rounded-xl p-3.5 space-y-2.5"
                  >
                    <p className="text-xs font-medium text-[var(--vz-text-primary)]">
                      Share your details for a VizTR producer
                    </p>
                    <input
                      value={leadName}
                      onChange={(e) => {
                        setLeadName(e.target.value);
                        if (leadError) setLeadError(null);
                      }}
                      placeholder="Your name"
                      aria-label="Your name"
                      className="w-full h-9 rounded-lg bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] px-3 text-xs text-[var(--vz-text-primary)] placeholder:text-[var(--vz-text-tertiary)] focus:outline-none focus:border-[var(--vz-accent)] transition-colors"
                    />
                    <input
                      type="email"
                      value={leadEmail}
                      onChange={(e) => {
                        setLeadEmail(e.target.value);
                        if (leadError) setLeadError(null);
                      }}
                      placeholder="you@studio.com"
                      aria-label="Your email"
                      className="w-full h-9 rounded-lg bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] px-3 text-xs text-[var(--vz-text-primary)] placeholder:text-[var(--vz-text-tertiary)] focus:outline-none focus:border-[var(--vz-accent)] transition-colors"
                    />
                    {leadError && (
                      <p
                        role="alert"
                        className="text-[11px] font-medium text-[var(--vz-status-danger)]"
                      >
                        {leadError}
                      </p>
                    )}
                    <div className="flex gap-2 pt-0.5">
                      <button
                        type="submit"
                        disabled={leadSaving || (!leadName.trim() && !leadEmail.trim())}
                        className="flex-1 h-8 rounded-lg bg-[var(--vz-accent)] hover:bg-[var(--vz-accent-hover)] text-[var(--vz-accent-fg)] text-xs font-semibold transition-colors disabled:opacity-45 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vz-accent)]"
                      >
                        {leadSaving ? 'Saving…' : 'Send details'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLeadPrompt(false);
                          setLeadError(null);
                        }}
                        className="px-3 h-8 rounded-lg border border-[var(--vz-border)] text-xs font-medium text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] hover:border-[var(--vz-border-strong)] transition-colors cursor-pointer"
                      >
                        Skip
                      </button>
                    </div>
                  </form>
                )}

                {sending && (
                  <div className="self-start rounded-xl rounded-bl-sm bg-[var(--vz-bg-surface)]/95 border border-[var(--vz-border)] px-3.5 py-2 flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--vz-accent)]" />
                    <span className="text-xs text-[var(--vz-text-secondary)]">Responding…</span>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </>
            )}

            {error && (
              <div
                role="alert"
                className="self-start max-w-[90%] rounded-xl border border-[var(--vz-status-danger)]/40 bg-[var(--vz-status-danger)]/10 px-3 py-2"
              >
                <p className="text-xs text-[var(--vz-status-danger)]">{error}</p>
              </div>
            )}
          </div>

          {/* Adaptive Glass Composer */}
          <div className="p-3 border-t border-[var(--vz-border)] bg-[var(--vz-bg-elevated)]/85">
            <form onSubmit={handleSend} className="flex items-center gap-2">
              <input
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Ask about services or timelines…"
                aria-label="Message VizTR Studio Desk"
                disabled={sending || !initialized}
                className="flex-1 h-10 rounded-xl bg-[var(--vz-bg-canvas)]/90 border border-[var(--vz-border)] px-3.5 text-[13px] text-[var(--vz-text-primary)] placeholder:text-[var(--vz-text-tertiary)] focus:outline-none focus:border-[var(--vz-accent)] transition-colors disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!message.trim() || sending || !initialized}
                className="w-10 h-10 rounded-xl bg-[var(--vz-accent)] hover:bg-[var(--vz-accent-hover)] text-[var(--vz-accent-fg)] flex items-center justify-center transition-colors disabled:opacity-45 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vz-accent)]"
                aria-label="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
