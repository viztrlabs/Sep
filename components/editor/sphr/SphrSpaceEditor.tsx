'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Box,
  Check,
  Code2,
  Compass,
  Copy,
  Crosshair,
  Download,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Layers,
  Link2,
  Loader2,
  Lock,
  MapPin,
  Plus,
  Save,
  Share2,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  type SphrSpaceConfig,
  type SphrSplatItem,
  type SphrNodeItem,
  type SphrNodeLink,
  type SphrTagItem,
  CANONICAL_SPHR_SPACES,
} from '@/lib/bootstrap';
import SphrApp from '@/components/SphrApp';
import { createClient, isSupabaseBrowserAuthReady } from '@/lib/supabase/client';
import {
  SPACES_ASSETS_BUCKET,
  uploadSpaceAsset,
  type SpaceAssetLayer,
  type SpaceAssetUploadResult,
} from '@/lib/supabase/storage-upload';
import { generatePasscodeSalt, hashSpacePasscode } from '@/lib/xr/passcode';

export interface SphrSpaceEditorProps {
  initialConfig?: SphrSpaceConfig;
  experienceId?: string;
  slug?: string;
}

interface AssetUploadDropzoneProps {
  spaceId: string;
  layer: SpaceAssetLayer;
  accept: string;
  title: string;
  subtitle: string;
  onUploaded: (result: SpaceAssetUploadResult) => void;
  compact?: boolean;
}

function AssetUploadDropzone({
  spaceId,
  layer,
  accept,
  title,
  subtitle,
  onUploaded,
  compact = false,
}: AssetUploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [lastUploadedName, setLastUploadedName] = useState<string | null>(null);

  const processFile = useCallback(
    async (file: File) => {
      setUploadError(null);
      setUploading(true);
      setProgress(4);

      const res = await uploadSpaceAsset({
        file,
        spaceId,
        layer,
        onProgress: (pct) => setProgress(pct),
      });

      setUploading(false);
      if (!res.ok) {
        setUploadError(res.error || 'Upload failed.');
        setProgress(0);
        return;
      }

      setLastUploadedName(res.fileName);
      setProgress(100);
      onUploaded(res);
    },
    [spaceId, layer, onUploaded]
  );

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (uploading) return;
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      void processFile(droppedFile);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      void processFile(selected);
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-1.5">
      <div
        role="button"
        tabIndex={0}
        onClick={() => !uploading && inputRef.current?.click()}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!uploading) setIsDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(false);
        }}
        onDrop={handleDrop}
        className={`rounded-xl border border-dashed transition-colors cursor-pointer ${
          compact ? 'px-3 py-2.5' : 'p-4'
        } ${
          isDragging
            ? 'border-[#63D7E8] bg-[#63D7E8]/12'
            : 'border-white/20 bg-black/35 hover:border-[#63D7E8]/60 hover:bg-white/[0.04]'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#63D7E8]/15 border border-[#63D7E8]/30 flex items-center justify-center shrink-0 text-[#63D7E8]">
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold text-white truncate">
              {uploading ? `Uploading to ${SPACES_ASSETS_BUCKET} (${progress}%)` : title}
            </div>
            <div className="text-[10px] text-neutral-400 truncate">
              {lastUploadedName && !uploading ? `Uploaded: ${lastUploadedName}` : subtitle}
            </div>
          </div>
        </div>

        {uploading && (
          <div className="mt-2.5 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-[#63D7E8] transition-all duration-150"
              style={{ width: `${Math.max(6, progress)}%` }}
            />
          </div>
        )}
      </div>

      {uploadError && (
        <p className="text-[10px] font-mono text-rose-400 leading-snug">{uploadError}</p>
      )}
    </div>
  );
}

export default function SphrSpaceEditor({
  initialConfig = CANONICAL_SPHR_SPACES['nordic-pavilion'],
  experienceId,
  slug = 'nordic-pavilion',
}: SphrSpaceEditorProps) {
  const [config, setConfig] = useState<SphrSpaceConfig>(initialConfig);
  const [activeTab, setActiveTab] = useState<'meta' | 'mesh' | 'splats' | 'nodes' | 'tags' | 'json'>('meta');
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Visual click-to-place Mattertag authoring state
  const [dropPinMode, setDropPinMode] = useState(false);
  const [selectedTagId, setSelectedTagId] = useState<string | null>(null);
  const [pendingFocusTagId, setPendingFocusTagId] = useState<string | null>(null);
  const tagTitleInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const tagCardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Multi-node link composer drafts keyed by source node uuid
  const [nodeLinkDrafts, setNodeLinkDrafts] = useState<
    Record<string, { targetUuid: string; label: string; bidirectional: boolean }>
  >({});

  // Share & Embed modal state
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareOrigin, setShareOrigin] = useState('');
  const [embedCopied, setEmbedCopied] = useState(false);
  const [passcodeDraft, setPasscodeDraft] = useState('');
  const [passcodeSaving, setPasscodeSaving] = useState(false);
  const [passcodeFeedback, setPasscodeFeedback] = useState<string | null>(null);

  const space = config.space;
  const spaceData = space.space_data;
  const spaceId = space.id || slug || 'nordic-pavilion';
  const targetSlug = (slug || config.space.id || 'nordic-pavilion')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-');
  const isPublished = space.sharing?.isPublished !== false;
  const isPasswordProtected = Boolean(space.sharing?.passwordProtected);
  const hasPasscodeHash = Boolean(space.sharing?.passwordHash && space.sharing?.passwordSalt);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.origin) {
      setShareOrigin(window.location.origin);
    }
  }, []);

  const embedUrl = `${shareOrigin || 'https://viztr.app'}/experience/${targetSlug}?embed=true`;
  const embedSnippet = `<iframe src="${embedUrl}" width="100%" height="600" frameborder="0" allow="xr-spatial-tracking; accelerometer; gyroscope; fullscreen" allowfullscreen></iframe>`;

  // Scroll to and focus newly created or clicked tag card once the Tags drawer renders
  useEffect(() => {
    if (!pendingFocusTagId || activeTab !== 'tags') return;
    const card = tagCardRefs.current[pendingFocusTagId];
    const input = tagTitleInputRefs.current[pendingFocusTagId];
    if (card) {
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    if (input) {
      input.focus();
      input.select();
      setPendingFocusTagId(null);
    }
  }, [pendingFocusTagId, activeTab, spaceData.tags]);

  const handleUpdateMeta = (field: string, value: string) => {
    setConfig((prev) => ({
      ...prev,
      space: {
        ...prev.space,
        [field]: value,
      },
    }));
  };

  const handleUpdateMesh = useCallback((meshUrl: string) => {
    setConfig((prev) => ({
      ...prev,
      space: {
        ...prev.space,
        mesh: meshUrl,
        space_data: {
          ...prev.space.space_data,
          sceneGraph: meshUrl
            ? [
                {
                  id: 'architecture-core',
                  type: 'mesh',
                  file: meshUrl,
                  raycast: true,
                  visible: true,
                },
              ]
            : [],
        },
      },
    }));
  }, []);

  const handleAddSplat = useCallback((url = '/splats/pavilion-site.spz', fileType = 'spz') => {
    const newSplat: SphrSplatItem = {
      id: `splat-${Date.now().toString(36)}`,
      url,
      fileType,
      scale: 1.0,
      lod: true,
    };
    setConfig((prev) => ({
      ...prev,
      space: {
        ...prev.space,
        space_data: {
          ...prev.space.space_data,
          splats: [...(prev.space.space_data.splats || []), newSplat],
        },
      },
    }));
  }, []);

  const handleReplaceSplatUrl = useCallback((idx: number, url: string, fileType?: string) => {
    setConfig((prev) => {
      const copy = [...(prev.space.space_data.splats || [])];
      if (!copy[idx]) return prev;
      copy[idx] = {
        ...copy[idx],
        url,
        ...(fileType ? { fileType } : {}),
      };
      return {
        ...prev,
        space: {
          ...prev.space,
          space_data: {
            ...prev.space.space_data,
            splats: copy,
          },
        },
      };
    });
  }, []);

  const handleRemoveSplat = (idx: number) => {
    setConfig((prev) => {
      const copy = [...(prev.space.space_data.splats || [])];
      copy.splice(idx, 1);
      return {
        ...prev,
        space: {
          ...prev.space,
          space_data: {
            ...prev.space.space_data,
            splats: copy,
          },
        },
      };
    });
  };

  const handleAddNode = useCallback((imageUrl = '/images/viztr/hero-pavilion.jpg', title = 'New Viewpoint') => {
    const newNode: SphrNodeItem = {
      uuid: `node-${Date.now().toString(36)}`,
      image: imageUrl,
      title,
      position: { x: 0, y: 1.6, z: 0 },
      lookAt: { x: 0, y: 1.6, z: -2 },
      floorY: 0,
    };
    setConfig((prev) => ({
      ...prev,
      space: {
        ...prev.space,
        space_data: {
          ...prev.space.space_data,
          nodes: [...(prev.space.space_data.nodes || []), newNode],
        },
      },
    }));
  }, []);

  const handleReplaceNodeImage = useCallback((idx: number, imageUrl: string) => {
    setConfig((prev) => {
      const copy = [...(prev.space.space_data.nodes || [])];
      if (!copy[idx]) return prev;
      copy[idx] = { ...copy[idx], image: imageUrl };
      return {
        ...prev,
        space: {
          ...prev.space,
          space_data: {
            ...prev.space.space_data,
            nodes: copy,
          },
        },
      };
    });
  }, []);

  const handleRemoveNode = (idx: number) => {
    setConfig((prev) => {
      const existing = prev.space.space_data.nodes || [];
      const removedUuid = existing[idx]?.uuid;
      const copy = existing
        .filter((_, i) => i !== idx)
        .map((n) => ({
          ...n,
          links: (n.links || []).filter((lnk) => lnk.targetUuid !== removedUuid),
        }));
      return {
        ...prev,
        space: {
          ...prev.space,
          space_data: {
            ...prev.space.space_data,
            nodes: copy,
          },
        },
      };
    });
  };

  const handleUpdateNodePosition = useCallback(
    (idx: number, axis: 'x' | 'y' | 'z', value: number) => {
      setConfig((prev) => {
        const copy = [...(prev.space.space_data.nodes || [])];
        const target = copy[idx];
        if (!target) return prev;
        const currentPos = target.position || { x: 0, y: 1.6, z: 0 };
        copy[idx] = {
          ...target,
          position: {
            ...currentPos,
            [axis]: Number.isFinite(value) ? value : 0,
          },
        };
        return {
          ...prev,
          space: {
            ...prev.space,
            space_data: {
              ...prev.space.space_data,
              nodes: copy,
            },
          },
        };
      });
    },
    []
  );

  const handleAddNodeLink = useCallback(
    (sourceUuid: string, targetUuid: string, label: string, bidirectional: boolean) => {
      if (!targetUuid || sourceUuid === targetUuid) return;
      setConfig((prev) => {
        const nodes = [...(prev.space.space_data.nodes || [])];
        const sourceIdx = nodes.findIndex((n) => n.uuid === sourceUuid);
        const targetIdx = nodes.findIndex((n) => n.uuid === targetUuid);
        if (sourceIdx === -1 || targetIdx === -1) return prev;

        const sourceNode = nodes[sourceIdx];
        const targetNode = nodes[targetIdx];
        const existingSourceLinks = sourceNode.links || [];

        if (!existingSourceLinks.some((lnk) => lnk.targetUuid === targetUuid)) {
          const forwardLink: SphrNodeLink = {
            id: `link-${sourceUuid}-${targetUuid}-${Date.now().toString(36)}`,
            targetUuid,
            label: label.trim() || `To ${targetNode.title || targetNode.uuid}`,
          };
          nodes[sourceIdx] = {
            ...sourceNode,
            links: [...existingSourceLinks, forwardLink],
          };
        }

        if (bidirectional) {
          const existingTargetLinks = targetNode.links || [];
          if (!existingTargetLinks.some((lnk) => lnk.targetUuid === sourceUuid)) {
            const reverseLink: SphrNodeLink = {
              id: `link-${targetUuid}-${sourceUuid}-${Date.now().toString(36)}`,
              targetUuid: sourceUuid,
              label: `Back to ${sourceNode.title || sourceNode.uuid}`,
            };
            nodes[targetIdx] = {
              ...targetNode,
              links: [...existingTargetLinks, reverseLink],
            };
          }
        }

        return {
          ...prev,
          space: {
            ...prev.space,
            space_data: {
              ...prev.space.space_data,
              nodes,
            },
          },
        };
      });
      setStatusMessage('Linked room viewpoints for smooth transition');
    },
    []
  );

  const handleRemoveNodeLink = useCallback((sourceUuid: string, linkId: string) => {
    setConfig((prev) => {
      const nodes = (prev.space.space_data.nodes || []).map((node) => {
        if (node.uuid !== sourceUuid) return node;
        return {
          ...node,
          links: (node.links || []).filter((lnk) => lnk.id !== linkId),
        };
      });
      return {
        ...prev,
        space: {
          ...prev.space,
          space_data: {
            ...prev.space.space_data,
            nodes,
          },
        },
      };
    });
  }, []);

  const createAndFocusTag = useCallback(
    (coords: [number, number, number], discipline: string, defaultTitle = 'New Tag') => {
      const id = `tag-${Date.now()}`;
      setConfig((prev) => {
        const existing = prev.space.space_data.tags || [];
        const newTag: SphrTagItem = {
          id,
          position: coords,
          title: defaultTitle,
          text: '',
          linkUrl: '',
          mediaUrl: '',
          discipline,
        };
        return {
          ...prev,
          space: {
            ...prev.space,
            space_data: {
              ...prev.space.space_data,
              tags: [...existing, newTag],
            },
          },
        };
      });
      setActiveTab('tags');
      setSelectedTagId(id);
      setPendingFocusTagId(id);
    },
    []
  );

  const handleAddTag = () => {
    createAndFocusTag([0, 1.5, -2], 'webxr', 'Architectural Hotspot');
  };

  const handleViewportPlaceTag = useCallback(
    (coords: [number, number, number], surfaceType: 'mesh' | 'panorama') => {
      const discipline = surfaceType === 'panorama' ? 'virtual-tour' : 'webxr';
      createAndFocusTag(coords, discipline);
      setStatusMessage(
        `Placed Mattertag on ${surfaceType} at [${coords.map((v) => v.toFixed(2)).join(', ')}]`
      );
      setSaveStatus('idle');
    },
    [createAndFocusTag]
  );

  const handleViewportSelectTag = useCallback((tag: SphrTagItem | null) => {
    if (!tag) {
      setSelectedTagId(null);
      return;
    }
    setActiveTab('tags');
    setSelectedTagId(tag.id);
    setPendingFocusTagId(tag.id);
  }, []);

  const handleUpdateTag = useCallback((tagId: string, patch: Partial<SphrTagItem>) => {
    setConfig((prev) => {
      const updated = (prev.space.space_data.tags || []).map((t) =>
        t.id === tagId ? { ...t, ...patch } : t
      );
      return {
        ...prev,
        space: {
          ...prev.space,
          space_data: {
            ...prev.space.space_data,
            tags: updated,
          },
        },
      };
    });
  }, []);

  const handleRemoveTag = useCallback((tagId: string) => {
    setConfig((prev) => ({
      ...prev,
      space: {
        ...prev.space,
        space_data: {
          ...prev.space.space_data,
          tags: (prev.space.space_data.tags || []).filter((t) => t.id !== tagId),
        },
      },
    }));
    setSelectedTagId((prev) => (prev === tagId ? null : prev));
    setStatusMessage('Deleted Mattertag from scene');
    setSaveStatus('idle');
  }, []);

  // Keyboard hotkeys: Escape closes modal / exits Pin Hotspot mode; Delete removes selected Mattertag
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (shareModalOpen) {
          setShareModalOpen(false);
          return;
        }
        if (dropPinMode) {
          setDropPinMode(false);
        }
        return;
      }

      if (e.key === 'Delete' && selectedTagId && !shareModalOpen) {
        const active = document.activeElement as HTMLElement | null;
        const tagName = active?.tagName?.toLowerCase();
        const isEditable =
          tagName === 'input' ||
          tagName === 'textarea' ||
          tagName === 'select' ||
          Boolean(active?.isContentEditable);
        if (!isEditable) {
          e.preventDefault();
          handleRemoveTag(selectedTagId);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dropPinMode, shareModalOpen, selectedTagId, handleRemoveTag]);

  const handleTogglePublished = (nextPublished: boolean) => {
    setConfig((prev) => ({
      ...prev,
      space: {
        ...prev.space,
        sharing: {
          ...prev.space.sharing,
          isPublished: nextPublished,
        },
      },
    }));
  };

  const handleTogglePasswordProtection = (nextProtected: boolean) => {
    setPasscodeFeedback(null);
    setConfig((prev) => ({
      ...prev,
      space: {
        ...prev.space,
        sharing: {
          ...prev.space.sharing,
          passwordProtected: nextProtected,
          ...(nextProtected ? {} : { passwordSalt: undefined, passwordHash: undefined }),
        },
      },
    }));
  };

  const handleApplyPasscode = async () => {
    const trimmed = passcodeDraft.trim();
    if (trimmed.length < 4) {
      setPasscodeFeedback('Passcode must be at least 4 characters.');
      return;
    }
    setPasscodeSaving(true);
    setPasscodeFeedback(null);
    try {
      const salt = generatePasscodeSalt();
      const hash = await hashSpacePasscode(trimmed, salt);
      setConfig((prev) => ({
        ...prev,
        space: {
          ...prev.space,
          sharing: {
            ...prev.space.sharing,
            passwordProtected: true,
            passwordSalt: salt,
            passwordHash: hash,
          },
        },
      }));
      setPasscodeDraft('');
      setPasscodeFeedback('Passcode protected (salted SHA-256 hash stored). Click Save & Sync to publish.');
    } catch {
      setPasscodeFeedback('Unable to hash passcode in this browser.');
    } finally {
      setPasscodeSaving(false);
    }
  };

  const handleCopyEmbedSnippet = async () => {
    try {
      await navigator.clipboard.writeText(embedSnippet);
      setEmbedCopied(true);
      setTimeout(() => setEmbedCopied(false), 2200);
    } catch {
      setStatusMessage('Copy failed — select the embed code manually.');
    }
  };

  // Persist SPHR Space & Mattertags to Supabase experiences + experience_configs (or local workspace fallback)
  const handleSaveToSupabase = async () => {
    try {
      setSaveStatus('saving');
      setStatusMessage('Publishing SPHR Space & Mattertags…');

      const publishFlag = config.space.sharing?.isPublished !== false;

      // Sanitize empty optional strings before persisting
      const cleanedConfig: SphrSpaceConfig = {
        ...config,
        space: {
          ...config.space,
          sharing: {
            isPublished: publishFlag,
            passwordProtected: Boolean(config.space.sharing?.passwordProtected),
            ...(config.space.sharing?.passwordProtected &&
            config.space.sharing?.passwordSalt &&
            config.space.sharing?.passwordHash
              ? {
                  passwordSalt: config.space.sharing.passwordSalt,
                  passwordHash: config.space.sharing.passwordHash,
                }
              : {}),
          },
          space_data: {
            ...config.space.space_data,
            tags: (config.space.space_data.tags || []).map((t) => ({
              ...t,
              title: t.title.trim() || 'Mattertag',
              text: t.text.trim(),
              mediaUrl: t.mediaUrl?.trim() || undefined,
              linkUrl: t.linkUrl?.trim() || undefined,
            })),
          },
        },
      };

      if (!isSupabaseBrowserAuthReady()) {
        const res = await fetch('/api/backend/workspace', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'publish_sphr_space',
            payload: {
              slug: targetSlug,
              config: cleanedConfig,
              isPublished: publishFlag,
            },
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json?.success) {
          throw new Error(json?.error || 'Failed to publish SPHR space.');
        }
        setConfig(json.config || cleanedConfig);
        setSaveStatus('saved');
        setStatusMessage(
          `Published SPHR space (${cleanedConfig.space.space_data.tags?.length || 0} Mattertags saved)`
        );
        setTimeout(() => setSaveStatus('idle'), 3500);
        return;
      }

      const supabase = createClient();

      const basePayload: Record<string, unknown> = {
        ...(experienceId ? { id: experienceId } : {}),
        slug: targetSlug,
        title: cleanedConfig.space.title,
        status: publishFlag ? 'published' : 'draft',
        published_at: publishFlag ? new Date().toISOString() : null,
        service_slug: 'webxr',
        metadata: {
          sphr: cleanedConfig,
          config: cleanedConfig,
          title: cleanedConfig.space.title,
          is_published: publishFlag,
          password_protected: Boolean(cleanedConfig.space.sharing?.passwordProtected),
          tagsCount: cleanedConfig.space.space_data.tags?.length || 0,
        },
      };

      // Write both `config` JSONB column and `metadata` when present; fallback if schema omits `config`
      let { data: exp, error: expErr } = await supabase
        .from('experiences')
        .upsert({ ...basePayload, config: cleanedConfig }, { onConflict: 'slug' })
        .select('id')
        .single();

      if (expErr && /column.*config|PGRST204|42703/i.test(`${expErr.code || ''} ${expErr.message || ''}`)) {
        const retry = await supabase
          .from('experiences')
          .upsert(basePayload, { onConflict: 'slug' })
          .select('id')
          .single();
        exp = retry.data;
        expErr = retry.error;
      }

      if (expErr) throw expErr;

      if (exp?.id) {
        let { error: cfgErr } = await supabase.from('experience_configs').upsert(
          {
            experience_id: exp.id,
            config: cleanedConfig,
          },
          { onConflict: 'experience_id' }
        );
        if (cfgErr && /column.*config|PGRST204|42703/i.test(`${cfgErr.code || ''} ${cfgErr.message || ''}`)) {
          const retryCfg = await supabase.from('experience_configs').upsert(
            {
              experience_id: exp.id,
              scene_config: cleanedConfig,
              hotspots: cleanedConfig.space.space_data.tags || [],
            },
            { onConflict: 'experience_id' }
          );
          cfgErr = retryCfg.error;
        }
        if (cfgErr) throw cfgErr;
      }

      setConfig(cleanedConfig);
      setSaveStatus('saved');
      setStatusMessage(
        `Published to Supabase (${cleanedConfig.space.space_data.tags?.length || 0} Mattertags saved)`
      );
      setTimeout(() => setSaveStatus('idle'), 3500);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
            ? String((err as { message: unknown }).message)
            : 'Failed to sync with Supabase.';
      setSaveStatus('error');
      setStatusMessage(msg);
    }
  };

  // Export bootstrap.json
  const handleExportJson = () => {
    const jsonStr = JSON.stringify(config, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${config.space.id}.bootstrap.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="h-screen bg-[#0A0D10] text-[#F3F0E9] flex flex-col overflow-hidden">
      {/* Top Navbar */}
      <header className="h-14 border-b border-white/10 bg-[#10141A] px-4 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/admin/dashboard"
            className="flex items-center gap-1.5 text-xs font-mono text-neutral-400 hover:text-white transition-colors shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Dashboard</span>
          </Link>
          <div className="h-4 w-px bg-white/20 shrink-0" />
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[11px] font-mono text-[#63D7E8] font-bold whitespace-nowrap">
              SPHR /admin · Space Editor
            </span>
            <span className="text-xs text-neutral-400 truncate">({config.space.id})</span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {statusMessage && (
            <span
              className={`hidden md:inline text-xs font-mono px-2.5 py-1 rounded max-w-xs truncate ${
                saveStatus === 'error'
                  ? 'text-rose-400 bg-rose-500/10'
                  : saveStatus === 'saved'
                    ? 'text-emerald-400 bg-emerald-500/10'
                    : 'text-[#63D7E8] bg-[#63D7E8]/10'
              }`}
              title={statusMessage}
            >
              {statusMessage}
            </span>
          )}

          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-xs font-mono text-white transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">bootstrap.json</span>
          </button>

          <button
            type="button"
            onClick={() => setShareModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] text-xs font-mono text-white transition-colors cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5 text-[#63D7E8]" />
            <span>Share &amp; Embed</span>
          </button>

          <button
            type="button"
            onClick={handleSaveToSupabase}
            disabled={saveStatus === 'saving'}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#63D7E8] hover:bg-[#82E2F0] disabled:opacity-60 text-[#0A0D10] text-xs font-mono font-bold transition-colors cursor-pointer"
          >
            {saveStatus === 'saved' ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saveStatus === 'saving' ? 'Publishing…' : 'Publish Space'}</span>
          </button>

          <Link
            href={`/experience/${targetSlug}`}
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#63D7E8]/40 bg-[#63D7E8]/10 hover:bg-[#63D7E8]/20 text-[#63D7E8] text-xs font-mono transition-colors"
          >
            <span>Preview Client</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </header>

      {/* Editor Main Content: Split Pane */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Form Sidebar */}
        <aside className="w-[400px] border-r border-white/10 bg-[#0C1016] flex flex-col shrink-0 overflow-hidden">
          {/* Layer Sub-Navigation Tabs */}
          <div className="flex items-center border-b border-white/10 bg-[#10141A] px-2 overflow-x-auto shrink-0">
            {[
              { id: 'meta', label: 'Space', icon: Box },
              { id: 'mesh', label: 'Mesh', icon: Layers },
              { id: 'splats', label: 'Splats', icon: Sparkles },
              { id: 'nodes', label: 'Nodes', icon: Compass },
              { id: 'tags', label: `Tags (${spaceData.tags?.length || 0})`, icon: Tag },
              { id: 'json', label: 'JSON', icon: Download },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as typeof activeTab)}
                  className={`flex items-center gap-1.5 px-3 py-2.5 text-xs font-mono border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'border-[#63D7E8] text-[#63D7E8] font-bold bg-white/[0.03]'
                      : 'border-transparent text-neutral-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Tab Panel Content */}
          <div className="flex-1 p-4 overflow-y-auto space-y-4">
            {/* 1. Space Meta */}
            {activeTab === 'meta' && (
              <div className="space-y-4 text-xs font-mono">
                <div>
                  <label className="text-neutral-400 block mb-1">Space ID</label>
                  <input
                    type="text"
                    value={space.id ?? ''}
                    onChange={(e) => handleUpdateMeta('id', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-white"
                  />
                </div>
                <div>
                  <label className="text-neutral-400 block mb-1">Title</label>
                  <input
                    type="text"
                    value={space.title ?? ''}
                    onChange={(e) => handleUpdateMeta('title', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-white"
                  />
                </div>
                <div>
                  <label className="text-neutral-400 block mb-1">Discipline Type</label>
                  <select
                    value={space.type ?? 'hybrid'}
                    onChange={(e) => handleUpdateMeta('type', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#141922] border border-white/15 text-white"
                  >
                    <option value="hybrid">hybrid (Splat + Mesh + 360 Nodes)</option>
                    <option value="splat">splat (Gaussian Splat field)</option>
                    <option value="model">model (WebXR 3D Architecture)</option>
                    <option value="spaces">spaces (360 Equirectangular Tour)</option>
                  </select>
                </div>
              </div>
            )}

            {/* 2. Mesh & Dollhouse Layer */}
            {activeTab === 'mesh' && (
              <div className="space-y-4 text-xs font-mono">
                <p className="text-neutral-400">
                  Dollhouse geometry and 1:1 metric floor locomotion collider (.glb/.gltf).
                </p>

                <AssetUploadDropzone
                  spaceId={spaceId}
                  layer="mesh"
                  accept=".glb,.gltf"
                  title="Drop Dollhouse Mesh (.glb)"
                  subtitle={`Uploads to Supabase '${SPACES_ASSETS_BUCKET}' (direct & chunked)`}
                  onUploaded={(res) => {
                    handleUpdateMesh(res.publicUrl);
                    setStatusMessage(`Mesh uploaded (${res.uploadMode}): ${res.fileName}`);
                  }}
                />

                <div>
                  <label className="text-neutral-400 block mb-1">Primary Mesh URL</label>
                  <input
                    type="text"
                    value={space.mesh || ''}
                    onChange={(e) => handleUpdateMesh(e.target.value)}
                    placeholder="/models/nordic-pavilion.glb"
                    className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-white"
                  />
                </div>

                <div className="p-3 rounded-lg bg-white/[0.03] border border-white/10 space-y-1">
                  <div className="text-white font-semibold">Mesh Presets</div>
                  <button
                    type="button"
                    onClick={() => handleUpdateMesh('/models/nordic-pavilion.glb')}
                    className="text-[#63D7E8] text-[11px] block hover:underline cursor-pointer"
                  >
                    Load Nordic Architectural Pavilion (.glb)
                  </button>
                </div>
              </div>
            )}

            {/* 3. Splats Layer */}
            {activeTab === 'splats' && (
              <div className="space-y-4 text-xs font-mono">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-400">Gaussian Radiance Fields</span>
                  <button
                    type="button"
                    onClick={() => handleAddSplat()}
                    className="inline-flex items-center gap-1 text-[11px] text-[#63D7E8] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Add Splat
                  </button>
                </div>

                <AssetUploadDropzone
                  spaceId={spaceId}
                  layer="splat"
                  accept=".spz,.ply,.splat,.ksplat,.sog"
                  title="Drop Gaussian Splat (.spz, .ply, .sog)"
                  subtitle={`Uploads to '${SPACES_ASSETS_BUCKET}' & appends to space splats`}
                  onUploaded={(res) => {
                    handleAddSplat(res.publicUrl, res.fileType);
                    setStatusMessage(
                      `Splat appended (${res.uploadMode}): ${res.fileName}`
                    );
                  }}
                />

                {spaceData.splats?.map((splat, idx) => (
                  <div
                    key={splat.id || idx}
                    className="p-3 rounded-lg bg-white/[0.03] border border-white/10 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-white font-semibold text-[11px]">
                        Splat #{idx + 1} ({splat.fileType.toUpperCase()})
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveSplat(idx)}
                        className="text-neutral-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div>
                      <label className="text-[10px] text-neutral-400 block mb-1">
                        URL (.spz, .ply, .splat)
                      </label>
                      <input
                        type="text"
                        value={splat.url}
                        onChange={(e) => handleReplaceSplatUrl(idx, e.target.value)}
                        className="w-full px-2 py-1.5 rounded bg-black/40 border border-white/10 text-white text-[11px]"
                      />
                    </div>
                    <AssetUploadDropzone
                      compact
                      spaceId={spaceId}
                      layer="splat"
                      accept=".spz,.ply,.splat,.ksplat,.sog"
                      title={`Replace Splat #${idx + 1}`}
                      subtitle="Drop .spz or .ply to update URL"
                      onUploaded={(res) => {
                        handleReplaceSplatUrl(idx, res.publicUrl, res.fileType);
                        setStatusMessage(`Replaced Splat #${idx + 1}: ${res.fileName}`);
                      }}
                    />
                  </div>
                ))}
              </div>
            )}

            {/* 4. 360 Nodes Layer */}
            {activeTab === 'nodes' && (
              <div className="space-y-4 text-xs font-mono">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-400">Panoramic Viewpoints</span>
                  <button
                    type="button"
                    onClick={() => handleAddNode()}
                    className="inline-flex items-center gap-1 text-[11px] text-[#63D7E8] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Add Node
                  </button>
                </div>

                <AssetUploadDropzone
                  spaceId={spaceId}
                  layer="panorama"
                  accept=".webp,.jpg,.jpeg,.png"
                  title="Drop 360° Panorama (.webp, .jpg)"
                  subtitle={`Uploads to '${SPACES_ASSETS_BUCKET}' & creates panoramic node`}
                  onUploaded={(res) => {
                    const cleanTitle = res.fileName.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
                    handleAddNode(res.publicUrl, cleanTitle || 'Uploaded Panorama');
                    setStatusMessage(`Panorama uploaded: ${res.fileName}`);
                  }}
                />

                {spaceData.nodes?.map((node, idx) => {
                  const otherNodes = (spaceData.nodes || []).filter((n) => n.uuid !== node.uuid);
                  const draft = nodeLinkDrafts[node.uuid] || {
                    targetUuid: otherNodes[0]?.uuid || '',
                    label: '',
                    bidirectional: true,
                  };
                  const effectiveTargetUuid =
                    otherNodes.some((n) => n.uuid === draft.targetUuid)
                      ? draft.targetUuid
                      : otherNodes[0]?.uuid || '';

                  return (
                    <div
                      key={node.uuid || idx}
                      className="p-3 rounded-lg bg-white/[0.03] border border-white/10 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-white font-semibold text-[11px]">
                          {node.title || node.uuid}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveNode(idx)}
                          className="text-neutral-500 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div>
                        <label className="text-[10px] text-neutral-400 block mb-1">Title</label>
                        <input
                          type="text"
                          value={node.title || ''}
                          onChange={(e) => {
                            const copy = [...(spaceData.nodes || [])];
                            copy[idx] = { ...copy[idx], title: e.target.value };
                            setConfig((prev) => ({
                              ...prev,
                              space: {
                                ...prev.space,
                                space_data: { ...prev.space.space_data, nodes: copy },
                              },
                            }));
                          }}
                          className="w-full px-2 py-1.5 rounded bg-black/40 border border-white/10 text-white text-[11px]"
                        />
                      </div>

                      {/* Node Camera Position [X, Y, Z] */}
                      <div>
                        <label className="text-[10px] text-neutral-400 block mb-1">
                          Camera Position [X, Y, Z] (meters)
                        </label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(['x', 'y', 'z'] as const).map((axis) => (
                            <div key={axis} className="relative">
                              <span className="absolute left-2 top-1.5 text-[10px] text-neutral-500 uppercase">
                                {axis}
                              </span>
                              <input
                                type="number"
                                step="0.25"
                                value={node.position?.[axis] ?? (axis === 'y' ? 1.6 : 0)}
                                onChange={(e) =>
                                  handleUpdateNodePosition(idx, axis, Number.parseFloat(e.target.value))
                                }
                                className="w-full pl-5 pr-1.5 py-1 rounded bg-black/50 border border-white/10 text-white text-[11px]"
                              />
                            </div>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] text-neutral-400 block mb-1">
                          Panorama Image URL
                        </label>
                        <input
                          type="text"
                          value={node.image || ''}
                          onChange={(e) => handleReplaceNodeImage(idx, e.target.value)}
                          className="w-full px-2 py-1.5 rounded bg-black/40 border border-white/10 text-white text-[11px]"
                        />
                      </div>
                      <AssetUploadDropzone
                        compact
                        spaceId={spaceId}
                        layer="panorama"
                        accept=".webp,.jpg,.jpeg,.png"
                        title="Replace Panorama Image"
                        subtitle="Drop .webp or .jpg for this node"
                        onUploaded={(res) => {
                          handleReplaceNodeImage(idx, res.publicUrl);
                          setStatusMessage(`Updated panorama for ${node.title || node.uuid}`);
                        }}
                      />

                      {/* Multi-Node Tour Links (Room A -> Room B) */}
                      <div className="pt-2 border-t border-white/10 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] text-[#63D7E8] uppercase tracking-wider flex items-center gap-1 font-semibold">
                            <Link2 className="w-3 h-3" />
                            Linked Rooms ({node.links?.length || 0})
                          </span>
                        </div>

                        {node.links && node.links.length > 0 && (
                          <div className="space-y-1">
                            {node.links.map((lnk) => {
                              const dest = (spaceData.nodes || []).find((n) => n.uuid === lnk.targetUuid);
                              return (
                                <div
                                  key={lnk.id}
                                  className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-black/40 border border-white/10 text-[10px]"
                                >
                                  <span className="truncate text-neutral-200">
                                    → {lnk.label || dest?.title || lnk.targetUuid}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveNodeLink(node.uuid, lnk.id)}
                                    className="text-neutral-500 hover:text-rose-400 cursor-pointer shrink-0"
                                    aria-label="Remove room link"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {otherNodes.length > 0 ? (
                          <div className="space-y-1.5 bg-black/30 p-2 rounded-lg border border-white/10">
                            <select
                              value={effectiveTargetUuid}
                              onChange={(e) =>
                                setNodeLinkDrafts((prev) => ({
                                  ...prev,
                                  [node.uuid]: { ...draft, targetUuid: e.target.value },
                                }))
                              }
                              className="w-full px-2 py-1 rounded bg-[#141922] border border-white/10 text-white text-[10px]"
                            >
                              {otherNodes.map((target) => (
                                <option key={target.uuid} value={target.uuid}>
                                  Link to: {target.title || target.uuid}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={draft.label ?? ''}
                              onChange={(e) =>
                                setNodeLinkDrafts((prev) => ({
                                  ...prev,
                                  [node.uuid]: { ...draft, label: e.target.value },
                                }))
                              }
                              placeholder="Optional portal label (e.g. Enter Salon)"
                              className="w-full px-2 py-1 rounded bg-black/50 border border-white/10 text-white text-[10px]"
                            />
                            <div className="flex items-center justify-between gap-2">
                              <label className="inline-flex items-center gap-1.5 text-[10px] text-neutral-400 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(draft.bidirectional)}
                                  onChange={(e) =>
                                    setNodeLinkDrafts((prev) => ({
                                      ...prev,
                                      [node.uuid]: { ...draft, bidirectional: e.target.checked },
                                    }))
                                  }
                                  className="accent-[#63D7E8]"
                                />
                                <span>Two-way path</span>
                              </label>
                              <button
                                type="button"
                                onClick={() => {
                                  if (!effectiveTargetUuid) return;
                                  handleAddNodeLink(
                                    node.uuid,
                                    effectiveTargetUuid,
                                    draft.label,
                                    draft.bidirectional
                                  );
                                  setNodeLinkDrafts((prev) => ({
                                    ...prev,
                                    [node.uuid]: { ...draft, label: '' },
                                  }));
                                }}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#63D7E8]/15 hover:bg-[#63D7E8]/25 border border-[#63D7E8]/40 text-[#63D7E8] text-[10px] font-semibold cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                                <span>Add Link</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="text-[10px] text-neutral-500">
                            Add another 360° node to define room-to-room sweep transitions.
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* 5. Visual Mattertags Layer */}
            {activeTab === 'tags' && (
              <div className="space-y-4 text-xs font-mono">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-neutral-400">3D Mattertags &amp; Hotspots</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDropPinMode((v) => !v)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] border transition-colors cursor-pointer ${
                        dropPinMode
                          ? 'bg-[#63D7E8] text-[#0A0D10] border-[#63D7E8] font-bold'
                          : 'border-[#63D7E8]/40 text-[#63D7E8] hover:bg-[#63D7E8]/10'
                      }`}
                    >
                      <MapPin className="w-3 h-3" />
                      <span>{dropPinMode ? 'Pinning…' : 'Pin Hotspot'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleAddTag}
                      className="inline-flex items-center gap-1 text-[11px] text-neutral-300 hover:text-white cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Manual
                    </button>
                  </div>
                </div>

                {(!spaceData.tags || spaceData.tags.length === 0) && (
                  <div className="p-4 rounded-xl border border-dashed border-white/15 bg-black/30 text-center space-y-1.5">
                    <p className="text-white text-[11px] font-semibold">No Mattertags placed yet</p>
                    <p className="text-neutral-400 text-[10px]">
                      Toggle Pin Hotspot in the viewport toolbar and click any architectural mesh or 360° surface.
                    </p>
                  </div>
                )}

                {spaceData.tags?.map((tag, idx) => {
                  const isSelected = tag.id === selectedTagId;
                  return (
                    <div
                      key={tag.id || idx}
                      ref={(el) => {
                        tagCardRefs.current[tag.id] = el;
                      }}
                      onClick={() => setSelectedTagId(tag.id)}
                      className={`p-3 rounded-xl border space-y-2.5 transition-colors ${
                        isSelected
                          ? 'bg-[#63D7E8]/[0.08] border-[#63D7E8]'
                          : 'bg-white/[0.03] border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 ${
                              isSelected ? 'bg-[#63D7E8] text-[#0A0D10]' : 'bg-white/10 text-[#63D7E8]'
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <span className="text-white font-semibold text-[11px] truncate">
                            {tag.title || 'Untitled Mattertag'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveTag(tag.id);
                          }}
                          className="text-neutral-500 hover:text-rose-400 cursor-pointer shrink-0"
                          aria-label={`Remove ${tag.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div>
                        <label className="text-[10px] text-neutral-400 block mb-1">Title</label>
                        <input
                          ref={(el) => {
                            tagTitleInputRefs.current[tag.id] = el;
                          }}
                          type="text"
                          value={tag.title ?? ''}
                          onChange={(e) => handleUpdateTag(tag.id, { title: e.target.value })}
                          placeholder="e.g. Low-E Acoustic Glazing"
                          className="w-full px-2.5 py-1.5 rounded bg-black/50 border border-white/15 focus:border-[#63D7E8] focus:outline-none text-white text-[11px]"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] text-neutral-400 block mb-1">Description</label>
                        <textarea
                          value={tag.text ?? ''}
                          rows={2}
                          onChange={(e) => handleUpdateTag(tag.id, { text: e.target.value })}
                          placeholder="Architectural specification, finish note, or spatial detail…"
                          className="w-full px-2.5 py-1.5 rounded bg-black/50 border border-white/15 focus:border-[#63D7E8] focus:outline-none text-white text-[11px]"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] text-neutral-400 block mb-1">Link URL</label>
                        <input
                          type="url"
                          value={tag.linkUrl || ''}
                          onChange={(e) => handleUpdateTag(tag.id, { linkUrl: e.target.value })}
                          placeholder="https://… (optional external spec sheet)"
                          className="w-full px-2.5 py-1.5 rounded bg-black/50 border border-white/15 focus:border-[#63D7E8] focus:outline-none text-white text-[11px]"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] text-neutral-400 flex items-center gap-1">
                          <ImageIcon className="w-3 h-3 text-[#63D7E8]" />
                          <span>Media URL (Image / Video)</span>
                        </label>
                        <input
                          type="text"
                          value={tag.mediaUrl || ''}
                          onChange={(e) => handleUpdateTag(tag.id, { mediaUrl: e.target.value })}
                          placeholder="https://… or upload below"
                          className="w-full px-2.5 py-1.5 rounded bg-black/50 border border-white/15 focus:border-[#63D7E8] focus:outline-none text-white text-[11px]"
                        />
                        <AssetUploadDropzone
                          compact
                          spaceId={spaceId}
                          layer="tag-media"
                          accept=".webp,.jpg,.jpeg,.png,.mp4,.webm"
                          title="Upload Tag Media"
                          subtitle="Drop image or video (.webp, .jpg, .mp4)"
                          onUploaded={(res) => {
                            handleUpdateTag(tag.id, { mediaUrl: res.publicUrl });
                            setStatusMessage(`Attached media to ${tag.title || 'Mattertag'}`);
                          }}
                        />
                      </div>

                      {/* Exact [X, Y, Z] coordinates */}
                      <div>
                        <label className="text-[10px] text-neutral-400 block mb-1">
                          Coordinates [X, Y, Z] (meters)
                        </label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(['X', 'Y', 'Z'] as const).map((axis, axisIdx) => (
                            <div key={axis} className="relative">
                              <span className="absolute left-2 top-1.5 text-[10px] text-neutral-500">
                                {axis}
                              </span>
                              <input
                                type="number"
                                step="0.05"
                                value={tag.position?.[axisIdx] ?? 0}
                                onChange={(e) => {
                                  const num = Number.parseFloat(e.target.value);
                                  const nextPos: [number, number, number] = [...tag.position];
                                  nextPos[axisIdx] = Number.isFinite(num) ? num : 0;
                                  handleUpdateTag(tag.id, { position: nextPos });
                                }}
                                className="w-full pl-5 pr-1.5 py-1 rounded bg-black/50 border border-white/10 text-white text-[11px]"
                              />
                            </div>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] text-neutral-400 block mb-1">Discipline</label>
                        <select
                          value={tag.discipline || 'webxr'}
                          onChange={(e) => handleUpdateTag(tag.id, { discipline: e.target.value })}
                          className="w-full px-2 py-1 rounded bg-[#141922] border border-white/10 text-white text-[11px]"
                        >
                          <option value="webxr">webxr</option>
                          <option value="virtual-tour">virtual-tour</option>
                          <option value="vizsplat">vizsplat</option>
                          <option value="virtual-reality">virtual-reality</option>
                          <option value="webar">webar</option>
                        </select>
                      </div>

                      <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                        <span className="text-[10px] text-neutral-500 truncate">ID: {tag.id}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveTag(tag.id);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-[11px] font-semibold transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete Tag</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* 6. Raw JSON */}
            {activeTab === 'json' && (
              <div className="space-y-2">
                <textarea
                  readOnly
                  rows={22}
                  value={JSON.stringify(config, null, 2)}
                  className="w-full p-2.5 rounded-lg bg-black/60 border border-white/10 font-mono text-[10px] text-cyan-300"
                />
              </div>
            )}
          </div>
        </aside>

        {/* Right Interactive Preview: Mounted SPHR Viewer + Drop Pin Toolbar */}
        <section className="flex-1 relative bg-black flex flex-col overflow-hidden">
          <div className="absolute top-3 left-3 right-3 z-20 pointer-events-none flex items-center justify-between gap-3">
            <div className="pointer-events-auto flex items-center gap-2">
              <div className="bg-[#0D1218]/92 px-3 py-1.5 rounded-lg border border-white/10 text-[11px] font-mono text-[#63D7E8]">
                Live SPHR Viewport Preview
              </div>

              <button
                type="button"
                onClick={() => setDropPinMode((prev) => !prev)}
                aria-pressed={dropPinMode}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-mono font-semibold transition-colors cursor-pointer ${
                  dropPinMode
                    ? 'bg-[#63D7E8] text-[#0A0D10] border-[#63D7E8]'
                    : 'bg-[#0D1218]/92 text-white border-white/15 hover:border-[#63D7E8]/60'
                }`}
              >
                {dropPinMode ? (
                  <Crosshair className="w-3.5 h-3.5" />
                ) : (
                  <MapPin className="w-3.5 h-3.5 text-[#63D7E8]" />
                )}
                <span>{dropPinMode ? 'Pin Hotspot: Active' : 'Pin Hotspot'}</span>
              </button>
            </div>

            {dropPinMode && (
              <div className="pointer-events-auto bg-[#0D1218]/95 border border-[#63D7E8]/50 px-3 py-1.5 rounded-lg text-[11px] font-mono text-[#63D7E8]">
                Click mesh or 360° sphere to place Mattertag · Drag to orbit · Esc to exit
              </div>
            )}
          </div>

          <div className="flex-1 w-full h-full relative">
            <SphrApp
              config={config}
              editorMode
              dropPinMode={dropPinMode}
              selectedTagId={selectedTagId}
              onPlaceTag={handleViewportPlaceTag}
              onSelectTag={handleViewportSelectTag}
              onDeleteTag={handleRemoveTag}
            />
          </div>
        </section>
      </div>

      {/* Client White-Labeling & Embed Generator Modal */}
      {shareModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Share and Embed Space"
          onClick={() => setShareModalOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-2xl bg-[#10141A] border border-white/15 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#63D7E8]/15 border border-[#63D7E8]/30 flex items-center justify-center text-[#63D7E8]">
                  <Share2 className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-mono font-bold text-white">
                    Share &amp; White-Label Embed
                  </h2>
                  <p className="text-[11px] font-mono text-neutral-400">
                    /experience/{targetSlug}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShareModalOpen(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5 font-mono text-xs">
              {/* Public Status Toggle (is_published) */}
              <div className="p-3.5 rounded-xl bg-black/40 border border-white/10 flex items-center justify-between gap-4">
                <div className="flex items-start gap-2.5">
                  <Globe className="w-4 h-4 text-[#63D7E8] mt-0.5 shrink-0" />
                  <div>
                    <div className="text-white font-semibold">Public Delivery (is_published)</div>
                    <div className="text-[11px] text-neutral-400">
                      {isPublished
                        ? 'Live and accessible to clients via public URL and iframe embeds.'
                        : 'Draft mode — public route and embeds are gated until published.'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isPublished}
                  onClick={() => handleTogglePublished(!isPublished)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                    isPublished
                      ? 'bg-[#63D7E8] border-[#63D7E8]'
                      : 'bg-white/10 border-white/20'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-[#0A0D10] transition-transform ${
                      isPublished ? 'translate-x-5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Optional Password Protection */}
              <div className="p-3.5 rounded-xl bg-black/40 border border-white/10 space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-start gap-2.5">
                    <Lock className="w-4 h-4 text-[#63D7E8] mt-0.5 shrink-0" />
                    <div>
                      <div className="text-white font-semibold">Client Passcode Protection</div>
                      <div className="text-[11px] text-neutral-400">
                        Require a salted SHA-256 client passcode before revealing the 3D space.
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isPasswordProtected}
                    onClick={() => handleTogglePasswordProtection(!isPasswordProtected)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                      isPasswordProtected
                        ? 'bg-[#63D7E8] border-[#63D7E8]'
                        : 'bg-white/10 border-white/20'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 rounded-full bg-[#0A0D10] transition-transform ${
                        isPasswordProtected ? 'translate-x-5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {isPasswordProtected && (
                  <div className="space-y-2 pt-2 border-t border-white/10">
                    <div className="flex items-center gap-2">
                      <input
                        type="password"
                        value={passcodeDraft}
                        onChange={(e) => setPasscodeDraft(e.target.value)}
                        placeholder={
                          hasPasscodeHash
                            ? 'Enter new passcode to rotate…'
                            : 'Set client passcode (min 4 chars)…'
                        }
                        className="flex-1 px-3 py-2 rounded-lg bg-[#0A0D10] border border-white/15 focus:border-[#63D7E8] focus:outline-none text-white text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleApplyPasscode}
                        disabled={passcodeSaving || passcodeDraft.trim().length < 4}
                        className="px-3 py-2 rounded-lg bg-[#63D7E8]/20 hover:bg-[#63D7E8]/30 disabled:opacity-45 border border-[#63D7E8]/40 text-[#63D7E8] text-xs font-semibold cursor-pointer shrink-0"
                      >
                        {passcodeSaving ? 'Hashing…' : hasPasscodeHash ? 'Update' : 'Set Passcode'}
                      </button>
                    </div>
                    {hasPasscodeHash && !passcodeFeedback && (
                      <p className="text-[10px] text-emerald-400">
                        Active passcode hash configured (plaintext is never stored).
                      </p>
                    )}
                    {passcodeFeedback && (
                      <p className="text-[10px] text-[#63D7E8]">{passcodeFeedback}</p>
                    )}
                  </div>
                )}
              </div>

              {/* Embed Snippet Generator */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-300 font-semibold flex items-center gap-1.5">
                    <Code2 className="w-3.5 h-3.5 text-[#63D7E8]" />
                    <span>White-Label Embed Snippet (?embed=true)</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyEmbedSnippet}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#63D7E8]/15 hover:bg-[#63D7E8]/25 border border-[#63D7E8]/40 text-[#63D7E8] text-[11px] font-semibold cursor-pointer"
                  >
                    {embedCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{embedCopied ? 'Copied!' : 'Copy Snippet'}</span>
                  </button>
                </div>
                <pre className="p-3 rounded-xl bg-[#070A0D] border border-white/10 text-[11px] text-cyan-200 overflow-x-auto whitespace-pre-wrap break-all select-all">
                  {embedSnippet}
                </pre>
                <p className="text-[10px] text-neutral-400">
                  Embeds mount cleanly without outer navigation chrome and support full WebXR spatial tracking.
                </p>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-white/10 bg-[#0C1016] flex items-center justify-between gap-3">
              <Link
                href={`/experience/${targetSlug}?embed=true`}
                target="_blank"
                className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#63D7E8] hover:underline"
              >
                <span>Open Clean Embed Preview</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShareModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-white/15 text-xs font-mono text-neutral-300 hover:text-white cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveToSupabase()}
                  disabled={saveStatus === 'saving'}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#63D7E8] hover:bg-[#82E2F0] disabled:opacity-60 text-[#0A0D10] text-xs font-mono font-bold cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saveStatus === 'saving' ? 'Syncing…' : 'Save & Sync Settings'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
