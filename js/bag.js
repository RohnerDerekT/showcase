// Bag contents and totals. No DOM in here, so bag.test.mjs can run it in Node.
export const SIZES = {
  '20x20': { label: '20 × 20 × 4 in', price: 148, width: 4, height: 4 },
  '20x25': { label: '20 × 25 × 4 in', price: 176, width: 4, height: 5 },
  '24x24': { label: '24 × 24 × 4 in', price: 192, width: 4.8, height: 4.8 },
};
export const MAX_QTY = 20;

const clamp = (n) => Math.min(MAX_QTY, Math.max(1, Math.trunc(n) || 1));

/** Turns whatever was in storage into a valid bag: [{ size, qty }]. */
export function parseBag(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { return []; }
  if (!Array.isArray(raw)) return [];
  return raw.filter((i) => i && Object.hasOwn(SIZES, i.size)).map((i) => ({ size: i.size, qty: clamp(i.qty) }));
}

export function addItem(bag, size, qty) {
  const found = bag.find((i) => i.size === size);
  if (!found) return [...bag, { size, qty: clamp(qty) }];
  return bag.map((i) => (i === found ? { size, qty: clamp(i.qty + qty) } : i));
}

export const removeItem = (bag, size) => bag.filter((i) => i.size !== size);
export const countItems = (bag) => bag.reduce((n, i) => n + i.qty, 0);
export const subtotal = (bag) => bag.reduce((n, i) => n + i.qty * SIZES[i.size].price, 0);
