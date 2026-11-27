'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';

export interface SpatialMediaCardProps {
  title: string;
  subtitle?: string;
  description?: string;
  image: string;
  imageAlt?: string;
  kicker?: string;
  meta?: string[];
  href?: string;
  actionLabel?: string;
  aspectClass?: string;
  className?: string;
  priority?: boolean;
  index?: number;
  onActionClick?: () => void;
  secondaryAction?: {
    label: string;
    onClick: () => void;
    icon?: React.ReactNode;
  };
}

export default function SpatialMediaCard({
  title,
  subtitle,
  description,
  image,
  imageAlt,
  kicker,
  meta,
  href,
  actionLabel = 'Explore',
  aspectClass = 'aspect-[4/3]',
  className = '',
  priority = false,
  index = 0,
  onActionClick,
  secondaryAction,
}: SpatialMediaCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const cardInner = (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{
        duration: 0.45,
        delay: Math.min(index * 0.05, 0.25),
        ease: [0.16, 1, 0.3, 1],
      }}
      className={`vz-media-card group rounded-2xl ${aspectClass} w-full h-full flex flex-col justify-end select-none ${className}`}
    >
      {/* Full-bleed edge-to-edge visual layer */}
      <div className="absolute inset-0 w-full h-full overflow-hidden bg-[#151A1F]">
        {!imgFailed && image ? (
          <Image
            src={image}
            alt={imageAlt || title}
            fill
            priority={priority}
            sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="vz-media-card-img object-cover object-center w-full h-full"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#1B2025] via-[#101316] to-[#1A2D33] flex items-center justify-center p-6">
            <span className="text-sm font-display font-semibold tracking-tight text-[#929BA4] text-center">
              {title}
            </span>
          </div>
        )}

        {/* Measured architectural contrast scrim — stays legible in both Dark & Light modes */}
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#0A0D10]/95 via-[#0A0D10]/45 to-[#0A0D10]/15 transition-opacity duration-300 group-hover:from-[#0A0D10]/98 group-hover:via-[#0A0D10]/58"
          aria-hidden="true"
        />
      </div>

      {/* Subtle corner arrow cue on hover */}
      <div
        className="absolute top-5 right-5 z-20 w-9 h-9 rounded-full border border-white/25 bg-[#101316]/60 backdrop-blur-md text-[#F3F0E9] flex items-center justify-center transition-all duration-200 group-hover:bg-[#63D7E8] group-hover:border-[#63D7E8] group-hover:text-[#101316] group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
        aria-hidden="true"
      >
        <ArrowUpRight className="w-4 h-4" />
      </div>

      {/* Foreground Content + Smooth Hover Reveal Overlay */}
      <div className="relative z-20 p-6 sm:p-7 flex flex-col justify-end gap-2.5 text-[#F3F0E9]">
        {(kicker || (meta && meta.length > 0)) && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-[#D5DDE3]">
            {kicker && <span className="text-[#63D7E8] font-semibold">{kicker}</span>}
            {kicker && meta && meta.length > 0 && (
              <span className="text-white/40" aria-hidden="true">
                ·
              </span>
            )}
            {meta?.map((item, idx) => (
              <React.Fragment key={idx}>
                {idx > 0 && (
                  <span className="text-white/40" aria-hidden="true">
                    ·
                  </span>
                )}
                <span>{item}</span>
              </React.Fragment>
            ))}
          </div>
        )}

        <h3 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#F3F0E9] leading-snug">
          {title}
        </h3>

        {subtitle && (
          <p className="text-sm text-[#D6DADF] leading-relaxed line-clamp-2 max-w-xl">
            {subtitle}
          </p>
        )}

        {/* Interactive Hover Reveal Row */}
        <div className="vz-media-card-reveal pt-1 flex flex-wrap items-center justify-between gap-3 opacity-90 translate-y-0 sm:opacity-80 sm:translate-y-1 sm:group-hover:opacity-100 sm:group-hover:translate-y-0 sm:group-focus-within:opacity-100 sm:group-focus-within:translate-y-0">
          {description && (
            <p className="text-xs text-[#C4CCD2] line-clamp-2 max-w-md hidden sm:block">
              {description}
            </p>
          )}

          <div className="flex items-center gap-3 ml-auto">
            {secondaryAction && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  secondaryAction.onClick();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 backdrop-blur-md text-xs font-semibold text-[#F3F0E9] border border-white/20 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {secondaryAction.icon}
                <span>{secondaryAction.label}</span>
              </button>
            )}

            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#63D7E8] group-hover:text-white transition-colors whitespace-nowrap shrink-0">
              <span>{actionLabel}</span>
              <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </div>
        </div>
      </div>
    </motion.article>
  );

  if (href) {
    return (
      <Link
        href={href}
        prefetch={false}
        className="block w-full h-full rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vz-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--vz-bg-canvas)]"
      >
        {cardInner}
      </Link>
    );
  }

  if (onActionClick) {
    return (
      <button
        type="button"
        onClick={onActionClick}
        className="block w-full h-full text-left rounded-2xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vz-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--vz-bg-canvas)]"
      >
        {cardInner}
      </button>
    );
  }

  return cardInner;
}
