import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { btn, btnOutline, card, home, money } from '../ui';

const ICONS = { 'Home Services': '🛠️', Health: '🩺', 'Bills & Top-ups': '💡', Education: '📚' };

export default function Home() {
  const { user } = useAuth();
  const [services, setServices] = useState([]);
  useEffect(() => {
    api.get('/services').then((r) => setServices(r.data)).catch(() => {});
  }, []);
  const groups = services.reduce((acc, s) => ((acc[s.category] ||= []).push(s), acc), {});

  return (
    <div className="space-y-12">
      <section className="rounded-3xl bg-gradient-to-br from-emerald-600 to-teal-700 px-6 py-14 text-center text-white md:px-12">
        <h1 className="mx-auto max-w-2xl text-3xl font-extrabold leading-tight md:text-5xl">One app for everyday services in Karachi</h1>
        <p className="mx-auto mt-4 max-w-xl text-emerald-50">Book trusted home, health, bills and tutoring services. Track every job live, from request to completion.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {user ? (
            <Link to={user.role === 'customer' ? '/book' : home(user.role)} className="rounded-lg bg-white px-5 py-2.5 font-semibold text-emerald-700 hover:bg-emerald-50">
              {user.role === 'customer' ? 'Book a service' : 'Go to dashboard'}
            </Link>
          ) : (
            <>
              <Link to="/register" className="rounded-lg bg-white px-5 py-2.5 font-semibold text-emerald-700 hover:bg-emerald-50">Get started</Link>
              <Link to="/login" className="rounded-lg border border-white/60 px-5 py-2.5 font-semibold text-white hover:bg-white/10">Login</Link>
            </>
          )}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {[['1. Request', 'Pick a service, area and time. Verified providers near you get an instant alert.'],
          ['2. Track live', 'Accepted → On the way → In Progress → Completed, updated in real time.'],
          ['3. Pay securely', 'Pay from your Sahulat Wallet. Retries never double charge.']].map(([t, d]) => (
          <div key={t} className={card}>
            <h3 className="font-bold text-emerald-700">{t}</h3>
            <p className="mt-2 text-sm text-slate-600">{d}</p>
          </div>
        ))}
      </section>

      <section>
        <h2 className="mb-4 text-2xl font-bold">Our services</h2>
        {services.length === 0 && <p className="text-sm text-slate-500">Loading services…</p>}
        <div className="grid gap-4 md:grid-cols-2">
          {Object.entries(groups).map(([cat, list]) => (
            <div key={cat} className={card}>
              <h3 className="mb-3 text-lg font-bold">{ICONS[cat]} {cat}</h3>
              <ul className="divide-y divide-slate-100">
                {list.map((s) => (
                  <li key={s._id} className="flex items-center justify-between py-2 text-sm">
                    <span>{s.name}</span>
                    <span className="text-slate-500">{money(s.minPrice)} – {s.maxPrice.toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
