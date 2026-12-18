import { useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { CrestLogo } from '../components/CrestLogo.tsx';
import { useAuth } from '../context/AuthContext.tsx';

export function LoginPage({ onBackToHome }: { onBackToHome: () => void }) {
  const { login } = useAuth();
  const [shown, show] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    setError('');
    setBusy(true);
    const result = await login(String(form.get('email')).trim(), String(form.get('password')));
    if (!result.success) setError(result.error || 'Could not sign in.');
    setBusy(false);
  }

  return (
    <main className="min-h-dvh bg-slate-100 grid place-items-center p-5 text-slate-900">
      <div className="w-full max-w-md">
        <button className="mb-5 inline-flex items-center gap-2 text-sm text-slate-700 hover:underline" onClick={onBackToHome}>
          <ArrowLeft size={16}/> Home
        </button>
        <section className="overflow-hidden rounded-2xl bg-white shadow-lg ring-1 ring-slate-200">
          <div className="bg-[#0b1b3d] px-7 py-6 flex items-center gap-4 text-white">
            <CrestLogo showText={false}/>
            <div><div className="text-xs font-semibold tracking-[.18em] text-amber-300">MIT MYSORE</div>
              <p className="mt-1 font-medium leading-snug">Faculty Portfolio Management System</p>
            </div>
          </div>
          <form className="p-7 space-y-5" onSubmit={submit}>
            <h1 className="text-2xl font-semibold">Sign in</h1>
            {error && <p role="alert" className="text-sm text-rose-800 bg-rose-50 rounded-lg p-3">{error}</p>}
            <label className="block text-sm font-medium">Institutional email
              <input required name="email" type="email" autoComplete="username" className="block mt-2 text-base w-full border border-slate-300 p-3 rounded-lg"/>
            </label>
            <div>
              <label htmlFor="password" className="text-sm font-medium">Password</label>
              <div className="relative mt-2">
                <input required id="password" name="password" type={shown ? 'text' : 'password'} autoComplete="current-password" className="w-full border border-slate-300 p-3 pr-12 rounded-lg"/>
                <button type="button" aria-label={shown ? 'Hide password' : 'Show password'} className="absolute inset-y-0 right-0 px-4 text-slate-600" onClick={() => show(!shown)}>
                  {shown ? <EyeOff size={18}/> : <Eye size={18}/>}
                </button>
              </div>
            </div>
            <button disabled={busy} className="flex w-full items-center gap-3 justify-center font-medium bg-[#7b1113] hover:bg-[#600d0f] disabled:opacity-60 text-white p-3 rounded-lg">
              {busy ? 'Signing in…' : 'Sign in'} <ArrowRight size={18}/>
            </button>
            <p className="flex gap-2 text-sm leading-relaxed text-slate-600"><ShieldCheck className="shrink-0" size={19}/>
              For first access or a password reset, contact your department administrator.</p>
          </form>
        </section>
      </div>
    </main>
  );
}
