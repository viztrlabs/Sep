'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import RoleLayout from '@/app/app/RoleLayout';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { useAppStore } from '@/lib/store';
import { formatLabel } from '@/components/dashboard/AdminProjectModals';
import {
  Button,
  Dialog,
  EmptyState,
  PageHeader,
  StatusLabel,
  Surface,
  Textarea,
} from '@/components/ui';
import type { RevisionApproval } from '@/lib/frontend/types';
import { ArrowLeft, ArrowUpRight, Check, CheckCircle2, Clock, Eye } from 'lucide-react';

const APPROVAL_THUMBNAILS = [
  '/images/viztr/hero-pavilion.jpg',
  '/images/viztr/studio-interior.jpg',
  '/images/viztr/xr-webxr.jpg',
  '/images/viztr/xr-webar.jpg',
];

export default function ClientApprovalsPage() {
  const { state, activeProfile, submitApprovalDecision } = useFrontendData();
  const { showToast } = useAppStore();

  const [filter, setFilter] = useState<'all' | 'pending' | 'approved'>('all');
  const [confirmGate, setConfirmGate] = useState<RevisionApproval | null>(null);
  const [note, setNote] = useState('Approved from Client Approvals Hub.');
  const [submitting, setSubmitting] = useState(false);

  const filteredApprovals = useMemo(() => {
    if (filter === 'pending') {
      return state.approvals.filter((a) => a.state !== 'approved');
    }
    if (filter === 'approved') {
      return state.approvals.filter((a) => a.state === 'approved');
    }
    return state.approvals;
  }, [state.approvals, filter]);

  const pendingCount = state.approvals.filter((a) => a.state !== 'approved').length;

  return (
    <RoleLayout role="client">
      <div className="space-y-6">
        <div className="space-y-3">
          <Link
            href="/app/client"
            className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--vz-text-tertiary)] hover:text-[var(--vz-accent)]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Client Hub
          </Link>

          <PageHeader
            eyebrow="Client Portal · Milestone Sign-Offs"
            title="Approvals & Revision Gates"
            description="Inspect pending lighting passes, white-model framing plates, and XR staging builds awaiting stakeholder sign-off."
            meta={`${pendingCount} Pending · ${state.approvals.length} Total Gates`}
            actions={
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)]">
                {(
                  [
                    { id: 'all', label: 'All Gates' },
                    { id: 'pending', label: `Pending (${pendingCount})` },
                    { id: 'approved', label: 'Approved' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      filter === tab.id
                        ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-fg)]'
                        : 'text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            }
          />
        </div>

        {filteredApprovals.length === 0 ? (
          <EmptyState
            title="No approval gates match this filter"
            description="Switch filters or return to your Client Hub to inspect active commissions."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredApprovals.map((item, idx) => {
              const project = state.projects.find((p) => p.id === item.projectId);
              const thumb = APPROVAL_THUMBNAILS[idx % APPROVAL_THUMBNAILS.length];
              const isApproved = item.state === 'approved';
              return (
                <Surface key={item.id} padding="none" className="overflow-hidden flex flex-col">
                  <div className="relative aspect-[16/9] bg-[#090d16]">
                    <Image
                      src={thumb}
                      alt={item.targetTitle}
                      fill
                      referrerPolicy="no-referrer"
                      className="object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#090d16]/90 via-transparent to-transparent" />
                    <div className="absolute top-3 right-3">
                      <StatusLabel
                        tone={
                          isApproved
                            ? 'success'
                            : item.state === 'changes_requested'
                            ? 'danger'
                            : 'warning'
                        }
                        label={formatLabel(item.state)}
                      />
                    </div>
                    <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-[11px] font-mono text-[#D6DADF]">
                      <span>{project?.code || item.projectId}</span>
                      <span>{new Date(item.resolvedAt || item.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <div className="text-xs font-mono text-[var(--vz-accent)]">
                        {project?.title || 'VizTR Commission'} · {formatLabel(item.targetType)}
                      </div>
                      <h2 className="font-display text-lg font-semibold text-[var(--vz-text-primary)]">
                        {item.targetTitle}
                      </h2>
                      <p className="text-xs text-[var(--vz-text-secondary)] leading-relaxed">
                        {item.comment}
                      </p>
                      <div className="flex items-center gap-2 text-[11px] font-mono text-[var(--vz-text-tertiary)] pt-1">
                        {isApproved ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[var(--vz-success)]" />
                        ) : (
                          <Clock className="w-3.5 h-3.5 text-[var(--vz-warning)]" />
                        )}
                        <span>
                          Requested by {item.requestedBy} · Reviewer: {item.reviewerName}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--vz-border)]">
                      <Link href={`/app/client/approvals/${encodeURIComponent(item.id)}`}>
                        <Button size="sm" variant="secondary">
                          <Eye className="w-3.5 h-3.5" />
                          Inspect &amp; Review Notes
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </Button>
                      </Link>

                      {!isApproved && (
                        <Button
                          size="sm"
                          onClick={() => {
                            setNote('Approved from Client Approvals Hub.');
                            setConfirmGate(item);
                          }}
                        >
                          <Check className="w-3.5 h-3.5" />
                          Approve
                        </Button>
                      )}
                    </div>
                  </div>
                </Surface>
              );
            })}
          </div>
        )}
      </div>

      <Dialog
        open={Boolean(confirmGate)}
        onClose={() => !submitting && setConfirmGate(null)}
        title="Confirm Milestone Sign-Off"
        description={confirmGate ? `Approve "${confirmGate.targetTitle}"` : undefined}
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="ghost"
              size="sm"
              disabled={submitting}
              onClick={() => setConfirmGate(null)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={submitting}
              onClick={async () => {
                if (!confirmGate) return;
                setSubmitting(true);
                try {
                  await fetch('/api/projects/milestones/approve', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      approvalId: confirmGate.id,
                      projectId: confirmGate.projectId,
                      targetTitle: confirmGate.targetTitle,
                      decision: 'approved',
                      note,
                      approvedBy: activeProfile.name,
                    }),
                  });
                } catch {
                  // Local state update still proceeds
                } finally {
                  submitApprovalDecision(confirmGate.id, 'approved', note, activeProfile.name);
                  showToast(`Approved "${confirmGate.targetTitle}".`, 'success');
                  setSubmitting(false);
                  setConfirmGate(null);
                }
              }}
            >
              <Check className="w-3.5 h-3.5" />
              {submitting ? 'Approving…' : 'Confirm Sign-Off'}
            </Button>
          </div>
        }
      >
        <Textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          placeholder="Optional sign-off comment..."
        />
      </Dialog>
    </RoleLayout>
  );
}
