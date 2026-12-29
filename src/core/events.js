/* Minimal event bus with leak-safe subscription lifecycles. */
export function createEventBus() {
  const listeners = new Map();

  function off(type, fn) {
    const set = listeners.get(type);
    if (!set) return;
    set.delete(fn);
    if (set.size === 0) listeners.delete(type);
  }

  function on(type, fn) {
    if (typeof fn !== 'function') throw new TypeError('event handler must be a function');
    if (!listeners.has(type)) listeners.set(type, new Set());
    listeners.get(type).add(fn);
    return () => off(type, fn);
  }

  function once(type, fn) {
    const unsubscribe = on(type, (payload) => {
      unsubscribe();
      fn(payload);
    });
    return unsubscribe;
  }

  function emit(type, payload) {
    const set = listeners.get(type);
    if (!set) return;
    for (const fn of [...set]) fn(payload);
  }

  return {
    on,
    once,
    off,
    emit,
    count: (type) => (listeners.get(type) ? listeners.get(type).size : 0),
    clear: () => listeners.clear(),
  };
}
