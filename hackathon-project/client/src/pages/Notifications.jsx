import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuth, useSocketEvent } from '../context/AuthContext';
import { btnOutline, card, fmt } from '../ui';

export default function Notifications() {
  const { setUnread } = useAuth();
  const nav = useNavigate();
  const [items, setItems] = useState(null);
  const load = useCallback(() => api.get('/notifications').then((r) => { setItems(r.data.items); setUnread(r.data.unreadCount); }), [setUnread]);
  useEffect(() => { load(); }, [load]);
  useSocketEvent('notification:new', load);

  const open = async (n) => {
    if (!n.read) { const { data } = await api.patch(`/notifications/${n._id}/read`); setUnread(data.unreadCount); }
    if (n.booking) nav(`/bookings/${n.booking}`); else load();
  };
  const readAll = async () => { await api.patch('/notifications/read-all'); setUnread(0); load(); };

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Notifications</h1>
        <button className={btnOutline} onClick={readAll}>Mark all as read</button>
      </div>
      {!items && <p className="text-slate-500">Loading…</p>}
      {items?.length === 0 && <div className={`${card} text-center text-slate-500`}>Nothing here yet.</div>}
      {items?.map((n) => (
        <button key={n._id} onClick={() => open(n)} className={`${card} block w-full text-left transition hover:border-emerald-300 ${n.read ? 'opacity-70' : 'border-emerald-300 bg-emerald-50/40'}`}>
          <div className="flex items-start justify-between gap-2">
            <p className="font-semibold">{!n.read && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-emerald-500" />}{n.title}</p>
            <span className="whitespace-nowrap text-xs text-slate-400">{fmt(n.createdAt)}</span>
          </div>
          <p className="mt-1 text-sm text-slate-600">{n.message}</p>
        </button>
      ))}
    </div>
  );
}
