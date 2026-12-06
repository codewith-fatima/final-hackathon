import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import StatusBadge from '../components/StatusBadge';
import { useSocketEvent } from '../context/AuthContext';
import { btn, card, fmt, money, STATUSES } from '../ui';

export default function MyBookings() {
  const [items, setItems] = useState(null);
  const [status, setStatus] = useState('');
  const load = useCallback(() => api.get('/bookings', { params: { status: status || undefined } }).then((r) => setItems(r.data)), [status]);
  useEffect(() => { load(); }, [load]);
  useSocketEvent('booking:status', load); // live updates

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">My bookings</h1>
        <div className="flex items-center gap-2">
          <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
          <Link to="/book" className={btn}>+ New booking</Link>
        </div>
      </div>
      {!items && <p className="text-slate-500">Loading…</p>}
      {items?.length === 0 && <div className={`${card} text-center text-slate-500`}>No bookings yet. <Link to="/book" className="font-semibold text-emerald-700">Book your first service</Link></div>}
      <div className="grid gap-3 md:grid-cols-2">
        {items?.map((b) => (
          <Link key={b._id} to={`/bookings/${b._id}`} className={`${card} block transition hover:border-emerald-300`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-slate-400">{b.trackingNumber}</p>
                <p className="text-lg font-bold">{b.service?.name}</p>
              </div>
              <StatusBadge status={b.status} />
            </div>
            <p className="mt-2 text-sm text-slate-600">{b.area} · {fmt(b.scheduledFor)}</p>
            <div className="mt-2 flex items-center justify-between text-sm">
              <span className="font-semibold">{money(b.price)}</span>
              <StatusBadge status={b.paymentStatus} />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
