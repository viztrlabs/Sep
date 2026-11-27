type Listener = (...args: any[]) => void;

class EngineBridge {
  private listeners = new Map<string, Set<Listener>>();
  private adapters = new Map<string, any>();

  register(id: string, adapter: any) {
    this.adapters.set(id, adapter);
  }
  unregister(id: string) {
    this.adapters.delete(id);
  }
  getAdapter(id: string) {
    return this.adapters.get(id) ?? null;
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
    return { fps: 60, drawCalls: 0, triangles: 0, memoryMb: 0 };
  }
}

export const engineBridge = new EngineBridge();
