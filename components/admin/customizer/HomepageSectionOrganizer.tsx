'use client';

import React, { useRef, useState } from 'react';
import { Reorder, useDragControls } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  CloudOff,
  Database,
  Eye,
  EyeOff,
  GripVertical,
  Layers,
  Loader2,
} from 'lucide-react';
import {
  persistCMSCustomizationToServer,
  useCMSStore,
  type CMSSectionOrderItem,
} from '@/lib/cms-store';
import { useAppStore } from '@/lib/store';

interface HomepageSectionOrganizerProps {
  compact?: boolean;
  onLayoutChanged?: () => void;
}

type SyncState = 'idle' | 'saving' | 'saved-db' | 'saved-local';

export default function HomepageSectionOrganizer({
  compact = false,
  onLayoutChanged,
}: HomepageSectionOrganizerProps) {
  const { showToast } = useAppStore();
  const sectionOrder = useCMSStore((s) => s.themeCustomization.sectionOrder);
  const setSectionOrder = useCMSStore((s) => s.setSectionOrder);
  const reorderSections = useCMSStore((s) => s.reorderSections);
  const toggleSectionVisibility = useCMSStore((s) => s.toggleSectionVisibility);

  const [syncState, setSyncState] = useState<SyncState>('idle');
  const [syncMessage, setSyncMessage] = useState<string>('');
  const pendingOrderRef = useRef<CMSSectionOrderItem[] | null>(null);

  const persistCurrentTheme = async (toastLabel?: string) => {
    setSyncState('saving');
    setSyncMessage('Persisting to database...');
    const latestTheme = useCMSStore.getState().themeCustomization;
    const result = await persistCMSCustomizationToServer(latestTheme);

    if (result.ok) {
      setSyncState('saved-db');
      setSyncMessage(
        result.persistedToSupabase
          ? 'Saved to database'
          : 'Saved to server config'
      );
      if (toastLabel) {
        showToast(`${toastLabel} — saved to database.`, 'success');
      }
    } else {
      setSyncState('saved-local');
      setSyncMessage('Applied live · Sign in as Super Admin to sync DB');
      if (toastLabel) {
        showToast(`${toastLabel} — applied live locally.`, 'info');
      }
    }
    onLayoutChanged?.();
  };

  const handleReorder = (nextOrder: CMSSectionOrderItem[]) => {
    pendingOrderRef.current = nextOrder;
    setSectionOrder(nextOrder);
    onLayoutChanged?.();
  };

  const handleDragEnd = () => {
    if (!pendingOrderRef.current) return;
    pendingOrderRef.current = null;
    void persistCurrentTheme('Homepage section order updated');
  };

  const handleStepMove = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= sectionOrder.length) return;
    reorderSections(fromIdx, toIdx);
    void persistCurrentTheme('Homepage section order updated');
  };

  const handleToggleVisibility = (section: CMSSectionOrderItem) => {
    const nextVisible = !section.isVisible;
    toggleSectionVisibility(section.id);
    void persistCurrentTheme(
      `${section.name} is now ${nextVisible ? 'visible' : 'hidden'}`
    );
  };

  const visibleCount = sectionOrder.filter((s) => s.isVisible).length;

  return (
    <div
      className={`rounded-2xl border border-white/10 bg-[#161A1E] ${
        compact ? 'p-3.5 space-y-3' : 'p-5 space-y-4'
      }`}
      data-testid="homepage-section-organizer"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-white/10 pb-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#63D7E8]" />
            <h3 className="font-bold text-sm text-white font-display">
              Homepage Section Order &amp; Visibility
            </h3>
          </div>
          <p className="text-xs text-[#929BA4]">
            Drag sections by the handle to reorder homepage flow, or toggle visibility to update the live UI immediately.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Persistence Indicator */}
          {syncState !== 'idle' && (
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-mono ${
                syncState === 'saving'
                  ? 'border-cyan-400/40 bg-cyan-500/10 text-cyan-300'
                  : syncState === 'saved-db'
                  ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-400/40 bg-amber-500/10 text-amber-300'
              }`}
            >
              {syncState === 'saving' && <Loader2 className="w-3 h-3 animate-spin" />}
              {syncState === 'saved-db' && <CheckCircle2 className="w-3 h-3" />}
              {syncState === 'saved-local' && <CloudOff className="w-3 h-3" />}
              <span>{syncMessage}</span>
            </span>
          )}

          <span className="text-xs font-mono text-[#63D7E8] bg-[#101316] px-2.5 py-1 rounded-lg border border-white/10 tabular-nums">
            {visibleCount} / {sectionOrder.length} Visible
          </span>

          <button
            type="button"
            disabled={syncState === 'saving'}
            onClick={() => void persistCurrentTheme('Homepage layout synced')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#63D7E8]/15 hover:bg-[#63D7E8]/25 border border-[#63D7E8]/40 text-[#63D7E8] text-[11px] font-mono font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            <Database className="w-3 h-3" />
            <span>Save Order</span>
          </button>
        </div>
      </div>

      {/* Drag-and-Drop List */}
      <Reorder.Group
        axis="y"
        values={sectionOrder}
        onReorder={handleReorder}
        className="space-y-2"
      >
        {sectionOrder.map((section, idx) => (
          <DraggableSectionRow
            key={section.id}
            section={section}
            index={idx}
            total={sectionOrder.length}
            compact={compact}
            onDragEnd={handleDragEnd}
            onMoveUp={() => handleStepMove(idx, idx - 1)}
            onMoveDown={() => handleStepMove(idx, idx + 1)}
            onToggleVisibility={() => handleToggleVisibility(section)}
          />
        ))}
      </Reorder.Group>
    </div>
  );
}

interface DraggableSectionRowProps {
  section: CMSSectionOrderItem;
  index: number;
  total: number;
  compact: boolean;
  onDragEnd: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onToggleVisibility: () => void;
}

function DraggableSectionRow({
  section,
  index,
  total,
  compact,
  onDragEnd,
  onMoveUp,
  onMoveDown,
  onToggleVisibility,
}: DraggableSectionRowProps) {
  const dragControls = useDragControls();

  return (
    <Reorder.Item
      value={section}
      dragListener={false}
      dragControls={dragControls}
      onDragEnd={onDragEnd}
      whileDrag={{
        scale: 1.015,
        boxShadow: '0 18px 40px -12px rgba(0, 0, 0, 0.7)',
        zIndex: 30,
      }}
      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
      className={`rounded-xl border flex items-center justify-between gap-2.5 select-none transition-colors ${
        compact ? 'px-2.5 py-2' : 'p-3'
      } ${
        section.isVisible
          ? 'bg-[#101316] border-white/10 hover:border-[#63D7E8]/45'
          : 'bg-[#101316]/45 border-white/5 opacity-60'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        {/* Drag Handle */}
        <button
          type="button"
          onPointerDown={(e) => dragControls.start(e)}
          aria-label={`Drag to reorder ${section.name}`}
          title="Drag to reorder"
          className="p-1.5 -ml-1 rounded-lg text-zinc-500 hover:text-[#63D7E8] hover:bg-white/5 cursor-grab active:cursor-grabbing touch-none shrink-0"
        >
          <GripVertical className="w-4 h-4" />
        </button>

        {/* Order Index */}
        <span className="w-6 h-6 rounded-md bg-[#161A1E] text-[#929BA4] text-[11px] font-mono font-bold flex items-center justify-center border border-white/10 tabular-nums shrink-0">
          {String(index + 1).padStart(2, '0')}
        </span>

        {/* Section Name & Description */}
        <div className="min-w-0 flex-1">
          <div
            className={`font-bold text-xs font-display truncate ${
              section.isVisible ? 'text-white' : 'text-zinc-400 line-through'
            }`}
          >
            {section.name}
          </div>
          {!compact && (
            <div className="text-[11px] text-[#71717A] font-mono truncate">
              {section.description}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {/* Keyboard / Precision Reorder Controls */}
        <div className="flex items-center gap-0.5 bg-[#161A1E] p-0.5 rounded-lg border border-white/10">
          <button
            type="button"
            disabled={index === 0}
            onClick={onMoveUp}
            aria-label={`Move ${section.name} up`}
            title="Move Section Up"
            className="p-1 text-zinc-400 hover:text-white disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={index === total - 1}
            onClick={onMoveDown}
            aria-label={`Move ${section.name} down`}
            title="Move Section Down"
            className="p-1 text-zinc-400 hover:text-white disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Accessible Visibility Switch */}
        <button
          type="button"
          role="switch"
          aria-checked={section.isVisible}
          aria-label={`${section.isVisible ? 'Hide' : 'Show'} ${section.name}`}
          onClick={onToggleVisibility}
          className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-mono font-semibold transition-colors cursor-pointer ${
            section.isVisible
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
              : 'bg-zinc-900 border-white/10 text-zinc-400 hover:text-white hover:border-white/20'
          }`}
        >
          <span
            className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
              section.isVisible ? 'bg-[#63D7E8]' : 'bg-zinc-700'
            }`}
          >
            <span
              className={`inline-block h-3 w-3 transform rounded-full bg-[#101316] transition-transform ${
                section.isVisible ? 'translate-x-3.5' : 'translate-x-0.5'
              }`}
            />
          </span>
          {!compact && (
            <span className="inline-flex items-center gap-1">
              {section.isVisible ? (
                <>
                  <Eye className="w-3 h-3" />
                  <span>Visible</span>
                </>
              ) : (
                <>
                  <EyeOff className="w-3 h-3" />
                  <span>Hidden</span>
                </>
              )}
            </span>
          )}
        </button>
      </div>
    </Reorder.Item>
  );
}
