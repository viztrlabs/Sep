'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronDown, Menu, X, Sun, Moon, User } from 'lucide-react';
import { useTheme } from '@/lib/theme-provider';
import { ViztrLogoMark } from '@/components/ui/Logo';

interface DropdownLinkItem {
  type: 'link';
  label: string;
  href: string;
}

interface DropdownDividerItem {
  type: 'divider';
  id: string;
}

type DropdownEntry = DropdownLinkItem | DropdownDividerItem;

interface HeaderMenuConfig {
  id: 'studio' | 'xr-world' | 'company';
  label: string;
  matchPrefixes: string[];
  items: DropdownEntry[];
}

const HEADER_MENUS: HeaderMenuConfig[] = [
  {
    id: 'studio',
    label: 'Studio',
    matchPrefixes: ['/studio', '/portfolio'],
    items: [
      { type: 'link', label: 'Exterior & Interior Stills', href: '/studio/still-renders' },
      { type: 'link', label: 'Architectural Walkthroughs', href: '/studio/walkthrough-animation' },
      { type: 'divider', id: 'studio-div' },
      { type: 'link', label: 'Studio Portfolio', href: '/portfolio' },
    ],
  },
  {
    id: 'xr-world',
    label: 'XR World',
    matchPrefixes: ['/xr-world', '/vizsplat', '/virtual-tour', '/experience'],
    items: [
      { type: 'link', label: 'WebXR', href: '/xr-world/webxr' },
      { type: 'link', label: 'Tabletop AR', href: '/xr-world/webar' },
      { type: 'link', label: 'Virtual Reality', href: '/xr-world/virtual-reality' },
      { type: 'link', label: '16K Virtual Tour', href: '/xr-world/virtual-tour' },
      { type: 'link', label: 'VizSplat', href: '/xr-world/vizsplat' },
      { type: 'divider', id: 'xr-div' },
      { type: 'link', label: 'Interactive Spatial Hub', href: '/xr-world' },
    ],
  },
  {
    id: 'company',
    label: 'Company',
    matchPrefixes: ['/about', '/process', '/technology', '/blog', '/book-consultation', '/contact'],
    items: [
      { type: 'link', label: 'About', href: '/about' },
      { type: 'link', label: 'Process', href: '/process' },
      { type: 'link', label: 'Technology', href: '/technology' },
      { type: 'link', label: 'Spatial Journal', href: '/blog' },
      { type: 'divider', id: 'company-div' },
      { type: 'link', label: 'Book Consultation', href: '/book-consultation' },
      { type: 'link', label: 'Contact', href: '/contact' },
    ],
  },
];

export default function Header() {
  const pathname = usePathname() || '/';
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [isVisible, setIsVisible] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<HeaderMenuConfig['id'] | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const headerWrapRef = useRef<HTMLDivElement | null>(null);
  const hoverOpenedIdRef = useRef<HeaderMenuConfig['id'] | null>(null);
  const lastScrollYRef = useRef(0);

  useEffect(() => {
    lastScrollYRef.current = Math.max(0, window.scrollY);
    setIsScrolled(lastScrollYRef.current > 24);
    setIsVisible(false);

    const handleScroll = () => {
      const currentScrollY = Math.max(0, window.scrollY);
      setIsScrolled(currentScrollY > 24);

      if (currentScrollY > lastScrollYRef.current && currentScrollY > 60) {
        // Scrolling DOWN -> hide header immediately
        setIsVisible(false);
      } else if (currentScrollY < lastScrollYRef.current) {
        // Scrolling UP (toward the top, all the way to 0) -> reveal and keep header visible
        setIsVisible(true);
      }

      lastScrollYRef.current = currentScrollY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [pathname]);

  useEffect(() => {
    if (!isVisible) {
      setOpenDropdown(null);
      setMobileOpen(false);
      hoverOpenedIdRef.current = null;
    }
  }, [isVisible]);

  useEffect(() => {
    setOpenDropdown(null);
    setMobileOpen(false);
    setIsVisible(false);
  }, [pathname]);

  // Close dropdowns / mobile floating sheet on Escape or outside click
  useEffect(() => {
    if (!openDropdown && !mobileOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenDropdown(null);
        setMobileOpen(false);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (headerWrapRef.current && !headerWrapRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
        setMobileOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [openDropdown, mobileOpen]);

  const navItemClass = (active: boolean) =>
    `inline-flex items-center gap-1 h-8 px-3 py-1.5 rounded-full text-xs font-medium tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#63D7E8] ${
      active
        ? 'bg-white/15 text-[#63D7E8]'
        : 'text-neutral-300 hover:text-white hover:bg-white/10'
    }`;

  const isMenuActive = (menu: HeaderMenuConfig) =>
    menu.matchPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

  const effectiveVisible = isVisible || mobileOpen;

  return (
    <div id="main-header" ref={headerWrapRef}>
      <header
        aria-hidden={!effectiveVisible}
        className={`fixed top-4 left-0 right-0 z-50 flex justify-center px-4 transition-all duration-300 ease-in-out pointer-events-none ${
          effectiveVisible
            ? 'translate-y-0 opacity-100'
            : '-translate-y-24 opacity-0'
        }`}
      >
        <div
          className={`w-max max-w-[92vw] rounded-full backdrop-blur-xl px-3 py-1.5 transition-colors duration-200 ease-out ${
            effectiveVisible ? 'pointer-events-auto' : 'pointer-events-none'
          } ${
            isScrolled
              ? 'bg-neutral-950/90 border border-white/15 shadow-2xl shadow-black/60'
              : 'bg-black/75 border border-white/10 dark:border-white/15 shadow-2xl shadow-black/50'
          }`}
        >
        <div className="flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Compact VizTR Logo Mark */}
          <Link
            href="/"
            prefetch={false}
            className="inline-flex items-center gap-1.5 h-8 pl-1 pr-2 font-display text-[13px] font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#63D7E8] rounded-full"
            aria-label="VizTR Home"
          >
            <ViztrLogoMark className="w-[18px] h-[18px] shrink-0" variant="cyan" />
            <span>VizTR</span>
          </Link>

          {/* Center: 3 Core Dropdown Menus Only (Pure Typography, No Chevrons) */}
          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center gap-1"
            onMouseLeave={() => {
              hoverOpenedIdRef.current = null;
              setOpenDropdown(null);
            }}
          >
            {HEADER_MENUS.map((menu) => {
              const isOpen = openDropdown === menu.id;
              const isActive = isMenuActive(menu);

              return (
                <div
                  key={menu.id}
                  className="relative"
                  onMouseEnter={() => {
                    if (openDropdown !== menu.id) {
                      hoverOpenedIdRef.current = menu.id;
                      setOpenDropdown(menu.id);
                    }
                  }}
                >
                  <button
                    type="button"
                    onFocus={() => setOpenDropdown(menu.id)}
                    onClick={() => {
                      if (hoverOpenedIdRef.current === menu.id) {
                        hoverOpenedIdRef.current = null;
                        setOpenDropdown(menu.id);
                        return;
                      }
                      setOpenDropdown((prev) => (prev === menu.id ? null : menu.id));
                    }}
                    aria-expanded={isOpen}
                    aria-haspopup="menu"
                    className={navItemClass(isActive || isOpen)}
                  >
                    <span>{menu.label}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#63D7E8]' : ''
                      }`}
                    />
                  </button>

                  <AnimatePresence>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 4 }}
                        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                        className="absolute left-1/2 -translate-x-1/2 top-full pt-2.5 z-50"
                      >
                        <div
                          role="menu"
                          aria-label={`${menu.label} menu`}
                          className="bg-neutral-950/90 backdrop-blur-xl border border-white/10 rounded-2xl p-2 min-w-[220px] shadow-2xl text-white"
                        >
                          {menu.items.map((entry) => {
                            if (entry.type === 'divider') {
                              return (
                                <div
                                  key={entry.id}
                                  role="separator"
                                  className="my-1.5 h-px bg-white/10"
                                />
                              );
                            }

                            const entryBasePath = entry.href.split('?')[0];
                            const entryActive = pathname === entryBasePath;

                            return (
                              <Link
                                key={entry.href}
                                href={entry.href}
                                prefetch={false}
                                role="menuitem"
                                onClick={() => setOpenDropdown(null)}
                                className={`flex items-center px-3 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#63D7E8] ${
                                  entryActive
                                    ? 'bg-white/12 text-[#63D7E8]'
                                    : 'text-white/85 hover:text-[#63D7E8] hover:bg-white/10'
                                }`}
                              >
                                {entry.label}
                              </Link>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </nav>

          {/* Right: Theme Toggle + Circular Auth Button + Request Quote Pill + Mobile Trigger */}
          <div className="inline-flex items-center gap-1.5 shrink-0">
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
              className="h-8 w-8 rounded-full border border-white/10 bg-white/5 hover:bg-white/10 hover:border-[#63D7E8]/60 flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#63D7E8]"
            >
              {resolvedTheme === 'dark' ? (
                <Moon className="w-3.5 h-3.5 text-[#63D7E8]" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-amber-300" />
              )}
            </button>

            <div className="relative group shrink-0">
              <Link
                href="/client-access"
                prefetch={false}
                aria-label="Sign In or Sign Up"
                title="Sign In / Sign Up"
                className="h-8 w-8 rounded-full border border-white/10 bg-white/5 hover:bg-white/10 hover:border-[#63D7E8]/60 flex items-center justify-center text-white/85 hover:text-[#63D7E8] transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#63D7E8]"
              >
                <User className="w-3.5 h-3.5" />
              </Link>
              <span
                role="tooltip"
                className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-full mt-2 px-2.5 py-1 rounded-full bg-neutral-950/95 border border-white/10 text-[11px] font-medium text-white whitespace-nowrap shadow-lg opacity-0 translate-y-0.5 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 transition-all duration-150 z-50"
              >
                Sign In / Sign Up
              </span>
            </div>

            <Link
              href="/request-quote"
              prefetch={false}
              className="hidden sm:inline-flex items-center justify-center h-8 px-3.5 py-1.5 rounded-full bg-[#63D7E8] hover:bg-[#83E3F1] text-[#090d16] text-xs font-medium shadow-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Request Quote
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="lg:hidden h-8 w-8 rounded-full border border-white/10 bg-white/10 hover:bg-white/15 text-white inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#63D7E8]"
            >
              {mobileOpen ? <X className="w-3.5 h-3.5" /> : <Menu className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
        </div>
      </header>

      {/* Tablet & Mobile Centered Floating Sheet */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label="Mobile Navigation"
            className="lg:hidden fixed top-20 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,420px)] max-h-[calc(100vh-6.5rem)] overflow-y-auto rounded-2xl border border-white/10 bg-neutral-950/95 backdrop-blur-xl shadow-2xl p-4 text-white"
          >
            <div className="space-y-4">
              {HEADER_MENUS.map((menu, menuIdx) => (
                <div
                  key={menu.id}
                  className={menuIdx > 0 ? 'pt-3 border-t border-white/10' : ''}
                >
                  <div className="text-[11px] font-medium text-white/50 px-2 mb-1.5">
                    {menu.label}
                  </div>
                  <div className="flex flex-col gap-0.5">
                    {menu.items.map((entry) => {
                      if (entry.type === 'divider') {
                        return (
                          <div
                            key={`mobile-${entry.id}`}
                            role="separator"
                            className="my-1 h-px bg-white/10"
                          />
                        );
                      }
                      return (
                        <Link
                          key={`mobile-${entry.href}`}
                          href={entry.href}
                          prefetch={false}
                          onClick={() => setMobileOpen(false)}
                          className="flex items-center px-2.5 py-2 rounded-xl text-xs font-medium text-white/85 hover:text-[#63D7E8] hover:bg-white/10 transition-colors"
                        >
                          {entry.label}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="flex flex-col sm:flex-row gap-2 pt-3 border-t border-white/10">
                <Link
                  href="/request-quote"
                  prefetch={false}
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center px-4 py-2 rounded-full bg-[#63D7E8] hover:bg-[#83E3F1] text-[#090d16] text-xs font-semibold transition-colors"
                >
                  Request Quote
                </Link>
                <Link
                  href="/client-access"
                  prefetch={false}
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center px-4 py-2 rounded-full border border-white/15 bg-white/5 hover:bg-white/10 text-white text-xs font-medium transition-colors"
                >
                  Sign In / Sign Up
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
