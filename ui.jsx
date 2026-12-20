import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { MoreHorizontal, Flag, Ban, X, LockKeyhole, ShieldAlert } from 'lucide-react';
import { supabase, useCtx, colorOf, initialsOf, errText, untilText } from './lib.js';

export function Avatar({ id, name }) {
  return <div className={`avatar ${colorOf(id)}`}>{initialsOf(name)}</div>;
}

export function PageHeading({ eyebrow, title, description, action }) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}

export function SetupNeeded() {
  return (
    <div className="content narrow">
      <div className="restricted">
        <ShieldAlert size={42} />
        <h2>Supabase সংযুক্ত করা হয়নি</h2>
        <p>
          <code>.env</code> ফাইলে VITE_SUPABASE_URL ও VITE_SUPABASE_ANON_KEY বসাও, তারপর dev server আবার চালাও।
          বিস্তারিত README-তে আছে।
        </p>
      </div>
    </div>
  );
}

export function RequireAuth({ children }) {
  const { session, profile, ban } = useCtx();
  if (!supabase) return <SetupNeeded />;
  if (!session) {
    return (
      <div className="content narrow">
        <div className="restricted">
          <LockKeyhole size={42} />
          <h2>লগইন প্রয়োজন</h2>
          <p>এই অংশ দেখতে অ্যাকাউন্টে ঢোকো।</p>
          <div className="row-center">
            <NavLink to="/login" className="btn primary">Log in</NavLink>
            <NavLink to="/register" className="btn outline">Create account</NavLink>
          </div>
        </div>
      </div>
    );
  }
  if (profile && ban.permanent) {
    return (
      <div className="content narrow">
        <div className="restricted">
          <ShieldAlert size={42} />
          <h2>অ্যাকাউন্ট ব্যান করা হয়েছে</h2>
          <p>কমিউনিটির নিয়ম ভাঙার কারণে এই অ্যাকাউন্ট বন্ধ করা হয়েছে।</p>
        </div>
      </div>
    );
  }
  return children;
}

// সাময়িক ব্যান চললে কাজের জায়গার ওপরে দেখানো হয়
export function RestrictedNote() {
  const { ban } = useCtx();
  if (!ban.restricted || ban.permanent) return null;
  return (
    <div className="admin-warning">
      <ShieldAlert size={19} /> অশালীন ভাষার কারণে {untilText(ban.until)} পর্যন্ত তুমি মেসেজ, পোস্ট বা উত্তর দিতে পারবে না।
    </div>
  );
}

export function RudeNote() {
  return <p className="rude-note">অশালীন ভাষা লিখলে অ্যাকাউন্ট ২ দিনের জন্য আপনা-আপনি ব্যান হবে। ফোন নম্বর শেয়ার করা যায় না।</p>;
}

export function ReportDialog({ targetUserId, postId, context = '', title, onClose }) {
  const { session, setNotice } = useCtx();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const r = reason.trim();
    if (r.length < 3) return;
    setBusy(true);
    const { error } = await supabase.from('reports').insert({
      reporter_id: session.user.id,
      target_user_id: targetUserId || null,
      post_id: postId || null,
      reason: r.slice(0, 300),
      context: context.slice(0, 1500),
    });
    setBusy(false);
    if (error) { setNotice(errText(error)); return; }
    setNotice('রিপোর্ট পাঠানো হয়েছে। ধন্যবাদ, Admin দেখবে।');
    onClose();
  }

  return (
    <div className="modal-back" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="modal-head">
          <b>{title || 'Report'}</b>
          <button type="button" className="icon-button small" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <p className="modal-note">কী সমস্যা হয়েছে সংক্ষেপে লেখো। প্রাসঙ্গিক তথ্য (যেমন সাম্প্রতিক কিছু বার্তা) শুধু Admin দেখতে পারবে।</p>
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} minLength={3} required rows={4} placeholder="সমস্যাটা লেখো" />
        <button className="btn primary full" disabled={busy}>{busy ? 'Sending...' : 'Send report'}</button>
      </form>
    </div>
  );
}

export function UserMenu({ user, context }) {
  const { session, setNotice, reloadBlocks } = useCtx();
  const [open, setOpen] = useState(false);
  const [report, setReport] = useState(false);

  async function block() {
    setOpen(false);
    if (!window.confirm(`${user.full_name}-কে ব্লক করবে? সে আর তোমাকে মেসেজ করতে পারবে না।`)) return;
    const { error } = await supabase.from('blocks').insert({ blocker_id: session.user.id, blocked_id: user.id });
    if (error && error.code !== '23505') { setNotice(errText(error)); return; }
    await reloadBlocks();
    setNotice('ব্লক করা হয়েছে।');
  }

  return (
    <div className="menu-wrap">
      <button className="icon-button small" onClick={() => setOpen(!open)} aria-label="More options"><MoreHorizontal size={18} /></button>
      {open && (
        <div className="menu-pop">
          <button onClick={() => { setOpen(false); setReport(true); }}><Flag size={14} /> Report</button>
          <button onClick={block}><Ban size={14} /> Block</button>
        </div>
      )}
      {report && <ReportDialog targetUserId={user.id} context={context} title={`Report ${user.full_name}`} onClose={() => setReport(false)} />}
    </div>
  );
}

export function StudentCard({ student }) {
  const nav = useNavigate();
  return (
    <article className="student-card">
      <div className="student-card-top">
        <Avatar id={student.id} name={student.full_name} />
        <UserMenu user={student} />
      </div>
      <h3>{student.full_name}{student.role === 'admin' && <span className="badge-admin">Admin</span>}</h3>
      <p>{student.college || '—'}</p>
      {student.bio && <p className="bio">{student.bio}</p>}
      <div className="student-tags">
        <span>{student.year}</span>
        <span>{student.group_name}</span>
        {student.looking_for_study && <span className="tag-study">Study partner</span>}
      </div>
      <div className="student-card-bottom">
        <span />
        <button className="outline-btn" onClick={() => nav(`/messages/${student.id}`)}>Message</button>
      </div>
    </article>
  );
}
