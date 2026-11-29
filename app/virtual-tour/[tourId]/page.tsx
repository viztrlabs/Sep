'use client';

/**
 * /virtual-tour/[tourId] — Public viewer page.
 * Isolated: only mounts TourViewer, no editor, no global state.
 * Uses ?public=1 (enforces the live check + reserved slug gate server-side);
 * if the tour is not found/not live, shows "Tour Not Found" — never seeds.
 *
 * FABRICATION-FREE viewer: scenes, start room (featured ?? first), and links all
 * come from the authored tour via the canonical manifest (lib/tourManifest).
 * No fallback links are ever generated; info/metadata/media hotspots open typed
 * popups; link hotspots open their external URL.
 */
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { Eye, Compass, MessageSquare, Send, Layers } from 'lucide-react';
import type { AlignmentMarker, SpatialAlignment } from '@/lib/3d/bridge/types';
import { buildTourManifest, manifestSceneToTourScene } from '@/lib/tourManifest';
import type { ManifestHotspot } from '@/lib/tourManifest';
import { HotspotPopup } from '@/components/xr/HotspotPopup';

const TourViewer = dynamic(() => import('@/components/xr/TourViewer'), { ssr: false });
const SceneGalaxy = dynamic(() => import('@/components/xr/SceneGalaxy'), { ssr: false });

interface Room {
  id: string;
  name: string;
  panoramaUrl: string;
  thumbnailUrl: string;
  initialYaw?: number;
  initialPitch?: number;
  featured?: boolean;
  spatialAlignment?: SpatialAlignment;
  alignmentMarkers?: AlignmentMarker[];
  defaultHotspots?: Array<Record<string, unknown> & { id: string }>;
}

interface Comment {
  id: string;
  body: string;
  author_name?: string;
  created_at?: string;
}

export default function VirtualTourPublicPage() {
  const params = useParams();
  const tourId = Array.isArray(params.tourId) ? params.tourId[0] : params.tourId;

  const [rooms, setRooms] = useState<Room[]>([]);
  const [currentRoom, setCurrentRoom] = useState<Room | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [showChat, setShowChat] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [popup, setPopup] = useState<ManifestHotspot | null>(null);

  useEffect(() => {
    if (!tourId) return;
    fetch(`/api/tour?tour=${encodeURIComponent(tourId)}&public=1`)
      .then((r) => {
        if (!r.ok) throw new Error('not found');
        return r.json();
      })
      .then((d) => {
        const roomList = d.rooms || [];
        setRooms(roomList);
      })
      .catch(() => {
        setRooms([]);
      })
      .finally(() => setLoading(false));
    fetch(`/api/tour/collab?tourId=${tourId}&type=comments`)
      .then((r) => r.json())
      .then((d) => setComments(d.data || []));
  }, [tourId]);

  const manifest = useMemo(() => buildTourManifest(rooms as any), [rooms]);
  const startSceneId = useMemo(
    () => manifest.featuredId ?? manifest.scenes[0]?.id ?? null,
    [manifest],
  );

  useEffect(() => {
    if (!startSceneId) {
      setCurrentRoom(null);
      return;
    }
    setCurrentRoom((prev) => {
      if (prev && prev.id === startSceneId) return prev;
      return rooms.find((r) => r.id === startSceneId) ?? null;
    });
  }, [startSceneId, rooms]);

  const post = async () => {
    if (!comment || !tourId) return;
    await fetch('/api/tour/collab', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tourId, type: 'comments', body: comment, authorName: 'Viewer' }),
    });
    setComment('');
    const { data } = await fetch(`/api/tour/collab?tourId=${tourId}&type=comments`).then((r) => r.json());
    setComments(data || []);
  };

  const tourScene = useMemo(() => {
    if (!currentRoom) return null;
    return manifestSceneToTourScene(currentRoom as any, manifest);
  }, [currentRoom, manifest]);

  const handleHotspotClick = useCallback(
    (sceneId: string, hotspotId: string) => {
      const sc = manifest.scenes.find((s) => s.id === sceneId);
      const hs = sc?.hotspots.find((h) => h.id === hotspotId);
      if (!hs) return;
      // nav kinds + legacy 'point' markers (kind 'other') carry targetRoomId
      if (hs.targetRoomId && (hs.kind === 'nav' || hs.kind === 'other')) {
        const target = rooms.find((r) => r.id === hs.targetRoomId);
        if (target) setCurrentRoom(target);
        setPopup(null);
        return;
      }
      if (hs.kind === 'link' && hs.externalUrl) {
        const rawUrl = String(hs.externalUrl).trim();
        if (rawUrl.startsWith('/') || /^https?:\/\//i.test(rawUrl)) {
          setPopup(hs);
        }
        return;
      }
      setPopup(hs); // info / metadata / media
    },
    [manifest, rooms],
  );

  const handleSelectScene = useCallback(
    (id: string) => {
      const r = rooms.find((x) => x.id === id);
      if (r) setCurrentRoom(r);
    },
    [rooms],
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--vz-bg-canvas)] flex items-center justify-center">
        <div className="text-xs font-mono text-[var(--vz-accent)]">Loading architectural 360° tour…</div>
      </div>
    );
  }

  if (!currentRoom || !tourScene) {
    return (
      <div className="min-h-screen bg-[var(--vz-bg-canvas)] text-[var(--vz-text-primary)] flex flex-col items-center justify-center gap-4 px-4 text-center">
        <Compass className="w-10 h-10 text-[var(--vz-accent)]" />
        <h1 className="font-display text-xl font-bold">Tour Not Found</h1>
        <p className="text-sm text-[var(--vz-text-secondary)] max-w-md">
          This tour may not exist or has not been published yet.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#101316] text-[#F3F0E9] flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-[#303941] bg-[#101316]/95 z-20 shrink-0 gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Eye className="w-4 h-4 text-[#63D7E8] shrink-0" />
          <span className="text-xs font-mono font-bold text-[#F3F0E9] truncate">{currentRoom.name}</span>
        </div>
        <div className="flex items-center gap-2 min-w-0">
          {/* Labeled scene strip */}
          <div className="hidden md:flex items-center gap-1.5 overflow-x-auto">
            {rooms.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setCurrentRoom(r)}
                className={`flex flex-col items-center gap-1 w-20 shrink-0 rounded border p-1 transition-colors cursor-pointer ${
                  r.id === currentRoom.id ? 'border-[#63D7E8]' : 'border-[#303941] hover:border-[#414D58]'
                }`}
                aria-label={`Switch to ${r.name}`}
              >
                <span
                  className="w-14 h-10 rounded bg-cover bg-center border border-[#303941]"
                  style={{ backgroundImage: `url(${r.thumbnailUrl || r.panoramaUrl})` }}
                />
                <span className="w-full truncate text-center text-[9px] font-mono text-[#929BA4]">{r.name}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowMap((v) => !v)}
            className="p-1.5 rounded bg-[#1B2025] border border-[#303941] text-[#929BA4] hover:text-[#F3F0E9] transition-colors cursor-pointer"
            aria-label="Open tour map (galaxy)"
            title="Tour map"
          >
            <Layers className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowChat(!showChat)}
            className="p-1.5 rounded bg-[#1B2025] border border-[#303941] text-[#929BA4] hover:text-[#F3F0E9] transition-colors cursor-pointer"
            aria-label="Toggle comments"
          >
            <MessageSquare className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex min-h-0">
        {/* Tour viewer */}
        <div className="flex-1 min-h-0 relative">
          <TourViewer
            scene={tourScene}
            onHotspotClick={handleHotspotClick}
            scenes={manifest.scenes as any}
            activeSceneId={currentRoom?.id ?? undefined}
            onSelectScene={handleSelectScene}
            tourId={tourId}
          />

          {/* Typed hotspot popups (info / metadata / media) */}
          {popup && <HotspotPopup hotspot={popup} onClose={() => setPopup(null)} />}

          {/* Galaxy map */}
          <SceneGalaxy
            open={showMap}
            scenes={manifest.scenes}
            links={manifest.links}
            currentId={currentRoom?.id ?? null}
            onSelect={(id) => {
              const r = rooms.find((x) => x.id === id);
              if (r) setCurrentRoom(r);
            }}
            onClose={() => setShowMap(false)}
            title="Tour map"
          />
        </div>

        {/* Comment sidebar */}
        {showChat && (
          <aside className="w-72 shrink-0 border-l border-[#303941] bg-[#101316] flex flex-col">
            <div className="p-3 border-b border-[#303941] text-xs font-mono text-[#63D7E8]">
              Comments ({comments.length})
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {comments.map((c) => (
                <div key={c.id} className="text-[10px] font-mono text-[#D6DADF] bg-[#1B2025] rounded p-2">
                  <span className="text-[#63D7E8]">{c.author_name || 'Viewer'}: </span>
                  {c.body}
                </div>
              ))}
            </div>
            <div className="p-3 border-t border-[#303941] flex gap-1">
              <input
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && post()}
                placeholder="Add a comment…"
                className="flex-1 bg-[#1B2025] border border-[#303941] rounded px-2 py-1 text-xs text-[#F3F0E9]"
              />
              <button
                type="button"
                onClick={post}
                aria-label="Send comment"
                className="px-2 py-1 rounded bg-[#63D7E8] text-[#101316] text-xs cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}