'use client';

import { FormEvent, useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

export default function SetPasswordPage() {
  const [ready, setReady] = useState(false);
  const [validLink, setValidLink] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let active = true;
    async function prepare() {
      if (!supabase) {
        if (active) { setError('The school portal authentication service is not configured.'); setReady(true); }
        return;
      }
      const params = new URLSearchParams(window.location.search);
      const code = params.get('code');
      let session = (await supabase.auth.getSession()).data.session;
      if (code) {
        const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError) {
          if (active) setError('This password setup link is invalid or has expired. Please request a new setup email.');
          if (active) setReady(true);
          return;
        }
        session = data.session;
        window.history.replaceState({}, document.title, '/set-password');
      }
      if (active) {
        setValidLink(Boolean(session));
        if (!session) setError('Open the secure password setup link sent to the approved school email address.');
        setReady(true);
      }
    }
    prepare();
    return () => { active = false; };
  }, []);

  async function savePassword(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setError('');
    if (password.length < 8) { setError('Choose a password with at least 8 characters.'); return; }
    if (password !== confirmPassword) { setError('The passwords do not match.'); return; }
    setBusy(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) {
      setError(updateError.message);
      setBusy(false);
      return;
    }
    setSuccess(true);
    window.setTimeout(() => window.location.assign('/'), 1200);
  }

  return (
    <main className="setup">
      <section className="login-card">
        <div className="crest">H</div>
        <p className="eyebrow">HERO OF KNOWLEDGE SCHOOL</p>
        <h1>Set your password</h1>
        <p className="muted">Create your personal password to secure your school administrator account.</p>
        {!ready ? <div className="spinner" /> : success ? (
          <div className="success-note">Your password has been saved. Taking you into the school workspace…</div>
        ) : validLink ? (
          <form onSubmit={savePassword}>
            {error && <div className="alert">{error}</div>}
            <label>New password</label>
            <input type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters" />
            <label>Confirm new password</label>
            <input type="password" autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Enter the password again" />
            <button className="primary full" disabled={busy}>{busy ? 'Saving password…' : 'Save password and continue'}</button>
          </form>
        ) : (
          <>
            {error && <div className="alert">{error}</div>}
            <a className="primary full" href="/">Return to school portal</a>
          </>
        )}
        <small>Your email link is used only to verify your account and open this password setup page. You choose and save your own password here.</small>
      </section>
    </main>
  );
}
