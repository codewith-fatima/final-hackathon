import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api';
import { useAuth } from '../context/AuthContext';
import { btn, btnOutline, card, errText, home, input, label } from '../ui';

const DEMO = [['Customer', 'customer@sahulat.test', 'Customer@123'], ['Provider', 'provider@sahulat.test', 'Provider@123'], ['Admin', 'admin@sahulat.test', 'Admin@12345']];

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [error, setError] = useState('');
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm();

  const onSubmit = async (v) => {
    setError('');
    try {
      const { data } = await api.post('/auth/login', v);
      login(data);
      nav(home(data.user.role));
    } catch (e) {
      setError(errMsg(e));
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <form onSubmit={handleSubmit(onSubmit)} className={`${card} space-y-4`}>
        <h1 className="text-2xl font-bold">Welcome back</h1>
        {error && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        <div>
          <label className={label}>Email</label>
          <input className={input} type="email" {...register('email', { required: 'Email is required' })} />
          {errors.email && <p className={errText}>{errors.email.message}</p>}
        </div>
        <div>
          <label className={label}>Password</label>
          <input className={input} type="password" {...register('password', { required: 'Password is required' })} />
          {errors.password && <p className={errText}>{errors.password.message}</p>}
        </div>
        <button className={`${btn} w-full`} disabled={isSubmitting}>{isSubmitting ? 'Signing in…' : 'Login'}</button>
        <p className="text-center text-sm text-slate-500">New here? <Link className="font-semibold text-emerald-700" to="/register">Create an account</Link></p>
      </form>
      <div className={card}>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Seeded demo accounts</p>
        <div className="flex flex-wrap gap-2">
          {DEMO.map(([n, e, p]) => (
            <button key={n} type="button" className={btnOutline} onClick={() => { setValue('email', e); setValue('password', p); }}>{n}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
