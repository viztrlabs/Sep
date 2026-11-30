'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { createClient, isSupabaseBrowserAuthReady } from '@/lib/supabase/client';
import { notFound } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import Pano2VrPackageEditor from '@/components/builder/Pano2VrPackageEditor';

export default function Pano2VrUploadPage() {
  const router = useRouter();
  const params = useParams();
  const [authorized, setAuthorized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const experienceId = params.experienceId as string;

  useEffect(() => {
    if (!isSupabaseBrowserAuthReady()) {
      router.push(`/login?callbackUrl=${encodeURIComponent(window.location.href)}`);
      return;
    }
    void createClient().auth.getUser().then(({ data }) => {
      if (!data.user) {
        router.push(`/login?callbackUrl=${encodeURIComponent(window.location.href)}`);
        return;
      }
      setAuthorized(true);
      setLoading(false);
    });
  }, [router]);

  if (loading || !authorized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#131314] text-white">
        <div className="flex flex-col items-center gap-4 p-4">
          <Loader2 className="w-8 h-8 text-[#dbfcff] animate-spin" />
          <p className="text-zinc-400 text-sm font-mono">Loading editor…</p>
        </div>
      </div>
    );
  }

  return <Pano2VrPackageEditor experienceId={params.experienceId as string} />;
}