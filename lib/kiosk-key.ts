/**
 * The device key of a paired kiosk tablet, kept in this browser only.
 * The server accepts kiosk orders only with a key a manager created in Settings.
 */
const STORAGE_KEY = 'jojo-kiosk-key';
/** Pairing link fragment: /kiosk#pair=<key>. A fragment is never sent to the server or logged. */
export const PAIR_HASH = '#pair=';

export function getKioskKey(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setKioskKey(key: string) {
  localStorage.setItem(STORAGE_KEY, key);
}

export function clearKioskKey() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // storage disabled: nothing to clear
  }
}

/** Saves the key from a pairing link (/kiosk#pair=…) and removes it from the address bar. */
export function takeKeyFromPairingLink(): boolean {
  if (typeof window === 'undefined' || !window.location.hash.startsWith(PAIR_HASH)) return false;
  const key = decodeURIComponent(window.location.hash.slice(PAIR_HASH.length));
  history.replaceState(null, '', window.location.pathname + window.location.search);
  if (!key) return false;
  setKioskKey(key);
  return true;
}
