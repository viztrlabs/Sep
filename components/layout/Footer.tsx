'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Mail,
  Phone,
  MapPin,
  Send,
  CheckCircle2,
  Instagram,
  Linkedin,
  Twitter,
  Youtube,
  Facebook,
  Globe,
  Sun,
  Moon,
} from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { useTheme } from '@/lib/theme-provider';
import { useCMSStore, sanitizeSafeUrl } from '@/lib/cms-store';
import { STUDIO_SERVICES, XR_WORLD_SERVICES } from '@/data/viztr-catalog';
import { ViztrLogoMark } from '@/components/ui/Logo';

const socialLinkClass =
  'w-9 h-9 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] text-[var(--vz-text-secondary)] hover:border-[var(--vz-accent)] hover:text-[var(--vz-accent)] transition-colors inline-flex items-center justify-center';

function renderSocialIcon(platform: string) {
  const key = platform.toLowerCase();
  if (key.includes('instagram')) return <Instagram className="w-4 h-4" />;
  if (key.includes('twitter') || key === 'x') return <Twitter className="w-4 h-4" />;
  if (key.includes('linkedin')) return <Linkedin className="w-4 h-4" />;
  if (key.includes('youtube')) return <Youtube className="w-4 h-4" />;
  if (key.includes('facebook')) return <Facebook className="w-4 h-4" />;
  return <Globe className="w-4 h-4" />;
}

export default function Footer() {
  const { showToast } = useAppStore();
  const { resolvedTheme, setTheme } = useTheme();
  const cmsSocialLinks = useCMSStore((s) => s.socialLinks);
  const [mounted, setMounted] = useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const visibleSocialLinks = mounted
    ? [...cmsSocialLinks]
        .filter((link) => link.isVisible && sanitizeSafeUrl(link.url, ''))
        .sort((a, b) => a.order - b.order)
    : [];

  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim();
    if (!cleaned || !cleaned.includes('@')) {
      showToast('Please enter a valid email address.', 'error');
      return;
    }

    setLoading(true);
    try {
      if (typeof window !== 'undefined') {
        const key = 'viztr:newsletter-subscribers:v1';
        const existing: string[] = JSON.parse(window.localStorage.getItem(key) || '[]');
        if (!existing.includes(cleaned.toLowerCase())) {
          window.localStorage.setItem(key, JSON.stringify([...existing, cleaned.toLowerCase()]));
        }
      }
      setSubscribed(true);
      setEmail('');
      showToast('Subscribed to VizTR Studio & XR World updates.', 'success');
    } catch {
      setSubscribed(true);
      setEmail('');
      showToast('Subscribed to VizTR Studio & XR World updates.', 'success');
    } finally {
      setLoading(false);
    }
  };

  return (
    <footer
      id="main-footer"
      className="bg-[var(--vz-bg-surface)] text-[var(--vz-text-secondary)] border-t border-[var(--vz-border)] pt-16 pb-10 transition-colors"
    >
      <div className="vz-container">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-[var(--vz-border)]">
          {/* Brand & Newsletter */}
          <div className="lg:col-span-4 space-y-5">
            <Link href="/" prefetch={false} className="inline-flex items-center gap-2.5" aria-label="VizTR Home">
              <ViztrLogoMark className="w-8 h-8" variant="cyan" />
              <div>
                <div className="font-display text-lg font-bold tracking-tight text-[var(--vz-text-primary)] leading-none">
                  VizTR
                </div>
                <div className="text-xs text-[var(--vz-text-secondary)] mt-1">
                  Visual · Tech · Reality
                </div>
              </div>
            </Link>

            <p className="text-sm text-[var(--vz-text-secondary)] leading-relaxed max-w-sm">
              Architectural visualization studio and spatial XR platform uniting Still Renders and Walkthrough &amp; Animation with browser-native WebXR, WebAR, Virtual Reality, Virtual Tour, and VizSplat.
            </p>

            <div className="pt-1 max-w-sm">
              <div className="text-xs font-semibold text-[var(--vz-text-primary)] mb-2">
                Studio &amp; Spatial Dispatch
              </div>
              {subscribed ? (
                <div className="flex items-center gap-2 text-sm text-[var(--vz-accent)] py-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>You are subscribed to VizTR project releases.</span>
                </div>
              ) : (
                <form onSubmit={handleSubscribe} className="flex items-center gap-2">
                  <input
                    type="email"
                    id="newsletter-email"
                    placeholder="Work email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={loading}
                    className="flex-1 min-w-0 px-3.5 py-2.5 rounded-lg bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-sm text-[var(--vz-text-primary)] placeholder:text-[var(--vz-text-tertiary)] focus:outline-none focus:border-[var(--vz-accent)]"
                  />
                  <button
                    type="submit"
                    disabled={loading || !email.includes('@')}
                    aria-label="Subscribe"
                    className="px-4 py-2.5 rounded-lg bg-[var(--vz-accent)] hover:bg-[var(--vz-accent-hover)] text-[var(--vz-accent-fg)] text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Join</span>
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* VizTR Studio (2 Services) */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="font-display text-sm font-bold text-[var(--vz-text-primary)]">
              VizTR Studio
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/studio" prefetch={false} className="hover:text-[var(--vz-accent)] transition-colors">
                  Studio Overview
                </Link>
              </li>
              {STUDIO_SERVICES.map((svc) => (
                <li key={svc.id}>
                  <Link href={svc.href} prefetch={false} className="hover:text-[var(--vz-accent)] transition-colors">
                    {svc.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* VizTR XR World (5 Services including VizSplat) */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="font-display text-sm font-bold text-[var(--vz-text-primary)]">
              VizTR XR World
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/xr-world" prefetch={false} className="hover:text-[var(--vz-accent)] transition-colors">
                  XR World Overview
                </Link>
              </li>
              {XR_WORLD_SERVICES.map((svc) => (
                <li key={svc.id}>
                  <Link href={svc.href} prefetch={false} className="hover:text-[var(--vz-accent)] transition-colors">
                    {svc.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company & Contact */}
          <div className="lg:col-span-3 space-y-4">
            <h3 className="font-display text-sm font-bold text-[var(--vz-text-primary)]">
              Practice &amp; Contact
            </h3>
            <ul className="grid grid-cols-2 gap-y-2 gap-x-4 text-sm">
              <li>
                <Link href="/portfolio" prefetch={false} className="hover:text-[var(--vz-accent)] transition-colors">
                  Portfolio
                </Link>
              </li>
              <li>
                <Link href="/process" prefetch={false} className="hover:text-[var(--vz-accent)] transition-colors">
                  Process
                </Link>
              </li>
              <li>
                <Link href="/technology" prefetch={false} className="hover:text-[var(--vz-accent)] transition-colors">
                  Technology
                </Link>
              </li>
              <li>
                <Link href="/track-project" prefetch={false} className="hover:text-[var(--vz-accent)] transition-colors">
                  Track Project
                </Link>
              </li>
              <li>
                <Link href="/faq" prefetch={false} className="hover:text-[var(--vz-accent)] transition-colors">
                  FAQ
                </Link>
              </li>
              <li>
                <Link href="/about" prefetch={false} className="hover:text-[var(--vz-accent)] transition-colors">
                  About
                </Link>
              </li>
              <li>
                <Link href="/pricing" prefetch={false} className="hover:text-[var(--vz-accent)] transition-colors">
                  Pricing
                </Link>
              </li>
              <li>
                <Link href="/book-consultation" prefetch={false} className="hover:text-[var(--vz-accent)] transition-colors">
                  Book Consultation
                </Link>
              </li>
              <li>
                <Link href="/request-quote" prefetch={false} className="hover:text-[var(--vz-accent)] transition-colors">
                  Request Quote
                </Link>
              </li>
              <li>
                <Link href="/contact" prefetch={false} className="hover:text-[var(--vz-accent)] transition-colors">
                  Contact
                </Link>
              </li>
            </ul>

            <div className="space-y-2 pt-2 border-t border-[var(--vz-border)] text-xs text-[var(--vz-text-secondary)]">
              <a
                href="mailto:viztr.studio@gmail.com"
                className="flex items-center gap-2 hover:text-[var(--vz-text-primary)] transition-colors"
              >
                <Mail className="w-3.5 h-3.5 text-[var(--vz-accent)] shrink-0" />
                <span>viztr.studio@gmail.com</span>
              </a>
              <a
                href="tel:+919336561591"
                className="flex items-center gap-2 hover:text-[var(--vz-text-primary)] transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-[var(--vz-accent)] shrink-0" />
                <span>+91 9336561591</span>
              </a>
              <div className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-[var(--vz-accent)] shrink-0" />
                <span>Delhi · Global Architectural Delivery</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {visibleSocialLinks.map((link) => (
                <a
                  key={link.id}
                  href={sanitizeSafeUrl(link.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={link.platform}
                  title={`${link.platform} (${link.handle})`}
                  className={socialLinkClass}
                >
                  {renderSocialIcon(link.platform)}
                </a>
              ))}
            </div>
          </div>
        </div>

        {/* Quiet Bottom Bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--vz-text-secondary)]">
          <div className="flex flex-wrap items-center gap-4">
            <span>© 2026 VizTR. All rights reserved.</span>
            <button
              type="button"
              onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] hover:border-[var(--vz-accent)] transition-colors cursor-pointer"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-3.5 h-3.5 text-[var(--vz-accent)]" /> : <Moon className="w-3.5 h-3.5 text-[var(--vz-accent)]" />}
              <span>{resolvedTheme === 'dark' ? 'Obsidian Dark' : 'Warm Ivory Light'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <Link href="/privacy-policy" prefetch={false} className="hover:text-[var(--vz-text-primary)] transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms-conditions" prefetch={false} className="hover:text-[var(--vz-text-primary)] transition-colors">
              Terms
            </Link>
            <Link href="/client-access" prefetch={false} className="text-[var(--vz-accent)] font-semibold hover:underline">
              Client Portal
            </Link>
            <Link href="/login" prefetch={false} className="hover:text-[var(--vz-text-primary)] transition-colors">
              Team Sign In
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
