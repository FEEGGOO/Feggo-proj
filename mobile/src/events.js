// Tiny event bus so screens can tell each other "a post was created", "notifications changed"...
const listeners = {};
export const on = (name, fn) => {
  (listeners[name] ||= new Set()).add(fn);
  return () => listeners[name].delete(fn);
};
export const emit = (name, payload) => listeners[name]?.forEach((fn) => fn(payload));
