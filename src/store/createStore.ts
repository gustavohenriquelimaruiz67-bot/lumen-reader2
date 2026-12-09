import { useSyncExternalStore } from 'react';

/** Tiny external store (no dependencies) usable with hooks. */
export function createStore<T extends object>(initial: T) {
  let state = initial;
  const listeners = new Set<() => void>();

  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  };

  return {
    get: (): T => state,
    set(patch: Partial<T> | ((s: T) => Partial<T>)): void {
      const p = typeof patch === 'function' ? patch(state) : patch;
      state = { ...state, ...p };
      listeners.forEach((l) => l());
    },
    replace(next: T): void {
      state = next;
      listeners.forEach((l) => l());
    },
    subscribe,
    /** Selector must return a primitive or a stable reference. */
    use<S>(selector: (s: T) => S): S {
      return useSyncExternalStore(
        subscribe,
        () => selector(state),
        () => selector(state),
      );
    },
  };
}
