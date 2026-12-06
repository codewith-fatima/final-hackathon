import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import api, { errMsg } from '../api';
import { btn, btnOutline, card, fmt, money } from '../ui';

export default function Receipt() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api.get(`/bookings/${id}/receipt`).then((r) => setData(r.data)).catch((e) => setError(errMsg(e)));
  }, [id]);

  if (error) return <p className="rounded-lg bg-rose-50 p-4 text-rose-700">{error}</p>;
  if (!data) return <p className="text-slate-500">Loading…</p>;
  const { booking: b, transaction: t } = data;
 const trackUrl = `${import.meta.env.VITE_PUBLIC_URL || window.location.origin}/track/${b.trackingNumber}`;
  return (
    <div className="mx-auto max-w-md space-y-3">
      <div className={`${card} space-y-3`}>
        <div className="text-center">
          <p className="text-2xl font-extrabold text-emerald-700">Sahulat</p>
          <p className="text-sm text-slate-500">Payment receipt</p>
        </div>
        <dl className="space-y-2 border-y border-dashed border-slate-300 py-4 text-sm">
          {[['Tracking no.', b.trackingNumber], ['Service', b.service?.name], ['Customer', b.customer?.name], ['Provider', b.provider?.user?.name || '–'], ['Paid on', fmt(b.paidAt || t.createdAt)], ['Method', 'Sahulat Wallet'], ['Transaction', t._id.slice(-8).toUpperCase()]].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3"><dt className="text-slate-500">{k}</dt><dd className="text-right font-medium">{v}</dd></div>
          ))}
        </dl>
        <div className="flex items-center justify-between text-lg font-bold"><span>Total paid</span><span>{money(t.amount)}</span></div>
        <div className="flex flex-col items-center gap-1 pt-2">
          <QRCodeSVG value={trackUrl} size={110} />
          <p className="text-xs text-slate-400">Scan to track this booking</p>
        </div>
      </div>
      <div className="flex gap-2 print:hidden">
        <button className={btn} onClick={() => window.print()}>Print</button>
        <Link to={`/bookings/${b._id}`} className={btnOutline}>Back to booking</Link>
      </div>
    </div>
  );
}
