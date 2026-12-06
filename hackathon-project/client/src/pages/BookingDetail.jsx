import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errMsg } from '../api';
import StatusBadge, { VerifiedBadge } from '../components/StatusBadge';
import { useAuth, useSocketEvent } from '../context/AuthContext';
import { btn, btnDanger, btnOutline, CANCELLABLE, card, fmt, money, NEXT } from '../ui';
const uuid = () => {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};
export default function BookingDetail() {
  const { id } = useParams();
  const { user, refreshUser } = useAuth();
  const [b, setB] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  // One idempotency key per payment attempt: a retry re-sends the SAME key, so the server never charges twice.
  const payKey = useRef(uuid());

  const load = useCallback(() => api.get(`/bookings/${id}`).then((r) => setB(r.data)).catch((e) => setError(errMsg(e))), [id]);
  useEffect(() => { load(); }, [load]);
  useSocketEvent('booking:status', (p) => { if (p.bookingId === id) load(); });

  const changeStatus = async (to) => {
    setBusy(true); setError(''); setMsg('');
    try {
      await api.patch(`/bookings/${id}/status`, { status: to });
      await load();
    } catch (e) { setError(errMsg(e)); load(); }
    setBusy(false);
  };

  const pay = async () => {
    setBusy(true); setError(''); setMsg('');
    try {
      const { data } = await api.post(`/bookings/${id}/pay`, {}, { headers: { 'Idempotency-Key': payKey.current } });
      setMsg(data.replayed ? 'This payment was already processed. You were not charged again.' : 'Payment successful.');
      payKey.current = uuid();
      await Promise.all([load(), refreshUser()]);
    } catch (e) {
      if (e.response) payKey.current = uuid(); // definitive answer from server => new attempt gets a new key
      setError(errMsg(e));
    }
    setBusy(false);
  };

  if (error && !b) return <p className="rounded-lg bg-rose-50 p-4 text-rose-700">{error}</p>;
  if (!b) return <p className="text-slate-500">Loading…</p>;

  const role = user.role;
  const next = role === 'provider' ? NEXT[b.status] || [] : [];
  const canCancel = (CANCELLABLE[role] || []).includes(b.status) && !(role === 'provider' && !b.provider);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link to={role === 'customer' ? '/bookings' : role === 'provider' ? '/provider' : '/admin'} className="text-sm text-slate-500 hover:text-emerald-700">← Back</Link>
      <div className={card}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-slate-400">{b.trackingNumber}</p>
            <h1 className="text-2xl font-bold">{b.service?.name}</h1>
          </div>
          <StatusBadge status={b.status} />
        </div>
        <dl className="mt-4 grid gap-3 text-sm md:grid-cols-2">
          <div><dt className="text-slate-400">When</dt><dd className="font-medium">{fmt(b.scheduledFor)}</dd></div>
          <div><dt className="text-slate-400">Area</dt><dd className="font-medium">{b.area}</dd></div>
          <div><dt className="text-slate-400">Address</dt><dd className="font-medium">{b.address || '–'}</dd></div>
          <div><dt className="text-slate-400">Price</dt><dd className="font-medium">{money(b.price)} <StatusBadge status={b.paymentStatus} /></dd></div>
          <div><dt className="text-slate-400">Customer</dt><dd className="font-medium">{b.customer?.name}</dd></div>
          <div>
            <dt className="text-slate-400">Provider</dt>
            <dd className="font-medium">{b.provider ? <>{b.provider.user?.name} {b.provider.status === 'verified' && <VerifiedBadge />}</> : 'Waiting for a provider to accept'}</dd>
          </div>
          {b.notes && <div className="md:col-span-2"><dt className="text-slate-400">Notes</dt><dd>{b.notes}</dd></div>}
        </dl>
      </div>

      {(error || msg) && <p className={`rounded-lg p-3 text-sm ${error ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>{error || msg}</p>}

      <div className={`${card} flex flex-wrap items-center gap-2`}>
        {next.map((s) => <button key={s} className={btn} disabled={busy} onClick={() => changeStatus(s)}>{s === 'Accepted' ? 'Accept job' : `Mark: ${s}`}</button>)}
        {canCancel && <button className={btnDanger} disabled={busy} onClick={() => changeStatus('Cancelled')}>Cancel booking</button>}
        {role === 'customer' && b.paymentStatus === 'unpaid' && b.status !== 'Cancelled' && (
          <button className={btn} disabled={busy} onClick={pay}>Pay {money(b.price)} from wallet</button>
        )}
        {role === 'customer' && b.paymentStatus === 'unpaid' && b.status !== 'Cancelled' && <span className="text-xs text-slate-500">Balance: {money(user.walletBalance)}</span>}
        {b.paymentStatus === 'paid' && <Link to={`/receipt/${b._id}`} className={btnOutline}>View receipt</Link>}
        {!next.length && !canCancel && b.paymentStatus !== 'paid' && role !== 'customer' && <span className="text-sm text-slate-500">No actions available.</span>}
      </div>

      <div className={card}>
        <h2 className="mb-3 font-bold">Status history</h2>
        <ol className="relative space-y-4 border-l-2 border-emerald-200 pl-5">
          {b.statusHistory.map((h, i) => (
            <li key={i} className="relative">
              <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full bg-emerald-500" />
              <p className="text-sm font-semibold">{h.status} <span className="font-normal text-slate-400">by {h.byRole}</span></p>
              <p className="text-xs text-slate-500">{fmt(h.at)}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
