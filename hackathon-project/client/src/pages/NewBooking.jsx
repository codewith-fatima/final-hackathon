import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api';
import { AREAS, btn, card, errText, input, label, money } from '../ui';

export default function NewBooking() {
  const nav = useNavigate();
  const [services, setServices] = useState([]);
  const [providers, setProviders] = useState([]);
  const [error, setError] = useState('');
  const { register, handleSubmit, watch, setValue, formState: { errors, isSubmitting } } = useForm({ defaultValues: { category: '', serviceId: '', providerId: '' } });
  const category = watch('category');
  const serviceId = watch('serviceId');
  const area = watch('area');

  useEffect(() => {
    api.get('/services').then((r) => setServices(r.data));
  }, []);
  const categories = useMemo(() => [...new Set(services.map((s) => s.category))], [services]);
  const options = services.filter((s) => s.category === category);
  const service = services.find((s) => s._id === serviceId);

  useEffect(() => {
    setValue('providerId', '');
    if (!serviceId) return setProviders([]);
    api.get('/providers', { params: { serviceId, area: area || undefined } }).then((r) => setProviders(r.data));
  }, [serviceId, area, setValue]);

  useEffect(() => {
    if (service) setValue('price', service.minPrice);
  }, [service, setValue]);

  const onSubmit = async (v) => {
    setError('');
    try {
      const { data } = await api.post('/bookings', { serviceId: v.serviceId, providerId: v.providerId || undefined, area: v.area, scheduledFor: new Date(v.scheduledFor).toISOString(), address: v.address, notes: v.notes, price: v.price });
      nav(`/bookings/${data._id}`);
    } catch (e) {
      setError(errMsg(e));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className={`${card} mx-auto max-w-2xl space-y-4`}>
      <h1 className="text-2xl font-bold">Book a service</h1>
      {error && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label className={label}>Category</label>
          <select className={input} {...register('category', { required: 'Choose a category', onChange: () => setValue('serviceId', '') })}>
            <option value="">Select…</option>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          {errors.category && <p className={errText}>{errors.category.message}</p>}
        </div>
        <div>
          <label className={label}>Service</label>
          <select className={input} {...register('serviceId', { required: 'Choose a service' })}>
            <option value="">Select…</option>
            {options.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
          </select>
          {errors.serviceId && <p className={errText}>{errors.serviceId.message}</p>}
        </div>
        <div>
          <label className={label}>Area</label>
          <select className={input} {...register('area', { required: 'Choose your area' })}>
            <option value="">Select…</option>
            {AREAS.map((a) => <option key={a}>{a}</option>)}
          </select>
          {errors.area && <p className={errText}>{errors.area.message}</p>}
        </div>
        <div>
          <label className={label}>Date &amp; time</label>
          <input type="datetime-local" className={input} {...register('scheduledFor', { required: 'Pick a date and time' })} />
          {errors.scheduledFor && <p className={errText}>{errors.scheduledFor.message}</p>}
        </div>
      </div>
      <div>
        <label className={label}>Preferred provider <span className="font-normal text-slate-400">(optional, verified only)</span></label>
        <select className={input} {...register('providerId')}>
          <option value="">Any verified provider in my area</option>
          {providers.map((p) => <option key={p._id} value={p._id}>✔ {p.user?.name} · {p.experienceYears} yrs · ★ {p.ratingAvg || '–'}</option>)}
        </select>
      </div>
      <div>
        <label className={label}>Price (PKR){service && <span className="font-normal text-slate-400"> · range {money(service.minPrice)} – {service.maxPrice.toLocaleString()}</span>}</label>
        <input type="number" className={input} {...register('price', { required: 'Price is required', valueAsNumber: true })} />
      </div>
      <div>
        <label className={label}>Address</label>
        <input className={input} {...register('address', { required: 'Address is required' })} />
        {errors.address && <p className={errText}>{errors.address.message}</p>}
      </div>
      <div>
        <label className={label}>Notes</label>
        <textarea rows={3} className={input} {...register('notes')} />
      </div>
      <button className={`${btn} w-full`} disabled={isSubmitting}>{isSubmitting ? 'Requesting…' : 'Request booking'}</button>
    </form>
  );
}
