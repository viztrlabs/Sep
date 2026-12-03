'use client';

import React, { useEffect, useState } from 'react';
import { useAppStore } from '@/lib/store';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { Send, CheckCircle2 } from 'lucide-react';
import { ALL_SERVICES, STUDIO_SERVICES, XR_WORLD_SERVICES } from '@/data/viztr-catalog';
import type { CanonicalServiceKey } from '@/lib/frontend/types';

interface ContactFormProps {
  initialService?: string;
}

const STUDIO_OPTION_TITLES = STUDIO_SERVICES.map((s) => s.title);
const XR_OPTION_TITLES = XR_WORLD_SERVICES.map((s) => s.title);
const COMBINED_PACKAGE_OPTION = 'Combined Studio + XR Package';
const SERVICE_OPTIONS = [...STUDIO_OPTION_TITLES, ...XR_OPTION_TITLES, COMBINED_PACKAGE_OPTION];

function mapServiceTitleToKeys(serviceLabel: string): CanonicalServiceKey[] {
  if (serviceLabel === COMBINED_PACKAGE_OPTION) {
    return ['still-renders', 'walkthrough-animation', 'webxr'];
  }
  const match = ALL_SERVICES.find(
    (s) =>
      s.title.toLowerCase() === serviceLabel.toLowerCase() ||
      s.id.toLowerCase() === serviceLabel.toLowerCase()
  );
  if (match) {
    return [match.id as CanonicalServiceKey];
  }
  return ['still-renders'];
}

export default function ContactForm({ initialService = 'Still Renders' }: ContactFormProps) {
  const { showToast } = useAppStore();
  const { createLead } = useFrontendData();
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [leadReference, setLeadReference] = useState<string>('');

  const normalizedInitial = SERVICE_OPTIONS.includes(initialService)
    ? initialService
    : 'Still Renders';

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    service: normalizedInitial,
    message: '',
    consent: false,
    honeypot: '',
  });

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const serviceParam = params.get('service');
      if (!serviceParam) return;
      const match = ALL_SERVICES.find(
        (s) =>
          s.id === serviceParam ||
          s.title.toLowerCase() === serviceParam.toLowerCase() ||
          s.shortTitle.toLowerCase() === serviceParam.toLowerCase()
      );
      if (match) {
        setFormData((prev) => ({ ...prev, service: match.title }));
      }
    } catch {
      // Ignore query parsing failures
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.honeypot) return;

    if (!formData.name.trim() || !formData.email.trim() || !formData.message.trim() || !formData.consent) {
      showToast('Please complete all required fields and accept terms.', 'error');
      return;
    }

    setLoading(true);
    try {
      const created = createLead({
        fullName: formData.name.trim(),
        company: formData.company.trim() || 'Direct Studio Enquiry',
        email: formData.email.trim(),
        phone: formData.phone.trim() || undefined,
        requestedServices: mapServiceTitleToKeys(formData.service),
        projectTypology: formData.service,
        budgetRange: 'To be scoped',
        targetTimeline: 'Within 24h discovery',
        notes: formData.message.trim(),
      });

      const res = await fetch('/api/forms/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          formType: 'contact',
          name: formData.name.trim(),
          company: formData.company.trim() || 'Direct Studio Enquiry',
          email: formData.email.trim(),
          projectTitle: formData.service,
          services: mapServiceTitleToKeys(formData.service),
          budget: 'To be scoped',
          timeline: 'Within 24h discovery',
          message: formData.message.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      setLeadReference(json.leadId || created.id);
      setSubmitted(true);
      showToast('Project brief received. Confirmation email dispatched.', 'success');
    } catch {
      showToast('Unable to save brief right now. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="p-8 rounded-2xl bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-center space-y-4">
        <div className="w-11 h-11 rounded-full bg-[var(--vz-accent-subtle)] text-[var(--vz-accent)] flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-5 h-5" />
        </div>
        <h3 className="font-display text-xl font-bold text-[var(--vz-text-primary)]">
          Brief Received
        </h3>
        <p className="text-sm text-[var(--vz-text-secondary)] max-w-md mx-auto leading-relaxed">
          Thank you, <strong className="text-[var(--vz-text-primary)]">{formData.name}</strong>. Our
          architectural and XR directors will review your scope and reply to{' '}
          <strong className="text-[var(--vz-text-primary)]">{formData.email}</strong> within one
          business day.
        </p>
        {leadReference && (
          <div className="text-xs font-mono text-[var(--vz-text-tertiary)]">
            Reference ID · <span className="text-[var(--vz-accent)] font-semibold">{leadReference}</span>
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            setSubmitted(false);
            setLeadReference('');
            setFormData({
              name: '',
              email: '',
              phone: '',
              company: '',
              service: normalizedInitial,
              message: '',
              consent: false,
              honeypot: '',
            });
          }}
          className="px-5 py-2.5 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] hover:border-[var(--vz-accent)] text-sm font-medium text-[var(--vz-text-primary)] transition-colors cursor-pointer"
        >
          Submit Another Brief
        </button>
      </div>
    );
  }

  const inputClass =
    'w-full px-4 py-3 rounded-lg bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-sm text-[var(--vz-text-primary)] placeholder:text-[var(--vz-text-tertiary)] focus:outline-none focus:border-[var(--vz-accent)] transition-colors';

  return (
    <form id="contact-inquiry-form" onSubmit={handleSubmit} className="space-y-5">
      <input
        type="text"
        name="honeypot"
        value={formData.honeypot}
        onChange={(e) => setFormData({ ...formData, honeypot: e.target.value })}
        className="hidden"
        tabIndex={-1}
        autoComplete="off"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="contact-name" className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5">
            Full Name *
          </label>
          <input
            type="text"
            required
            id="contact-name"
            placeholder="Elena Rostova"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="contact-email" className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5">
            Work Email *
          </label>
          <input
            type="email"
            required
            id="contact-email"
            placeholder="elena@studioarchitects.com"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            className={inputClass}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="contact-company" className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5">
            Firm / Developer
          </label>
          <input
            type="text"
            id="contact-company"
            placeholder="Nordic Atelier Architecture"
            value={formData.company}
            onChange={(e) => setFormData({ ...formData, company: e.target.value })}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="contact-phone" className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5">
            Phone / WhatsApp
          </label>
          <input
            type="tel"
            id="contact-phone"
            placeholder="+1 (555) 000-0000"
            value={formData.phone}
            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label htmlFor="contact-service" className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5">
          Service of Interest *
        </label>
        <select
          id="contact-service"
          value={formData.service}
          onChange={(e) => setFormData({ ...formData, service: e.target.value })}
          className={`${inputClass} cursor-pointer`}
        >
          <optgroup label="VizTR Studio (2 Services)">
            {STUDIO_OPTION_TITLES.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </optgroup>
          <optgroup label="VizTR XR World (5 Services)">
            {XR_OPTION_TITLES.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </optgroup>
          <optgroup label="Multi-Division">
            <option value={COMBINED_PACKAGE_OPTION}>{COMBINED_PACKAGE_OPTION}</option>
          </optgroup>
        </select>
      </div>

      <div>
        <label htmlFor="contact-message" className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5">
          Project Details &amp; Scope *
        </label>
        <textarea
          required
          rows={4}
          id="contact-message"
          placeholder="Share your building type, location, target timeline, and available CAD/BIM drawings..."
          value={formData.message}
          onChange={(e) => setFormData({ ...formData, message: e.target.value })}
          className={inputClass}
        />
      </div>

      <div className="flex items-start gap-2.5">
        <input
          type="checkbox"
          id="contact-consent"
          required
          checked={formData.consent}
          onChange={(e) => setFormData({ ...formData, consent: e.target.checked })}
          className="mt-1 h-4 w-4 rounded border-[var(--vz-border)] accent-[var(--vz-accent)] cursor-pointer"
        />
        <label htmlFor="contact-consent" className="text-xs text-[var(--vz-text-secondary)] leading-relaxed">
          I agree to allow VizTR to process this enquiry and respond with an architectural visualization or XR proposal.
        </label>
      </div>

      <button
        type="submit"
        id="contact-submit-btn"
        disabled={loading}
        className="w-full py-3.5 px-6 rounded-lg bg-[var(--vz-accent)] hover:bg-[var(--vz-accent-hover)] text-[var(--vz-accent-fg)] font-display font-bold text-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
      >
        {loading ? (
          <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
        ) : (
          <>
            <Send className="w-4 h-4" />
            <span>Submit Project Brief</span>
          </>
        )}
      </button>
    </form>
  );
}
