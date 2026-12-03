const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const integer = new Intl.NumberFormat('en-US');

/** `$1,234.56` */
export function money(value: number): string {
  return currency.format(Number.isFinite(value) ? value : 0);
}

/** `$4.5k` for thousands, otherwise the full amount. */
export function shortMoney(value: number): string {
  return Math.abs(value) >= 1000 ? `${value < 0 ? '-' : ''}$${(Math.abs(value) / 1000).toFixed(1)}k` : money(value);
}

export function count(value: number): string {
  return integer.format(value);
}

/** `1 set`, `3 sets` */
export function plural(amount: number, noun: string, pluralNoun = `${noun}s`): string {
  return `${count(amount)} ${amount === 1 ? noun : pluralNoun}`;
}

/** Parse a user-typed amount like `$1,250.00`; returns NaN when it is not a number. */
export function parseAmount(value: string): number {
  const clean = value.replace(/[$,\s]/g, '');
  if (!clean) return 0;
  const amount = Number(clean);
  return Number.isFinite(amount) ? amount : Number.NaN;
}

export function todayIso(now: Date = new Date()): string {
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}
