import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ModelProviderId = 'gemini' | 'openrouter' | 'openai';

export interface ProviderModelConfig {
  enabled: boolean;
  models: string[];
  temperature: number;
  maxTokens: number;
  topP: number;
  timeoutMs: number;
}

export interface ModelSettingsState {
  providers: Record<ModelProviderId, ProviderModelConfig>;
  priorityOrder: ModelProviderId[];
  systemPrompt: string;
  escalationPrompt: string;
  setProviderConfig: (
    provider: ModelProviderId,
    next: Partial<ProviderModelConfig>
  ) => void;
  reorderPriority: (fromIndex: number, toIndex: number) => void;
  setPrompt: (field: 'systemPrompt' | 'escalationPrompt', value: string) => void;
  resetToDefaults: () => void;
}

const DEFAULT_PRIORITY_ORDER: ModelProviderId[] = ['gemini', 'openrouter', 'openai'];

const createDefaultProviders = (): Record<ModelProviderId, ProviderModelConfig> => ({
  gemini: {
    enabled: true,
    models: ['gemini-2.5-flash', 'gemini-2.5-pro'],
    temperature: 0.7,
    maxTokens: 2048,
    topP: 0.9,
    timeoutMs: 30000,
  },
  openrouter: {
    enabled: false,
    models: ['google/gemini-2.5-flash', 'anthropic/claude-3.5-haiku'],
    temperature: 0.7,
    maxTokens: 2048,
    topP: 0.9,
    timeoutMs: 30000,
  },
  openai: {
    enabled: false,
    models: ['gpt-4o-mini', 'gpt-4o'],
    temperature: 0.7,
    maxTokens: 2048,
    topP: 0.9,
    timeoutMs: 30000,
  },
});

const DEFAULT_SYSTEM_PROMPT =
  'You are a concise, helpful architectural visualization concierge assisting clients with 3D spatial tours, renders, and project milestones.';

const DEFAULT_ESCALATION_PROMPT =
  'If the client requests custom pricing, contract changes, or urgent delivery changes, summarize their request and escalate to the studio producer.';

function sanitizePriorityOrder(order: unknown): ModelProviderId[] {
  if (!Array.isArray(order)) return [...DEFAULT_PRIORITY_ORDER];
  const valid = order.filter(
    (item): item is ModelProviderId =>
      item === 'gemini' || item === 'openrouter' || item === 'openai'
  );
  const missing = DEFAULT_PRIORITY_ORDER.filter((id) => !valid.includes(id));
  return [...valid, ...missing];
}

export const useModelSettingsStore = create<ModelSettingsState>()(
  persist(
    (set) => ({
      providers: createDefaultProviders(),
      priorityOrder: [...DEFAULT_PRIORITY_ORDER],
      systemPrompt: DEFAULT_SYSTEM_PROMPT,
      escalationPrompt: DEFAULT_ESCALATION_PROMPT,

      setProviderConfig: (provider, next) =>
        set((state) => {
          const current = state.providers?.[provider] ?? createDefaultProviders()[provider];
          return {
            providers: {
              ...createDefaultProviders(),
              ...state.providers,
              [provider]: {
                ...current,
                ...next,
                models: Array.isArray(next.models) ? next.models : current.models,
              },
            },
          };
        }),

      reorderPriority: (fromIndex, toIndex) =>
        set((state) => {
          const order = sanitizePriorityOrder(state.priorityOrder);
          const enabledProviders = order.filter((p) => state.providers?.[p]?.enabled);

          if (
            fromIndex < 0 ||
            toIndex < 0 ||
            fromIndex >= enabledProviders.length ||
            toIndex >= enabledProviders.length ||
            fromIndex === toIndex
          ) {
            return { priorityOrder: order };
          }

          const fromProvider = enabledProviders[fromIndex];
          const toProvider = enabledProviders[toIndex];
          const rawFrom = order.indexOf(fromProvider);
          const rawTo = order.indexOf(toProvider);

          if (rawFrom === -1 || rawTo === -1) {
            return { priorityOrder: order };
          }

          const nextOrder = [...order];
          [nextOrder[rawFrom], nextOrder[rawTo]] = [nextOrder[rawTo], nextOrder[rawFrom]];
          return { priorityOrder: nextOrder };
        }),

      setPrompt: (field, value) =>
        set(() => ({
          [field]: value,
        })),

      resetToDefaults: () =>
        set(() => ({
          providers: createDefaultProviders(),
          priorityOrder: [...DEFAULT_PRIORITY_ORDER],
          systemPrompt: DEFAULT_SYSTEM_PROMPT,
          escalationPrompt: DEFAULT_ESCALATION_PROMPT,
        })),
    }),
    {
      name: 'viztr-ai-model-settings',
      merge: (persistedState, currentState) => {
        const persisted = (persistedState as Partial<ModelSettingsState> | undefined) ?? {};
        const defaults = createDefaultProviders();
        const mergedProviders: Record<ModelProviderId, ProviderModelConfig> = {
          gemini: { ...defaults.gemini, ...(persisted.providers?.gemini ?? {}) },
          openrouter: { ...defaults.openrouter, ...(persisted.providers?.openrouter ?? {}) },
          openai: { ...defaults.openai, ...(persisted.providers?.openai ?? {}) },
        };
        return {
          ...currentState,
          ...persisted,
          providers: mergedProviders,
          priorityOrder: sanitizePriorityOrder(persisted.priorityOrder),
          systemPrompt:
            typeof persisted.systemPrompt === 'string'
              ? persisted.systemPrompt
              : currentState.systemPrompt,
          escalationPrompt:
            typeof persisted.escalationPrompt === 'string'
              ? persisted.escalationPrompt
              : currentState.escalationPrompt,
        };
      },
    }
  )
);
