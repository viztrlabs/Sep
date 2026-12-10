'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useCMSStore } from '@/lib/cms-store';
import {
  Search,
  Calendar,
  Clock,
  User,
  ArrowRight,
  ChevronRight,
} from 'lucide-react';

export default function BlogPage() {
  const cmsPosts = useCMSStore((s) => s.blogPosts);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const postsPerPage = 6;

  const publishedPosts = useMemo(
    () => cmsPosts.filter((post) => post.status === 'published'),
    [cmsPosts]
  );

  const categories = useMemo(() => {
    const unique = Array.from(new Set(publishedPosts.map((p) => p.category)));
    return ['All', ...unique];
  }, [publishedPosts]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return publishedPosts.filter((post) => {
      const matchesCategory = selectedCategory === 'All' || post.category === selectedCategory;
      const matchesSearch =
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.author.toLowerCase().includes(q) ||
        post.tags.some((t) => t.toLowerCase().includes(q));
      return matchesCategory && matchesSearch;
    });
  }, [publishedPosts, selectedCategory, searchQuery]);

  const featuredPost =
    publishedPosts.find((p) => p.featured) || publishedPosts[0] || null;
  const totalPages = Math.ceil(filteredPosts.length / postsPerPage) || 1;
  const displayedPosts = filteredPosts.slice(
    (currentPage - 1) * postsPerPage,
    currentPage * postsPerPage
  );

  return (
    <main className="flex-1 w-full bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] pb-24">
      {/* HERO */}
      <section className="relative w-full min-h-[54vh] flex items-end overflow-hidden bg-[#101316] text-[#F3F0E9] pt-28 pb-14">
        <div className="absolute inset-0 z-0">
          <Image
            src={featuredPost?.image || '/images/viztr/hero-pavilion.jpg'}
            alt="VizTR Research & Architectural Visualization Journal"
            fill
            priority
            sizes="100vw"
            referrerPolicy="no-referrer"
            className="object-cover object-center opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#101316] via-[#101316]/65 to-[#101316]/40" />
        </div>

        <div className="vz-container relative z-10">
          <div className="max-w-3xl space-y-4">
            <div className="flex items-center gap-2.5 text-xs font-mono text-[#D6DADF]">
              <span className="text-[#63D7E8] font-semibold">Research &amp; Insights</span>
              <span className="text-white/35">·</span>
              <span>Visualization Craft &amp; Spatial Systems</span>
            </div>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#F3F0E9]">
              VizTR Architectural &amp; Spatial Journal
            </h1>
            <p className="text-base sm:text-lg text-[#D6DADF] leading-relaxed max-w-2xl">
              Technical notes on ACEScg rendering, daylight studies, browser-native WebXR, WebAR
              distribution, and Gaussian Splatting pipelines.
            </p>
          </div>
        </div>
      </section>

      <div id="blog-posts" className="vz-container space-y-12 pt-14">
        {/* FEATURED HERO POST */}
        {featuredPost && selectedCategory === 'All' && !searchQuery && (
          <article className="p-6 sm:p-8 rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] group hover:border-[var(--vz-accent)]/50 transition-colors">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 relative h-64 sm:h-96 rounded-xl overflow-hidden bg-black">
                {featuredPost.image && (
                  <Image
                    src={featuredPost.image}
                    alt={featuredPost.title}
                    fill
                    className="object-cover group-hover:scale-105 transition-transform duration-700"
                    referrerPolicy="no-referrer"
                  />
                )}
              </div>

              <div className="lg:col-span-5 space-y-4">
                <div className="flex items-center gap-3 text-xs font-mono text-[var(--vz-text-tertiary)]">
                  <span className="text-[var(--vz-accent)] font-semibold">
                    {featuredPost.category}
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {featuredPost.readTime}
                  </span>
                </div>

                <Link href={`/blog/${featuredPost.slug}`}>
                  <h2 className="text-2xl sm:text-3xl font-bold font-display text-[var(--vz-text-primary)] group-hover:text-[var(--vz-accent)] transition-colors leading-snug">
                    {featuredPost.title}
                  </h2>
                </Link>

                <p className="text-sm text-[var(--vz-text-secondary)] leading-relaxed">
                  {featuredPost.excerpt}
                </p>

                <div className="pt-3 flex items-center justify-between border-t border-[var(--vz-border)] text-xs font-mono">
                  <div className="flex items-center gap-2 text-[var(--vz-text-primary)]">
                    <User className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
                    <span>{featuredPost.author}</span>
                  </div>
                  <span className="text-[var(--vz-text-tertiary)]">{featuredPost.date}</span>
                </div>

                <Link
                  href={`/blog/${featuredPost.slug}`}
                  className="inline-flex items-center gap-2 text-xs font-mono font-bold text-[var(--vz-accent)] hover:underline pt-1"
                >
                  <span>Read Article</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </article>
        )}

        {/* SEARCH AND FILTER BAR */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)]">
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  setCurrentPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] font-bold'
                    : 'bg-[var(--vz-bg-canvas)] text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] border border-[var(--vz-border)]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[var(--vz-text-tertiary)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search articles, tags..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-9 pr-4 py-2 rounded-lg bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-xs font-mono text-[var(--vz-text-primary)] placeholder:text-[var(--vz-text-tertiary)] focus:outline-none focus:border-[var(--vz-accent)]"
            />
          </div>
        </div>

        {/* POSTS GRID */}
        {displayedPosts.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayedPosts.map((post) => (
              <article
                key={post.id}
                className="rounded-2xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] overflow-hidden flex flex-col hover:border-[var(--vz-accent)]/50 transition-colors group"
              >
                <div className="relative h-48 w-full bg-black overflow-hidden">
                  {post.image ? (
                    <Image
                      src={post.image}
                      alt={post.title}
                      fill
                      className="object-cover group-hover:scale-105 transition-transform duration-500"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-full h-full bg-[#101316]" />
                  )}
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-[11px] font-mono text-[var(--vz-text-tertiary)]">
                      <span className="text-[var(--vz-accent)] font-semibold">{post.category}</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {post.readTime}
                      </span>
                    </div>

                    <Link href={`/blog/${post.slug}`}>
                      <h3 className="text-base font-bold font-display text-[var(--vz-text-primary)] group-hover:text-[var(--vz-accent)] transition-colors line-clamp-2">
                        {post.title}
                      </h3>
                    </Link>

                    <p className="text-xs text-[var(--vz-text-secondary)] line-clamp-3 leading-relaxed">
                      {post.excerpt}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[var(--vz-border)] flex items-center justify-between text-xs font-mono">
                    <div className="flex items-center gap-1.5 text-[var(--vz-text-secondary)]">
                      <Calendar className="w-3 h-3 text-[var(--vz-accent)]" />
                      <span className="text-[11px]">{post.date}</span>
                    </div>

                    <Link
                      href={`/blog/${post.slug}`}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--vz-accent)] hover:underline"
                    >
                      <span>Read</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="py-16 text-center space-y-3 bg-[var(--vz-bg-surface)] rounded-2xl border border-[var(--vz-border)]">
            <Search className="w-8 h-8 text-[var(--vz-text-tertiary)] mx-auto" />
            <h3 className="text-sm font-bold text-[var(--vz-text-primary)]">
              No articles matched your criteria
            </h3>
            <p className="text-xs text-[var(--vz-text-secondary)]">
              Try searching for different terms or clear the category filters.
            </p>
          </div>
        )}

        {/* PAGINATION */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-6">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
              <button
                key={pg}
                type="button"
                onClick={() => setCurrentPage(pg)}
                className={`w-9 h-9 rounded-lg font-mono text-xs font-bold transition-colors cursor-pointer ${
                  currentPage === pg
                    ? 'bg-[var(--vz-accent)] text-[var(--vz-accent-fg)]'
                    : 'bg-[var(--vz-bg-surface)] text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] border border-[var(--vz-border)]'
                }`}
              >
                {pg}
              </button>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
