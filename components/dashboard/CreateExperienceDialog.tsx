'use client';

import React, { useState } from 'react';
import { useFrontendData } from '@/components/providers/FrontendDataProvider';
import { useAppStore } from '@/lib/store';
import type {
  CanonicalServiceKey,
  Experience,
  ExperienceRuntimeEngine,
} from '@/lib/frontend/types';
import { Button, Dialog, Input, Select } from '@/components/ui';
import { FolderArchive, Plus } from 'lucide-react';

const XR_SERVICE_ENGINE_MAP: Record<CanonicalServiceKey, ExperienceRuntimeEngine> = {
  'still-renders': 'playcanvas',
  'walkthrough-animation': 'playcanvas',
  webxr: 'playcanvas',
  webar: 'webar-model-viewer',
  'virtual-reality': 'vr-native-link',
  'virtual-tour': 'marzipano',
  vizsplat: 'supersplat',
};

export function CreateExperienceDialog({
  open,
  onClose,
  defaultProjectId,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  defaultProjectId?: string;
  onCreated?: (exp: Experience) => void;
}) {
  const { state, createExperience } = useFrontendData();
  const { showToast } = useAppStore();

  const [projectId, setProjectId] = useState(
    defaultProjectId || state.projects[0]?.id || ''
  );
  const [serviceKey, setServiceKey] = useState<CanonicalServiceKey>('webxr');
  const [engine, setEngine] = useState<ExperienceRuntimeEngine>('playcanvas');
  const [title, setTitle] = useState('');

  const handleServiceChange = (next: CanonicalServiceKey) => {
    setServiceKey(next);
    setEngine(XR_SERVICE_ENGINE_MAP[next] || 'playcanvas');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const project = state.projects.find((p) => p.id === projectId) || state.projects[0];
    if (!project || !title.trim()) {
      showToast('Select a project and enter an experience title.', 'error');
      return;
    }

    const matchedService =
      project.services.find((s) => s.serviceKey === serviceKey) || project.services[0];

    const created = createExperience({
      projectId: project.id,
      projectServiceId: matchedService?.id || `svc-${serviceKey}`,
      serviceKey,
      title: title.trim(),
      engine,
    });

    showToast(`Initialized draft experience "${created.title}".`, 'success');
    setTitle('');
    onCreated?.(created);
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Initialize XR Experience Draft"
      description="Bind a new interactive WebXR, WebAR, Virtual Reality, 360° Virtual Tour, or VizSplat build to a Project Service."
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" type="submit" form="create-experience-form">
            <Plus className="w-3.5 h-3.5" />
            Create Draft
          </Button>
        </>
      }
    >
      <form id="create-experience-form" onSubmit={handleSubmit} className="space-y-4">
        <Select
          id="exp-proj"
          label="Commission (Project)"
          value={projectId}
          onChange={(e) => setProjectId(e.target.value)}
          options={state.projects.map((p) => ({
            value: p.id,
            label: `${p.code} · ${p.title}`,
          }))}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Select
            id="exp-svc"
            label="XR World Service"
            value={serviceKey}
            onChange={(e) => handleServiceChange(e.target.value as CanonicalServiceKey)}
            options={[
              { value: 'webxr', label: 'WebXR Interactive Spaces' },
              { value: 'webar', label: 'WebAR Spatial Placement' },
              { value: 'virtual-reality', label: 'Virtual Reality Walkthrough' },
              { value: 'virtual-tour', label: '360° Virtual Tour' },
              { value: 'vizsplat', label: 'VizSplat (Gaussian Splatting)' },
            ]}
          />
          <Select
            id="exp-eng"
            label="Runtime Engine"
            value={engine}
            onChange={(e) => setEngine(e.target.value as ExperienceRuntimeEngine)}
            options={[
              { value: 'playcanvas', label: 'PlayCanvas WebXR' },
              { value: 'supersplat', label: 'SuperSplat / VizSplat' },
              { value: 'marzipano', label: 'Marzipano 360°' },
              { value: 'pano2vr', label: 'Pano2VR Package' },
              { value: 'webar-model-viewer', label: 'WebAR Model Viewer' },
              { value: 'vr-native-link', label: 'VR Native Headset Link' },
            ]}
          />
        </div>

        <Input
          id="exp-title"
          label="Experience Title"
          required
          placeholder="e.g. Obsidian Pavilion — Twilight Courtyard WebXR"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </form>
    </Dialog>
  );
}

export function RegisterPano2VrDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { state, registerTourPackage } = useFrontendData();
  const { showToast } = useAppStore();

  const [projectId, setProjectId] = useState(state.projects[0]?.id || '');
  const [title, setTitle] = useState('');
  const [entryFile, setEntryFile] = useState('index.html');
  const [fileCount, setFileCount] = useState('148');
  const [sizeMb, setSizeMb] = useState('84');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId || !title.trim()) {
      showToast('Select a project and enter a Pano2VR package title.', 'error');
      return;
    }

    const pkg = registerTourPackage({
      projectId,
      title: title.trim(),
      entryFile: entryFile.trim() || 'index.html',
      fileCount: Math.max(1, Number(fileCount) || 100),
      totalBytes: Math.round(Math.max(1, Number(sizeMb) || 50) * 1024 * 1024),
    });

    showToast(`Registered Pano2VR package "${pkg.title}" (${pkg.entryFile}).`, 'success');
    setTitle('');
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Register Pano2VR HTML5 Package"
      description="Register an exported Pano2VR multi-resolution tour bundle for direct playback inside VizTR Virtual Tour delivery."
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" type="submit" form="register-pano2vr-form">
            <FolderArchive className="w-3.5 h-3.5" />
            Register Package
          </Button>
        </>
      }
    >
      <form id="register-pano2vr-form" onSubmit={handleSubmit} className="space-y-4">
        <Select
          id="p2vr-proj"
          label="Commission"
          value={projectId}
          onChange={(e) => setProjectId(e.target.value)}
          options={state.projects.map((p) => ({
            value: p.id,
            label: `${p.code} · ${p.title}`,
          }))}
        />
        <Input
          id="p2vr-title"
          label="Package Title"
          required
          placeholder="e.g. Aurelia Waterfront 24-Node Pano2VR Tour"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            id="p2vr-entry"
            label="Entry File"
            value={entryFile}
            onChange={(e) => setEntryFile(e.target.value)}
          />
          <Input
            id="p2vr-files"
            type="number"
            min={1}
            label="Tile / File Count"
            value={fileCount}
            onChange={(e) => setFileCount(e.target.value)}
          />
          <Input
            id="p2vr-size"
            type="number"
            min={1}
            label="Bundle Size (MB)"
            value={sizeMb}
            onChange={(e) => setSizeMb(e.target.value)}
          />
        </div>
      </form>
    </Dialog>
  );
}
