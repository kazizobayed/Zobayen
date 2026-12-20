import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { ArrowRight, LockKeyhole } from 'lucide-react';
import { supabase, useCtx, errText, YEARS, GROUPS, googleEnabled } from '../lib.js';
import { SetupNeeded } from '../ui.jsx';

function Brand() {
  return <div className="auth-brand"><div className="brand-mark">Z</div><div><b>ZOBAYEN</b><small>STUDENT COMMUNITY</small></div></div>;
}

export function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { setNotice } = useCtx();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [college, setCollege] = useState('');
  const [year, setYear] = useState(YEARS[0]);
  const [group, setGroup] = useState(GROUPS[0]);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!supabase) return <SetupNeeded />;

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      if (isRegister) {
        if (!agree) throw new Error('নিয়মাবলিতে সম্মতি দিতে হবে।');
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: name.trim(), college: college.trim(), year, group_name: group },
            emailRedirectTo: window.location.origin,
          },
        });
        if (error) throw error;
        if (data.session) { navigate('/'); }
        else setNotice('অ্যাকাউন্ট তৈরি হয়েছে। ইমেইলে পাঠানো লিংকে ক্লিক করে confirm করো (Spam ফোল্ডারও দেখো)।');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        navigate('/');
      }
    } catch (err) {
      setNotice(errText(err));
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } });
    if (error) setNotice(errText(error));
  }

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <Brand />
        <div className="eyebrow">{isRegister ? 'JOIN THE COMMUNITY' : 'WELCOME BACK'}</div>
        <h1>{isRegister ? 'Create your account.' : 'Welcome back.'}</h1>
        <p>{isRegister ? 'রাজশাহীর শিক্ষার্থী কমিউনিটিতে যোগ দাও।' : 'তোমার অ্যাকাউন্টে প্রবেশ করো।'}</p>
        <form onSubmit={submit} className="auth-form">
          {isRegister && (
            <>
              <label>Full name<input required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="তোমার নাম" autoComplete="name" /></label>
              <label>College<input required maxLength={80} value={college} onChange={(e) => setCollege(e.target.value)} placeholder="তোমার কলেজ" /></label>
              <div className="form-row">
                <label>Year<select value={year} onChange={(e) => setYear(e.target.value)}>{YEARS.map((y) => <option key={y}>{y}</option>)}</select></label>
                <label>Group<select value={group} onChange={(e) => setGroup(e.target.value)}>{GROUPS.map((g) => <option key={g}>{g}</option>)}</select></label>
              </div>
            </>
          )}
          <label>Email<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" autoComplete="email" /></label>
          <label>Password<input type="password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="কমপক্ষে ৮ অক্ষর" autoComplete={isRegister ? 'new-password' : 'current-password'} /></label>
          {isRegister && (
            <label className="check-row">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span>আমি <NavLink to="/rules" target="_blank">Rules & Safety</NavLink> পড়েছি ও মানতে রাজি।</span>
            </label>
          )}
          <button className="btn primary full" disabled={busy}>{busy ? 'Please wait...' : isRegister ? 'Create account' : 'Log in'} <ArrowRight size={16} /></button>
        </form>
        {googleEnabled && <button className="btn outline full google-btn" onClick={google}>Continue with Google</button>}
        {!isRegister && <div className="auth-switch"><NavLink to="/forgot">পাসওয়ার্ড ভুলে গেছ?</NavLink></div>}
        <div className="auth-switch">
          {isRegister ? 'আগে থেকেই অ্যাকাউন্ট আছে?' : 'নতুন এখানে?'}
          <NavLink to={isRegister ? '/login' : '/register'}>{isRegister ? 'Log in' : 'Create account'}</NavLink>
        </div>
        <div className="auth-foot"><LockKeyhole size={14} /> তোমার ইমেইল অন্য শিক্ষার্থীরা দেখতে পায় না।</div>
      </div>
    </div>
  );
}

export function ForgotPage() {
  const { setNotice } = useCtx();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  if (!supabase) return <SetupNeeded />;

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset` });
    setBusy(false);
    setNotice(error ? errText(error) : 'ইমেইল থাকলে পাসওয়ার্ড রিসেটের লিংক পাঠানো হয়েছে।');
  }

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <Brand />
        <h1>Reset password.</h1>
        <p>তোমার ইমেইল দাও, রিসেটের লিংক পাঠাব।</p>
        <form onSubmit={submit} className="auth-form">
          <label>Email<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <button className="btn primary full" disabled={busy}>{busy ? 'Please wait...' : 'Send link'}</button>
        </form>
        <div className="auth-switch"><NavLink to="/login">Log in-এ ফিরে যাও</NavLink></div>
      </div>
    </div>
  );
}

export function ResetPage() {
  const { setNotice, session } = useCtx();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  if (!supabase) return <SetupNeeded />;

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) { setNotice(errText(error)); return; }
    setNotice('পাসওয়ার্ড বদলানো হয়েছে।');
    navigate('/');
  }

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <Brand />
        <h1>নতুন পাসওয়ার্ড।</h1>
        {!session && <p>ইমেইলের লিংকে ক্লিক করে এই পেজে এসো।</p>}
        <form onSubmit={submit} className="auth-form">
          <label>New password<input type="password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" /></label>
          <button className="btn primary full" disabled={busy || !session}>{busy ? 'Please wait...' : 'Save password'}</button>
        </form>
      </div>
    </div>
  );
}
