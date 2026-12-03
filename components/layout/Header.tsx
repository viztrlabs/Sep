'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronDown, Menu, X, ArrowUpRight, Sun, Moon } from 'lucide-react';
import { useTheme } from '@/lib/theme-provider';
import { useCMSStore, sanitizeSafeUrl } from '@/lib/cms-store';
import { STUDIO_SERVICES, XR_WORLD_SERVICES } from '@/data/viztr-catalog';
import { ViztrLogoMark } from '@/components/ui/Logo';

export default function Header() {
  const pathname = usePathname() || '/';
  const { theme, resolvedTheme, setTheme } = useTheme();
  const cmsNavMenu = useCMSStore((s) => s.navigationMenu);
  const [mounted, setMounted] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setOpenDropdown(null);
    setMobileOpen(false);
  }, [pathname]);

  const navLinkClass = (active: boolean) =>
    `text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
      active
        ? 'text-[var(--vz-text-primary)] border-[var(--vz-accent)]'
        : 'text-[var(--vz-text-secondary)] border-transparent hover:text-[var(--vz-text-primary)]'
    }`;

  const visibleNavItems = mounted
    ? [...cmsNavMenu].filter((item) => item.isVisible).sort((a, b) => a.order - b.order)
    : [];

  return (
    <header
      id="main-header"
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-200 ${
        scrolled
          ? 'bg-[var(--vz-header-bg)] backdrop-blur-md border-b border-[var(--vz-border)]'
          : 'bg-[var(--vz-bg-canvas)]/75 backdrop-blur-sm border-b border-transparent'
      }`}
    >
      <div className="vz-container h-[72px] flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <Link
          href="/"
          prefetch={false}
          className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[var(--vz-text-primary)] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vz-accent)] rounded-md"
          aria-label="VizTR Home"
        >
          <ViztrLogoMark className="w-7 h-7 shrink-0" variant="cyan" />
          <span>VizTR</span>
        </Link>

        {/* Zone 2: CMS-Managed Navigation Links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden lg:flex items-center gap-7"
          onMouseLeave={() => setOpenDropdown(null)}
        >
          {!mounted ? (
            <>
              <Link href="/studio" prefetch={false} className={navLinkClass(pathname.startsWith('/studio'))}>
                Studio
              </Link>
              <Link href="/xr-world" prefetch={false} className={navLinkClass(pathname.startsWith('/xr-world'))}>
                XR World
              </Link>
              <Link href="/portfolio" prefetch={false} className={navLinkClass(pathname.startsWith('/portfolio'))}>
                Portfolio
              </Link>
              <Link href="/about" prefetch={false} className={navLinkClass(pathname === '/about')}>
                About
              </Link>
              <Link href="/contact" prefetch={false} className={navLinkClass(pathname === '/contact')}>
                Contact
              </Link>
            </>
          ) : (
            visibleNavItems.map((item) => {
              const safeUrl = sanitizeSafeUrl(item.url, '/');
              const isStudio = item.id === 'nav-studio' || safeUrl === '/studio';
              const isXr = item.id === 'nav-xr' || safeUrl === '/xr-world';
              const hasDropdown = isStudio || isXr || (item.children && item.children.length > 0);
              const isActive =
                safeUrl === '/'
                  ? pathname === '/'
                  : pathname === safeUrl || pathname.startsWith(safeUrl + '/');

              if (!hasDropdown) {
                return item.isExternal ? (
                  <a
                    key={item.id}
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={navLinkClass(false)}
                  >
                    {item.label}
                  </a>
                ) : (
                  <Link key={item.id} href={safeUrl} prefetch={false} className={navLinkClass(isActive)}>
                    {item.label}
                  </Link>
                );
              }

              const dropdownTitle = isStudio
                ? 'VizTR Studio'
                : isXr
                ? 'VizTR XR World'
                : item.label;

              return (
                <div
                  key={item.id}
                  className="relative"
                  onMouseEnter={() => setOpenDropdown(item.id)}
                >
                  <Link
                    href={safeUrl}
                    prefetch={false}
                    className={`inline-flex items-center gap-1 ${navLinkClass(isActive)}`}
                  >
                    <span>{item.label}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        openDropdown === item.id ? 'rotate-180 text-[var(--vz-accent)]' : ''
                      }`}
                    />
                  </Link>

                  <AnimatePresence>
                    {openDropdown === item.id && (
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 6 }}
                        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                        className="absolute left-0 top-full pt-3 w-[350px]"
                      >
                        <div className="rounded-xl bg-[var(--vz-bg-surface)] border border-[var(--vz-border)] shadow-xl p-2">
                          <div className="px-3 py-2 border-b border-[var(--vz-border)] mb-1 flex items-center justify-between">
                            <span className="text-xs font-semibold text-[var(--vz-text-secondary)]">
                              {dropdownTitle}
                            </span>
                            <Link
                              href={safeUrl}
                              className="text-xs font-semibold text-[var(--vz-accent)] hover:underline"
                            >
                              {isStudio ? 'VizTR Studio' : isXr ? 'VizTR XR World' : item.label}
                            </Link>
                          </div>

                          {isStudio
                            ? STUDIO_SERVICES.map((svc) => (
                                <Link
                                  key={svc.id}
                                  href={svc.href}
                                  className="flex items-start justify-between gap-3 px-3 py-2.5 rounded-lg hover:bg-[var(--vz-bg-elevated)] transition-colors group"
                                >
                                  <div>
                                    <div className="text-sm font-semibold text-[var(--vz-text-primary)] group-hover:text-[var(--vz-accent)] transition-colors">
                                      {svc.title}
                                    </div>
                                    <div className="text-xs text-[var(--vz-text-secondary)] line-clamp-1 mt-0.5">
                                      {svc.disciplines
                                        ? svc.disciplines.map((d) => d.label).join(' · ')
                                        : svc.deliveryFormat}
                                    </div>
                                  </div>
                                  <ArrowUpRight className="w-3.5 h-3.5 text-[var(--vz-text-secondary)] group-hover:text-[var(--vz-accent)] mt-1 shrink-0" />
                                </Link>
                              ))
                            : isXr
                            ? XR_WORLD_SERVICES.map((svc) => (
                                <Link
                                  key={svc.id}
                                  href={svc.href}
                                  className="flex items-start justify-between gap-3 px-3 py-2.5 rounded-lg hover:bg-[var(--vz-bg-elevated)] transition-colors group"
                                >
                                  <div>
                                    <div className="text-sm font-semibold text-[var(--vz-text-primary)] group-hover:text-[var(--vz-accent)] transition-colors">
                                      {svc.title}
                                    </div>
                                    <div className="text-xs text-[var(--vz-text-secondary)] line-clamp-1 mt-0.5">
                                      {svc.subtitle}
                                    </div>
                                  </div>
                                  <ArrowUpRight className="w-3.5 h-3.5 text-[var(--vz-text-secondary)] group-hover:text-[var(--vz-accent)] mt-1 shrink-0" />
                                </Link>
                              ))
                            : (item.children || []).map((child) => (
                                <Link
                                  key={child.id}
                                  href={sanitizeSafeUrl(child.url, '/')}
                                  className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg hover:bg-[var(--vz-bg-elevated)] transition-colors group"
                                >
                                  <span className="text-sm font-medium text-[var(--vz-text-primary)] group-hover:text-[var(--vz-accent)]">
                                    {child.label}
                                  </span>
                                  <ArrowUpRight className="w-3.5 h-3.5 text-[var(--vz-text-secondary)] group-hover:text-[var(--vz-accent)] shrink-0" />
                                </Link>
                              ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })
          )}
        </nav>

        {/* Zone 3: Auto-Detect Theme Toggle + Primary CTA + Mobile Trigger */}
        <div className="inline-flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
            aria-label={
              theme === 'system'
                ? `Toggle theme (currently auto-detected ${resolvedTheme})`
                : `Toggle theme (currently ${resolvedTheme})`
            }
            title={
              theme === 'system'
                ? `Auto-detected ${resolvedTheme === 'dark' ? 'Dark' : 'Light'} Mode — click to switch`
                : `Switch to ${resolvedTheme === 'dark' ? 'Light' : 'Dark'} Mode`
            }
            className="w-9 h-9 rounded-full border border-[var(--vz-border)] bg-[var(--vz-bg-surface)]/75 hover:bg-[var(--vz-bg-elevated)] hover:border-[var(--vz-accent)]/60 backdrop-blur-sm flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            {resolvedTheme === 'dark' ? (
              <Moon className="w-4 h-4 text-cyan-400" />
            ) : (
              <Sun className="w-4 h-4 text-amber-400" />
            )}
          </button>

          <Link
            href="/request-quote"
            prefetch={false}
            className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[var(--vz-accent)] hover:bg-[var(--vz-accent-hover)] text-[var(--vz-accent-fg)] text-sm font-semibold shadow-sm transition-colors whitespace-nowrap shrink-0"
          >
            Request Quote
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="lg:hidden w-10 h-10 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] text-[var(--vz-text-primary)] inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="lg:hidden border-t border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] max-h-[calc(100vh-72px)] overflow-y-auto"
          >
            <div className="vz-container py-6 space-y-6">
              <div>
                <div className="text-xs font-semibold text-[var(--vz-text-secondary)] mb-2">
                  VizTR Studio
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  <Link
                    href="/studio"
                    className="px-3 py-2.5 rounded-lg text-sm font-semibold text-[var(--vz-text-primary)] hover:bg-[var(--vz-bg-surface)]"
                  >
                    VizTR Studio
                  </Link>
                  {STUDIO_SERVICES.map((svc) => (
                    <Link
                      key={svc.id}
                      href={svc.href}
                      className="px-3 py-2.5 rounded-lg text-sm text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] hover:bg-[var(--vz-bg-surface)]"
                    >
                      {svc.title}
                    </Link>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-[var(--vz-text-secondary)] mb-2">
                  VizTR XR World
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  <Link
                    href="/xr-world"
                    className="px-3 py-2.5 rounded-lg text-sm font-semibold text-[var(--vz-text-primary)] hover:bg-[var(--vz-bg-surface)]"
                  >
                    VizTR XR World
                  </Link>
                  {XR_WORLD_SERVICES.map((svc) => (
                    <Link
                      key={svc.id}
                      href={svc.href}
                      className="px-3 py-2.5 rounded-lg text-sm text-[var(--vz-text-secondary)] hover:text-[var(--vz-text-primary)] hover:bg-[var(--vz-bg-surface)]"
                    >
                      {svc.title}
                    </Link>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-[var(--vz-border)]">
                {visibleNavItems
                  .filter((n) => n.id !== 'nav-studio' && n.id !== 'nav-xr')
                  .map((item) => (
                    <Link
                      key={item.id}
                      href={sanitizeSafeUrl(item.url, '/')}
                      className="px-3 py-2.5 rounded-lg text-sm font-medium text-[var(--vz-text-primary)] hover:bg-[var(--vz-bg-surface)]"
                    >
                      {item.label}
                    </Link>
                  ))}
                <Link
                  href="/pricing"
                  className="px-3 py-2.5 rounded-lg text-sm font-medium text-[var(--vz-text-primary)] hover:bg-[var(--vz-bg-surface)]"
                >
                  Pricing
                </Link>
                <Link
                  href="/book-consultation"
                  className="px-3 py-2.5 rounded-lg text-sm font-medium text-[var(--vz-text-primary)] hover:bg-[var(--vz-bg-surface)]"
                >
                  Book Consultation
                </Link>
                <Link
                  href="/blog"
                  className="px-3 py-2.5 rounded-lg text-sm font-medium text-[var(--vz-text-primary)] hover:bg-[var(--vz-bg-surface)]"
                >
                  Journal
                </Link>
                <Link
                  href="/track-project"
                  className="px-3 py-2.5 rounded-lg text-sm font-medium text-[var(--vz-text-primary)] hover:bg-[var(--vz-bg-surface)]"
                >
                  Track Project
                </Link>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <Link
                  href="/request-quote"
                  className="flex-1 text-center px-5 py-3 rounded-lg bg-[var(--vz-accent)] text-[var(--vz-accent-fg)] text-sm font-semibold"
                >
                  Request Quote
                </Link>
                <Link
                  href="/client-access"
                  className="flex-1 text-center px-5 py-3 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] text-[var(--vz-text-primary)] text-sm font-semibold"
                >
                  Client Portal
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
