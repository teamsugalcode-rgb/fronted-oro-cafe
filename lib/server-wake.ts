type Listener = (waking: boolean) => void;

const SLOW_MS = 2500;

let pending = 0;
let slowTimer: ReturnType<typeof setTimeout> | null = null;
let waking = false;
const listeners = new Set<Listener>();

function emit(next: boolean) {
  if (waking === next) return;
  waking = next;
  listeners.forEach((listener) => listener(waking));
}

function clearSlowTimer() {
  if (slowTimer == null) return;
  clearTimeout(slowTimer);
  slowTimer = null;
}

export function subscribeServerWake(listener: Listener) {
  listeners.add(listener);
  listener(waking);
  return () => {
    listeners.delete(listener);
  };
}

export function isServerWaking() {
  return waking;
}

export function trackApiRequestStart() {
  pending += 1;
  if (pending === 1 && typeof window !== 'undefined' && slowTimer == null) {
    slowTimer = setTimeout(() => emit(true), SLOW_MS);
  }
}

export function trackApiRequestEnd() {
  pending = Math.max(0, pending - 1);
  if (pending > 0) return;
  clearSlowTimer();
  emit(false);
}
