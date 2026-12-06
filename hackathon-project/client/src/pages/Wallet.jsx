import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../api';
import { useAuth } from '../context/AuthContext';
import { btn, btnOutline, card, fmt, input, label, money } from '../ui';
import StatusBadge from '../components/StatusBadge';

export default function Wallet() {
  const { refreshUser } = useAuth();
  const [data, setData] = useState(null);
  const [amount, setAmount] = useState(1000);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => api.get('/wallet').then((r) => setData(r.data)), []);
  useEffect(() => { load(); }, [load]);

  const topup = async () => {
    setBusy(true); setError('');
    try {
      await api.post('/wallet/topup', { amount: Number(amount) });
      await Promise.all([load(), refreshUser()]);
    } catch (e) { setError(errMsg(e)); }
    setBusy(false);
  };

  if (!data) return <p className="text-slate-500">Loading…</p>;
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 p-6 text-white">
        <p className="text-sm text-emerald-100">Sahulat Wallet balance (simulated)</p>
        <p className="mt-1 text-4xl font-extrabold">{money(data.balance)}</p>
      </div>
      <div className={`${card} space-y-3`}>
        <label className={label}>Add money (simulated top-up)</label>
        {error && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        <div className="flex flex-wrap gap-2">{[500, 1000, 5000, 10000].map((a) => <button key={a} className={btnOutline} onClick={() => setAmount(a)}>{a.toLocaleString()}</button>)}</div>
        <div className="flex gap-2">
          <input type="number" className={input} value={amount} onChange={(e) => setAmount(e.target.value)} />
          <button className={btn} disabled={busy} onClick={topup}>Top up</button>
        </div>
      </div>
      <div className={card}>
        <h2 className="mb-3 font-bold">Transactions</h2>
        {data.transactions.length === 0 && <p className="text-sm text-slate-500">No transactions yet.</p>}
        <ul className="divide-y divide-slate-100">
          {data.transactions.map((t) => (
            <li key={t._id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <div>
                <p className="font-medium">{t.type === 'topup' ? 'Top-up' : `Payment ${t.booking?.trackingNumber || ''}`}</p>
                <p className="text-xs text-slate-400">{fmt(t.createdAt)}</p>
              </div>
              <div className="text-right">
                <p className={`font-semibold ${t.type === 'topup' ? 'text-emerald-700' : 'text-slate-800'}`}>{t.type === 'topup' ? '+' : '−'}{money(t.amount)}</p>
                <StatusBadge status={t.status === 'success' ? 'paid' : t.status} />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
