'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowUpRight, Film } from 'lucide-react';
import {
  useCMSStore,
  sanitizeSafeUrl,
  type CMSBuilderElement,
  type BuilderAnimationPreset,
} from '@/lib/cms-store';

interface CMSBuilderBlocksProps {
  pageId?: string;
  elementsOverride?: CMSBuilderElement[];
  replayKey?: number;
  selectedId?: string | null;
  onSelectElement?: (id: string) => void;
  compact?: boolean;
}

const FONT_STACK: Record<string, string> = {
  Manrope: "'Manrope', ui-sans-serif, system-ui, sans-serif",
  'Plus Jakarta Sans': "'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif",
  'Playfair Display': "'Playfair Display', Georgia, serif",
  'DM Sans': "'DM Sans', ui-sans-serif, system-ui, sans-serif",
  Outfit: "'Outfit', ui-sans-serif, system-ui, sans-serif",
  'JetBrains Mono': "'JetBrains Mono', ui-monospace, monospace",
  Inter: "'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif",
};

function getMotionProps(animation: BuilderAnimationPreset, previewMode: boolean) {
  const transition = { duration: 0.55, ease: [0.22, 1, 0.36, 1] as const };
  switch (animation) {
    case 'fade-up':
      return {
        initial: { opacity: 0.01, y: 20 },
        animate: previewMode ? { opacity: 1, y: 0 } : undefined,
        whileInView: previewMode ? undefined : { opacity: 1, y: 0 },
        viewport: { once: true, amount: 0.02 },
        transition,
      };
    case 'slide-left':
      return {
        initial: { opacity: 0.01, x: 24 },
        animate: previewMode ? { opacity: 1, x: 0 } : undefined,
        whileInView: previewMode ? undefined : { opacity: 1, x: 0 },
        viewport: { once: true, amount: 0.02 },
        transition,
      };
    case 'zoom-in':
      return {
        initial: { opacity: 0.01, scale: 0.96 },
        animate: previewMode ? { opacity: 1, scale: 1 } : undefined,
        whileInView: previewMode ? undefined : { opacity: 1, scale: 1 },
        viewport: { once: true, amount: 0.02 },
        transition,
      };
    case 'hover-lift':
      return {
        initial: { opacity: 0.96, y: 0 },
        animate: { opacity: 1, y: 0 },
        whileHover: { y: -4, scale: 1.01 },
        transition: { duration: 0.22 },
      };
    case 'ken-burns':
      return {
        initial: { opacity: 0.01, scale: 1.04 },
        animate: previewMode ? { opacity: 1, scale: 1 } : undefined,
        whileInView: previewMode ? undefined : { opacity: 1, scale: 1 },
        viewport: { once: true, amount: 0.02 },
        transition: { duration: 1.0, ease: 'easeOut' as const },
      };
    default:
      return {};
  }
}

export default function CMSBuilderBlocks({
  pageId = 'home',
  elementsOverride,
  replayKey = 0,
  selectedId = null,
  onSelectElement,
  compact = false,
}: CMSBuilderBlocksProps) {
  const storeElements = useCMSStore((s) => s.builderElements);
  const elements = (elementsOverride ?? storeElements).filter(
    (el) => el.pageId === pageId && el.isVisible
  );

  const previewMode = typeof onSelectElement === 'function' || replayKey > 0;

  if (elements.length === 0) return null;

  return (
    <div className={compact ? 'space-y-5' : 'space-y-6'}>
      {elements.map((el) => {
        const motionProps = getMotionProps(el.animation, previewMode);
        const alignClass =
          el.align === 'center'
            ? 'text-center items-center mx-auto'
            : el.align === 'right'
            ? 'text-right items-end ml-auto'
            : 'text-left items-start';
        const safeHref = el.linkUrl ? sanitizeSafeUrl(el.linkUrl, '') : '';
        const safeMedia = el.mediaUrl ? sanitizeSafeUrl(el.mediaUrl, '') : '';
        const textStyle: React.CSSProperties = {
          fontFamily: FONT_STACK[el.fontFamily] || FONT_STACK.Manrope,
          fontSize: `${Math.max(12, Math.min(72, el.fontSizePx))}px`,
          color: el.color || undefined,
          fontWeight: el.bold ? 700 : 400,
          fontStyle: el.italic ? 'italic' : 'normal',
          textDecoration: el.underline ? 'underline' : 'none',
          lineHeight: el.kind === 'heading' ? 1.14 : 1.65,
        };

        const isSelected = selectedId === el.id;
        const selectableProps = onSelectElement
          ? {
              onClick: () => onSelectElement(el.id),
              role: 'button' as const,
              tabIndex: 0,
              onKeyDown: (e: React.KeyboardEvent) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectElement(el.id);
                }
              },
            }
          : {};

        return (
          <motion.div
            key={`${el.id}-${replayKey}`}
            {...motionProps}
            {...selectableProps}
            className={`flex flex-col ${alignClass} transition-colors ${
              onSelectElement
                ? `cursor-pointer rounded-xl p-2 -m-2 border ${
                    isSelected
                      ? 'border-[var(--vz-accent)] bg-[var(--vz-accent-soft)]'
                      : 'border-transparent hover:border-[var(--vz-border-strong)]'
                  }`
                : ''
            }`}
          >
            {el.kind === 'heading' &&
              (safeHref && !onSelectElement ? (
                <Link
                  href={safeHref}
                  target={el.openInNewTab ? '_blank' : undefined}
                  rel={el.openInNewTab ? 'noopener noreferrer' : undefined}
                  style={textStyle}
                  className="max-w-4xl tracking-tight hover:opacity-85 transition-opacity"
                >
                  {el.content}
                </Link>
              ) : (
                <h3 style={textStyle} className="max-w-4xl tracking-tight">
                  {el.content}
                </h3>
              ))}

            {el.kind === 'text' &&
              (safeHref && !onSelectElement ? (
                <Link
                  href={safeHref}
                  target={el.openInNewTab ? '_blank' : undefined}
                  rel={el.openInNewTab ? 'noopener noreferrer' : undefined}
                  style={textStyle}
                  className="max-w-3xl hover:opacity-85 transition-opacity"
                >
                  {el.content}
                </Link>
              ) : (
                <p style={textStyle} className="max-w-3xl">
                  {el.content}
                </p>
              ))}

            {el.kind === 'button' &&
              (() => {
                const btnVariant = el.buttonStyle || 'primary';
                const variantClass =
                  btnVariant === 'outline'
                    ? 'border border-[var(--vz-border-strong)] bg-transparent text-[var(--vz-text-primary)] hover:border-[var(--vz-accent)]'
                    : btnVariant === 'ghost'
                    ? 'bg-transparent text-[var(--vz-accent)] hover:bg-[var(--vz-accent-soft)]'
                    : 'bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] hover:opacity-90';
                const inner = (
                  <span
                    style={{
                      fontFamily: FONT_STACK[el.fontFamily] || FONT_STACK.Manrope,
                      fontSize: `${Math.max(12, Math.min(28, el.fontSizePx))}px`,
                      fontWeight: el.bold ? 700 : 500,
                      fontStyle: el.italic ? 'italic' : 'normal',
                      textDecoration: el.underline ? 'underline' : 'none',
                      ...(btnVariant === 'primary'
                        ? {
                            backgroundColor: el.backgroundColor || el.color || '#63D7E8',
                            color: el.backgroundColor ? el.color || '#101316' : '#091114',
                          }
                        : el.color
                        ? { color: el.color }
                        : {}),
                    }}
                    className={`inline-flex items-center gap-2 rounded-lg px-5 py-3 transition-all ${variantClass}`}
                  >
                    <span>{el.content}</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </span>
                );

                if (safeHref && !onSelectElement) {
                  const isExternal = safeHref.startsWith('http');
                  return isExternal || el.openInNewTab ? (
                    <a
                      href={safeHref}
                      target={el.openInNewTab ? '_blank' : undefined}
                      rel={el.openInNewTab ? 'noopener noreferrer' : undefined}
                    >
                      {inner}
                    </a>
                  ) : (
                    <Link href={safeHref}>{inner}</Link>
                  );
                }
                return inner;
              })()}

            {el.kind === 'image' && (
              <figure className="w-full overflow-hidden rounded-xl border border-[var(--vz-border)] bg-[var(--vz-bg-elevated)]">
                {safeMedia ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={safeMedia}
                    alt={el.mediaAlt || el.content || 'Architectural render'}
                    className="w-full max-h-[440px] object-cover"
                  />
                ) : (
                  <div className="h-52 flex items-center justify-center text-xs font-mono text-[var(--vz-text-muted)]">
                    Select an image in the media library
                  </div>
                )}
                {el.content && (
                  <figcaption
                    style={{
                      fontFamily: FONT_STACK[el.fontFamily] || FONT_STACK['Plus Jakarta Sans'],
                      fontSize: `${Math.max(12, Math.min(20, el.fontSizePx))}px`,
                      color: el.color || undefined,
                      fontWeight: el.bold ? 600 : 400,
                      fontStyle: el.italic ? 'italic' : 'normal',
                      textDecoration: el.underline ? 'underline' : 'none',
                    }}
                    className="px-4 py-3 border-t border-[var(--vz-border)] text-[var(--vz-text-secondary)]"
                  >
                    {el.content}
                  </figcaption>
                )}
              </figure>
            )}

            {el.kind === 'video' && (
              <figure className="w-full overflow-hidden rounded-xl border border-[var(--vz-border)] bg-[var(--vz-bg-elevated)]">
                {safeMedia && /\.(mp4|webm|ogg)(\?.*)?$/i.test(safeMedia) ? (
                  <video
                    src={safeMedia}
                    controls
                    playsInline
                    muted
                    className="w-full max-h-[440px] bg-black object-cover"
                  />
                ) : (
                  <div className="relative h-64 flex flex-col items-center justify-center gap-3 bg-[#101316] text-[#F4F6F8] p-6 text-center">
                    <Film className="w-8 h-8 text-[#63D7E8]" />
                    <div className="text-sm font-medium">{el.content || 'Architectural Walkthrough Reel'}</div>
                    {safeMedia && (
                      <a
                        href={safeMedia}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-mono text-[#63D7E8] hover:underline"
                      >
                        Open video stream <ArrowUpRight className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                )}
              </figure>
            )}
          </motion.div>
        );
      })}
    </div>
  );
}
