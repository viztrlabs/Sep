'use client';

import React, { useState } from 'react';
import { useModelSettingsStore } from '@/lib/messaging/model-settings-store';
import {
  ChevronDown,
  ChevronUp,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';

type ProviderId = 'gemini' | 'openrouter' | 'openai';

const PROVIDERS: { id: ProviderId; label: string; envVar: string }[] = [
  { id: 'gemini', label: 'Google Gemini', envVar: 'GEMINI_API_KEY' },
  { id: 'openrouter', label: 'OpenRouter', envVar: 'OPENROUTER_API_KEY' },
  { id: 'openai', label: 'OpenAI', envVar: 'OPENAI_API_KEY' },
];

const DEFAULT_MODELS: Record<ProviderId, string[]> = {
  gemini: ['gemini-4-hydrogen', 'gemini-4-neon'],
  openrouter: ['google/gemini-2.5-flash', 'anthropic/claude-3.5-haiku'],
  openai: ['gpt-4o-mini', 'gpt-4o'],
};

interface ProviderCardProps {
  provider: ProviderId;
  label: string;
  envVar: string;
  config:
    | {
        enabled: boolean;
        models: string[];
        temperature?: number;
        maxTokens?: number;
        topP?: number;
        timeoutMs?: number;
      }
    | undefined;
  onChange: (
    provider: ProviderId,
    next: Partial<{
      enabled: boolean;
      models: string[];
      temperature?: number;
      maxTokens?: number;
      topP?: number;
      timeoutMs?: number;
    }>
  ) => void;
}

function ProviderCard({ provider, label, envVar, config, onChange }: ProviderCardProps) {
  const [newModel, setNewModel] = useState('');
  const models = config?.models?.length ? config.models : DEFAULT_MODELS[provider];
  const enabled = config?.enabled ?? false;

  const handleAddModel = () => {
    const cleaned = newModel.trim();
    if (!cleaned || models.includes(cleaned)) return;
    onChange(provider, { models: [...models, cleaned] });
    setNewModel('');
  };

  const handleRemoveModel = (index: number) => {
    const updated = models.filter((_, i) => i !== index);
    onChange(provider, { models: updated });
  };

  return (
    <div
      className={`rounded-lg border p-5 space-y-5 transition-colors bg-[var(--vz-bg-surface)] ${
        enabled ? 'border-[var(--vz-accent)]/60' : 'border-[var(--vz-border)] opacity-75'
      }`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--vz-border)] pb-3">
        <div>
          <h4 className="font-display text-sm font-bold text-[var(--vz-text-primary)]">
            {label}
          </h4>
          <p className="text-xs font-mono text-[var(--vz-text-tertiary)]">
            Server env · {envVar}
          </p>
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--vz-text-secondary)] cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(enabled)}
            onChange={(e) => onChange(provider, { enabled: e.target.checked })}
            className="rounded accent-[var(--vz-accent)]"
          />
          <span>Enabled</span>
        </label>
      </div>

      {/* Model allowlist */}
      <div className="space-y-2.5">
        <p className="text-xs font-mono text-[var(--vz-text-secondary)]">
          Configured Models
        </p>
        <ul className="divide-y divide-[var(--vz-border)] border border-[var(--vz-border)] rounded-lg bg-[var(--vz-bg-canvas)]">
          {models.map((model, idx) => (
            <li
              key={model}
              className="px-3 py-2 flex items-center justify-between gap-2 text-xs font-mono text-[var(--vz-text-primary)]"
            >
              <span className="truncate">{model}</span>
              <button
                type="button"
                onClick={() => handleRemoveModel(idx)}
                aria-label={`Remove ${model}`}
                className="p-1 rounded text-[var(--vz-text-tertiary)] hover:text-rose-400 transition-colors cursor-pointer shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={newModel}
            onChange={(e) => setNewModel(e.target.value)}
            placeholder="Add model ID..."
            maxLength={80}
            className="flex-1 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] px-3 py-1.5 text-xs font-mono text-[var(--vz-text-primary)] placeholder:text-[var(--vz-text-tertiary)] focus:outline-none focus:border-[var(--vz-accent)]"
          />
          <button
            type="button"
            onClick={handleAddModel}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] hover:border-[var(--vz-accent)] text-xs font-medium text-[var(--vz-text-primary)] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
            <span>Add</span>
          </button>
        </div>
      </div>

      {/* Non-secret runtime tuning */}
      <div className="grid grid-cols-2 gap-3 pt-1">
        <div className="space-y-1">
          <label className="block text-xs font-mono text-[var(--vz-text-tertiary)]">
            Temperature
          </label>
          <input
            type="number"
            min={0}
            max={1}
            step={0.1}
            value={config?.temperature ?? 0.7}
            onChange={(e) =>
              onChange(provider, { temperature: Number(e.target.value) })
            }
            className="w-full rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[var(--vz-text-primary)] focus:outline-none focus:border-[var(--vz-accent)]"
          />
        </div>
        <div className="space-y-1">
          <label className="block text-xs font-mono text-[var(--vz-text-tertiary)]">
            Max Tokens
          </label>
          <input
            type="number"
            min={128}
            max={32768}
            value={config?.maxTokens ?? 2048}
            onChange={(e) =>
              onChange(provider, { maxTokens: Number(e.target.value) })
            }
            className="w-full rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[var(--vz-text-primary)] focus:outline-none focus:border-[var(--vz-accent)]"
          />
        </div>
        <div className="space-y-1">
          <label className="block text-xs font-mono text-[var(--vz-text-tertiary)]">
            Top P
          </label>
          <input
            type="number"
            min={0}
            max={1}
            step={0.1}
            value={config?.topP ?? 0.9}
            onChange={(e) => onChange(provider, { topP: Number(e.target.value) })}
            className="w-full rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[var(--vz-text-primary)] focus:outline-none focus:border-[var(--vz-accent)]"
          />
        </div>
        <div className="space-y-1">
          <label className="block text-xs font-mono text-[var(--vz-text-tertiary)]">
            Timeout (ms)
          </label>
          <input
            type="number"
            min={1000}
            max={120000}
            step={500}
            value={config?.timeoutMs ?? 30000}
            onChange={(e) =>
              onChange(provider, { timeoutMs: Number(e.target.value) })
            }
            className="w-full rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[var(--vz-text-primary)] focus:outline-none focus:border-[var(--vz-accent)]"
          />
        </div>
      </div>
    </div>
  );
}

export default function AIModelSettings() {
  const {
    providers,
    priorityOrder,
    systemPrompt,
    escalationPrompt,
    setProviderConfig,
    reorderPriority,
    setPrompt,
    resetToDefaults,
  } = useModelSettingsStore();

  const safeProviders = providers ?? ({} as Record<ProviderId, ProviderCardProps['config']>);
  const safePriorityOrder: ProviderId[] = Array.isArray(priorityOrder)
    ? priorityOrder
    : ['gemini', 'openrouter', 'openai'];
  const enabledOrder = safePriorityOrder.filter((p) => safeProviders[p]?.enabled);

  return (
    <div className="space-y-6 text-[var(--vz-text-primary)]">
      {/* Server-side secret notice */}
      <div className="flex items-start gap-3 p-4 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)]">
        <ShieldCheck className="w-5 h-5 text-[var(--vz-accent)] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="text-sm font-semibold text-[var(--vz-text-primary)]">
            Server-Managed Provider Keys
          </p>
          <p className="text-xs text-[var(--vz-text-secondary)] leading-relaxed">
            API keys are configured strictly through server environment variables and are never entered or stored in the browser. Use this panel to tune model routing, fallback order, and non-secret parameters.
          </p>
        </div>
      </div>

      {/* Providers Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {PROVIDERS.map((item) => (
          <ProviderCard
            key={item.id}
            provider={item.id}
            label={item.label}
            envVar={item.envVar}
            config={providers[item.id]}
            onChange={setProviderConfig}
          />
        ))}
      </div>

      {/* Priority Order */}
      <div className="rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-display text-sm font-bold text-[var(--vz-text-primary)]">
            Provider Fallback Priority
          </h4>
          <span className="text-xs font-mono text-[var(--vz-text-tertiary)] tabular-nums">
            {enabledOrder.length} enabled
          </span>
        </div>

        {enabledOrder.length === 0 ? (
          <p className="text-xs text-[var(--vz-text-secondary)]">
            Enable at least one provider above to configure fallback priority.
          </p>
        ) : (
          <div className="space-y-2">
            {enabledOrder.map((provider, index) => (
              <div
                key={provider}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)]"
              >
                <span className="text-xs font-mono text-[var(--vz-text-primary)] tabular-nums">
                  0{index + 1}. {provider.toUpperCase()}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => reorderPriority(index, index - 1)}
                    aria-label={`Move ${provider} up`}
                    className="p-1.5 rounded border border-[var(--vz-border)] text-[var(--vz-text-secondary)] hover:border-[var(--vz-accent)] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={index === enabledOrder.length - 1}
                    onClick={() => reorderPriority(index, index + 1)}
                    aria-label={`Move ${provider} down`}
                    className="p-1.5 rounded border border-[var(--vz-border)] text-[var(--vz-text-secondary)] hover:border-[var(--vz-accent)] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Prompt Overrides */}
      <div className="rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-surface)] p-5 space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="system-prompt-input"
            className="block text-xs font-mono text-[var(--vz-text-secondary)]"
          >
            System Prompt Override
          </label>
          <textarea
            id="system-prompt-input"
            value={systemPrompt ?? ''}
            onChange={(e) => setPrompt('systemPrompt', e.target.value)}
            rows={3}
            className="w-full rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] px-3.5 py-2.5 text-xs text-[var(--vz-text-primary)] focus:outline-none focus:border-[var(--vz-accent)] resize-y"
          />
        </div>
        <div className="space-y-1.5">
          <label
            htmlFor="escalation-prompt-input"
            className="block text-xs font-mono text-[var(--vz-text-secondary)]"
          >
            Escalation Prompt Override
          </label>
          <textarea
            id="escalation-prompt-input"
            value={escalationPrompt ?? ''}
            onChange={(e) => setPrompt('escalationPrompt', e.target.value)}
            rows={3}
            className="w-full rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] px-3.5 py-2.5 text-xs text-[var(--vz-text-primary)] focus:outline-none focus:border-[var(--vz-accent)] resize-y"
          />
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={resetToDefaults}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[var(--vz-border)] bg-[var(--vz-bg-canvas)] hover:border-[var(--vz-accent)] text-xs font-medium text-[var(--vz-text-primary)] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[var(--vz-accent)]" />
            <span>Reset Defaults</span>
          </button>
        </div>
      </div>
    </div>
  );
}