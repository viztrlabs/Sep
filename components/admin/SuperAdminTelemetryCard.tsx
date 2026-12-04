'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Clock,
  Eye,
  QrCode,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import type { TelemetrySummaryResponse } from '@/lib/xr/telemetry-store';

export default function SuperAdminTelemetryCard() {
  const [data, setData] = useState<TelemetrySummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTelemetry = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/telemetry', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json?.success || !json?.data) {
        setError(json?.error || `HTTP ${res.status}`);
        return;
      }
      setData(json.data as TelemetrySummaryResponse);
    } catch {
      setError('Unable to reach /api/admin/telemetry');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTelemetry();
    const timer = window.setInterval(() => {
      void loadTelemetry();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [loadTelemetry]);

  return (
    <section
      data-testid="super-admin-telemetry-card"
      aria-label="Commission & Public Showcase Telemetry"
      className="p-5 rounded-2xl bg-[#201f20] border border-[#353436] space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-wider text-[#63D7E8] font-bold">
            Live Showcase &amp; Commission Telemetry
          </p>
          <h3 className="text-base font-bold font-display text-white mt-0.5">
            XR World Public Views, Session Dwell &amp; Mobile QR Scans
          </h3>
          <p className="text-xs text-[#A1A1AA] mt-0.5">
            Direct telemetry stream from /xr-world, /virtual-tour/[slug], and /xr-world/vizsplat/[slug].
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadTelemetry()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#131314] border border-[#353436] hover:border-[#63D7E8] text-xs font-mono text-zinc-200 cursor-pointer disabled:opacity-50 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Telemetry</span>
        </button>
      </div>

      {error ? (
        <div className="rounded-xl bg-[#131314] border border-amber-500/30 p-4 text-xs font-mono text-amber-300">
          {error}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="p-4 rounded-xl bg-[#131314] border border-[#353436] space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono text-[#A1A1AA] uppercase">
                <span>Showcase Views</span>
                <Eye className="w-4 h-4 text-[#63D7E8]" />
              </div>
              <div
                data-testid="telemetry-total-views"
                className="text-2xl font-bold font-display text-white tabular-nums"
              >
                {(data?.totalViews ?? 0).toLocaleString('en-US')}
              </div>
              <div className="text-[11px] font-mono text-[#71717A] tabular-nums">
                {(data?.uniqueSessions ?? 0).toLocaleString('en-US')} unique sessions
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#131314] border border-[#353436] space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono text-[#A1A1AA] uppercase">
                <span>Avg Session Duration</span>
                <Clock className="w-4 h-4 text-emerald-400" />
              </div>
              <div
                data-testid="telemetry-avg-duration"
                className="text-2xl font-bold font-display text-white tabular-nums"
              >
                {data ? `${data.avgSessionMinutes} min` : '0.0 min'}
              </div>
              <div className="text-[11px] font-mono text-[#71717A] tabular-nums">
                {data?.activeSessionsCount ?? 0} active heartbeats (&lt;90s)
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#131314] border border-[#353436] space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono text-[#A1A1AA] uppercase">
                <span>Mobile AR / VR QR Scans</span>
                <QrCode className="w-4 h-4 text-purple-400" />
              </div>
              <div
                data-testid="telemetry-qr-scans"
                className="text-2xl font-bold font-display text-white tabular-nums"
              >
                {(data?.qrScansTotal ?? 0).toLocaleString('en-US')}
              </div>
              <div className="text-[11px] font-mono text-[#71717A] tabular-nums">
                WebAR {data?.qrScansWebAr ?? 0} · VR {data?.qrScansVr ?? 0}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#131314] border border-[#353436] space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono text-[#A1A1AA] uppercase">
                <span>Edge CDN &amp; CORS Policy</span>
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-xs font-mono font-bold text-emerald-400 truncate">
                {data?.cdnPolicy.bucket || 'viztr-assets'} · ACAO: *
              </div>
              <div className="text-[11px] font-mono text-[#71717A] truncate">
                {data?.cdnPolicy.cacheControl || 'public, max-age=31536000, immutable'}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#353436] bg-[#131314] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[#353436] flex items-center justify-between text-xs font-mono">
              <span className="font-semibold text-white">Showcase Telemetry Breakdown</span>
              <span className="text-[#71717A] tabular-nums">
                {data?.byShowcase.length ?? 0} tracked commissions
              </span>
            </div>

            {!data || data.byShowcase.length === 0 ? (
              <div className="p-4 text-xs font-mono text-[#71717A]">
                No public showcase views logged yet. Visit /xr-world, /virtual-tour/[slug], or /xr-world/vizsplat/[slug] to record live impressions.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#353436] text-[10px] uppercase text-[#71717A]">
                      <th className="py-2 px-4">Commission Slug</th>
                      <th className="py-2 px-3">Engine</th>
                      <th className="py-2 px-3 text-right">Views</th>
                      <th className="py-2 px-3 text-right">Avg Dwell</th>
                      <th className="py-2 px-4 text-right">QR Scans</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#353436]/50">
                    {data.byShowcase.slice(0, 8).map((row) => (
                      <tr key={row.slug} className="hover:bg-white/[0.02]">
                        <td className="py-2.5 px-4 text-white truncate max-w-[220px]">
                          {row.slug}
                        </td>
                        <td className="py-2.5 px-3 text-[#63D7E8]">{row.serviceType}</td>
                        <td className="py-2.5 px-3 text-right text-white tabular-nums">
                          {row.views}
                        </td>
                        <td className="py-2.5 px-3 text-right text-zinc-300 tabular-nums">
                          {row.avgDurationSeconds > 0
                            ? `${(row.avgDurationSeconds / 60).toFixed(1)} min`
                            : '0.0 min'}
                        </td>
                        <td className="py-2.5 px-4 text-right text-purple-300 tabular-nums">
                          {row.totalQrScans}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
