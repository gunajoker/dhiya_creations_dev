// Small helpers shared by the listing screen (product cards, filters, applied-filter chips).

// 950 -> "950", 1200 -> "1.2k", 51600 -> "51.6k", 243100 -> "243.1k", 1500000 -> "1.5M"
export function compactCount(n) {
  const v = Number(n) || 0;
  const trim = (x) => x.toFixed(1).replace(/\.0$/, '');
  if (v >= 1e6) return `${trim(v / 1e6)}M`;
  if (v >= 1000) return `${trim(v / 1000)}k`;
  return String(Math.round(v));
}

// The store's money() always prints two decimals ("₹1,500.00"). Filter labels read better without
// the empty paise, so whole amounts lose the ".00" ("₹1,500"); other amounts are left alone.
export const wholeMoney = (money, n) => String(money(n)).replace(/[.,]00$/, '');

export const priceRangeText = (money, lo, hi) => `${wholeMoney(money, lo)} - ${wholeMoney(money, hi)}`;

export const discountText = (pct) => `${pct}% and above`;

// Colour name -> CSS colour for the round swatches. The names themselves come from the database;
// this map only decides how a known name is painted. Unknown names get a neutral grey swatch.
const COLOR_CSS = {
  black: '#1c1c1c', white: '#ffffff', grey: '#9aa0a6', gray: '#9aa0a6', charcoal: '#3c4043', silver: '#c0c4c9',
  blue: '#2563eb', 'navy blue': '#1e2a5a', navy: '#1e2a5a', 'sky blue': '#7cc4f5', 'light blue': '#a9d4f5',
  teal: '#0f8b8d', turquoise: '#30c5c0', 'sea green': '#2e8b6f', green: '#2e9e4f', olive: '#6b7a2a',
  'lime green': '#9acd32', mint: '#a8e6cf', yellow: '#f5d21f', mustard: '#d4a017', gold: '#d4af37',
  orange: '#f28c28', peach: '#ffcba4', coral: '#ff7f6b', red: '#d62828', maroon: '#7b1e2b', burgundy: '#6d1a36',
  pink: '#f48fb1', magenta: '#c2187a', rose: '#e8799b', purple: '#7b3fa0', lavender: '#b9a7e0', violet: '#7f4fc9',
  mauve: '#b784a7', brown: '#7a4b2a', tan: '#c9a27a', beige: '#e6d5b8', cream: '#f5ecd7', khaki: '#b9a66b',
  'off white': '#f6f1e7', ivory: '#f8f4e3', rust: '#b5512b', copper: '#b87333', bronze: '#a97142',
  multi: 'conic-gradient(#e53935, #fdd835, #43a047, #1e88e5, #8e24aa, #e53935)',
  multicolor: 'conic-gradient(#e53935, #fdd835, #43a047, #1e88e5, #8e24aa, #e53935)',
  multicolour: 'conic-gradient(#e53935, #fdd835, #43a047, #1e88e5, #8e24aa, #e53935)',
};
const NEUTRAL_SWATCH = '#d4d5d9';

export function swatchColor(name) {
  const key = String(name || '').trim().toLowerCase().replace(/[-_]+/g, ' ').replace(/\s+/g, ' ');
  if (COLOR_CSS[key]) return COLOR_CSS[key];
  // A plain CSS colour name the map does not list (e.g. "indigo", "salmon") still paints correctly.
  const compact = key.replace(/ /g, '');
  if (/^[a-z]+$/.test(compact) && typeof CSS !== 'undefined' && CSS.supports?.('color', compact)) return compact;
  return NEUTRAL_SWATCH;
}
