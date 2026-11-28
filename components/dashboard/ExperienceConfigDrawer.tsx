'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { useAppStore } from '@/lib/store';
import { formatLabel } from '@/components/dashboard/AdminProjectModals';
import type {
  ExperienceConfig,
  ExperienceHotspot,
  PublishSnapshot,
} from '@/lib/frontend/types';
import {
  Button,
  Drawer,
  Input,
  Select,
  StatusLabel,
  Surface,
  Tabs,
  Textarea,
} from '@/components/ui';
import {
  ArrowUpRight,
  Check,
  ExternalLink,
  MapPin,
  Plus,
  Rocket,
  Save,
  Sliders,
  Trash2,
} from 'lucide-react';

export function ExperienceConfigDrawer({
  experienceId,
  onClose,
}: {
  experienceId: string | null;
  onClose: () => void;
}) {
  const { state, activeProfile, updateExperienceConfig, publishExperience } = useFrontendData();
  const { showToast } = useAppStore();

  const experience = useMemo(
    () => (experienceId ? state.experiences.find((e) => e.id === experienceId) || null : null),
    [experienceId, state.experiences]
  );

  const project = useMemo(
    () =>
      experience ? state.projects.find((p) => p.id === experience.projectId) || null : null,
    [experience, state.projects]
  );

  const [activeTab, setActiveTab] = useState<'config' | 'publish'>('config');

  // Config form state
  const [cameraPresetName, setCameraPresetName] = useState('');
  const [environmentPreset, setEnvironmentPreset] =
    useState<ExperienceConfig['environmentPreset']>('studio_daylight');
  const [exposure, setExposure] = useState('1.0');
  const [fov, setFov] = useState('55');
  const [entrySceneUrl, setEntrySceneUrl] = useState('');
  const [autoRotate, setAutoRotate] = useState(false);
  const [showFloorplanOverlay, setShowFloorplanOverlay] = useState(true);
  const [allowMeasurements, setAllowMeasurements] = useState(true);
  const [hotspots, setHotspots] = useState<ExperienceHotspot[]>([]);

  // New hotspot inline form
  const [hsLabel, setHsLabel] = useState('');
  const [hsDesc, setHsDesc] = useState('');
  const [hsCategory, setHsCategory] =
    useState<ExperienceHotspot['category']>('architecture');

  // Publish form state
  const [pubVersion, setPubVersion] = useState('v1.2');
  const [pubVisibility, setPubVisibility] =
    useState<PublishSnapshot['visibility']>('client_portal');
  const [pubNotes, setPubNotes] = useState('');

  // Sync form strictly when primitive experienceId changes
  useEffect(() => {
    if (!experienceId) return;
    const found = state.experiences.find((e) => e.id === experienceId);
    if (!found) return;
    setCameraPresetName(found.config.cameraPresetName);
    setEnvironmentPreset(found.config.environmentPreset);
    setExposure(String(found.config.exposure));
    setFov(String(found.config.fov));
    setEntrySceneUrl(found.config.entrySceneUrl);
    setAutoRotate(found.config.autoRotate);
    setShowFloorplanOverlay(found.config.showFloorplanOverlay);
    setAllowMeasurements(found.config.allowMeasurements);
    setHotspots(found.config.hotspots);
    const nextMinor = found.publishHistory.length + 1;
    setPubVersion(`v1.${nextMinor}`);
    setPubNotes('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [experienceId]);

  if (!experience) return null;

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    updateExperienceConfig(experience.id, {
      cameraPresetName: cameraPresetName.trim() || experience.config.cameraPresetName,
      environmentPreset,
      exposure: Math.min(2, Math.max(0.4, Number(exposure) || 1.0)),
      fov: Math.min(110, Math.max(30, Number(fov) || 55)),
      entrySceneUrl: entrySceneUrl.trim() || experience.config.entrySceneUrl,
      autoRotate,
      showFloorplanOverlay,
      allowMeasurements,
      hotspots,
      updatedBy: activeProfile.name,
    });
    showToast(`Saved Experience Config for "${experience.title}".`, 'success');
  };

  const handleAddHotspot = () => {
    if (!hsLabel.trim()) {
      showToast('Enter a hotspot label first.', 'error');
      return;
    }
    const nextHotspot: ExperienceHotspot = {
      id: `hs-${Date.now()}`,
      label: hsLabel.trim(),
      description: hsDesc.trim() || 'Configured architectural spatial point of interest.',
      position: [
        Number((Math.random() * 6 - 3).toFixed(1)),
        1.6,
        Number((Math.random() * 6 - 3).toFixed(1)),
      ],
      category: hsCategory,
    };
    const nextList = [...hotspots, nextHotspot];
    setHotspots(nextList);
    updateExperienceConfig(experience.id, {
      hotspots: nextList,
      updatedBy: activeProfile.name,
    });
    setHsLabel('');
    setHsDesc('');
    showToast(`Added hotspot "${nextHotspot.label}".`, 'success');
  };

  const handleRemoveHotspot = (id: string) => {
    const nextList = hotspots.filter((h) => h.id !== id);
    setHotspots(nextList);
    updateExperienceConfig(experience.id, {
      hotspots: nextList,
      updatedBy: activeProfile.name,
    });
    showToast('Removed spatial hotspot.', 'info');
  };

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pubVersion.trim()) {
      showToast('Enter a release version (e.g. v1.2).', 'error');
      return;
    }
    const snapshot = publishExperience({
      experienceId: experience.id,
      version: pubVersion.trim(),
      visibility: pubVisibility,
      releaseNotes:
        pubNotes.trim() ||
        'Calibrated camera presets, lighting exposure, and hotspots for client delivery.',
      publishedBy: activeProfile.name,
    });
    if (snapshot) {
      setPubNotes('');
      showToast(
        `Published ${snapshot.version} (${snapshot.shareCode}) — now live in Client Portal.`,
        'success'
      );
    }
  };

  return (
    <Drawer
      open={Boolean(experience)}
      onClose={onClose}
      title={experience.title}
      description={`${project ? `${project.code} · ${project.title}` : experience.projectId} · Engine: ${experience.engine}`}
      footer={
        <>
          <Link href={experience.viewerRoute}>
            <Button variant="secondary" size="sm">
              Client Viewer
              <ExternalLink className="w-3.5 h-3.5" />
            </Button>
          </Link>
          <Link href={experience.editorRoute}>
            <Button size="sm">
              Open Authoring Editor
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </>
      }
    >
      <div className="space-y-5">
        {/* Strict Authoring vs Viewer Separation Strip */}
        <Surface padding="sm" elevated className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-[var(--vz-text-secondary)]">
            <span className="font-mono text-[var(--vz-accent)]">{experience.serviceKey}</span> ·{' '}
            {experience.publishHistory.length} publish snapshot
            {experience.publishHistory.length === 1 ? '' : 's'}
          </div>
          <StatusLabel
            tone={
              experience.status === 'published'
                ? 'success'
                : experience.status === 'staging'
                ? 'warning'
                : 'neutral'
            }
            label={formatLabel(experience.status)}
          />
        </Surface>

        <Tabs
          activeId={activeTab}
          onChange={(id) => setActiveTab(id as 'config' | 'publish')}
          items={[
            { id: 'config', label: 'Experience Config & Hotspots' },
            {
              id: 'publish',
              label: 'Publish & Version History',
              count: experience.publishHistory.length,
            },
          ]}
        />

        {activeTab === 'config' ? (
          <div className="space-y-6">
            <form onSubmit={handleSaveConfig} className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--vz-text-primary)]">
                <Sliders className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
                <span>Camera, Lighting &amp; Viewer Controls</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <Input
                  id="cfg-cam"
                  label="Initial Camera Preset"
                  value={cameraPresetName}
                  onChange={(e) => setCameraPresetName(e.target.value)}
                />
                <Select
                  id="cfg-env"
                  label="Environment Lighting"
                  value={environmentPreset}
                  onChange={(e) =>
                    setEnvironmentPreset(e.target.value as ExperienceConfig['environmentPreset'])
                  }
                  options={[
                    { value: 'studio_daylight', label: 'Studio Daylight' },
                    { value: 'golden_hour', label: 'Golden Hour' },
                    { value: 'dusk_architectural', label: 'Dusk Architectural' },
                    { value: 'neutral_gallery', label: 'Neutral Gallery' },
                  ]}
                />
                <Input
                  id="cfg-exp"
                  type="number"
                  min={0.4}
                  max={2.0}
                  step={0.02}
                  label="Exposure (EV)"
                  value={exposure}
                  onChange={(e) => setExposure(e.target.value)}
                />
                <Input
                  id="cfg-fov"
                  type="number"
                  min={30}
                  max={110}
                  label="Field of View (°)"
                  value={fov}
                  onChange={(e) => setFov(e.target.value)}
                />
              </div>

              <Input
                id="cfg-url"
                label="Entry Scene / Package Path"
                value={entrySceneUrl}
                onChange={(e) => setEntrySceneUrl(e.target.value)}
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                {[
                  {
                    label: 'Auto Rotate',
                    value: autoRotate,
                    toggle: () => setAutoRotate((v) => !v),
                  },
                  {
                    label: 'Floorplan Overlay',
                    value: showFloorplanOverlay,
                    toggle: () => setShowFloorplanOverlay((v) => !v),
                  },
                  {
                    label: 'Measurements',
                    value: allowMeasurements,
                    toggle: () => setAllowMeasurements((v) => !v),
                  },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={opt.toggle}
                    className={`p-2.5 rounded-[var(--vz-radius-sm)] border text-xs font-medium text-left flex items-center justify-between transition-colors cursor-pointer ${
                      opt.value
                        ? 'border-[var(--vz-accent)] bg-[var(--vz-accent-subtle)] text-[var(--vz-text-primary)]'
                        : 'border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] text-[var(--vz-text-secondary)]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {opt.value && <Check className="w-3.5 h-3.5 text-[var(--vz-accent)]" />}
                  </button>
                ))}
              </div>

              <div className="flex justify-end">
                <Button type="submit" size="sm">
                  <Save className="w-3.5 h-3.5" />
                  Save Experience Config
                </Button>
              </div>
            </form>

            {/* Spatial Hotspots Editor */}
            <div className="space-y-3 pt-4 border-t border-[var(--vz-border)]">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--vz-text-primary)]">
                  <MapPin className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
                  Spatial Hotspots ({hotspots.length})
                </span>
                <span className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
                  Synced to Client Viewer
                </span>
              </div>

              {hotspots.length > 0 && (
                <div className="divide-y divide-[var(--vz-border)] rounded-[var(--vz-radius-md)] border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)]">
                  {hotspots.map((hs) => (
                    <div
                      key={hs.id}
                      className="p-3 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[var(--vz-text-primary)]">
                          {hs.label}
                        </div>
                        <div className="text-[11px] text-[var(--vz-text-secondary)] mt-0.5">
                          {hs.description}
                        </div>
                        <div className="text-[10px] font-mono text-[var(--vz-text-tertiary)] mt-0.5">
                          {formatLabel(hs.category)} · [{hs.position.join(', ')}]
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveHotspot(hs.id)}
                        aria-label={`Remove ${hs.label}`}
                        className="p-1.5 rounded-[var(--vz-radius-sm)] text-[var(--vz-text-tertiary)] hover:text-[var(--vz-danger)] hover:bg-[var(--vz-danger)]/10 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="p-3.5 rounded-[var(--vz-radius-md)] border border-dashed border-[var(--vz-border-strong)] space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={hsLabel}
                    onChange={(e) => setHsLabel(e.target.value)}
                    placeholder="Hotspot label"
                    className="sm:col-span-2 h-9 px-2.5 rounded-[var(--vz-radius-sm)] bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-xs text-[var(--vz-text-primary)]"
                  />
                  <select
                    value={hsCategory}
                    onChange={(e) =>
                      setHsCategory(e.target.value as ExperienceHotspot['category'])
                    }
                    className="h-9 px-2.5 rounded-[var(--vz-radius-sm)] bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-xs text-[var(--vz-text-primary)]"
                  >
                    <option value="architecture">Architecture</option>
                    <option value="material">Material</option>
                    <option value="lighting">Lighting</option>
                    <option value="navigation">Navigation</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={hsDesc}
                    onChange={(e) => setHsDesc(e.target.value)}
                    placeholder="Short architectural description..."
                    className="flex-1 h-9 px-2.5 rounded-[var(--vz-radius-sm)] bg-[var(--vz-bg-canvas)] border border-[var(--vz-border)] text-xs text-[var(--vz-text-primary)]"
                  />
                  <Button type="button" size="sm" variant="secondary" onClick={handleAddHotspot}>
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </Button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Publish New Version Form */}
            <Surface padding="md" elevated className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--vz-text-primary)]">
                <Rocket className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
                <span>Promote New Publish Snapshot</span>
              </div>
              <form onSubmit={handlePublish} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    id="pub-ver"
                    label="Version Tag"
                    required
                    placeholder="e.g. v1.2"
                    value={pubVersion}
                    onChange={(e) => setPubVersion(e.target.value)}
                  />
                  <Select
                    id="pub-vis"
                    label="Visibility Scope"
                    value={pubVisibility}
                    onChange={(e) =>
                      setPubVisibility(e.target.value as PublishSnapshot['visibility'])
                    }
                    options={[
                      { value: 'client_portal', label: 'Client Portal Only' },
                      { value: 'private_code', label: 'Private Access Code' },
                      { value: 'public_showcase', label: 'Public Showcase Hub' },
                    ]}
                  />
                </div>
                <Textarea
                  id="pub-notes"
                  label="Release Notes"
                  placeholder="Summarize shader refinements, LOD compression, or camera preset updates..."
                  value={pubNotes}
                  onChange={(e) => setPubNotes(e.target.value)}
                />
                <Button type="submit" size="sm">
                  <Rocket className="w-3.5 h-3.5" />
                  Publish Snapshot Live
                </Button>
              </form>
            </Surface>

            {/* Version History */}
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-[var(--vz-text-primary)]">
                Published Snapshots ({experience.publishHistory.length})
              </div>
              {experience.publishHistory.length === 0 ? (
                <p className="text-xs text-[var(--vz-text-tertiary)]">
                  No snapshots published yet. Promote your first version above to generate a live
                  share code for the Client Portal.
                </p>
              ) : (
                <div className="divide-y divide-[var(--vz-border)] rounded-[var(--vz-radius-md)] border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)]">
                  {experience.publishHistory.map((snap) => (
                    <div key={snap.id} className="p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-[var(--vz-accent)]">
                            {snap.version}
                          </span>
                          <span className="font-mono text-[11px] text-[var(--vz-text-tertiary)]">
                            {snap.shareCode}
                          </span>
                        </div>
                        <StatusLabel
                          tone={snap.isActive ? 'success' : 'neutral'}
                          label={snap.isActive ? 'Active' : 'Archived'}
                        />
                      </div>
                      <p className="text-xs text-[var(--vz-text-secondary)]">
                        {snap.releaseNotes}
                      </p>
                      <div className="text-[11px] font-mono text-[var(--vz-text-tertiary)]">
                        {formatLabel(snap.visibility)} · By {snap.publishedBy} ·{' '}
                        {new Date(snap.publishedAt).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Drawer>
  );
}
