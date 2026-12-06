import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api';
import { useAuth } from '../context/AuthContext';
import { btn, card, errText, home, input, label } from '../ui';

export default function Register() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [error, setError] = useState('');
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm({ defaultValues: { role: 'customer' } });
  const role = watch('role');

  const onSubmit = async (v) => {
    setError('');
    try {
      const { data } = await api.post('/auth/register', v);
      login(data);
      nav(home(data.user.role));
    } catch (e) {
      setError(errMsg(e));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className={`${card} mx-auto max-w-md space-y-4`}>
      <h1 className="text-2xl font-bold">Create your account</h1>
      {error && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      <div>
        <label className={label}>Full name</label>
        <input className={input} {...register('name', { required: 'Name is required' })} />
        {errors.name && <p className={errText}>{errors.name.message}</p>}
      </div>
      <div>
        <label className={label}>Email</label>
        <input className={input} type="email" {...register('email', { required: 'Email is required' })} />
        {errors.email && <p className={errText}>{errors.email.message}</p>}
      </div>
      <div>
        <label className={label}>Phone</label>
        <input className={input} {...register('phone')} placeholder="03xx-xxxxxxx" />
      </div>
      <div>
        <label className={label}>Password</label>
        <input className={input} type="password" {...register('password', { required: 'Password is required', minLength: { value: 8, message: 'At least 8 characters' } })} />
        {errors.password && <p className={errText}>{errors.password.message}</p>}
      </div>
      <div>
        <label className={label}>I am a</label>
        <select className={input} {...register('role')}>
          <option value="customer">Customer</option>
          <option value="provider">Service provider</option>
          <option value="admin">Admin (invite code needed)</option>
        </select>
      </div>
      {role === 'admin' && (
        <div>
          <label className={label}>Admin invite code</label>
          <input className={input} {...register('inviteCode', { required: 'Invite code is required' })} />
          {errors.inviteCode && <p className={errText}>{errors.inviteCode.message}</p>}
        </div>
      )}
      <button className={`${btn} w-full`} disabled={isSubmitting}>{isSubmitting ? 'Creating…' : 'Sign up'}</button>
      <p className="text-center text-sm text-slate-500">Already registered? <Link className="font-semibold text-emerald-700" to="/login">Login</Link></p>
    </form>
  );
}
