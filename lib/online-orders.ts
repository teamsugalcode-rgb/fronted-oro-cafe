/** Online orders placed from this phone today, so the customer can find them again. */
const STORAGE_KEY = 'jojo-online-orders';

export function recentOnlineOrders(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return saved.day === new Date().toDateString() && Array.isArray(saved.ids) ? saved.ids : [];
  } catch {
    return [];
  }
}

export function rememberOnlineOrder(id: string) {
  try {
    const ids = [...recentOnlineOrders().filter((x) => x !== id), id].slice(-5);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ day: new Date().toDateString(), ids }));
  } catch {
    // storage disabled: the tracking link still works
  }
}

export function forgetOnlineOrder(id: string) {
  try {
    const ids = recentOnlineOrders().filter((x) => x !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ day: new Date().toDateString(), ids }));
  } catch {
    // ignore
  }
}
