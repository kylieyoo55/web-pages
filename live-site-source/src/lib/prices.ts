// Price helpers with no Firebase imports, so both the browser and the server can use them.

/** "$14 NZD" → "14" ; "" when there's no number. */
export const priceNumber = (price: string) => price.match(/\d+(\.\d+)?/)?.[0] ?? "";

/** Cents from a menu price like "$14 NZD". */
export const priceCents = (price: string) => Math.round(Number(priceNumber(price) || 0) * 100);

export const linesTotalCents = (lines: { price: string; qty: number }[]) =>
  lines.reduce((s, l) => s + priceCents(l.price) * l.qty, 0);

export const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export type OrderLine = { id: string; name: string; price: string; qty: number };
