/**
 * The POS and the customer-facing display run in the same browser (second monitor),
 * so they talk over a BroadcastChannel: no server round-trip, nothing to configure.
 */
export const DISPLAY_CHANNEL = 'jojo-customer-display';

export type DisplayLine = { name: string; quantity: number; details: string; lineTotal: number };

export type DisplayMessage =
  | { kind: 'idle' }
  | {
      kind: 'cart';
      number: string | null;
      orderType: string;
      lines: DisplayLine[];
      subtotal: number;
      discount: number;
      total: number;
    }
  | {
      kind: 'payment';
      number: string;
      orderType: string;
      lines: DisplayLine[];
      subtotal: number;
      discount: number;
      discountLabel: string | null;
      total: number;
      method: string;
      tendered: number | null;
      change: number | null;
    }
  | { kind: 'paid'; number: string; total: number; change: number };

let channel: BroadcastChannel | null = null;

export function sendToDisplay(message: DisplayMessage) {
  if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return;
  channel ??= new BroadcastChannel(DISPLAY_CHANNEL);
  channel.postMessage(message);
  try {
    // Lets a display opened later pick up the current state.
    localStorage.setItem(DISPLAY_CHANNEL, JSON.stringify(message));
  } catch {
    // storage full / disabled: live updates still work
  }
}
