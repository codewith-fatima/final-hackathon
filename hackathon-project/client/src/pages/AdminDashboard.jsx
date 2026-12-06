import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api';
import StatusBadge from '../components/StatusBadge';
import { useSocketEvent } from '../context/AuthContext';
import { AREAS, btn, btnDanger, btnOutline, card, fmt, input, money, STATUSES } from '../ui';

function Bars({ title, rows }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className={card}>
      <h3 className="mb-3 font-bold">{title}</h3>
      {rows.length === 0 && <p className="text-sm text-slate-500">No data yet.</p>}
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.name} className="text-sm">
            <div className="flex justify-between"><span>{r.name}</span><span className="font-semibold">{r.count}</span></div>
            <div className="mt-1 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-emerald-500" style={{ width: `${(r.count / max) * 100}%` }} /></div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Overview() {
  const [s, setS] = useState(null);
  const load = useCallback(() => api.get('/admin/stats').then((r) => setS(r.data)), []);
  useEffect(() => { load(); }, [load]);
  useSocketEvent('notification:new', load);
  if (!s) return <p className="text-slate-500">Loading…</p>;
  const users = Object.fromEntries(s.users.map((u) => [u.name, u.count]));
  const stat = (t, v, sub) => (
    <div className={card}><p className="text-sm text-slate-500">{t}</p><p className="mt-1 text-2xl font-extrabold">{v}</p>{sub && <p className="text-xs text-slate-400">{sub}</p>}</div>
  );
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stat('Total bookings', s.totalBookings)}
        {stat('Revenue (simulated)', money(s.revenue.total), `${s.revenue.payments} payments`)}
        {stat('Pending providers', s.pendingProviders)}
        {stat('Users', (users.customer || 0) + (users.provider || 0) + (users.admin || 0), `${users.customer || 0} customers · ${users.provider || 0} providers`)}
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Bars title="Bookings by status" rows={s.byStatus} />
        <Bars title="Bookings by category" rows={s.byCategory} />
        <Bars title="Bookings by area" rows={s.byArea} />
      </div>
    </div>
  );
}

function Bookings() {
  const [f, setF] = useState({ q: '', status: '', category: '', area: '', from: '', to: '' });
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [categories, setCategories] = useState([]);
  useEffect(() => { api.get('/services').then((r) => setCategories([...new Set(r.data.map((s) => s.category))])); }, []);

  const params = useCallback(() => Object.fromEntries(Object.entries(f).filter(([, v]) => v)), [f]);
  const load = useCallback(() => api.get('/admin/bookings', { params: { ...params(), page } }).then((r) => setData(r.data)), [params, page]);
  useEffect(() => { const t = setTimeout(load, 300); return () => clearTimeout(t); }, [load]);
  useSocketEvent('notification:new', load);

  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setPage(1); };
  const exportCsv = async () => {
    const r = await api.get('/admin/export/bookings.csv', { params: params(), responseType: 'blob' });
    const url = URL.createObjectURL(r.data);
    const a = document.createElement('a');
    a.href = url; a.download = 'bookings.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3">
      <div className={`${card} grid gap-2 md:grid-cols-6`}>
        <input className={`${input} md:col-span-2`} placeholder="Search tracking no. or customer" value={f.q} onChange={set('q')} />
        <select className={input} value={f.status} onChange={set('status')}><option value="">All statuses</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <select className={input} value={f.category} onChange={set('category')}><option value="">All categories</option>{categories.map((c) => <option key={c}>{c}</option>)}</select>
        <select className={input} value={f.area} onChange={set('area')}><option value="">All areas</option>{AREAS.map((a) => <option key={a}>{a}</option>)}</select>
        <button className={btnOutline} onClick={exportCsv}>Export CSV</button>
        <input type="date" className={input} value={f.from} onChange={set('from')} aria-label="From date" />
        <input type="date" className={input} value={f.to} onChange={set('to')} aria-label="To date" />
      </div>
      <div className={`${card} overflow-x-auto p-0`}>
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>{['Tracking', 'Customer', 'Service', 'Area', 'Status', 'Price', 'Created'].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data?.items.map((b) => (
              <tr key={b._id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-semibold"><Link className="text-emerald-700" to={`/bookings/${b._id}`}>{b.trackingNumber}</Link></td>
                <td className="px-4 py-3">{b.customer?.name}</td>
                <td className="px-4 py-3">{b.service?.name}</td>
                <td className="px-4 py-3">{b.area}</td>
                <td className="px-4 py-3"><StatusBadge status={b.status} /></td>
                <td className="px-4 py-3">{money(b.price)}</td>
                <td className="px-4 py-3 text-slate-500">{fmt(b.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {data && data.items.length === 0 && <p className="p-6 text-center text-slate-500">No bookings match these filters.</p>}
      </div>
      {data && (
        <div className="flex items-center justify-between text-sm text-slate-500">
          <span>{data.total} bookings</span>
          <div className="flex items-center gap-2">
            <button className={btnOutline} disabled={page <= 1} onClick={() => setPage(page - 1)}>Prev</button>
            <span>Page {data.page} / {data.pages || 1}</span>
            <button className={btnOutline} disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Providers() {
  const [status, setStatus] = useState('pending');
  const [list, setList] = useState(null);
  const [reject, setReject] = useState({});
  const [error, setError] = useState('');
  const load = useCallback(() => api.get('/admin/providers', { params: { status } }).then((r) => setList(r.data)), [status]);
  useEffect(() => { load(); }, [load]);
  useSocketEvent('notification:new', load);

  const review = async (id, action) => {
    setError('');
    try { await api.patch(`/admin/providers/${id}/review`, { action, reason: reject[id] }); await load(); } catch (e) { setError(errMsg(e)); }
  };

  return (
    <div className="space-y-3">
      <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="pending">Pending review</option><option value="verified">Verified</option><option value="rejected">Rejected</option><option value="">All</option>
      </select>
      {error && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {list?.length === 0 && <div className={`${card} text-center text-slate-500`}>No providers in this list.</div>}
      <div className="grid gap-3 md:grid-cols-2">
        {list?.map((p) => (
          <div key={p._id} className={`${card} space-y-2`}>
            <div className="flex items-start justify-between gap-2">
              <div><p className="font-bold">{p.user?.name}</p><p className="text-xs text-slate-400">{p.user?.email}</p></div>
              <StatusBadge status={p.status} />
            </div>
            <p className="text-sm">{p.service?.name} · {p.experienceYears} yrs</p>
            <p className="text-xs text-slate-500">Areas: {p.areasServed.join(', ')}</p>
            <div className="text-sm">
              {p.documents.length === 0 ? <span className="text-slate-400">No documents (seeded provider)</span> : p.documents.map((d, i) => <a key={i} href={d.url} target="_blank" rel="noreferrer" className="mr-3 font-medium text-emerald-700 underline">📄 {d.originalName}</a>)}
            </div>
            {p.status === 'rejected' && <p className="text-xs text-rose-600">Reason: {p.rejectionReason}</p>}
            {p.status !== 'verified' && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button className={btn} onClick={() => review(p._id, 'verify')}>Verify</button>
                <input className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Rejection reason" value={reject[p._id] || ''} onChange={(e) => setReject({ ...reject, [p._id]: e.target.value })} />
                <button className={btnDanger} onClick={() => review(p._id, 'reject')}>Reject</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const [tab, setTab] = useState('overview');
  const tabs = [['overview', 'Overview'], ['bookings', 'Bookings'], ['providers', 'Providers']];
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Admin dashboard</h1>
      <div className="flex gap-1 overflow-x-auto border-b border-slate-200">
        {tabs.map(([k, t]) => (
          <button key={k} onClick={() => setTab(k)} className={`whitespace-nowrap border-b-2 px-4 py-2 text-sm font-semibold ${tab === k ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>{t}</button>
        ))}
      </div>
      {tab === 'overview' && <Overview />}
      {tab === 'bookings' && <Bookings />}
      {tab === 'providers' && <Providers />}
    </div>
  );
}
