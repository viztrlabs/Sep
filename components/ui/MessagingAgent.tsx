'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import { useAppStore } from '@/lib/store';
import { X, Send, MessageSquare, Loader2, UserRound, ShieldCheck } from 'lucide-react';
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

const SESSION_KEY = 'viztr_chat_session_id';

function makeSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `VTR-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

function normalizeMessage(raw: any): ChatMessage {
  return {
    id: String(raw.id),
    conversationId: String(raw.conversationId || raw.conversation_id || ''),
    sender: raw.sender,
    text: String(raw.text || ''),
    status: raw.status || 'sent',
    createdAt: String(raw.createdAt || raw.created_at || new Date().toISOString()),
    metadata: raw.metadata || null,
  };
}

function buildLocalStudioReply(prompt: string): string {
  const lower = prompt.toLowerCase();
  if (lower.includes('splat') || lower.includes('vizsplat')) {
    return 'VizSplat transforms architectural captures and 3D renders into browser-native Gaussian splat scenes. You can preview live samples under XR World → VizSplat or request a commission quote.';
  }
  if (lower.includes('tour') || lower.includes('360') || lower.includes('pano')) {
    return 'VizTR delivers calibrated 360° Virtual Tours with floorplan radar, hotspots, and day-to-dusk lighting toggles via Marzipano and Pano2VR.';
  }
  if (lower.includes('price') || lower.includes('quote') || lower.includes('cost')) {
    return 'Commission pricing depends on typology, deliverables, and interactive scope. Use Request a Quote (/request-quote) to receive a tailored Studio & XR World proposal.';
  }
  return 'Thanks for reaching out to VizTR Studio. We specialize in Still Renders, Architectural Walkthroughs, WebXR, WebAR, Virtual Reality, 360° Virtual Tours, and VizSplat. Share your project timeline or leave your email to connect with a producer.';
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

  const mergeMessages = useCallback((incoming: any[]) => {
    if (!Array.isArray(incoming) || incoming.length === 0) return;
    const normalized = incoming.map(normalizeMessage).filter((m) => m.id && !m.id.startsWith('opt_'));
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
    let stored = localStorage.getItem(SESSION_KEY);
    if (!stored) {
      stored = makeSessionId();
      localStorage.setItem(SESSION_KEY, stored);
    }
    sessionRef.current = stored;
    setInitialized(true);
  }, [isHidden]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, leadPrompt]);

  const handleSend = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!message.trim()) return;

      const userMessage = message.trim();
      setMessage('');
      setSending(true);
      setError(null);

      const userBubble: ChatMessage = {
        id: `msg-user-${Date.now()}`,
        conversationId: conversationId || sessionRef.current,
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
            sessionId: sessionRef.current,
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
          mergeMessages(data.messages || []);
        } else {
          const reply: ChatMessage = {
            id: `msg-bot-${Date.now() + 1}`,
            conversationId: sessionRef.current,
            sender: 'bot',
            text: buildLocalStudioReply(userMessage),
            status: 'delivered',
            createdAt: new Date().toISOString(),
          };
          setMessages((prev) => [...prev, reply]);
        }
      } catch {
        const reply: ChatMessage = {
          id: `msg-bot-${Date.now() + 1}`,
          conversationId: sessionRef.current,
          sender: 'bot',
          text: buildLocalStudioReply(userMessage),
          status: 'delivered',
          createdAt: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, reply]);
      } finally {
        setSending(false);
      }
    },
    [message, conversationId, user, mergeMessages]
  );

  const handleRequestSpecialist = async () => {
    if (escalating || mode === 'human') return;
    setEscalating(true);
    setMode('human');
    setLeadPrompt(true);
    setMessages((prev) => [
      ...prev,
      {
        id: `sys-${Date.now()}`,
        conversationId: sessionRef.current,
        sender: 'agent',
        text: 'Connected to VizTR Producer Desk. Leave your contact details below for a follow-up.',
        status: 'delivered',
        createdAt: new Date().toISOString(),
        metadata: { system: true },
      },
    ]);
    setEscalating(false);
  };

  const handleLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadName.trim() && !leadEmail.trim()) return;
    setLeadSaving(true);
    createLead({
      fullName: leadName.trim() || 'Website Visitor',
      company: 'Direct Studio Chat Enquiry',
      email: leadEmail.trim() || 'visitor@studio.example',
      requestedServices: ['still-renders', 'webxr'],
      projectTypology: 'Architectural Commission',
      budgetRange: 'To be scoped',
      targetTimeline: 'Upcoming quarter',
      notes: 'Submitted via VizTR Concierge Desk chat widget.',
    });
    setLeadPrompt(false);
    setLeadSaving(false);
    setMessages((prev) => [
      ...prev,
      {
        id: `sys-lead-${Date.now()}`,
        conversationId: sessionRef.current,
        sender: 'agent',
        text: `Thanks ${leadName.trim() || 'there'} — a VizTR producer has received your enquiry.`,
        status: 'delivered',
        createdAt: new Date().toISOString(),
        metadata: { system: true },
      },
    ]);
  };

  if (hidden || isPathHidden) return null;

  if (isAgentClosed) {
    return (
      <button
        type="button"
        onClick={() => setAgentClosed(false)}
        aria-label="Open VizTR Studio Desk"
        className="fixed bottom-5 right-5 z-[90] inline-flex items-center gap-2 px-4 h-10 rounded-[var(--vz-radius-md)] bg-[var(--vz-bg-surface)] border border-[var(--vz-border-strong)] text-xs font-mono font-medium text-[var(--vz-text-primary)] hover:border-[var(--vz-accent)] hover:text-[var(--vz-accent)] shadow-lg transition-colors cursor-pointer"
      >
        <MessageSquare className="w-4 h-4 text-[var(--vz-accent)]" />
        <span>Studio Desk</span>
      </button>
    );
  }

  const humanMode = mode === 'human';

  return (
    <div className="fixed bottom-6 right-6 z-[100] w-80 sm:w-96 flex flex-col rounded-[var(--vz-radius-lg)] overflow-hidden bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] shadow-2xl">
      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--vz-border)] bg-[var(--vz-bg-elevated)]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-[var(--vz-radius-sm)] bg-[var(--vz-accent)]/12 text-[var(--vz-accent)] flex items-center justify-center">
            {humanMode ? <UserRound className="w-4 h-4" /> : <MessageSquare className="w-4 h-4" />}
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-display font-semibold text-[var(--vz-text-primary)]">
              VizTR Studio Desk
            </span>
            <span className="text-[11px] font-mono text-[var(--vz-text-secondary)]">
              {humanMode ? 'Producer handoff active' : 'Architectural & XR concierge'}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {!humanMode && (
            <button
              type="button"
              onClick={handleRequestSpecialist}
              disabled={escalating}
              className="flex items-center gap-1 px-2.5 h-8 rounded-[var(--vz-radius-sm)] border border-[var(--vz-border)] text-[11px] font-mono text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Producer
            </button>
          )}
          <button
            type="button"
            onClick={() => setAgentClosed(true)}
            className="p-2 rounded-[var(--vz-radius-sm)] text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] hover:bg-[var(--vz-bg-surface)] transition-colors cursor-pointer"
            aria-label="Close Studio Desk"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-[240px] max-h-[380px] p-4 flex flex-col gap-3 overflow-y-auto bg-[var(--vz-bg-canvas)]">
        {!initialized ? (
          <div className="self-center py-4 text-xs font-mono text-[var(--vz-text-tertiary)]">
            Initializing…
          </div>
        ) : (
          <>
            {messages.length === 0 && (
              <div className="self-start max-w-[88%] bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] rounded-[var(--vz-radius-md)] px-3.5 py-2.5">
                <p className="text-xs text-[var(--vz-text-secondary)] leading-relaxed">
                  Welcome to VizTR. Ask about Still Renders, Architectural Walkthroughs, WebXR, WebAR, Virtual Reality, 360° Virtual Tours, or VizSplat commissions.
                </p>
              </div>
            )}

            {messages.map((msg) => {
              const isSystem = Boolean(msg.metadata?.system);
              if (isSystem) {
                return (
                  <div key={msg.id} className="self-center max-w-[92%] text-center">
                    <p className="text-[11px] font-mono text-[var(--vz-text-secondary)] px-3 py-1">
                      {msg.text}
                    </p>
                  </div>
                );
              }
              return (
                <div
                  key={msg.id}
                  className={`max-w-[86%] rounded-[var(--vz-radius-md)] px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.sender === 'user'
                      ? 'self-end bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] font-medium'
                      : 'self-start bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] text-[var(--vz-text-primary)]'
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                </div>
              );
            })}

            {leadPrompt && (
              <form
                onSubmit={handleLeadSubmit}
                className="self-start w-full bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] rounded-[var(--vz-radius-md)] p-3 space-y-2"
              >
                <p className="text-[11px] font-mono text-[var(--vz-text-secondary)]">
                  Leave your details for a VizTR producer:
                </p>
                <input
                  value={leadName}
                  onChange={(e) => setLeadName(e.target.value)}
                  placeholder="Your name"
                  className="w-full h-9 rounded-[var(--vz-radius-sm)] bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] px-3 text-xs text-[var(--vz-text-primary)] focus:outline-none focus:border-[var(--vz-accent)]"
                />
                <input
                  type="email"
                  value={leadEmail}
                  onChange={(e) => setLeadEmail(e.target.value)}
                  placeholder="you@studio.com"
                  className="w-full h-9 rounded-[var(--vz-radius-sm)] bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] px-3 text-xs text-[var(--vz-text-primary)] focus:outline-none focus:border-[var(--vz-accent)]"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={leadSaving || (!leadName.trim() && !leadEmail.trim())}
                    className="flex-1 h-8 rounded-[var(--vz-radius-sm)] bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {leadSaving ? 'Saving…' : 'Send details'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setLeadPrompt(false)}
                    className="px-3 h-8 rounded-[var(--vz-radius-sm)] border border-[var(--vz-border)] text-xs text-[var(--vz-text-secondary)] cursor-pointer"
                  >
                    Skip
                  </button>
                </div>
              </form>
            )}

            {sending && (
              <div className="self-start bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] rounded-[var(--vz-radius-md)] px-3.5 py-2 flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--vz-accent)]" />
                <span className="text-xs text-[var(--vz-text-secondary)]">Responding…</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </>
        )}

        {error && (
          <div className="self-start max-w-[85%] border border-[var(--vz-danger)]/35 rounded-[var(--vz-radius-md)] px-3 py-2">
            <p className="text-xs text-[var(--vz-danger)]">{error}</p>
          </div>
        )}
      </div>

      <div className="p-3 border-t border-[var(--vz-border)] bg-[var(--vz-bg-surface)]">
        <form onSubmit={handleSend} className="flex items-center gap-2">
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Ask about services or timelines…"
            disabled={sending || !initialized}
            className="flex-1 h-10 rounded-[var(--vz-radius-md)] bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] px-3.5 text-xs text-[var(--vz-text-primary)] placeholder:text-[var(--vz-text-tertiary)] focus:outline-none focus:border-[var(--vz-accent)] disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!message.trim() || sending || !initialized}
            className="w-10 h-10 rounded-[var(--vz-radius-md)] bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] flex items-center justify-center disabled:opacity-50 cursor-pointer shrink-0"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
