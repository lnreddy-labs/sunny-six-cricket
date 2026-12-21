/**
 * Lightweight publish/subscribe EventBus for decoupled module communication.
 */
export class EventBus {
  constructor() {
    this._listeners = new Map();
  }

  /**
   * Subscribe to an event. Returns an unsubscribe function.
   */
  on(event, handler) {
    if (typeof handler !== 'function') return () => {};
    let set = this._listeners.get(event);
    if (!set) {
      set = new Set();
      this._listeners.set(event, set);
    }
    set.add(handler);
    return () => this.off(event, handler);
  }

  /**
   * Unsubscribe a previously registered handler.
   */
  off(event, handler) {
    const set = this._listeners.get(event);
    if (!set) return;
    set.delete(handler);
    if (set.size === 0) {
      this._listeners.delete(event);
    }
  }

  /**
   * Emit an event with an optional payload.
   */
  emit(event, payload) {
    const set = this._listeners.get(event);
    if (!set) return;
    // Iterate over a snapshot in case listeners unsubscribe during emit.
    for (const handler of Array.from(set)) {
      handler(payload);
    }
  }

  /**
   * Remove all listeners (or all for a single event).
   */
  clear(event) {
    if (event) {
      this._listeners.delete(event);
    } else {
      this._listeners.clear();
    }
  }
}

export function createEventBus() {
  return new EventBus();
}
