'use client';

import React, { useState } from 'react';
import {
  Image,
  MapPin,
  Layers,
  RotateCcw,
  ZoomIn,
  Trash2,
  Copy,
  Eye,
  Settings,
  SlidersHorizontal,
} from 'lucide-react';
import {
  DEFAULT_SPATIAL_NAVIGATION_CONFIG,
  matchSpatialNavigationPreset,
  SPATIAL_NAVIGATION_PRESETS,
} from '@/lib/xr/three-panorama-engine';
import { useTourStore } from '@/lib/tourClientStore';
import {
  Section,
  Field,
  TextInput,
  NumberInput,
} from './inspector-fields';
import { getViewportView } from '@/lib/tour-builder/viewportView';
import { interceptBase64AndUpload, isBase64ImageUrl } from '@/lib/tour-builder/media-upload';
import { tourToast as toast } from '@/lib/tourToast';

interface InspectorPanelProps {
  roomId: string;
}

export function InspectorPanel({ roomId }: InspectorPanelProps) {
  const scenes = useTourStore((s) => s.scenes);
  const updateScene = useTourStore((s) => s.updateScene);
  const deleteScene = useTourStore((s) => s.deleteScene);
  const duplicateRoom = useTourStore((s) => s.duplicateRoom);
  const room = scenes.find((r) => r.id === roomId);

  const tourSettings = useTourStore((s) => s.tourSettings);
  const updateTourSettings = useTourStore((s) => s.updateTourSettings);
  const selectedSceneIds = useTourStore((s) => s.selectedSceneIds);
  const clearSceneSelection = useTourStore((s) => s.clearSceneSelection);
  const applyBatchSceneSettings = useTourStore((s) => s.applyBatchSceneSettings);

  const [batchFov, setBatchFov] = useState<number>(75);
  const [batchPitch, setBatchPitch] = useState<number>(0);
  const [batchNorthOffset, setBatchNorthOffset] = useState<number>(0);
  const [batchFloor, setBatchFloor] = useState<string>('');
  const [batchHighlight, setBatchHighlight] = useState<'unchanged' | 'yes' | 'no'>('unchanged');
  const [batchHotspotStyle, setBatchHotspotStyle] = useState<'unchanged' | 'floor_ring' | 'pin'>('unchanged');
  const [batchPreset, setBatchPreset] = useState<string>('');

  if (selectedSceneIds.length > 1) {
    return (
      <div className="h-full overflow-y-auto">
        <div className="flex items-center justify-between px-3 py-2 border-b border-[#353436] bg-[#38bdf8]/10">
          <span className="text-xs font-mono font-bold text-[#38bdf8]">
            BATCH EDIT ({selectedSceneIds.length} ROOMS SELECTED)
          </span>
          <button
            type="button"
            onClick={clearSceneSelection}
            className="text-[10px] font-mono text-[#A1A1AA] hover:text-white cursor-pointer"
          >
            Clear
          </button>
        </div>

        <Section title="Default Camera View" icon={Eye}>
          <div className="grid grid-cols-3 gap-2">
            <Field label="FOV">
              <NumberInput value={batchFov} onChange={setBatchFov} min={30} max={120} step={1} unit="°" />
            </Field>
            <Field label="Pitch">
              <NumberInput value={batchPitch} onChange={setBatchPitch} min={-90} max={90} step={1} unit="°" />
            </Field>
            <Field label="North">
              <NumberInput value={batchNorthOffset} onChange={setBatchNorthOffset} min={0} max={360} step={1} unit="°" />
            </Field>
          </div>
        </Section>

        <Section title="Organization & Highlight Reel" icon={Layers}>
          <Field label="Floor Assignment">
            <select
              value={batchFloor}
              onChange={(e) => setBatchFloor(e.target.value)}
              className="w-full bg-[#201f20] border border-[#353436] rounded px-2 py-1.5 text-xs font-mono text-white"
            >
              <option value="">Keep Existing</option>
              <option value="Floor 1">Floor 1</option>
              <option value="Floor 2">Floor 2</option>
              <option value="Floor 3">Floor 3</option>
              <option value="Exterior">Exterior</option>
            </select>
          </Field>
          <Field label="Include in Highlight Reel">
            <select
              value={batchHighlight}
              onChange={(e) => setBatchHighlight(e.target.value as 'unchanged' | 'yes' | 'no')}
              className="w-full bg-[#201f20] border border-[#353436] rounded px-2 py-1.5 text-xs font-mono text-white"
            >
              <option value="unchanged">Keep Existing</option>
              <option value="yes">Include All Selected</option>
              <option value="no">Exclude All Selected</option>
            </select>
          </Field>
        </Section>

        <Section title="Navigation & Hotspot Style" icon={SlidersHorizontal}>
          <Field label="Reticle & Dolly Preset">
            <div className="grid grid-cols-3 gap-1">
              {(Object.entries(SPATIAL_NAVIGATION_PRESETS) as Array<[string, { label: string; config: typeof DEFAULT_SPATIAL_NAVIGATION_CONFIG }]>).map(([presetKey, preset]) => (
                <button
                  key={presetKey}
                  type="button"
                  onClick={() => setBatchPreset(presetKey)}
                  className={`px-2 py-1.5 rounded text-[10px] font-mono border cursor-pointer ${
                    batchPreset === presetKey
                      ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#dbfcff]'
                      : 'bg-[#201f20] border-[#353436] text-[#A1A1AA]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Hotspot Display Style">
            <select
              value={batchHotspotStyle}
              onChange={(e) => setBatchHotspotStyle(e.target.value as 'unchanged' | 'floor_ring' | 'pin')}
              className="w-full bg-[#201f20] border border-[#353436] rounded px-2 py-1.5 text-xs font-mono text-white"
            >
              <option value="unchanged">Keep Existing</option>
              <option value="floor_ring">Floor Ring Disc</option>
              <option value="pin">Floating Pin</option>
            </select>
          </Field>
        </Section>

        <div className="p-3 border-t border-[#353436]">
          <button
            type="button"
            onClick={() => {
              const patch: Record<string, unknown> = {
                initialFov: batchFov,
                initialPitch: batchPitch,
                northOffset: batchNorthOffset,
              };
              if (batchFloor) {
                patch.floor = batchFloor;
                patch.floorId = batchFloor.toLowerCase().replace(/\s+/g, '-');
              }
              if (batchHighlight === 'yes') patch.isCuratedHighlight = true;
              if (batchHighlight === 'no') patch.isCuratedHighlight = false;
              if (batchHotspotStyle !== 'unchanged') patch.hotspotStyle = batchHotspotStyle;

              applyBatchSceneSettings(selectedSceneIds, patch);

              if (batchPreset && batchPreset in SPATIAL_NAVIGATION_PRESETS) {
                const matched = SPATIAL_NAVIGATION_PRESETS[batchPreset as keyof typeof SPATIAL_NAVIGATION_PRESETS];
                if (matched) {
                  updateTourSettings({ navigationConfig: { ...matched.config } });
                }
              }
              toast.success(`Applied settings to ${selectedSceneIds.length} selected rooms`);
            }}
            className="w-full py-2 rounded-lg bg-[#38bdf8] hover:bg-[#63d7e8] text-[#090d16] text-xs font-mono font-bold cursor-pointer transition-colors"
          >
            Apply to {selectedSceneIds.length} Selected
          </button>
        </div>
      </div>
    );
  }

  if (room) {
    return (
      <div className="h-full overflow-y-auto">
        <div className="flex items-center justify-between px-3 py-2 border-b border-[#353436]">
          <span className="text-xs font-mono font-bold text-white">ROOM</span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => duplicateRoom(room.id)}
              className="p-1 rounded hover:bg-white/5"
              title="Duplicate Room"
            >
              <Copy className="w-3.5 h-3.5 text-[#71717A]" />
            </button>
            <button
              onClick={() => deleteScene(room.id)}
              className="p-1 rounded hover:bg-white/5"
              title="Delete Room"
            >
              <Trash2 className="w-3.5 h-3.5 text-[#71717A]" />
            </button>
          </div>
        </div>

        <Section title="General" icon={Layers}>
          <Field label="Name">
            <TextInput
              value={room.name}
              onChange={(v) => updateScene(room.id, { name: v })}
            />
          </Field>
          <Field label="Type">
            <select
              value={room.type}
              onChange={(e) => updateScene(room.id, { type: e.target.value as any })}
              className="w-full bg-[#201f20] border border-[#353436] rounded px-2 py-1.5 text-xs font-mono text-white"
            >
              <option value="360">360 Panorama</option>
              <option value="3d">3D Scene</option>
            </select>
          </Field>
        </Section>

        <Section title="Panorama" icon={Image}>
          <Field label="Image URL">
            <TextInput
              value={room.url}
              onChange={(v) => {
                if (isBase64ImageUrl(v)) {
                  toast.info('Uploading pasted panorama image to media library...');
                  void interceptBase64AndUpload(v, room.name || 'panorama')
                    .then((cdnUrl) => {
                      updateScene(room.id, { url: cdnUrl, thumbnailUrl: cdnUrl });
                      toast.success('Panorama uploaded and linked to CDN/static URL.');
                    })
                    .catch((err) => {
                      toast.error(err instanceof Error ? err.message : 'Panorama upload failed');
                    });
                  return;
                }
                updateScene(room.id, { url: v });
              }}
              placeholder="https://..."
            />
          </Field>
          <Field label="Thumbnail URL">
            <TextInput
              value={room.thumbnailUrl}
              onChange={(v) => updateScene(room.id, { thumbnailUrl: v })}
              placeholder="https://..."
            />
          </Field>
          <label className="flex items-center justify-between gap-2 pt-1 text-[11px] font-mono text-[#D5DDE3] cursor-pointer">
            <span>Include in Highlight Reel</span>
            <input
              type="checkbox"
              checked={room.includeInHighlightReel !== false}
              onChange={(e) =>
                updateScene(room.id, { includeInHighlightReel: e.target.checked })
              }
              className="accent-[#63D7E8]"
            />
          </label>
        </Section>

        <Section title="Start View" icon={Eye}>
          <div className="grid grid-cols-3 gap-2">
            <Field label="Yaw">
              <NumberInput
                value={room.initialYaw}
                onChange={(v) => updateScene(room.id, { initialYaw: v })}
                min={-360}
                max={360}
                step={1}
                unit="deg"
              />
            </Field>
            <Field label="Pitch">
              <NumberInput
                value={room.initialPitch}
                onChange={(v) => updateScene(room.id, { initialPitch: v })}
                min={-90}
                max={90}
                step={1}
                unit="deg"
              />
            </Field>
            <Field label="FOV">
              <NumberInput
                value={room.initialFov}
                onChange={(v) => updateScene(room.id, { initialFov: v })}
                min={30}
                max={120}
                step={1}
                unit="deg"
              />
            </Field>
          </div>
          <button
            onClick={() => {
              const v = getViewportView();
              updateScene(room.id, { initialYaw: v.yaw, initialPitch: v.pitch, initialFov: v.fov });
            }}
            className="w-full px-2 py-1.5 rounded bg-[#353436] text-[10px] font-mono text-[#A1A1AA] hover:bg-[#3F3F46] cursor-pointer"
          >
            Reset to Current View
          </button>
        </Section>

        <Section title="View Constraints" icon={ZoomIn} defaultOpen={false}>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Min FOV">
              <NumberInput
                value={room.viewConstraints?.zoomMin || 60}
                onChange={(v) =>
                  updateScene(room.id, {
                    viewConstraints: { ...room.viewConstraints, zoomMin: v },
                  })
                }
                min={10}
                max={120}
                unit="deg"
              />
            </Field>
            <Field label="Max FOV">
              <NumberInput
                value={room.viewConstraints?.zoomMax || 120}
                onChange={(v) =>
                  updateScene(room.id, {
                    viewConstraints: { ...room.viewConstraints, zoomMax: v },
                  })
                }
                min={10}
                max={120}
                unit="deg"
              />
            </Field>
          </div>
        </Section>

        <Section title="Auto-Rotate" icon={RotateCcw} defaultOpen={false}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-[#A1A1AA]">Enabled</span>
            <button
              onClick={() =>
                updateScene(room.id, { autorotateEnabled: !room.autorotateEnabled })
              }
              className={`w-8 h-4 rounded-full transition-colors ${
                room.autorotateEnabled ? 'bg-[#dbfcff]' : 'bg-[#353436]'
              }`}
            >
              <div
                className={`w-3 h-3 rounded-full bg-white transform transition-transform ${
                  room.autorotateEnabled ? 'translate-x-4' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>
          {room.autorotateEnabled && (
            <Field label="Speed">
              <NumberInput
                value={room.autorotateSpeed || 0.5}
                onChange={(v) => updateScene(room.id, { autorotateSpeed: v })}
                min={0.1}
                max={5}
                step={0.1}
                unit="rev/min"
              />
            </Field>
          )}
        </Section>

        <Section title="Hotspots" icon={MapPin} defaultOpen={false}>
          <div className="text-xs font-mono text-[#A1A1AA]">
            {room.hotspots?.length || 0} hotspots
          </div>
          {room.hotspots?.map((hs) => (
            <div
              key={hs.id}
              className="flex items-center gap-2 px-2 py-1 rounded hover:bg-white/5"
            >
              <MapPin className="w-3 h-3 text-[#71717A]" />
              <span className="text-xs font-mono text-[#A1A1AA] truncate">{hs.title || hs.type}</span>
            </div>
          ))}
        </Section>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="px-3 py-2 border-b border-[#353436]">
        <span className="text-xs font-mono font-bold text-white">TOUR SETTINGS</span>
      </div>
      <Section title="General" icon={Settings}>
        <Field label="Tour Name">
          <TextInput value={tourSettings.name} onChange={(v) => updateTourSettings({ name: v })} />
        </Field>
        <Field label="Description">
          <textarea
            value={tourSettings.description}
            onChange={(e) => updateTourSettings({ description: e.target.value })}
            className="w-full bg-[#201f20] border border-[#353436] rounded px-2 py-1.5 text-xs text-white placeholder:text-[#71717A] min-h-[60px]"
          />
        </Field>
        <Field label="Default FOV">
          <NumberInput value={tourSettings.defaultFov} onChange={(v) => updateTourSettings({ defaultFov: v })} min={30} max={120} unit="°" />
        </Field>
        <Field label="Auto-Rotate">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={tourSettings.autoRotate} onChange={(e) => updateTourSettings({ autoRotate: e.target.checked })} />
            <span className="text-[10px] font-mono text-[#A1A1AA]">Enable</span>
          </label>
        </Field>
        {tourSettings.autoRotate && (
          <Field label="Rotate Speed">
            <NumberInput value={tourSettings.autoRotateSpeed} onChange={(v) => updateTourSettings({ autoRotateSpeed: v })} min={0.01} max={1} step={0.01} />
          </Field>
        )}
        <Field label="Brand Watermark">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={tourSettings.showBrandWatermark !== false}
              onChange={(e) => updateTourSettings({ showBrandWatermark: e.target.checked })}
              className="accent-[#38bdf8]"
            />
            <span className="text-[10px] font-mono text-[#A1A1AA]">
              Show VizTR / Custom Logo (Top-Right)
            </span>
          </label>
        </Field>
        {tourSettings.showBrandWatermark !== false && (
          <Field label="Custom Watermark Logo URL (Optional)">
            <TextInput
              value={tourSettings.brandWatermarkLogoUrl}
              onChange={(v) => updateTourSettings({ brandWatermarkLogoUrl: v })}
              placeholder="Leave blank for VizTR logo"
            />
          </Field>
        )}
      </Section>

      <Section title="3D Navigation & Reticle" icon={SlidersHorizontal}>
        {(() => {
          const nav = {
            ...DEFAULT_SPATIAL_NAVIGATION_CONFIG,
            ...(tourSettings.navigationConfig || {}),
          };
          const patchNav = (patch: Partial<typeof nav>) =>
            updateTourSettings({ navigationConfig: { ...nav, ...patch } });
          const swatches = [
            { color: '#38bdf8', label: 'Cyan' },
            { color: '#ffffff', label: 'White' },
            { color: '#f59e0b', label: 'Gold' },
            { color: '#10b981', label: 'Emerald' },
          ];
          const activePreset = matchSpatialNavigationPreset(nav);
          return (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-mono text-[#A1A1AA]">
                  <span>Physics Preset</span>
                  {activePreset === 'custom' && (
                    <span className="px-1.5 py-0.5 rounded bg-white/10 text-[#dbfcff]">Custom</span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#131314] border border-[#353436]">
                  {(['matterport', 'snappy', 'cinematic'] as const).map((key) => {
                    const preset = SPATIAL_NAVIGATION_PRESETS[key];
                    const isActive = activePreset === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => updateTourSettings({ navigationConfig: { ...preset.config } })}
                        className={`px-2 py-1 rounded text-[10px] font-mono transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#38bdf8] text-[#090d16] font-bold'
                            : 'text-[#A1A1AA] hover:text-white hover:bg-white/5'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <Field label="Reticle Color">
                <div className="flex items-center gap-2">
                  {swatches.map((sw) => (
                    <button
                      key={sw.color}
                      type="button"
                      title={sw.label}
                      onClick={() => patchNav({ reticleColor: sw.color })}
                      className={`w-6 h-6 rounded-full border cursor-pointer ${
                        nav.reticleColor.toLowerCase() === sw.color
                          ? 'border-white ring-2 ring-[#38bdf8]/60'
                          : 'border-white/20'
                      }`}
                      style={{ backgroundColor: sw.color }}
                    />
                  ))}
                  <input
                    type="color"
                    value={nav.reticleColor}
                    onChange={(e) => patchNav({ reticleColor: e.target.value })}
                    className="w-7 h-6 bg-transparent border border-[#353436] rounded cursor-pointer"
                  />
                </div>
              </Field>

              <Field label={`Reticle Size (${nav.reticleOuterRadius.toFixed(2)}m)`}>
                <input
                  type="range"
                  min={0.15}
                  max={0.55}
                  step={0.01}
                  value={nav.reticleOuterRadius}
                  onChange={(e) => patchNav({ reticleOuterRadius: Number(e.target.value) })}
                  className="w-full accent-[#38bdf8]"
                />
              </Field>

              <Field label={`Reticle Opacity (${Math.round(nav.reticleOpacity * 100)}%)`}>
                <input
                  type="range"
                  min={0.2}
                  max={1.0}
                  step={0.05}
                  value={nav.reticleOpacity}
                  onChange={(e) => patchNav({ reticleOpacity: Number(e.target.value) })}
                  className="w-full accent-[#38bdf8]"
                />
              </Field>

              <Field label={`Magnetic Snap Radius (${nav.snapRadiusMeters.toFixed(1)}m)`}>
                <input
                  type="range"
                  min={0.4}
                  max={3.0}
                  step={0.1}
                  value={nav.snapRadiusMeters}
                  onChange={(e) => patchNav({ snapRadiusMeters: Number(e.target.value) })}
                  className="w-full accent-[#38bdf8]"
                />
              </Field>

              <Field label={`Parallax Dolly Speed (${nav.dollyDurationMs}ms)`}>
                <input
                  type="range"
                  min={250}
                  max={1400}
                  step={50}
                  value={nav.dollyDurationMs}
                  onChange={(e) => patchNav({ dollyDurationMs: Number(e.target.value) })}
                  className="w-full accent-[#38bdf8]"
                />
              </Field>

              <label className="flex items-center justify-between text-[11px] font-mono text-[#D5DDE3] cursor-pointer">
                <span>Directional Chevron</span>
                <input
                  type="checkbox"
                  checked={nav.showChevron}
                  onChange={(e) => patchNav({ showChevron: e.target.checked })}
                  className="accent-[#38bdf8]"
                />
              </label>

              <label className="flex items-center justify-between text-[11px] font-mono text-[#D5DDE3] cursor-pointer">
                <span>Click-Anywhere-to-Walk</span>
                <input
                  type="checkbox"
                  checked={nav.clickAnywhereWalk}
                  onChange={(e) => patchNav({ clickAnywhereWalk: e.target.checked })}
                  className="accent-[#38bdf8]"
                />
              </label>

              <button
                type="button"
                onClick={() =>
                  updateTourSettings({
                    navigationConfig: { ...DEFAULT_SPATIAL_NAVIGATION_CONFIG },
                  })
                }
                className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded bg-[#201f20] border border-[#353436] hover:border-[#38bdf8] text-[11px] font-mono text-[#D5DDE3] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset to Defaults
              </button>
            </div>
          );
        })()}
      </Section>
    </div>
  );
}
