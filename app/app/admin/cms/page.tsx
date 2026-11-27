'use client';

import React from 'react';
import RoleLayout from '@/app/app/RoleLayout';
import MasterCMSEngine from '@/components/admin/MasterCMSEngine';

export default function AdminCMSWorkspacePage() {
  return (
    <RoleLayout role="admin">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-black/10 dark:border-white/10">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#0B7A8C] dark:text-[#63D7E8] font-semibold">
              Website & Content Engine
            </p>
            <h1 className="text-2xl font-display font-semibold tracking-tight mt-1">
              Visual Site Builder & CMS Studio
            </h1>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
              Edit pages, services, packages, testimonials, animations, typography, navigation, media, SEO, and forms in real time.
            </p>
          </div>
        </div>

        <MasterCMSEngine />
      </div>
    </RoleLayout>
  );
}
