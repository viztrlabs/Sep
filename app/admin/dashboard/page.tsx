import React, { Suspense } from 'react';
import AdminDashboardClient from '@/components/admin/AdminDashboardClient';

export default function AdminDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#131314] flex items-center justify-center text-xs font-mono text-[#A1A1AA]">
          Loading studio control center…
        </div>
      }
    >
      <AdminDashboardClient />
    </Suspense>
  );
}