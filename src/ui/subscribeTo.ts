export function subscribeTo<Listener>(
  listeners: Set<Listener>,
  listener: Listener,
) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
