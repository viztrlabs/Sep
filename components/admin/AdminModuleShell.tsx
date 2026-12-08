'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import SuperAdminCMSManager, { type CMSTab } from '@/components/admin/SuperAdminCMSManager';
import LiveSiteEditor from '@/components/admin/live-editor/LiveSiteEditor';
import {
  ArrowLeft,
  FileText,
  BookOpen,
  Layers,
  Package,
  MessageSquareQuote,
  Image as ImageIcon,
  Mail,
  Palette,
  Compass,
  Sparkles,
  ExternalLink,
  Globe,
  Table2,
} from 'lucide-react';

const ADMIN_CMS_ROUTES = [
  { href: '/admin/pages', label: 'Pages & SEO', icon: FileText },
  { href: '/admin/pages-seo', label: 'Pages Metadata & Bulk Status', icon: Table2 },
  { href: '/admin/seo', label: 'SEO Matrix', icon: Globe },
  { href: '/admin/leads', label: 'Leads & Intake', icon: Mail },
  { href: '/admin/blog', label: 'Blog Dispatch', icon: BookOpen },
  { href: '/admin/services', label: 'Services', icon: Layers },
  { href: '/admin/packages', label: 'Packages', icon: Package },
  { href: '/admin/testimonials', label: 'Testimonials', icon: MessageSquareQuote },
  { href: '/admin/media', label: 'Media Library', icon: ImageIcon },
  { href: '/admin/forms', label: 'Forms & Leads', icon: Mail },
  { href: '/admin/customizer', label: 'Visual Customizer', icon: Palette },
  { href: '/admin/navigation', label: 'Navigation', icon: Compass },
];

interface AdminModuleShellProps {
  title: string;
  description: string;
  cmsTab: CMSTab;
  showLiveEditorToggle?: boolean;
}

export default function AdminModuleShell({
  title,
  description,
  cmsTab,
  showLiveEditorToggle = false,
}: AdminModuleShellProps) {
  const pathname = usePathname() || '';
  const [customizerView, setCustomizerView] = useState<'theme' | 'live-editor'>('theme');

  return (
    <div className="min-h-screen bg-[#090d16] text-[#F3F0E9] pt-20 pb-16">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Top Module Header */}
        <div className="rounded-2xl border border-white/10 bg-[#0d1424]/90 backdrop-blur-md p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-cyan-400">
              <Link
                href="/admin/dashboard"
                className="inline-flex items-center gap-1.5 text-[#929BA4] hover:text-cyan-300 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Admin Dashboard</span>
              </Link>
              <span className="text-white/25">/</span>
              <span>{title}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">{title}</h1>
            <p className="text-sm text-[#929BA4] max-w-2xl">{description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {showLiveEditorToggle && (
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#090d16] border border-white/10">
                <button
                  type="button"
                  onClick={() => setCustomizerView('theme')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    customizerView === 'theme'
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/50'
                      : 'text-[#929BA4] hover:text-white border border-transparent'
                  }`}
                >
                  Theme &amp; Sections
                </button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={customizerView === 'live-editor'}
                  onClick={() =>
                    setCustomizerView((prev) => (prev === 'live-editor' ? 'theme' : 'live-editor'))
                  }
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    customizerView === 'live-editor'
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/50'
                      : 'text-[#929BA4] hover:text-white border border-transparent'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Live Visual Editor</span>
                  <span
                    className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                      customizerView === 'live-editor' ? 'bg-cyan-400' : 'bg-zinc-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-3 w-3 transform rounded-full bg-[#090d16] transition-transform ${
                        customizerView === 'live-editor' ? 'translate-x-3.5' : 'translate-x-0.5'
                      }`}
                    />
                  </span>
                </button>
              </div>
            )}

            <Link
              href="/"
              target="_blank"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-white/15 bg-[#101829] hover:border-cyan-400/60 text-xs font-semibold text-[#F3F0E9] transition-colors"
            >
              <span>View Live Site</span>
              <ExternalLink className="w-3.5 h-3.5 text-cyan-400" />
            </Link>
          </div>
        </div>

        {/* Dedicated CMS Sub-Route Bar */}
        <nav
          aria-label="CMS admin modules"
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {ADMIN_CMS_ROUTES.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'border-cyan-400/60 bg-cyan-950/50 text-cyan-300'
                    : 'border-white/10 bg-[#0d1424]/70 text-[#929BA4] hover:text-white hover:border-white/25'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Active CMS Module */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={showLiveEditorToggle ? customizerView : cmsTab}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeInOut' }}
          >
            {showLiveEditorToggle && customizerView === 'live-editor' ? (
              <LiveSiteEditor />
            ) : (
              <SuperAdminCMSManager initialTab={cmsTab} />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
