'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import RoleLayout from '@/app/app/RoleLayout';
import ClayVsFinalSlider from '@/components/landing/ClayVsFinalSlider';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { useAppStore } from '@/lib/store';
import { formatLabel } from '@/components/dashboard/AdminProjectModals';
import {
  Button,
  EmptyState,
  PageHeader,
  StatusLabel,
  Surface,
  Textarea,
} from '@/components/ui';
import { ArrowLeft, Check, CheckCircle2, MessageSquare, AlertTriangle } from 'lucide-react';

export default function ClientApprovalDetailPage({
  resolvedParams,
}: {
  resolvedParams: { id: string };
}) {
  const { id } = resolvedParams;
  const { state, activeProfile, submitApprovalDecision } = useFrontendData();
  const { showToast } = useAppStore();

  const decodedId = decodeURIComponent(id);
  const approval = useMemo(
    () =>
      state.approvals.find((a) => a.id === decodedId) ||
      state.approvals[0] ||
      null,
    [state.approvals, decodedId]
  );

  const project = useMemo(
    () =>
      approval
        ? state.projects.find((p) => p.id === approval.projectId) || null
        : null,
    [state.projects, approval]
  );

  const [reviewNotes, setReviewNotes] = useState(
    'Verified grazing luminance across travertine ribs and twilight exterior exposure balance.'
  );
  const [saving, setSaving] = useState(false);

  const handleDecision = async (decision: 'approved' | 'changes_requested') => {
    if (!approval) return;
    setSaving(true);
    try {
      await fetch('/api/projects/milestones/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          approvalId: approval.id,
          projectId: approval.projectId,
          targetTitle: approval.targetTitle,
          decision,
          note: reviewNotes.trim() || approval.comment,
          approvedBy: activeProfile.name,
        }),
      });
    } catch {
      // Proceed with local state update
    } finally {
      submitApprovalDecision(
        approval.id,
        decision,
        reviewNotes.trim() || approval.comment,
        activeProfile.name
      );
      showToast(
        decision === 'approved'
          ? `Signed off "${approval.targetTitle}".`
          : `Requested revisions on "${approval.targetTitle}".`,
        decision === 'approved' ? 'success' : 'info'
      );
      setSaving(false);
    }
  };

  if (!approval) {
    return (
      <RoleLayout role="client">
        <EmptyState
          title="Approval gate not found"
          description="Return to the Client Approvals Hub to inspect active milestone gates."
          action={
            <Link href="/app/client/approvals">
              <Button size="sm">Back to Approvals</Button>
            </Link>
          }
        />
      </RoleLayout>
    );
  }

  return (
    <RoleLayout role="client">
      <div className="space-y-6">
        <div className="space-y-3">
          <Link
            href="/app/client/approvals"
            className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--vz-text-tertiary)] hover:text-[var(--vz-accent)]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to All Approvals
          </Link>

          <PageHeader
            eyebrow={`${project?.code || approval.projectId} · Milestone Inspection`}
            title={approval.targetTitle}
            description={approval.comment}
            meta={`Requested by ${approval.requestedBy} · Reviewer: ${approval.reviewerName}`}
            actions={
              <StatusLabel
                tone={
                  approval.state === 'approved'
                    ? 'success'
                    : approval.state === 'changes_requested'
                    ? 'danger'
                    : 'warning'
                }
                label={formatLabel(approval.state)}
              />
            }
          />
        </div>

        {/* Interactive Side-by-Side Comparison */}
        <ClayVsFinalSlider />

        {/* Inspection Notes & Final Sign-Off */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <Surface padding="md" className="lg:col-span-7 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--vz-text-primary)]">
              <MessageSquare className="w-4 h-4 text-[var(--vz-accent)]" />
              <span>Grazing Luminance &amp; Render Inspection Notes</span>
            </div>
            <div className="rounded-xl border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] p-4 space-y-2 text-xs text-[var(--vz-text-secondary)]">
              <div className="font-mono text-[var(--vz-accent)]">Studio Look-Dev Summary</div>
              <p className="leading-relaxed">
                {approval.comment} Physical sun azimuth, IES luminaire falloff, and travertine
                roughness maps have been calibrated to match architectural specifications.
              </p>
            </div>
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[var(--vz-text-primary)]">
                Client Sign-Off / Revision Annotation
              </label>
              <Textarea
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                rows={4}
                placeholder="Enter luminance, material, or camera framing notes..."
              />
            </div>
          </Surface>

          <Surface padding="md" className="lg:col-span-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--vz-text-primary)]">
              <CheckCircle2 className="w-4 h-4 text-[var(--vz-accent)]" />
              <span>Final Milestone Sign-Off</span>
            </div>
            <p className="text-xs text-[var(--vz-text-secondary)] leading-relaxed">
              Signing off advances the commission pipeline and unlocks final 8K mastering and public
              spatial experience publishing.
            </p>
            <div className="flex flex-col gap-2.5 pt-2">
              <Button
                disabled={saving || approval.state === 'approved'}
                onClick={() => handleDecision('approved')}
              >
                <Check className="w-4 h-4" />
                {approval.state === 'approved'
                  ? 'Milestone Signed Off'
                  : saving
                  ? 'Recording Sign-Off…'
                  : 'Approve & Sign Off Milestone'}
              </Button>
              <Button
                variant="secondary"
                disabled={saving}
                onClick={() => handleDecision('changes_requested')}
              >
                <AlertTriangle className="w-4 h-4" />
                Request Revisions with Notes
              </Button>
              {project && (
                <Link
                  href={`/app/client/projects/${encodeURIComponent(project.id)}`}
                  className="text-center text-xs font-mono text-[var(--vz-accent)] hover:underline pt-1"
                >
                  Open {project.title} Workspace →
                </Link>
              )}
            </div>
          </Surface>
        </div>
      </div>
    </RoleLayout>
  );
}
