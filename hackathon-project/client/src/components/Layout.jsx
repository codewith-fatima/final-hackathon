import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { btnOutline, money } from '../ui';

function Navbar() {
  const { user, logout, unread } = useAuth();
  const [open, setOpen] = useState(false);
  const nav = useNavigate();

  const links = !user
    ? [['/', 'Home'], ['/login', 'Login'], ['/register', 'Register']]
    : user.role === 'customer'
    ? [['/', 'Home'], ['/book', 'Book a service'], ['/bookings', 'My bookings'], ['/wallet', `Wallet · ${money(user.walletBalance)}`]]
    : user.role === 'provider'
    ? [['/', 'Home'], ['/provider', 'Provider dashboard']]
    : [['/', 'Home'], ['/admin', 'Admin dashboard']];

  const linkCls = ({ isActive }) => `block rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-emerald-50 text-emerald-700' : 'text-slate-600 hover:bg-slate-100'}`;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link to="/" className="text-xl font-extrabold tracking-tight text-emerald-700">
          Sahulat<span className="text-slate-400">.</span>
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          {links.map(([to, text]) => (
            <NavLink key={to} to={to} end={to === '/'} className={linkCls}>{text}</NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {user && (
            <Link to="/notifications" className="relative rounded-lg p-2 hover:bg-slate-100" aria-label="Notifications">
              <span className="text-xl">🔔</span>
              {unread > 0 && <span className="absolute -right-0.5 -top-0.5 min-w-5 rounded-full bg-rose-600 px-1 text-center text-xs font-bold text-white">{unread}</span>}
            </Link>
          )}
          {user && (
            <button className={`${btnOutline} hidden md:inline-flex`} onClick={() => { logout(); nav('/'); }}>
              Logout
            </button>
          )}
          <button className="rounded-lg p-2 text-2xl md:hidden" onClick={() => setOpen(!open)} aria-label="Menu">☰</button>
        </div>
      </div>
      {open && (
        <div className="space-y-1 border-t border-slate-100 px-4 pb-3 md:hidden" onClick={() => setOpen(false)}>
          {links.map(([to, text]) => (
            <NavLink key={to} to={to} end={to === '/'} className={linkCls}>{text}</NavLink>
          ))}
          {user && <button className="block w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-rose-600" onClick={() => { logout(); nav('/'); }}>Logout</button>}
        </div>
      )}
    </header>
  );
}

function Toast() {
  const { toast, setToast } = useAuth();
  const nav = useNavigate();
  if (!toast) return null;
  return (
    <div className="fixed bottom-4 right-4 z-50 w-80 max-w-[calc(100vw-2rem)] cursor-pointer rounded-xl border border-emerald-200 bg-white p-4 shadow-lg"
      onClick={() => { setToast(null); nav(toast.booking ? `/bookings/${toast.booking}` : '/notifications'); }}>
      <p className="text-sm font-bold text-emerald-700">🔔 {toast.title}</p>
      <p className="mt-1 text-sm text-slate-600">{toast.message}</p>
    </div>
  );
}

export default function Layout() {
  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-400">Sahulat · FemHack 2026 · synthetic demo data</footer>
      <Toast />
    </div>
  );
}
