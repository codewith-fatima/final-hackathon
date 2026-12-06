import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api';
import StatusBadge from '../components/StatusBadge';
import { useSocketEvent } from '../context/AuthContext';
import { AREAS, btn, card, errText, fmt, input, label, money, NEXT } from '../ui';

function ApplyForm({ profile, onDone }) {
  const [services, setServices] = useState([]);
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ defaultValues: { areas: profile?.areasServed || [], serviceId: profile?.service?._id || '', experienceYears: profile?.experienceYears || 0, bio: profile?.bio || '' } });
  useEffect(() => { api.get('/services').then((r) => setServices(r.data)); }, []);

  const onSubmit = async (v) => {
    setError('');
    const fd = new FormData();
    fd.append('serviceId', v.serviceId);
    fd.append('areasServed', [].concat(v.areas || []).join(','));
    fd.append('experienceYears', v.experienceYears);
    fd.append('bio', v.bio || '');
    Array.from(v.documents || []).forEach((f) => fd.append('documents', f));
    try {
      await api.post('/providers/apply', fd);
      onDone();
    } catch (e) { setError(errMsg(e)); }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className={`${card} space-y-4`}>
      <h2 className="text-xl font-bold">{profile ? 'Re-submit your application' : 'Apply as a service provider'}</h2>
      {profile?.status === 'rejected' && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">Your last application was rejected. Reason: {profile.rejectionReason}</p>}
      {error && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      <div>
        <label className={label}>Service you offer</label>
        <select className={input} {...register('serviceId', { required: 'Choose a service' })}>
          <option value="">Select…</option>
          {services.map((s) => <option key={s._id} value={s._id}>{s.category} · {s.name}</option>)}
        </select>
        {errors.serviceId && <p className={errText}>{errors.serviceId.message}</p>}
      </div>
      <div>
        <label className={label}>Areas you serve</label>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
          {AREAS.map((a) => (
            <label key={a} className="flex items-center gap-2 text-sm"><input type="checkbox" value={a} {...register('areas', { validate: (v) => (v && v.length > 0) || 'Select at least one area' })} />{a}</label>
          ))}
        </div>
        {errors.areas && <p className={errText}>{errors.areas.message}</p>}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label className={label}>Years of experience</label>
          <input type="number" min="0" className={input} {...register('experienceYears', { valueAsNumber: true })} />
        </div>
        <div>
          <label className={label}>Documents (CNIC, certificates) · PDF/JPG/PNG, max 5 MB</label>
          <input type="file" multiple accept=".pdf,.jpg,.jpeg,.png" className={input} {...register('documents', { validate: (f) => profile || (f && f.length > 0) || 'Upload at least one document' })} />
          {errors.documents && <p className={errText}>{errors.documents.message}</p>}
        </div>
      </div>
      <div>
        <label className={label}>About you</label>
        <textarea rows={3} className={input} {...register('bio')} />
      </div>
      <button className={btn} disabled={isSubmitting}>{isSubmitting ? 'Uploading…' : 'Submit application'}</button>
    </form>
  );
}

function JobCard({ b, onAct, busy }) {
  const next = NEXT[b.status] || [];
  return (
    <div className={card}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-slate-400">{b.trackingNumber}</p>
          <p className="font-bold">{b.service?.name}</p>
        </div>
        <StatusBadge status={b.status} />
      </div>
      <p className="mt-2 text-sm text-slate-600">{b.area} · {fmt(b.scheduledFor)}</p>
      <p className="text-sm font-semibold">{money(b.price)}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {next.map((s) => <button key={s} className={btn} disabled={busy} onClick={() => onAct(b._id, s)}>{s === 'Accepted' ? 'Accept job' : `Mark: ${s}`}</button>)}
        <Link to={`/bookings/${b._id}`} className="inline-flex items-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Details</Link>
      </div>
    </div>
  );
}

export default function ProviderDashboard() {
  const [profile, setProfile] = useState(undefined);
  const [jobs, setJobs] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadProfile = useCallback(() => api.get('/providers/me').then((r) => setProfile(r.data)), []);
  const loadJobs = useCallback(() => api.get('/bookings').then((r) => setJobs(r.data)), []);
  useEffect(() => { loadProfile(); }, [loadProfile]);
  useEffect(() => { if (profile?.status === 'verified') loadJobs(); }, [profile?.status, loadJobs]);

  // Live: new-job alerts, review results and status changes all refresh the page
  useSocketEvent('notification:new', (n) => {
    if (n.type === 'new-job') loadJobs();
    if (n.type === 'provider-review') loadProfile();
  });
  useSocketEvent('booking:status', loadJobs);

  const act = async (id, status) => {
    setBusy(true); setError('');
    try { await api.patch(`/bookings/${id}/status`, { status }); await loadJobs(); } catch (e) { setError(errMsg(e)); loadJobs(); }
    setBusy(false);
  };

  if (profile === undefined) return <p className="text-slate-500">Loading…</p>;
  if (!profile || profile.status === 'rejected') return <div className="mx-auto max-w-2xl"><ApplyForm profile={profile} onDone={loadProfile} /></div>;
  if (profile.status === 'pending') {
    return (
      <div className={`${card} mx-auto max-w-xl space-y-2 text-center`}>
        <p className="text-4xl">⏳</p>
        <h1 className="text-xl font-bold">Application under review</h1>
        <p className="text-sm text-slate-600">An admin will verify your documents soon. You'll get a live notification as soon as you're approved.</p>
        <StatusBadge status="pending" />
      </div>
    );
  }

  const open = jobs.filter((j) => !j.provider);
  const mine = jobs.filter((j) => j.provider);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Your jobs</h1>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-700">✔ Verified · {profile.service?.name}</span>
      </div>
      {error && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      <section>
        <h2 className="mb-2 font-bold">New job requests ({open.length})</h2>
        {open.length === 0 && <p className="text-sm text-slate-500">No open jobs in your areas right now. New ones appear here live.</p>}
        <div className="grid gap-3 md:grid-cols-2">{open.map((b) => <JobCard key={b._id} b={b} onAct={act} busy={busy} />)}</div>
      </section>
      <section>
        <h2 className="mb-2 font-bold">My jobs ({mine.length})</h2>
        {mine.length === 0 && <p className="text-sm text-slate-500">Jobs you accept will show here.</p>}
        <div className="grid gap-3 md:grid-cols-2">{mine.map((b) => <JobCard key={b._id} b={b} onAct={act} busy={busy} />)}</div>
      </section>
    </div>
  );
}
