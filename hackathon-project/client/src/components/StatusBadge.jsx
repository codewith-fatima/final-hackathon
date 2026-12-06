const COLORS = {
  Requested: 'bg-amber-100 text-amber-800',
  Accepted: 'bg-sky-100 text-sky-800',
  'On the way': 'bg-indigo-100 text-indigo-800',
  'In Progress': 'bg-violet-100 text-violet-800',
  Completed: 'bg-emerald-100 text-emerald-800',
  Cancelled: 'bg-rose-100 text-rose-800',
  pending: 'bg-amber-100 text-amber-800',
  verified: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-rose-100 text-rose-800',
  paid: 'bg-emerald-100 text-emerald-800',
  unpaid: 'bg-slate-100 text-slate-700',
  refunded: 'bg-sky-100 text-sky-800',
};

export default function StatusBadge({ status }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${COLORS[status] || 'bg-slate-100 text-slate-700'}`}>{status}</span>;
}

export function VerifiedBadge() {
  return <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700">✔ Verified</span>;
}