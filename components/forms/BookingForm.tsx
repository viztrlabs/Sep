'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useAppStore } from '@/lib/store';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { STUDIO_SERVICES, XR_WORLD_SERVICES, ALL_SERVICES } from '@/data/viztr-catalog';
import type { CanonicalServiceKey, MeetingRecord } from '@/lib/frontend/types';
import { Calendar, CheckCircle2, ArrowRight } from 'lucide-react';

const TIME_SLOTS = [
  '10:00 AM (EST / New York)',
  '02:00 PM (EST / New York)',
  '04:30 PM (EST / New York)',
  '11:00 AM (GMT / London)',
  '04:00 PM (GST / Dubai)',
  '02:00 PM (SGT / Singapore)',
];

const BUDGET_RANGES = [
  'Under $5,000 (Focused Render Pack)',
  '$5,000 – $15,000 (Residential / Boutique XR)',
  '$15,000 – $50,000 (Tower / Multi-Format Suite)',
  '$50,000 – $100,000 (Masterplan Launch Campaign)',
  '$100,000+ (Enterprise Multi-Phase Partner)',
];

const CHANNELS: MeetingRecord['channel'][] = [
  'Video Call',
  'WebXR Co-Walkthrough',
  'Studio Review Room',
];

function resolveServiceKeys(label: string): CanonicalServiceKey[] {
  if (label === 'Complete Studio + XR World Suite') {
    return ['still-renders', 'walkthrough-animation', 'webxr', 'virtual-tour'];
  }
  const found = ALL_SERVICES.find((s) => s.title === label);
  return found ? [found.id as CanonicalServiceKey] : ['still-renders'];
}

export default function BookingForm() {
  const { showToast } = useAppStore();
  const { createMeeting, createLead } = useFrontendData();
  const [loading, setLoading] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [bookingRef, setBookingRef] = useState('');

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const minDateString = tomorrow.toISOString().split('T')[0];

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    service: STUDIO_SERVICES[0]?.title || 'Still Renders',
    channel: 'Video Call' as MeetingRecord['channel'],
    preferredDate: minDateString,
    preferredTime: TIME_SLOTS[1],
    budgetRange: BUDGET_RANGES[2],
    projectDetails: '',
    consent: false,
    honeypot: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.honeypot) return;

    if (!formData.name.trim() || !formData.email.trim() || !formData.preferredDate || !formData.consent) {
      showToast('Please complete all required fields and accept terms.', 'error');
      return;
    }

    const selected = new Date(formData.preferredDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (selected < today) {
      showToast('Please select a future date for the consultation.', 'error');
      return;
    }

    setLoading(true);
    try {
      const meeting = createMeeting({
        title: `${formData.service} · Strategy Consultation`,
        clientName: formData.company.trim()
          ? `${formData.name.trim()} (${formData.company.trim()})`
          : formData.name.trim(),
        scheduledFor: `${formData.preferredDate} · ${formData.preferredTime}`,
        durationMinutes: 30,
        channel: formData.channel,
        status: 'scheduled',
        agenda:
          formData.projectDetails.trim() ||
          `Scope review for ${formData.service} (${formData.budgetRange}).`,
      });

      createLead({
        fullName: formData.name.trim(),
        company: formData.company.trim() || 'Consultation Booking',
        email: formData.email.trim(),
        phone: formData.phone.trim() || undefined,
        requestedServices: resolveServiceKeys(formData.service),
        projectTypology: `Consultation · ${formData.service}`,
        budgetRange: formData.budgetRange,
        targetTimeline: `Call on ${formData.preferredDate}`,
        notes: [
          `Scheduled ${formData.channel} for ${formData.preferredDate} at ${formData.preferredTime}`,
          formData.projectDetails.trim(),
        ]
          .filter(Boolean)
          .join('\n'),
      });

      setBookingRef(meeting.id);
      setConfirmed(true);
      showToast('Consultation scheduled and logged with our architectural directors.', 'success');
    } catch {
      showToast('Unable to save consultation booking. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  if (confirmed) {
    return (
      <div className="p-8 rounded-2xl bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-center space-y-5">
        <div className="w-11 h-11 rounded-full bg-[var(--vz-accent-subtle)] text-[var(--vz-accent)] flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-5 h-5" />
        </div>
        <div className="space-y-1.5">
          <h3 className="font-display text-xl font-bold text-[var(--vz-text-primary)]">
            Consultation Scheduled
          </h3>
          <p className="text-sm text-[var(--vz-text-secondary)] max-w-md mx-auto leading-relaxed">
            Your 30-minute architectural consultation is reserved for{' '}
            <strong className="text-[var(--vz-text-primary)]">{formData.preferredDate}</strong> at{' '}
            <strong className="text-[var(--vz-text-primary)]">{formData.preferredTime}</strong>.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] text-xs text-left max-w-md mx-auto space-y-2">
          <div className="flex justify-between gap-4">
            <span className="text-[var(--vz-text-tertiary)]">Reference</span>
            <span className="font-mono font-semibold text-[var(--vz-accent)]">{bookingRef}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-[var(--vz-text-tertiary)]">Client</span>
            <span className="font-medium text-[var(--vz-text-primary)] text-right">
              {formData.name} {formData.company ? `· ${formData.company}` : ''}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-[var(--vz-text-tertiary)]">Service Focus</span>
            <span className="font-medium text-[var(--vz-text-primary)] text-right">{formData.service}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-[var(--vz-text-tertiary)]">Session Format</span>
            <span className="font-medium text-[var(--vz-text-primary)] text-right">{formData.channel}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-[var(--vz-text-tertiary)]">Budget Band</span>
            <span className="font-mono text-[var(--vz-text-primary)] text-right">{formData.budgetRange}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => setConfirmed(false)}
            className="px-5 py-2.5 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] hover:border-[var(--vz-accent)] text-sm font-medium text-[var(--vz-text-primary)] transition-colors cursor-pointer"
          >
            Book Another Session
          </button>
          <Link
            href="/portfolio"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--vz-accent)] hover:bg-[var(--vz-accent-hover)] text-[var(--vz-accent-fg)] text-sm font-semibold transition-colors"
          >
            <span>Explore Selected Works</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  const inputClass =
    'w-full px-4 py-3 rounded-lg bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-sm text-[var(--vz-text-primary)] placeholder:text-[var(--vz-text-tertiary)] focus:outline-none focus:border-[var(--vz-accent)] transition-colors';

  return (
    <form id="booking-consultation-form" onSubmit={handleSubmit} className="space-y-5">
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
          <label htmlFor="book-name" className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5">
            Full Name *
          </label>
          <input
            type="text"
            required
            id="book-name"
            placeholder="David Sterling"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="book-email" className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5">
            Work Email *
          </label>
          <input
            type="email"
            required
            id="book-email"
            placeholder="d.sterling@vanguard.com"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            className={inputClass}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="book-phone" className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5">
            Phone / WhatsApp
          </label>
          <input
            type="tel"
            id="book-phone"
            placeholder="+1 (555) 234-5678"
            value={formData.phone}
            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="book-company" className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5">
            Studio / Developer / Firm
          </label>
          <input
            type="text"
            id="book-company"
            placeholder="Vanguard Property Group"
            value={formData.company}
            onChange={(e) => setFormData({ ...formData, company: e.target.value })}
            className={inputClass}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="book-service" className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5">
            Primary Service Focus *
          </label>
          <select
            id="book-service"
            value={formData.service}
            onChange={(e) => setFormData({ ...formData, service: e.target.value })}
            className={`${inputClass} cursor-pointer`}
          >
            <optgroup label="VizTR Studio (2 Services)">
              {STUDIO_SERVICES.map((svc) => (
                <option key={svc.id} value={svc.title}>
                  {svc.title}
                </option>
              ))}
            </optgroup>
            <optgroup label="VizTR XR World (5 Services)">
              {XR_WORLD_SERVICES.map((svc) => (
                <option key={svc.id} value={svc.title}>
                  {svc.title}
                </option>
              ))}
            </optgroup>
            <optgroup label="Multi-Division">
              <option value="Complete Studio + XR World Suite">Complete Studio + XR World Suite</option>
            </optgroup>
          </select>
        </div>

        <div>
          <label htmlFor="book-budget" className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5">
            Estimated Budget Range *
          </label>
          <select
            id="book-budget"
            value={formData.budgetRange}
            onChange={(e) => setFormData({ ...formData, budgetRange: e.target.value })}
            className={`${inputClass} cursor-pointer`}
          >
            {BUDGET_RANGES.map((band) => (
              <option key={band} value={band}>
                {band}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label htmlFor="book-date" className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5">
            Preferred Date *
          </label>
          <input
            type="date"
            required
            id="book-date"
            suppressHydrationWarning
            min={minDateString}
            value={formData.preferredDate}
            onChange={(e) => setFormData({ ...formData, preferredDate: e.target.value })}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="book-time" className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5">
            Preferred Time Slot *
          </label>
          <select
            id="book-time"
            value={formData.preferredTime}
            onChange={(e) => setFormData({ ...formData, preferredTime: e.target.value })}
            className={`${inputClass} cursor-pointer`}
          >
            {TIME_SLOTS.map((slot) => (
              <option key={slot} value={slot}>
                {slot}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="book-channel" className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5">
            Session Format *
          </label>
          <select
            id="book-channel"
            value={formData.channel}
            onChange={(e) =>
              setFormData({ ...formData, channel: e.target.value as MeetingRecord['channel'] })
            }
            className={`${inputClass} cursor-pointer`}
          >
            {CHANNELS.map((ch) => (
              <option key={ch} value={ch}>
                {ch}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="book-details" className="block text-xs font-semibold text-[var(--vz-text-secondary)] mb-1.5">
          Project Details &amp; Objectives
        </label>
        <textarea
          rows={3}
          id="book-details"
          placeholder="Briefly describe your architectural scheme, available CAD/BIM models, launch timeline, and whether you need stills, walkthroughs, or WebXR links..."
          value={formData.projectDetails}
          onChange={(e) => setFormData({ ...formData, projectDetails: e.target.value })}
          className={inputClass}
        />
      </div>

      <div className="flex items-start gap-2.5 pt-1">
        <input
          type="checkbox"
          id="book-consent"
          required
          checked={formData.consent}
          onChange={(e) => setFormData({ ...formData, consent: e.target.checked })}
          className="mt-1 h-4 w-4 rounded border-[var(--vz-border)] accent-[var(--vz-accent)] cursor-pointer"
        />
        <label htmlFor="book-consent" className="text-xs text-[var(--vz-text-secondary)] leading-relaxed">
          I consent to scheduling a 30-minute architectural consultation call with the VizTR visualization team under mutual NDA.
        </label>
      </div>

      <button
        type="submit"
        id="book-submit-btn"
        disabled={loading}
        className="w-full py-3.5 px-6 rounded-lg bg-[var(--vz-accent)] hover:bg-[var(--vz-accent-hover)] text-[var(--vz-accent-fg)] font-display font-bold text-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
      >
        {loading ? (
          <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
        ) : (
          <>
            <Calendar className="w-4 h-4" />
            <span>Confirm Consultation Booking</span>
          </>
        )}
      </button>
    </form>
  );
}
