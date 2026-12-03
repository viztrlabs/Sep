'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Send, ShieldCheck, ArrowRight, Calendar } from 'lucide-react';
import { ALL_SERVICES, STUDIO_SERVICES, XR_WORLD_SERVICES } from '@/data/viztr-catalog';
import { useAppStore } from '@/lib/store';
import { useCMSStore } from '@/lib/cms-store';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import type { CanonicalServiceKey } from '@/lib/frontend/types';

const TIMELINES = [
  'Urgent (Under 2 Weeks)',
  'Standard (2–4 Weeks)',
  'Campaign Launch (1–2 Months)',
  'Flexible / Planning Phase',
];

const BUDGET_BANDS = [
  '$3,000 – $7,500',
  '$7,500 – $15,000',
  '$15,000 – $35,000',
  '$35,000+ Enterprise / Masterplan',
];

function serviceTitlesToKeys(titles: string[]): CanonicalServiceKey[] {
  const keys: CanonicalServiceKey[] = [];
  for (const title of titles) {
    const match = ALL_SERVICES.find(
      (s) => s.title.toLowerCase() === title.toLowerCase() || s.id === title
    );
    if (match) keys.push(match.id as CanonicalServiceKey);
  }
  return keys.length > 0 ? keys : ['still-renders'];
}

export default function RequestQuotePage() {
  const { showToast } = useAppStore();
  const cmsPackages = useCMSStore((s) => s.packages);
  const { createLead } = useFrontendData();

  const [selectedServices, setSelectedServices] = useState<string[]>(['Still Renders']);
  const [selectedPackageName, setSelectedPackageName] = useState<string | null>(null);
  const [timeline, setTimeline] = useState<string>(TIMELINES[1]);
  const [budget, setBudget] = useState<string>(BUDGET_BANDS[1]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [company, setCompany] = useState('');
  const [notes, setNotes] = useState('');
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [leadRef, setLeadRef] = useState('');

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);

      const servicesParam = params.get('services');
      if (servicesParam) {
        const ids = servicesParam.split(',').map((s) => s.trim().toLowerCase());
        const matchedTitles = ALL_SERVICES.filter(
          (s) => ids.includes(s.id.toLowerCase()) || ids.includes(s.title.toLowerCase())
        ).map((s) => s.title);
        if (matchedTitles.length > 0) {
          setSelectedServices(matchedTitles);
        }
      }

      const serviceParam = params.get('service');
      if (serviceParam) {
        const match = ALL_SERVICES.find(
          (s) => s.id === serviceParam || s.title.toLowerCase() === serviceParam.toLowerCase()
        );
        if (match) {
          setSelectedServices([match.title]);
        }
      }

      const budgetParam = params.get('budget');
      if (budgetParam && BUDGET_BANDS.includes(budgetParam)) {
        setBudget(budgetParam);
      }

      const timelineParam = params.get('timeline');
      if (timelineParam && TIMELINES.includes(timelineParam)) {
        setTimeline(timelineParam);
      }

      const projectTypeParam = params.get('projectType');
      const estimateParam = params.get('estimate');
      if (projectTypeParam || estimateParam) {
        const prefillParts = [
          projectTypeParam ? `Project Typology: ${projectTypeParam}` : null,
          estimateParam ? `Estimated Scope Range: ${estimateParam}` : null,
        ].filter(Boolean);
        if (prefillParts.length > 0) {
          setNotes((existing) => (existing.trim() ? existing : `${prefillParts.join('\n')}\n\nProject details: `));
        }
        if (projectTypeParam && !params.get('package')) {
          setSelectedPackageName(
            estimateParam ? `Custom Scope · ${projectTypeParam} (${estimateParam})` : `Custom Scope · ${projectTypeParam}`
          );
        }
      }

      const pkgParam = params.get('package');
      if (pkgParam) {
        const pkgMatch = cmsPackages.find(
          (p) =>
            p.slug.toLowerCase() === pkgParam.toLowerCase() ||
            p.name.toLowerCase() === pkgParam.toLowerCase()
        );
        if (pkgMatch) {
          setSelectedPackageName(`${pkgMatch.name} (${pkgMatch.price})`);
          if (!servicesParam) {
            if (pkgMatch.division === 'xr-world') {
              setSelectedServices(['WebXR', 'Virtual Tour']);
            } else if (pkgMatch.division === 'combined') {
              setSelectedServices(['Still Renders', 'Architectural Walkthrough & Animation', 'WebXR']);
            }
          }
        } else {
          setSelectedPackageName(pkgParam.replace(/-/g, ' '));
        }
      }
    } catch {
      // Ignore query parse failures
    }
  }, [cmsPackages]);

  const scopeSummary = useMemo(() => {
    const studioCount = STUDIO_SERVICES.filter((s) => selectedServices.includes(s.title)).length;
    const xrCount = XR_WORLD_SERVICES.filter((s) => selectedServices.includes(s.title)).length;
    return { studioCount, xrCount };
  }, [selectedServices]);

  const toggleService = (title: string) => {
    setSelectedServices((prev) =>
      prev.includes(title) ? prev.filter((item) => item !== title) : [...prev, title]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedServices.length === 0) {
      showToast('Please select at least one VizTR Studio or XR World service.', 'error');
      return;
    }
    if (!name.trim() || !email.trim() || !notes.trim() || !consent) {
      showToast('Please complete all required fields and accept consent.', 'error');
      return;
    }

    setLoading(true);
    try {
      const compiledNotes = [
        selectedPackageName ? `Package: ${selectedPackageName}` : null,
        notes.trim(),
      ]
        .filter(Boolean)
        .join('\n\n');

      const created = createLead({
        fullName: name.trim(),
        company: company.trim() || 'Private Commission',
        email: email.trim(),
        phone: phone.trim() || undefined,
        requestedServices: serviceTitlesToKeys(selectedServices),
        projectTypology: selectedPackageName || selectedServices.join(' + '),
        budgetRange: budget,
        targetTimeline: timeline,
        notes: compiledNotes,
      });

      const res = await fetch('/api/forms/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          formType: 'quote',
          name: name.trim(),
          company: company.trim() || 'Private Commission',
          email: email.trim(),
          projectTitle: selectedPackageName || selectedServices.join(' + '),
          services: serviceTitlesToKeys(selectedServices),
          budget,
          timeline,
          message: compiledNotes,
        }),
      });
      const json = await res.json().catch(() => ({}));

      setLeadRef(json.leadId || created.id);
      setSubmitted(true);
      showToast('Quote request logged. Confirmation email dispatched.', 'success');
    } catch {
      showToast('Could not save quote request right now. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    'w-full px-4 py-3 rounded-lg bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-sm text-[var(--vz-text-primary)] placeholder:text-[var(--vz-text-tertiary)] focus:outline-none focus:border-[var(--vz-accent)] transition-colors';

  return (
    <main className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] pt-28 pb-24">
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* HEADER */}
        <div className="max-w-3xl space-y-3">
          <div className="flex items-center gap-x-2.5 text-xs font-mono text-[var(--vz-text-tertiary)]">
            <span className="text-[var(--vz-accent)] font-semibold">Project Scoping</span>
            <span aria-hidden="true">·</span>
            <span>24-Hour Itemized Proposal</span>
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[var(--vz-text-primary)]">
            Request a Tailored VizTR Quote
          </h1>
          <p className="text-base text-[var(--vz-text-secondary)] leading-relaxed">
            Select any combination of VizTR Studio visuals and XR World interactive formats. Our
            directors will return a transparent milestone schedule and itemized quote.
          </p>
          {selectedPackageName && (
            <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-lg bg-[var(--vz-accent-subtle)] border border-[var(--vz-accent)]/40 text-xs font-mono text-[var(--vz-text-primary)]">
              <span>
                Selected Package: <strong className="capitalize">{selectedPackageName}</strong>
              </span>
              <button
                type="button"
                onClick={() => setSelectedPackageName(null)}
                className="text-[var(--vz-accent)] hover:underline cursor-pointer"
              >
                Clear
              </button>
            </div>
          )}
        </div>

        {submitted ? (
          <div className="p-10 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] text-center space-y-5">
            <div className="w-12 h-12 rounded-full bg-[var(--vz-accent-subtle)] text-[var(--vz-accent)] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--vz-text-primary)]">
              Quote Request Logged
            </h2>
            <p className="text-sm text-[var(--vz-text-secondary)] max-w-lg mx-auto leading-relaxed">
              Thank you, <strong className="text-[var(--vz-text-primary)]">{name}</strong>. We have
              recorded your scope for{' '}
              <strong className="text-[var(--vz-text-primary)]">
                {selectedServices.join(', ')}
              </strong>{' '}
              ({budget}) and will reply to{' '}
              <strong className="text-[var(--vz-text-primary)]">{email}</strong> within one
              business day.
            </p>
            {leadRef && (
              <div className="text-xs font-mono text-[var(--vz-text-tertiary)]">
                Proposal Reference ·{' '}
                <span className="text-[var(--vz-accent)] font-semibold">{leadRef}</span>
              </div>
            )}
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/book-consultation"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] font-display font-bold text-sm"
              >
                <Calendar className="w-4 h-4" />
                <span>Book Optional Strategy Call</span>
              </Link>
              <Link
                href="/portfolio"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-[var(--vz-border)] text-sm font-medium text-[var(--vz-text-primary)] hover:border-[var(--vz-accent)]"
              >
                <span>Explore Portfolio</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setLeadRef('');
                }}
                className="px-5 py-3 rounded-lg text-sm font-medium text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] cursor-pointer"
              >
                Submit Another Scope
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-8">
            {/* LIVE SCOPE BAR */}
            <div className="px-5 py-3.5 rounded-xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[var(--vz-text-secondary)]">
                <span className="text-[var(--vz-accent)] font-semibold">
                  {selectedServices.length} {selectedServices.length === 1 ? 'Service' : 'Services'} Selected
                </span>
                <span aria-hidden="true">·</span>
                <span>Studio: {scopeSummary.studioCount}/2</span>
                <span aria-hidden="true">·</span>
                <span>XR World: {scopeSummary.xrCount}/5</span>
              </div>
              <div className="text-[var(--vz-text-primary)]">
                {budget} · {timeline}
              </div>
            </div>

            {/* STEP 1: SERVICE MULTI-SELECT */}
            <div className="p-7 sm:p-8 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-6">
              <div>
                <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
                  Step 01 · Scope Selection
                </p>
                <h2 className="font-display text-xl font-bold text-[var(--vz-text-primary)] mt-1">
                  Choose VizTR Studio &amp; XR World Services
                </h2>
              </div>

              <div className="space-y-5">
                <div>
                  <div className="text-xs font-mono text-[var(--vz-text-tertiary)] mb-2.5">
                    VizTR Studio · 2 Services
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {STUDIO_SERVICES.map((svc) => {
                      const active = selectedServices.includes(svc.title);
                      return (
                        <button
                          key={svc.id}
                          type="button"
                          onClick={() => toggleService(svc.title)}
                          className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[var(--vz-accent-subtle)] border-[var(--vz-accent)] text-[var(--vz-text-primary)]'
                              : 'bg-[var(--vz-bg-canvas)] border-[var(--vz-border)] text-[var(--vz-text-secondary)] hover:border-[var(--vz-accent)]/60'
                          }`}
                        >
                          <div className="text-sm font-semibold text-[var(--vz-text-primary)]">
                            {svc.title}
                          </div>
                          <div className="text-xs text-[var(--vz-text-secondary)] mt-0.5">
                            {svc.disciplines
                              ? svc.disciplines.map((d) => d.label).join(' · ')
                              : svc.deliveryFormat}
                          </div>
                          <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)] mt-1.5">
                            {svc.turnaround}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-mono text-[var(--vz-text-tertiary)] mb-2.5">
                    VizTR XR World · 5 Services
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    {XR_WORLD_SERVICES.map((svc) => {
                      const active = selectedServices.includes(svc.title);
                      return (
                        <button
                          key={svc.id}
                          type="button"
                          onClick={() => toggleService(svc.title)}
                          className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[var(--vz-accent-subtle)] border-[var(--vz-accent)] text-[var(--vz-text-primary)]'
                              : 'bg-[var(--vz-bg-canvas)] border-[var(--vz-border)] text-[var(--vz-text-secondary)] hover:border-[var(--vz-accent)]/60'
                          }`}
                        >
                          <div className="text-sm font-semibold text-[var(--vz-text-primary)]">
                            {svc.title}
                          </div>
                          <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)] mt-1">
                            {svc.turnaround}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* STEP 2: TIMELINE & BUDGET */}
            <div className="p-7 sm:p-8 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <label htmlFor="quote-timeline" className="block text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
                  Step 02 · Target Timeline
                </label>
                <select
                  id="quote-timeline"
                  value={timeline}
                  onChange={(e) => setTimeline(e.target.value)}
                  className={`${inputClass} cursor-pointer`}
                >
                  {TIMELINES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-3">
                <label htmlFor="quote-budget" className="block text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
                  Estimated Budget Band
                </label>
                <select
                  id="quote-budget"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  className={`${inputClass} cursor-pointer`}
                >
                  {BUDGET_BANDS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* STEP 3: CONTACT & BRIEF */}
            <div className="p-7 sm:p-8 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-5">
              <div>
                <p className="text-xs font-mono uppercase tracking-wider text-[var(--vz-accent)]">
                  Step 03 · Project &amp; Contact Details
                </p>
                <h2 className="font-display text-xl font-bold text-[var(--vz-text-primary)] mt-1">
                  Where should we send your itemized proposal?
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="quote-name" className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5">
                    Full Name *
                  </label>
                  <input
                    id="quote-name"
                    type="text"
                    required
                    placeholder="Alex Mercer"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="quote-email" className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5">
                    Work Email *
                  </label>
                  <input
                    id="quote-email"
                    type="email"
                    required
                    placeholder="alex@developmentgroup.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="quote-company" className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5">
                    Studio / Developer / Firm
                  </label>
                  <input
                    id="quote-company"
                    type="text"
                    placeholder="Atelier Mercer Architects"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="quote-phone" className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5">
                    Phone / WhatsApp
                  </label>
                  <input
                    id="quote-phone"
                    type="tel"
                    placeholder="+1 (555) 000-0000"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="quote-notes" className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5">
                  Project Overview &amp; Available Drawings *
                </label>
                <textarea
                  id="quote-notes"
                  rows={4}
                  required
                  placeholder="Describe your property type, location, approximate view count or XR goals, and whether CAD/Revit/SketchUp files are ready..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="flex items-start gap-2.5">
                <input
                  id="quote-consent"
                  type="checkbox"
                  required
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-[var(--vz-border)] accent-[var(--vz-accent)] cursor-pointer"
                />
                <label htmlFor="quote-consent" className="text-xs text-[var(--vz-text-secondary)] leading-relaxed">
                  I agree to allow VizTR to review these project details under NDA and respond with a tailored proposal.
                </label>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
                <div className="inline-flex items-center gap-2 text-xs text-[var(--vz-text-tertiary)]">
                  <ShieldCheck className="w-4 h-4 text-[var(--vz-accent)] shrink-0" />
                  <span>Protected under mutual architectural NDA</span>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-lg bg-[var(--vz-accent)] hover:bg-[var(--vz-accent-hover)] text-[var(--vz-accent-fg)] font-display font-bold text-sm transition-colors cursor-pointer disabled:opacity-50"
                >
                  {loading ? (
                    <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Submit Quote Request</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}
