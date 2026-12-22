/** Journey progress, shared between the 3D world and the interface around it. */
type Listener = (p: number) => void;

let current = 0;
const listeners = new Set<Listener>();

export const journey = {
  get: () => current,
  set(p: number) {
    current = p;
    listeners.forEach((l) => l(p));
  },
  subscribe(l: Listener) {
    listeners.add(l);
    l(current);
    return () => {
      listeners.delete(l);
    };
  },
};
