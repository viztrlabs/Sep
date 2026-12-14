'use client';

import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { X } from 'lucide-react';
import dynamic from 'next/dynamic';
import { TourToastViewport, tourToast as toast } from '@/lib/tourToast';
import { TourToolbar } from './TourToolbar';
import { SpatialWorkspaceStrip } from './SpatialWorkspaceStrip';
import { RoomManager } from './RoomManager';
import { PanoramaViewport } from './PanoramaViewport';
import { InspectorPanel } from './InspectorPanel';
import { Toolbar } from './Toolbar';
import { ShortcutProvider } from './ShortcutProvider';
import { ContextMenuProvider } from './ContextMenu';
import { ValidationPanel } from './ValidationPanel';
import { OnboardingOverlay } from './OnboardingOverlay';
import { ConnectorSystem } from './ConnectorSystem';
import { IconPicker } from './IconPicker';
import { useTourStore } from '@/lib/tourClientStore';
import { buildTourManifest, manifestSceneToTourScene } from '@/lib/tourManifest';
import type { SpatialProjectRecord } from '@/lib/spatial/types';

const TourViewer = dynamic(() => import('@/components/xr/TourViewer'), { ssr: false });

interface TourBuilderShellProps {
  projectId: string;
  experienceId?: string;
}

export function TourBuilderShell({ projectId, experienceId }: TourBuilderShellProps) {
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [validationOpen, setValidationOpen] = useState(false);
  const [activeTool, setActiveTool] = useState<string>('select');
  const [selectedRoomId, setSelectedRoomId] = useState<string>('');
  const [selectedHotspotId, setSelectedHotspotId] = useState<string>('');
  const [connectorOpen, setConnectorOpen] = useState(false);
  const [connectorTarget, setConnectorTarget] = useState<string | undefined>();
  const [connectorYaw, setConnectorYaw] = useState(0);
  const [connectorPitch, setConnectorPitch] = useState(0);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [iconPickerHotspotId, setIconPickerHotspotId] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [clipboard, setClipboard] = useState<any>(null);
  const [activeSpatialProject, setActiveSpatialProject] = useState<SpatialProjectRecord | null>(null);
  const [localModeInfo, setLocalModeInfo] = useState<{
    activeFolder: string | null;
    openPromoteModal: () => void;
  }>({ activeFolder: null, openPromoteModal: () => {} });

  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  useEffect(() => {
    const temporal = useTourStore.temporal;
    if (!temporal?.subscribe) return;
    const unsub = temporal.subscribe((s) => {
      setCanUndo((s.pastStates?.length ?? 0) > 0);
      setCanRedo((s.futureStates?.length ?? 0) > 0);
    });
    return unsub;
  }, []);

  const undo = useCallback(() => {
    try { useTourStore.temporal?.getState?.().undo(); } catch {}
  }, []);
  const redo = useCallback(() => {
    try { useTourStore.temporal?.getState?.().redo(); } catch {}
  }, []);

  const deleteHotspot = useTourStore((s) => s.deleteHotspot);
  const deleteScene = useTourStore((s) => s.deleteScene);
  const scenes = useTourStore((s) => s.scenes);

  useEffect(() => {
    if (scenes.length > 0 && (!selectedRoomId || !scenes.some((s) => s.id === selectedRoomId))) {
      setSelectedRoomId(scenes[0].id);
    }
  }, [scenes, selectedRoomId]);

  const handleSave = () => {
    window.dispatchEvent(new CustomEvent('tour-builder-save'));
  };

  const handleUndo = useCallback(() => {
    undo();
    toast.info('Undone');
  }, [undo]);

  const handleRedo = useCallback(() => {
    redo();
    toast.info('Redone');
  }, [redo]);

  const handlePreview = useCallback(() => {
    setPreviewMode((prev) => !prev);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && previewMode) setPreviewMode(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewMode]);

  const handleViewportClick = (yaw: number, pitch: number) => {
    if (activeTool === 'connect') {
      setConnectorYaw(yaw);
      setConnectorPitch(pitch);
      setConnectorOpen(true);
    }
  };

  const manifest = useMemo(() => buildTourManifest(scenes as any), [scenes]);
  const allPreviewScenes = useMemo(() => {
    const manifestScenes = Array.isArray(manifest?.scenes) ? manifest.scenes : [];
    const roomList = Array.isArray(scenes) ? scenes : [];
    return manifestScenes
      .map((sc) => {
        const room = roomList.find((r) => r.id === sc.id);
        return room ? manifestSceneToTourScene(room as any, manifest) : null;
      })
      .filter((s): s is NonNullable<typeof s> => s !== null);
  }, [manifest, scenes]);
  const previewScene = useMemo(
    () => allPreviewScenes.find((s) => s.id === selectedRoomId) ?? allPreviewScenes[0] ?? null,
    [allPreviewScenes, selectedRoomId],
  );

  const handleConnect = (sourceId: string, targetId: string, yaw: number, pitch: number, reverse?: boolean) => {
    const state = useTourStore.getState();
    state.addHotspot(sourceId, {
      type: 'navigation',
      yaw, pitch,
      title: `To ${state.scenes.find(s => s.id === targetId)?.name || 'Room'}`,
      description: '',
      targetSceneId: targetId,
      targetYaw: 0,
      targetPitch: 0,
      icon: 'navigation',
    });
    if (reverse) {
      state.addHotspot(targetId, {
        type: 'navigation',
        yaw: 0, pitch: 0,
        title: `To ${state.scenes.find(s => s.id === sourceId)?.name || 'Room'}`,
        description: '',
        targetSceneId: sourceId,
        targetYaw: yaw,
        targetPitch: pitch,
        icon: 'navigation',
      });
    }
    setConnectorOpen(false);
    toast.success('Rooms connected');
  };

  const handleIconChange = (hotspotId: string, icon: string) => {
    if (selectedRoomId) {
      useTourStore.getState().updateHotspot(selectedRoomId, hotspotId, { icon });
    }
  };

  const handleDuplicate = useCallback(() => {
    if (selectedHotspotId && selectedRoomId) {
      useTourStore.getState().duplicateHotspot(selectedRoomId, selectedHotspotId);
    }
  }, [selectedHotspotId, selectedRoomId]);

  const handleCopy = useCallback(() => {
    if (selectedHotspotId && selectedRoomId) {
      const scene = useTourStore.getState().scenes.find(s => s.id === selectedRoomId);
      const hs = scene?.hotspots.find(h => h.id === selectedHotspotId);
      if (hs) setClipboard({ ...hs });
    }
  }, [selectedHotspotId, selectedRoomId]);

  const handlePaste = useCallback(() => {
    if (clipboard && selectedRoomId) {
      const { id, createdAt, updatedAt, ...rest } = clipboard;
      useTourStore.getState().addHotspot(selectedRoomId, {
        ...rest,
        yaw: rest.yaw + 0.05,
        title: `${rest.title} (paste)`,
      });
    }
  }, [clipboard, selectedRoomId]);

  const [confirmDelete, setConfirmDelete] = useState<{
    kind: 'hotspot' | 'room';
    roomId: string;
    hotspotId?: string;
  } | null>(null);

  const handleDelete = useCallback(() => {
    if (selectedHotspotId && selectedRoomId) {
      setConfirmDelete({ kind: 'hotspot', roomId: selectedRoomId, hotspotId: selectedHotspotId });
    } else if (selectedRoomId) {
      setConfirmDelete({ kind: 'room', roomId: selectedRoomId });
    }
  }, [selectedHotspotId, selectedRoomId]);

  const executeConfirmedDelete = useCallback(() => {
    if (!confirmDelete) return;
    if (confirmDelete.kind === 'hotspot' && confirmDelete.hotspotId) {
      deleteHotspot(confirmDelete.roomId, confirmDelete.hotspotId);
      setSelectedHotspotId('');
      toast.success('Hotspot deleted');
    } else if (confirmDelete.kind === 'room') {
      deleteScene(confirmDelete.roomId);
      setSelectedRoomId('');
      toast.success('Room deleted');
    }
    setConfirmDelete(null);
  }, [confirmDelete, deleteHotspot, deleteScene]);

  return (
    <ContextMenuProvider>
      <TourToastViewport />
      <OnboardingOverlay onComplete={() => {}} />
      <ShortcutProvider
        activeTool={activeTool}
        onToolChange={setActiveTool}
        onSave={handleSave}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onPreview={handlePreview}
        onDelete={handleDelete}
        onDuplicate={handleDuplicate}
        onCopy={handleCopy}
        onPaste={handlePaste}
      >
        <div className="h-screen flex flex-col bg-[#131314] text-white overflow-hidden">
          {previewMode ? (
            <>
              <div className="h-10 border-b border-[#353436] flex items-center justify-end px-4 flex-shrink-0">
                <button
                  onClick={handlePreview}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-mono bg-[#353436] hover:bg-[#3F3F46] text-white transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                  Exit Preview (Esc)
                </button>
              </div>
              <div className="flex-1 relative">
                {previewScene ? (
                  <TourViewer
                    scene={previewScene}
                    scenes={allPreviewScenes}
                    activeSceneId={selectedRoomId || previewScene.id}
                    onSelectScene={setSelectedRoomId}
                  />
                ) : (
                  <PanoramaViewport
                    roomId={selectedRoomId}
                    activeTool="select"
                    selectedHotspotId=""
                    onSelectHotspot={() => {}}
                  />
                )}
              </div>
              <button
                onClick={handlePreview}
                className="fixed bottom-6 right-6 px-4 py-2 rounded-lg text-sm font-mono bg-black/70 hover:bg-black/90 border border-[#353436] text-white backdrop-blur-sm transition-colors z-50"
              >
                Exit Preview (Esc)
              </button>
            </>
          ) : (
            <>
              <TourToolbar
                projectId={activeSpatialProject?.id || projectId}
                activeSpatialProject={activeSpatialProject}
                localModeInfo={localModeInfo}
                experienceId={experienceId}
                leftOpen={leftOpen}
                rightOpen={rightOpen}
                validationOpen={validationOpen}
                onToggleLeft={() => setLeftOpen(!leftOpen)}
                onToggleRight={() => setRightOpen(!rightOpen)}
                onToggleValidation={() => setValidationOpen(!validationOpen)}
                onPreview={handlePreview}
                selectedRoomId={selectedRoomId}
                onSelectRoom={setSelectedRoomId}
              />

              <SpatialWorkspaceStrip
                initialProjectId={projectId}
                onSelectedProjectChange={setActiveSpatialProject}
                onLocalModeChange={setLocalModeInfo}
              />

              <div className="flex-1 flex overflow-hidden">
                {leftOpen && (
                  <div className="w-64 border-r border-[#353436] flex-shrink-0">
                    <RoomManager
                      selectedRoomId={selectedRoomId}
                      onSelectRoom={setSelectedRoomId}
                    />
                  </div>
                )}

                <div className="flex-1 relative">
                  <PanoramaViewport
                    roomId={selectedRoomId}
                    activeTool={activeTool}
                    selectedHotspotId={selectedHotspotId}
                    onSelectHotspot={setSelectedHotspotId}
                    onViewportClick={handleViewportClick}
                    onNavigateToRoom={setSelectedRoomId}
                  />
                  {connectorOpen && selectedRoomId && (
                    <ConnectorSystem
                      sourceSceneId={selectedRoomId}
                      targetSceneId={connectorTarget}
                      yaw={connectorYaw}
                      pitch={connectorPitch}
                      onConnect={handleConnect}
                      onCancel={() => setConnectorOpen(false)}
                    />
                  )}
                  {iconPickerOpen && iconPickerHotspotId && (
                    <IconPicker
                      value={undefined}
                      onChange={(icon) => handleIconChange(iconPickerHotspotId, icon)}
                      onClose={() => { setIconPickerOpen(false); setIconPickerHotspotId(null); }}
                    />
                  )}
                </div>

                {validationOpen && (
                  <div className="w-72 border-l border-[#353436] flex-shrink-0">
                    <ValidationPanel />
                  </div>
                )}

                {rightOpen && !validationOpen && (
                  <div className="w-72 border-l border-[#353436] flex-shrink-0">
                    <InspectorPanel
                      roomId={selectedRoomId}
                    />
                  </div>
                )}
              </div>

              <Toolbar activeTool={activeTool} onSelectTool={setActiveTool} />
            </>
          )}
        </div>
        {confirmDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-xl border border-[#353436] bg-[#131314] p-5 space-y-4 text-white">
              <h3 className="text-sm font-display font-bold">
                {confirmDelete.kind === 'hotspot' ? 'Delete Hotspot?' : 'Delete Room?'}
              </h3>
              <p className="text-xs font-mono text-[#A1A1AA]">
                {confirmDelete.kind === 'hotspot'
                  ? 'This will remove the selected hotspot from the room.'
                  : 'All hotspots in this room will be lost.'}
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(null)}
                  className="px-3 py-1.5 rounded bg-[#201f20] border border-[#353436] text-xs font-mono text-[#A1A1AA] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={executeConfirmedDelete}
                  className="px-3 py-1.5 rounded bg-red-600 hover:bg-red-500 text-xs font-mono font-bold text-white cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}
      </ShortcutProvider>
    </ContextMenuProvider>
  );
}
