export type FireworkIntensity = 'normal' | 'combo' | 'grand';

export interface FireworkEvent {
  intensity: FireworkIntensity;
  /** Normalized 0..1 horizontal origin override (optional) */
  x?: number;
  /** Normalized 0..1 vertical origin override (optional) */
  y?: number;
}

type Listener = (event: FireworkEvent) => void;

const listeners = new Set<Listener>();

export function subscribeFireworks(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function launchFireworks(
  intensity: FireworkIntensity = 'normal',
  origin?: { x?: number; y?: number }
): void {
  const event: FireworkEvent = {
    intensity,
    x: origin?.x,
    y: origin?.y,
  };
  listeners.forEach((listener) => listener(event));
}
