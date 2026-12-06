export const btn = 'inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50';
export const btnOutline = 'inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50';
export const btnDanger = 'inline-flex items-center justify-center rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50';
export const input = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200';
export const label = 'mb-1 block text-sm font-medium text-slate-700';
export const card = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';
export const errText = 'mt-1 text-xs text-rose-600';

export const AREAS = ['Clifton', 'DHA', 'FB Area', 'Gulistan-e-Johar', 'Gulshan-e-Iqbal', 'Korangi', 'Lyari', 'Malir', 'Nazimabad', 'North Nazimabad', 'PECHS', 'Saddar'];
export const STATUSES = ['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed', 'Cancelled'];

// UI hints only. The server is the real authority and re-checks every transition.
export const NEXT = { Requested: ['Accepted'], Accepted: ['On the way'], 'On the way': ['In Progress'], 'In Progress': ['Completed'] };
export const CANCELLABLE = {
  customer: ['Requested', 'Accepted'],
  provider: ['Requested', 'Accepted', 'On the way'],
  admin: ['Requested', 'Accepted', 'On the way', 'In Progress'],
};

export const money = (n) => `PKR ${Number(n || 0).toLocaleString()}`;
export const fmt = (d) => (d ? new Date(d).toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' }) : '');
export const home = (role) => (role === 'admin' ? '/admin' : role === 'provider' ? '/provider' : '/bookings');

export const uuid = () => {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};