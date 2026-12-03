'use client';

import React from 'react';
import GaussianSplatFleet from '@/components/admin/GaussianSplatFleet';

export default function AdminDashboardSplatsPage() {
  return (
    <div className="min-h-screen bg-[#131314] text-[#e5e2e3] p-6 md:p-8">
      <div className="max-w-7xl mx-auto">
        <GaussianSplatFleet />
      </div>
    </div>
  );
}
