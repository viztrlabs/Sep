'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, ExternalLink, RefreshCw } from 'lucide-react';

interface EditorClientProps {
  config: Record<string, any>;
}

export default function EditorClient({ config }: EditorClientProps) {
  const projectId = config?.project?.id || '1';
  const sceneId = config?.scene?.id || '1001';
  const projectName = config?.project?.name || `Project ${projectId}`;

  // Connect directly to port 3487 for full WebSocket, ShareDB, & engine performance in local dev.
  // Provide fallback to /editor-embed/ for HTTPS or tunneled environments.
  const [useProxy, setUseProxy] = React.useState(false);
  React.useEffect(() => {
    if (typeof window !== 'undefined' && window.location.protocol === 'https:') {
      setUseProxy(true);
    }
  }, []);

  const embedUrl = useProxy
    ? `/editor-embed/editor/project/${projectId}?scene=${sceneId}`
    : `https://localhost:3487/editor/project/${projectId}?scene=${sceneId}`;
  const directUrl = `https://localhost:3487/editor/project/${projectId}?scene=${sceneId}`;

  const [iframeKey, setIframeKey] = React.useState(0);

  return (
    <div className="w-screen h-screen overflow-hidden bg-[#1a1a2e] flex flex-col font-mono">
      {/* Top Breadcrumb Navigation Header */}
      <header className="h-10 px-4 bg-[#11111b] border-b border-[#282738] flex items-center justify-between z-20 select-none">
        <div className="flex items-center gap-2.5 text-xs">
          <Link
            href={`/admin/projects/${projectId}/editor-dashboard`}
            className="flex items-center gap-1 text-[#71717a] hover:text-[#dbfcff] transition-colors"
            title="Return to VizTR Project Editor Dashboard"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Dashboard</span>
          </Link>
          <span className="text-[#3f3f46]">/</span>
          <span className="text-[#dbfcff] font-semibold">VizTR Spatial Studio</span>
          <span className="text-[#3f3f46]">/</span>
          <span className="text-white truncate max-w-xs">{projectName}</span>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setIframeKey((k) => k + 1)}
            className="flex items-center gap-1 px-2 py-1 rounded bg-[#201f2f] border border-[#353446] text-[11px] text-[#a1a1aa] hover:text-white hover:border-[#dbfcff] transition-colors"
            title="Reload Editor Viewport"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Reload</span>
          </button>
          <a
            href={directUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 px-2 py-1 rounded bg-[#dbfcff]/15 border border-[#dbfcff]/30 text-[11px] font-semibold text-[#dbfcff] hover:bg-[#dbfcff]/25 transition-colors"
            title="Open in Standalone Tab (Port 3487)"
          >
            <ExternalLink className="w-3 h-3" />
            <span>Standalone ↗</span>
          </a>
        </div>
      </header>

      {/* Embedded PlayCanvas 3D Editor Canvas */}
      <div className="flex-1 w-full h-[calc(100vh-2.5rem)] relative bg-[#1a1a2e]">
        <iframe
          key={iframeKey}
          src={embedUrl}
          title={`PlayCanvas 3D Editor — ${projectName}`}
          className="w-full h-full border-0 block"
          allow="camera; microphone; xr-spatial-tracking; clipboard-read; clipboard-write; fullscreen"
        />
      </div>
    </div>
  );
}
