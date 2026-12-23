/* Quotation design tokens & formatters — mirrored from user-side Sai Builders module. */

export const CANVAS = '#15181D';
export const ACCENT = '#C9A977';
export const PANEL = 'rgba(17,20,26,0.95)';
export const HAIR = '#2E353D';
export const MUTED = '#8B96A3';

export const MONO = "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace";
export const SANS = "'Barlow Condensed', 'Oswald', 'Inter', -apple-system, sans-serif";

export const SQFT = 10.7639;

export const inr = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;

export const inrFmt = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export const plainFmt = new Intl.NumberFormat('en-IN');

export const shortDateFmt = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  year: '2-digit',
});
