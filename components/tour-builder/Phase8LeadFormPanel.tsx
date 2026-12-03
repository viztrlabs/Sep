'use client';

import React, { useState } from 'react';
import { MessageSquare, Plus, Send, Trash2, X } from 'lucide-react';
import { tourToast as toast } from '@/lib/tourToast';

interface LeadField {
  id: string;
  label: string;
  type: 'text' | 'email' | 'tel' | 'date' | 'textarea';
}

export function Phase8LeadFormPanel({ onClose }: { onClose: () => void }) {
  const [title, setTitle] = useState('Request Private Viewing & Pricing');
  const [subtitle, setSubtitle] = useState(
    'Schedule a live architectural walkthrough with our sales directors.'
  );
  const [ctaLabel, setCtaLabel] = useState('Request Dossier');
  const [triggerType, setTriggerType] = useState<'load' | 'room' | 'hotspot'>('load');
  const [triggerDelaySec, setTriggerDelaySec] = useState(10);
  const [fields, setFields] = useState<LeadField[]>([
    { id: 'name', label: 'Full Name', type: 'text' },
    { id: 'email', label: 'Email Address', type: 'email' },
    { id: 'phone', label: 'Phone', type: 'tel' },
  ]);

  const [testName, setTestName] = useState('');
  const [testEmail, setTestEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleAddField = () => {
    setFields((prev) => [
      ...prev,
      { id: `field_${Date.now().toString(36)}`, label: 'Preferred Date', type: 'date' },
    ]);
  };

  const handleSubmitTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testName.trim() || !testEmail.trim()) {
      toast.error('Enter name and email to test lead submission.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/forms/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          formType: 'consultation',
          name: testName.trim(),
          email: testEmail.trim(),
          projectTitle: title,
          services: ['virtual-tour'],
          message: `In-tour lead form submission (${triggerType})`,
        }),
      });
      if (!res.ok) throw new Error('Submission failed');
      toast.success('In-tour lead recorded and email receipt dispatched.');
      setTestName('');
      setTestEmail('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to submit lead');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-y-12 right-0 w-[420px] max-w-full z-50 bg-[#0d1424] border-l border-white/15 shadow-2xl flex flex-col text-[#F3F0E9]">
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
          <MessageSquare className="w-4 h-4 text-[#63D7E8]" />
          <span>Phase 8 · In-Tour Lead Capture</span>
        </div>
        <button type="button" onClick={onClose} className="p-1 text-[#929BA4] hover:text-white cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
        <div className="p-3 rounded-xl bg-[#090d16] border border-white/10 space-y-2.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Form Title"
            className="w-full px-2.5 py-1.5 rounded bg-[#131314] border border-white/10 text-white font-semibold"
          />
          <textarea
            rows={2}
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Subtitle"
            className="w-full px-2.5 py-1.5 rounded bg-[#131314] border border-white/10 text-[#D5DDE3]"
          />
          <input
            type="text"
            value={ctaLabel}
            onChange={(e) => setCtaLabel(e.target.value)}
            placeholder="CTA Button Label"
            className="w-full px-2.5 py-1.5 rounded bg-[#131314] border border-white/10 text-[#63D7E8] font-mono"
          />
        </div>

        {/* Trigger Rules */}
        <div className="p-3 rounded-xl bg-[#090d16] border border-white/10 space-y-2">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#63D7E8]">
            Trigger Event
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={triggerType}
              onChange={(e) => setTriggerType(e.target.value as 'load' | 'room' | 'hotspot')}
              className="px-2 py-1.5 rounded bg-[#131314] border border-white/10 text-white"
            >
              <option value="load">On Tour Load</option>
              <option value="room">On Entering Room</option>
              <option value="hotspot">Lead Capture Hotspot</option>
            </select>
            {triggerType === 'load' && (
              <input
                type="number"
                value={triggerDelaySec}
                onChange={(e) => setTriggerDelaySec(Number(e.target.value))}
                placeholder="Delay (s)"
                className="px-2 py-1.5 rounded bg-[#131314] border border-white/10 text-white font-mono"
              />
            )}
          </div>
        </div>

        {/* Dynamic Field Manager */}
        <div className="p-3 rounded-xl bg-[#090d16] border border-white/10 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#63D7E8]">
              Fields ({fields.length})
            </span>
            <button
              type="button"
              onClick={handleAddField}
              className="inline-flex items-center gap-1 text-[11px] text-[#63D7E8] cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Add Field
            </button>
          </div>
          <div className="space-y-1.5">
            {fields.map((f) => (
              <div key={f.id} className="flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-[#131314] border border-white/10">
                <span className="text-white">{f.label}</span>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-[#929BA4]">{f.type}</span>
                  <button
                    type="button"
                    onClick={() => setFields((prev) => prev.filter((item) => item.id !== f.id))}
                    className="text-rose-400 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Live Test Submission */}
        <form onSubmit={handleSubmitTest} className="p-3 rounded-xl bg-[#090d16] border border-[#63D7E8]/30 space-y-2.5">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#63D7E8]">
            Test Live Intake (POST /api/forms/submit)
          </div>
          <input
            type="text"
            value={testName}
            onChange={(e) => setTestName(e.target.value)}
            placeholder="Full Name"
            className="w-full px-2.5 py-1.5 rounded bg-[#131314] border border-white/10 text-white"
          />
          <input
            type="email"
            value={testEmail}
            onChange={(e) => setTestEmail(e.target.value)}
            placeholder="Email Address"
            className="w-full px-2.5 py-1.5 rounded bg-[#131314] border border-white/10 text-white"
          />
          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#63D7E8] text-[#090d16] font-bold cursor-pointer disabled:opacity-60"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{submitting ? 'Submitting...' : ctaLabel}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
