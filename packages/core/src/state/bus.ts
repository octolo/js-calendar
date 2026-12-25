export class EventBus {
  #listeners = new Map<string, Set<(detail: unknown) => void>>();
  on(name: string, listener: (detail: unknown) => void) {
    const set = this.#listeners.get(name) ?? new Set();
    set.add(listener);
    this.#listeners.set(name, set);
    return () => set.delete(listener);
  }
  emit(name: string, detail: unknown) {
    for (const listener of this.#listeners.get(name) ?? []) {
      try {
        listener(detail);
      } catch (error) {
        console.error(`Calendar listener failed (${name})`, error);
      }
    }
  }
  clear() {
    this.#listeners.clear();
  }
}
