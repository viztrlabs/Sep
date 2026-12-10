'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, notFound } from 'next/navigation';
import { SERVICE_META } from '@/lib/service-meta';
import {
  Plus,
  Grid3X3,
  List as ListIcon,
  Search,
  Edit3,
  Eye,
  Trash2,
  Share2,
  Calendar,
  Layers,
  Cloud,
  Lock,
  Clock,
  Tag,
  Crown,
  Star,
  MapPin,
  DoorOpen,
  Info,
  Settings,
  Upload,
  Zap,
} from 'lucide-react';

type ServiceSlug = keyof typeof SERVICE_META;

export default function EditorDashboardLauncherPage() {
  const params = useParams<{ projectId: string }>();
  const projectId = params?.projectId;

  const [loading, setLoading] = useState(true);
  const [initializingServices, setInitializingServices] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [project, setProject] = useState<{ id: string; name: string; status?: string } | null>(null);
  const [services, setServices] = useState<ServiceSlug[]>([]);
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [search, setSearch] = useState('');

  const handleInitDefaultServices = async () => {
    if (!projectId) return;
    setInitializingServices(true);
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/services/init`, {
        method: 'POST',
      });
      if (res.ok) {
        setServices(Object.keys(SERVICE_META) as ServiceSlug[]);
        setProject((prev) => ({
          id: prev?.id ?? projectId,
          name: prev?.name ?? `Template Workspace (${projectId})`,
          status: 'active',
        }));
        setError(null);
      }
    } finally {
      setInitializingServices(false);
    }
  };

  useEffect(() => {
    if (!projectId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    async function load() {
      try {
        const [projectRes, servicesRes] = await Promise.all([
          fetch(`/api/projects?id=${encodeURIComponent(projectId)}`),
          fetch(`/api/project-services?projectId=${encodeURIComponent(projectId)}&includeService=true`),
        ]);

        if (cancelled) return;

        if (!projectRes.ok) {
          // Graceful fallback to an empty template project instead of an unhandled error
          setProject({
            id: projectId,
            name: `Template Workspace (${projectId})`,
            status: 'template',
          });
          setServices(Object.keys(SERVICE_META) as ServiceSlug[]);
          return;
        }

        const projectData = await projectRes.json().catch(() => ({}));
        const servicesData = servicesRes.ok ? await servicesRes.json().catch(() => ({})) : {};
        const proj = projectData.project || projectData;

        setProject({
          id: proj.id ?? projectId,
          name: proj.name ?? `Template Workspace (${projectId})`,
          status: proj.status || 'active',
        });

        const available = (servicesData.projectServices ?? [])
          .filter((ps: any) => ps.service && (ps.service.enabled !== false && ps.service.visible !== false))
          .map((ps: any) => ps.service.slug)
          .filter((slug: string): slug is ServiceSlug => slug in SERVICE_META);

        setServices(available.length ? available : (Object.keys(SERVICE_META) as ServiceSlug[]));
      } catch {
        if (!cancelled) {
          setProject({
            id: projectId,
            name: `Template Workspace (${projectId})`,
            status: 'template',
          });
          setServices(Object.keys(SERVICE_META) as ServiceSlug[]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const filtered = services.filter((slug) => {
    if (!search) return true;
    const meta = SERVICE_META[slug];
    return (
      meta.title.toLowerCase().includes(search.toLowerCase()) ||
      meta.description.toLowerCase().includes(search.toLowerCase()) ||
      slug.toLowerCase().includes(search.toLowerCase())
    );
  });

  if (!projectId) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-[#131314] text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-base font-mono font-bold text-[#dbfcff]">Project Editor Dashboard</h1>
            <p className="text-[10px] font-mono text-[#71717A]">
              {project ? `${project.name} • ${project.id.slice(-8)}` : 'Loading project…'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setView('grid')}
              className={`p-1.5 rounded ${view === 'grid' ? 'bg-[#dbfcff] text-black' : 'text-[#71717A] hover:text-white'}`}
              title="Grid view"
            >
              <Grid3X3 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setView('list')}
              className={`p-1.5 rounded ${view === 'list' ? 'bg-[#dbfcff] text-black' : 'text-[#71717A] hover:text-white'}`}
              title="List view"
            >
              <ListIcon className="w-4 h-4" />
            </button>
            <div className="relative ml-2">
              <Search className="w-3.5 h-3.5 absolute left-2 top-1/2 -translate-y-1/2 text-[#71717A]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search services…"
                className="pl-7 pr-2 py-1.5 rounded bg-[#201f20] border border-[#353436] text-xs font-mono text-white w-48"
              />
            </div>
          </div>
        </div>

        {error && (
          <div className="px-3 py-2 bg-rose-950/40 border border-rose-900 text-rose-300 text-xs font-mono rounded">
            {error}
          </div>
        )}

        {loading ? (
          <div className="text-center text-xs font-mono text-[#71717A] py-12">Loading editor services…</div>
        ) : filtered.length === 0 ? (
          <div className="text-center text-xs font-mono text-[#71717A] py-12 border border-dashed border-[#353436] rounded-lg space-y-4">
            <div>No editor services available for this project yet.</div>
            <button
              type="button"
              disabled={initializingServices}
              onClick={handleInitDefaultServices}
              className="inline-flex items-center gap-2 px-4 py-2 rounded bg-[#dbfcff] text-[#131314] font-bold hover:bg-white transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>
                {initializingServices
                  ? 'Initializing Services...'
                  : 'Initialize Default Studio & XR Services'}
              </span>
            </button>
          </div>
        ) : view === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {filtered.map((slug) => {
              const meta = SERVICE_META[slug];
              return (
                <Link
                  key={slug}
                  href={`/admin/projects/${projectId}/editor-dashboard/${slug}`}
                  className="rounded-lg border border-[#353436] bg-[#201f20] p-4 hover:border-[#dbfcff] transition-colors"
                >
                  <div className="text-xl mb-2">{meta.icon}</div>
                  <div className="text-xs font-mono font-bold text-white">{meta.title}</div>
                  <div className="text-[10px] font-mono text-[#A1A1AA] mt-1">{meta.description}</div>
                  <div className="mt-3 flex items-center gap-1 text-[10px] font-mono text-[#dbfcff]">
                    <Edit3 className="w-3 h-3" />
                    Open editor
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <table className="w-full text-xs font-mono">
            <thead>
              <tr className="text-[#71717A] border-b border-[#353436]">
                <th className="text-left p-2">Service</th>
                <th className="text-left p-2">Category</th>
                <th className="text-left p-2">Description</th>
                <th className="text-right p-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((slug) => {
                const meta = SERVICE_META[slug];
                return (
                  <tr key={slug} className="border-b border-[#201f20] hover:bg-[#201f20]">
                    <td className="p-2 flex items-center gap-2">
                      <span className="text-base">{meta.icon}</span>
                      <span className="text-white">{meta.title}</span>
                    </td>
                    <td className="p-2 text-[#A1A1AA]">
                      <span className="px-1.5 py-0.5 rounded bg-[#dbfcff]/15 text-[#dbfcff]">{meta.category}</span>
                    </td>
                    <td className="p-2 text-[#A1A1AA]">{meta.description}</td>
                    <td className="p-2 text-right">
                      <Link
                        href={`/admin/projects/${projectId}/editor-dashboard/${slug}`}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#201f20] border border-[#353436] text-[#A1A1AA] hover:text-white hover:border-[#dbfcff]"
                      >
                        <Edit3 className="w-3 h-3" />
                        Open
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}