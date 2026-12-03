'use client';

import React, { use } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useCMSStore } from '@/lib/cms-store';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Share2,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  BookOpen,
} from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { BlogPostingJsonLd } from '@/components/seo';

export default function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const resolvedParams = use(params);
  const { showToast } = useAppStore();
  const cmsPosts = useCMSStore((s) => s.blogPosts);

  const post = cmsPosts.find((p) => p.slug === resolvedParams.slug);

  if (!post) {
    return (
      <main className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] pt-32 pb-24 px-4">
        <div className="max-w-xl mx-auto p-8 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] text-center space-y-4">
          <h1 className="font-display text-2xl font-bold">Article Not Found</h1>
          <p className="text-sm text-[var(--vz-text-secondary)]">
            This journal entry may have been archived or moved inside the CMS.
          </p>
          <Link
            href="/blog"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] text-sm font-semibold"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Journal</span>
          </Link>
        </div>
      </main>
    );
  }

  const relatedPosts = cmsPosts
    .filter((p) => p.slug !== post.slug && p.status === 'published')
    .slice(0, 2);

  const handleShare = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      showToast('Article URL copied to clipboard.', 'success');
    } else {
      showToast('Sharing link prepared.', 'info');
    }
  };

  return (
    <main className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] pt-28 pb-24 px-4 sm:px-6 lg:px-8">
      <BlogPostingJsonLd
        title={post.title}
        description={post.excerpt || post.title}
        url={`https://viztr.com/blog/${post.slug}`}
        image={post.coverImage || '/api/og?title=' + encodeURIComponent(post.title)}
        datePublished={post.publishedAt || '2026-01-01'}
        author={post.author || 'VizTR Editorial'}
        keywords={post.tags}
      />
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <Link
            href="/blog"
            className="inline-flex items-center gap-2 text-xs font-mono text-[var(--vz-text-secondary)] hover:text-[var(--vz-accent)] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Journal</span>
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleShare}
              className="p-2 rounded-lg bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] hover:border-[var(--vz-accent)] transition-colors cursor-pointer"
              title="Share Article"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => showToast('Article saved to reading list.', 'info')}
              className="p-2 rounded-lg bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] hover:border-[var(--vz-accent)] transition-colors cursor-pointer"
              title="Bookmark"
            >
              <Bookmark className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center gap-3 text-xs font-mono text-[var(--vz-accent)] flex-wrap">
            <span className="font-semibold uppercase">{post.category}</span>
            <span className="text-[var(--vz-text-tertiary)]">·</span>
            <span className="text-[var(--vz-text-secondary)] flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {post.readTime}
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold font-display tracking-tight text-[var(--vz-text-primary)] leading-tight">
            {post.title}
          </h1>

          <p className="text-base sm:text-lg text-[var(--vz-text-secondary)] leading-relaxed">
            {post.excerpt}
          </p>

          <div className="p-4 rounded-xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[var(--vz-bg-canvas)] border border-[var(--vz-accent)]/40 flex items-center justify-center text-[var(--vz-accent)] font-bold font-display">
                {post.author.charAt(0)}
              </div>
              <div>
                <div className="text-xs font-bold text-[var(--vz-text-primary)] flex items-center gap-1.5">
                  <span>{post.author}</span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
                </div>
                <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
                  {post.authorRole}
                </div>
              </div>
            </div>

            <div className="text-right text-xs font-mono text-[var(--vz-text-tertiary)]">
              <div className="flex items-center gap-1 justify-end">
                <Calendar className="w-3.5 h-3.5" />
                <span>{post.date}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="relative h-72 sm:h-96 w-full rounded-2xl overflow-hidden bg-[#101316] border border-[var(--vz-border)]">
          {post.image ? (
            <Image
              src={post.image}
              alt={post.title}
              fill
              className="object-cover"
              priority
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-sm text-[var(--vz-text-tertiary)] font-mono">
              No cover image
            </div>
          )}
        </div>

        <div className="p-6 sm:p-10 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] space-y-6 text-sm sm:text-base leading-relaxed">
          {post.content.map((paragraph: string, index: number) => {
            if (paragraph.startsWith('### ') || paragraph.startsWith('## ')) {
              return (
                <h3
                  key={index}
                  className="text-xl sm:text-2xl font-bold font-display text-[var(--vz-text-primary)] pt-4 pb-1 border-b border-[var(--vz-border)]"
                >
                  {paragraph.replace(/^#{2,3}\s+/, '')}
                </h3>
              );
            }
            return (
              <p key={index} className="text-[var(--vz-text-secondary)] leading-relaxed">
                {paragraph}
              </p>
            );
          })}
        </div>

        {relatedPosts.length > 0 && (
          <div className="space-y-4 pt-6">
            <h3 className="text-lg font-bold font-display text-[var(--vz-text-primary)] flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[var(--vz-accent)]" />
              <span>Related Architectural &amp; XR Research</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {relatedPosts.map((rel) => (
                <Link
                  key={rel.slug}
                  href={`/blog/${rel.slug}`}
                  className="p-4 rounded-xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] hover:border-[var(--vz-accent)]/50 transition-colors flex flex-col justify-between space-y-3 group"
                >
                  <div className="space-y-1">
                    <span className="text-[10px] font-mono text-[var(--vz-accent)] uppercase">
                      {rel.category}
                    </span>
                    <h4 className="text-sm font-bold font-display text-[var(--vz-text-primary)] group-hover:text-[var(--vz-accent)] transition-colors line-clamp-2">
                      {rel.title}
                    </h4>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono text-[var(--vz-text-tertiary)] pt-2 border-t border-[var(--vz-border)]">
                    <span>{rel.readTime}</span>
                    <span className="text-[var(--vz-accent)] flex items-center gap-0.5">
                      Read <ChevronRight className="w-3 h-3" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
