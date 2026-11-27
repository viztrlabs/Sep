'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { sanitizeSafeUrl } from '@/lib/cms-store';

export type RichTextCommand =
  | 'bold'
  | 'italic'
  | 'underline'
  | 'link'
  | 'color'
  | 'fontSize'
  | 'clear';

export interface RichTextToolbarProps {
  onCommand: (command: RichTextCommand, value?: string) => void;
}

interface ToolbarPosition {
  top: number;
  left: number;
}

const TOOLBAR_WIDTH = 340;
const TOOLBAR_MARGIN = 8;
const EDITABLE_SELECTOR = '[data-cms-rich="true"][contenteditable="true"]';
const COLOR_SWATCHES = ['#F4F6F8', '#63D7E8', '#E2C391', '#0B7A8C', '#14171A'] as const;

function runExecCommand(command: string, value?: string): void {
  if (typeof document === 'undefined') return;
  const exec = document.execCommand;
  if (typeof exec !== 'function') return;
  try {
    exec.call(document, command, false, value);
  } catch {
    void 0;
  }
}

function findEditableHost(node: Node | null): HTMLElement | null {
  if (!node) return null;
  const element = node.nodeType === 1 ? (node as HTMLElement) : node.parentElement;
  if (!element) return null;
  return element.closest<HTMLElement>(EDITABLE_SELECTOR);
}

function computePosition(): ToolbarPosition | null {
  if (typeof window === 'undefined') return null;
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return null;

  let range: Range;
  try {
    range = selection.getRangeAt(0);
  } catch {
    return null;
  }

  if (!findEditableHost(range.commonAncestorContainer)) return null;

  const getRect = range.getBoundingClientRect;
  if (typeof getRect !== 'function') return null;

  let rect: DOMRect;
  try {
    rect = getRect.call(range);
  } catch {
    return null;
  }

  if (!rect) return null;
  if (rect.width === 0 && rect.height === 0 && rect.top === 0 && rect.left === 0) return null;

  const viewportWidth = typeof window.innerWidth === 'number' ? window.innerWidth : 0;
  const left = Math.max(
    TOOLBAR_MARGIN,
    Math.min(rect.left, viewportWidth - TOOLBAR_WIDTH - TOOLBAR_MARGIN)
  );
  const top = rect.bottom + TOOLBAR_MARGIN;

  return { top, left };
}

export default function RichTextToolbar({ onCommand }: RichTextToolbarProps) {
  const [position, setPosition] = useState<ToolbarPosition | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkDraft, setLinkDraft] = useState('https://');

  const sync = useCallback(() => {
    setPosition(computePosition());
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.addEventListener('selectionchange', sync);
    return () => {
      document.removeEventListener('selectionchange', sync);
    };
  }, [sync]);

  const handleBold = useCallback(() => {
    runExecCommand('bold');
    onCommand('bold');
    sync();
  }, [onCommand, sync]);

  const handleItalic = useCallback(() => {
    runExecCommand('italic');
    onCommand('italic');
    sync();
  }, [onCommand, sync]);

  const handleUnderline = useCallback(() => {
    runExecCommand('underline');
    onCommand('underline');
    sync();
  }, [onCommand, sync]);

  const handleColor = useCallback(
    (hex: string) => {
      runExecCommand('foreColor', hex);
      onCommand('color', hex);
      sync();
    },
    [onCommand, sync]
  );

  const handleFontSize = useCallback(
    (sizeValue: string) => {
      runExecCommand('fontSize', sizeValue);
      onCommand('fontSize', sizeValue);
      sync();
    },
    [onCommand, sync]
  );

  const handleClear = useCallback(() => {
    runExecCommand('removeFormat');
    onCommand('clear');
    sync();
  }, [onCommand, sync]);

  const applySafeLink = useCallback(() => {
    const safe = sanitizeSafeUrl(linkDraft);
    if (!safe) {
      setLinkOpen(false);
      return;
    }
    runExecCommand('createLink', safe);
    onCommand('link', safe);
    setLinkOpen(false);
    setLinkDraft('https://');
    sync();
  }, [linkDraft, onCommand, sync]);

  if (!position) return null;

  return (
    <div
      role="toolbar"
      aria-label="Rich text formatting"
      style={{ position: 'fixed', top: position.top, left: position.left, zIndex: 60 }}
      className="flex flex-wrap items-center gap-1 rounded-lg border border-white/15 bg-[#161A1E] px-2 py-1.5 shadow-xl"
    >
      <button
        type="button"
        aria-label="Bold"
        onMouseDown={(event) => event.preventDefault()}
        onClick={handleBold}
        className="rounded px-2 py-1 text-xs font-bold text-zinc-200 hover:bg-white/10 hover:text-white cursor-pointer"
      >
        B
      </button>
      <button
        type="button"
        aria-label="Italic"
        onMouseDown={(event) => event.preventDefault()}
        onClick={handleItalic}
        className="rounded px-2 py-1 text-xs italic text-zinc-200 hover:bg-white/10 hover:text-white cursor-pointer"
      >
        I
      </button>
      <button
        type="button"
        aria-label="Underline"
        onMouseDown={(event) => event.preventDefault()}
        onClick={handleUnderline}
        className="rounded px-2 py-1 text-xs underline text-zinc-200 hover:bg-white/10 hover:text-white cursor-pointer"
      >
        U
      </button>

      <div className="h-4 w-px bg-white/10 mx-0.5" />

      <select
        aria-label="Font size"
        defaultValue="3"
        onChange={(e) => handleFontSize(e.target.value)}
        className="rounded bg-[#101316] border border-white/10 px-1.5 py-0.5 text-[11px] font-mono text-zinc-200 focus:outline-none"
      >
        <option value="2">Small</option>
        <option value="3">Normal</option>
        <option value="4">Large</option>
        <option value="5">Display</option>
      </select>

      <div className="flex items-center gap-1 px-1">
        {COLOR_SWATCHES.map((hex) => (
          <button
            key={hex}
            type="button"
            aria-label={`Text color ${hex}`}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => handleColor(hex)}
            style={{ backgroundColor: hex }}
            className="w-3.5 h-3.5 rounded-full border border-white/25 cursor-pointer"
          />
        ))}
      </div>

      <div className="h-4 w-px bg-white/10 mx-0.5" />

      {linkOpen ? (
        <div className="flex items-center gap-1">
          <input
            type="url"
            value={linkDraft}
            onChange={(e) => setLinkDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                applySafeLink();
              }
            }}
            placeholder="https:// or /studio"
            className="w-36 rounded bg-[#101316] border border-white/15 px-2 py-0.5 text-[11px] font-mono text-white focus:outline-none focus:border-[#63D7E8]"
          />
          <button
            type="button"
            onClick={applySafeLink}
            className="rounded bg-[#63D7E8] px-2 py-0.5 text-[11px] font-semibold text-[#091114] cursor-pointer"
          >
            Set
          </button>
        </div>
      ) : (
        <button
          type="button"
          aria-label="Link"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setLinkOpen(true)}
          className="rounded px-2 py-1 text-xs text-zinc-200 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          Link
        </button>
      )}

      <button
        type="button"
        aria-label="Clear formatting"
        onMouseDown={(event) => event.preventDefault()}
        onClick={handleClear}
        className="rounded px-2 py-1 text-xs text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
      >
        Clear
      </button>
    </div>
  );
}
