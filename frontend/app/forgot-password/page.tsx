'use client';
import { useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState(''); const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent) { event.preventDefault(); setBusy(true); setMessage(''); try { const { error } = await createClient().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/auth/callback?next=/reset-password` }); setMessage(error ? 'If the account exists, a reset email will be sent shortly.' : 'If the account exists, a reset email will be sent shortly.'); } catch { setMessage('If the account exists, a reset email will be sent shortly.'); } finally { setBusy(false); } }
  return <main className="flex min-h-screen items-center justify-center bg-neutral-50 px-4"><div className="w-full max-w-md rounded-xl border bg-white p-8 shadow-sm"><h1 className="text-2xl font-bold">Reset password</h1><p className="mt-2 text-sm text-neutral-600">Enter your email and we will send a secure reset link.</p>{message && <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm">{message}</p>}<form onSubmit={submit} className="mt-6 space-y-4"><input className="w-full rounded-lg border px-3 py-2" type="email" required autoComplete="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} /><button className="w-full rounded-lg bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-50" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button></form><p className="mt-5 text-sm"><Link className="underline" href="/login">Back to sign in</Link></p></div></main>;
}
