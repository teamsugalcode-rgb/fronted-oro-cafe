/** Trims the 24-hour series to opening hours (6am–9pm), widened if sales fall outside. */
export function hourSeries<T extends { hour: number; net: number; orders: number }>(rows: T[]): T[] {
  const withSales = rows.filter((r) => r.orders > 0).map((r) => r.hour);
  const first = Math.min(6, ...withSales);
  const last = Math.max(21, ...withSales);
  return rows.filter((r) => r.hour >= first && r.hour <= last);
}

type DayRow = { date: string; orders: number; net: number; cost: number; profit: number };

/** One entry per day from..to (inclusive), zero-filling days without sales. */
export function daySeries(rows: DayRow[], from: string, to: string) {
  const byDate = new Map(rows.map((r) => [r.date, r]));
  const out: DayRow[] = [];
  const end = new Date(`${to}T00:00:00Z`).getTime();
  for (let t = new Date(`${from}T00:00:00Z`).getTime(); t <= end && out.length < 400; t += 86400_000) {
    const date = new Date(t).toISOString().slice(0, 10);
    out.push(byDate.get(date) ?? { date, orders: 0, net: 0, cost: 0, profit: 0 });
  }
  return out;
}
