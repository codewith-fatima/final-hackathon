import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api, { errMsg } from '../api';
import StatusBadge from '../components/StatusBadge';
import { card, fmt } from '../ui';

// Public page (QR target): shows limited info only
export default function Track() {
  const { tn } = useParams();
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api.get(`/track/${tn}`).then((r) => setD(r.data)).catch((e) => setError(errMsg(e)));
  }, [tn]);

  if (error) return <p className="mx-auto max-w-md rounded-lg bg-rose-50 p-4 text-rose-700">{error}</p>;
  if (!d) return <p className="text-center text-slate-500">Loading…</p>;
  return (
    <div className={`${card} mx-auto max-w-md space-y-3`}>
      <p className="text-sm font-semibold text-slate-400">{d.trackingNumber}</p>
      <div className="flex items-center justify-between"><h1 className="text-xl font-bold">{d.service}</h1><StatusBadge status={d.status} /></div>
      <p className="text-sm text-slate-500">Scheduled: {fmt(d.scheduledFor)}</p>
      <ol className="space-y-2 border-l-2 border-emerald-200 pl-4">
        {d.history.map((h, i) => <li key={i} className="text-sm"><b>{h.status}</b> <span className="text-slate-400">· {fmt(h.at)}</span></li>)}
      </ol>
    </div>
  );
}
