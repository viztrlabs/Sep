import type { EngineAdapter, EngineCommand, EngineEvent } from './types';

type Listener = (...args: any[]) => void;

class EngineBridge {
  private listeners = new Map<string, Set<Listener>>();
  private adapters = new Map<string, EngineAdapter>();
  private activeAdapter: EngineAdapter | null = null;
  private activeUnsubscribe: (() => void) | null = null;

  register(id: string, adapter: EngineAdapter) {
    this.adapters.set(id, adapter);
  }
  unregister(id: string) {
    if (this.adapters.get(id) === this.activeAdapter) {
      this.detachAdapter();
    }
    this.adapters.delete(id);
  }
  getAdapter(id: string): EngineAdapter | null {
    return this.adapters.get(id) ?? null;
  }
  attachAdapter(adapter: EngineAdapter) {
    if (this.activeAdapter === adapter) return;
    this.detachAdapter();
    this.activeAdapter = adapter;
    if (adapter.engineType) {
      this.adapters.set(adapter.engineType, adapter);
    }
    if (typeof adapter.onEvent === 'function') {
      this.activeUnsubscribe = adapter.onEvent((event: EngineEvent) => {
        this.emit(event.type, event.payload);
        this.emit('*', event);
      });
    }
    this.emit('ADAPTER_ATTACHED', { engineType: adapter.engineType });
  }
  detachAdapter() {
    if (this.activeUnsubscribe) {
      try {
        this.activeUnsubscribe();
      } catch {}
      this.activeUnsubscribe = null;
    }
    const prev = this.activeAdapter;
    this.activeAdapter = null;
    if (prev) {
      this.emit('ADAPTER_DETACHED', { engineType: prev.engineType });
    }
  }
  getActiveAdapter(): EngineAdapter | null {
    return this.activeAdapter;
  }
  async dispatch(command: EngineCommand): Promise<boolean> {
    if (!this.activeAdapter || typeof this.activeAdapter.dispatchCommand !== 'function') {
      return false;
    }
    try {
      return await this.activeAdapter.dispatchCommand(command);
    } catch {
      return false;
    }
  }
  on(event: string, fn: Listener) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event)!.add(fn);
    return () => this.off(event, fn);
  }
  off(event: string, fn: Listener) {
    this.listeners.get(event)?.delete(fn);
  }
  emit(event: string, ...args: any[]) {
    this.listeners.get(event)?.forEach((fn) => {
      try {
        fn(...args);
      } catch {}
    });
  }
  getTelemetry() {
    if (this.activeAdapter && typeof this.activeAdapter.getTelemetry === 'function') {
      return this.activeAdapter.getTelemetry();
    }
    return { fps: 60, frameTimeMs: 16.6, drawCalls: 0, triangles: 0, memoryUsageMb: 0 };
  }
}

export const engineBridge = new EngineBridge();
