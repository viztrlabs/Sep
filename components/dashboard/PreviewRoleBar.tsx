'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown, Eye, RotateCcw } from 'lucide-react';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { PREVIEW_ROLE_OPTIONS } from '@/lib/frontend/preview-session';
import type { PreviewRole } from '@/lib/frontend/types';

export default function PreviewRoleBar() {
  const router = useRouter();
  const {
    previewEnabled,
    activePreviewRole,
    setPreviewRole,
    resetWorkspace,
  } = useFrontendData();
  const [open, setOpen] = useState(false);

  if (!previewEnabled) return null;

  const activeOption =
    PREVIEW_ROLE_OPTIONS.find((item) => item.role === activePreviewRole) ??
    PREVIEW_ROLE_OPTIONS[0];

  const handleSelectRole = (role: PreviewRole, targetRoute: string) => {
    setPreviewRole(role);
    setOpen(false);
    router.push(targetRoute);
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="h-9 px-3 rounded-[var(--vz-radius-md)] border border-[var(--vz-border)] bg-[var(--vz-bg-elevated)] text-xs text-[var(--vz-text-primary)] hover:border-[var(--vz-border-strong)] inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
        aria-expanded={open}
        aria-label="Switch preview persona"
      >
        <Eye className="w-3.5 h-3.5 text-[var(--vz-accent)] shrink-0" />
        <span className="hidden sm:inline text-[var(--vz-text-tertiary)] font-mono">
          Preview:
        </span>
        <span className="font-medium">{activeOption.shortLabel}</span>
        <ChevronDown className="w-3.5 h-3.5 text-[var(--vz-text-tertiary)]" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-2 w-72 rounded-[var(--vz-radius-lg)] bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] shadow-xl z-50 overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--vz-border)]">
              <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-[var(--vz-text-tertiary)]">
                Frontend Preview Persona
              </p>
              <p className="text-xs text-[var(--vz-text-secondary)] mt-0.5">
                Inspect all 5 VizTR dashboards using local mock state.
              </p>
            </div>
            <div className="p-1.5 space-y-0.5">
              {PREVIEW_ROLE_OPTIONS.map((option) => {
                const isSelected = option.role === activePreviewRole;
                return (
                  <button
                    key={option.role}
                    type="button"
                    onClick={() => handleSelectRole(option.role, option.defaultRoute)}
                    className={`w-full text-left px-3 py-2 rounded-[var(--vz-radius-sm)] transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--vz-accent)]/12 text-[var(--vz-text-primary)]'
                        : 'hover:bg-[var(--vz-bg-elevated)] text-[var(--vz-text-secondary)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--vz-text-primary)]">
                        {option.label}
                      </span>
                      <span className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
                        {option.personaName}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--vz-text-tertiary)] mt-0.5 leading-snug">
                      {option.description}
                    </p>
                  </button>
                );
              })}
            </div>
            <div className="px-3 py-2 border-t border-[var(--vz-border)] bg-[var(--vz-bg-elevated)] flex items-center justify-between">
              <span className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
                Non-prod only
              </span>
              <button
                type="button"
                onClick={() => {
                  resetWorkspace();
                  setOpen(false);
                }}
                className="inline-flex items-center gap-1.5 text-xs text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset mock data
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
