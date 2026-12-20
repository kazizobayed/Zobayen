import React, { useEffect, useState } from 'react';
import { supabase, useCtx, errText, YEARS, GROUPS, checkModeration } from '../lib.js';
import { PageHeading, RudeNote } from '../ui.jsx';

export default function ProfilePage() {
  const { session, profile, refreshProfile, setNotice, blockedIds, reloadBlocks } = useCtx();
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState([]);

  useEffect(() => {
    if (profile) {
      setForm({
        full_name: profile.full_name, college: profile.college, year: profile.year,
        group_name: profile.group_name, bio: profile.bio || '', looking_for_study: profile.looking_for_study,
      });
    }
  }, [profile]);

  useEffect(() => {
    const ids = [...blockedIds];
    if (!ids.length) { setBlocked([]); return; }
    supabase.from('profiles').select('id,full_name').in('id', ids).then(({ data }) => setBlocked(data || []));
  }, [blockedIds]);

  if (!form) return <div className="content"><div className="loader center-loader" /></div>;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    const { data, error } = await supabase.from('profiles').update({
      full_name: form.full_name.trim(), college: form.college.trim(), year: form.year,
      group_name: form.group_name, bio: form.bio.trim(), looking_for_study: form.looking_for_study,
    }).eq('id', session.user.id).select('id');
    setBusy(false);
    if (error) { setNotice(errText(error)); return; }
    if (await checkModeration(data, refreshProfile, setNotice)) return;
    await refreshProfile();
    setNotice('প্রোফাইল সেভ হয়েছে।');
  }

  async function unblock(id) {
    await supabase.from('blocks').delete().eq('blocker_id', session.user.id).eq('blocked_id', id);
    reloadBlocks();
  }

  async function deleteAccount() {
    if (!window.confirm('অ্যাকাউন্ট ও সব মেসেজ-পোস্ট চিরতরে মুছে যাবে। নিশ্চিত?')) return;
    if (!window.confirm('এটা আর ফেরানো যাবে না। সত্যিই মুছবে?')) return;
    const { error } = await supabase.rpc('delete_my_account');
    if (error) { setNotice(errText(error)); return; }
    await supabase.auth.signOut();
    window.location.href = '/';
  }

  return (
    <div className="content narrow">
      <PageHeading eyebrow="MY PROFILE" title="তোমার প্রোফাইল।" description="এই তথ্য অন্য শিক্ষার্থীরা দেখতে পাবে (ইমেইল নয়)।" />
      <form className="form-card" onSubmit={save}>
        <label>Full name<input required maxLength={60} value={form.full_name} onChange={set('full_name')} /></label>
        <label>College<input required maxLength={80} value={form.college} onChange={set('college')} /></label>
        <div className="form-row">
          <label>Year<select value={form.year} onChange={set('year')}>{YEARS.map((y) => <option key={y}>{y}</option>)}</select></label>
          <label>Group<select value={form.group_name} onChange={set('group_name')}>{GROUPS.map((g) => <option key={g}>{g}</option>)}</select></label>
        </div>
        <label>Bio<textarea rows={3} maxLength={200} value={form.bio} onChange={set('bio')} placeholder="নিজের সম্পর্কে দুই লাইন (ফোন নম্বর বা ঠিকানা লিখো না)" /></label>
        <label className="check-row"><input type="checkbox" checked={form.looking_for_study} onChange={set('looking_for_study')} /><span>আমি Study partner খুঁজছি</span></label>
        <RudeNote />
        <button className="btn primary" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>
      </form>

      <section className="form-card">
        <h3>ব্লক করা ব্যবহারকারী</h3>
        {blocked.length === 0 && <p className="muted">কাউকে ব্লক করোনি।</p>}
        {blocked.map((b) => (
          <div className="row-between" key={b.id}><span>{b.full_name}</span><button className="outline-btn" onClick={() => unblock(b.id)}>Unblock</button></div>
        ))}
      </section>

      <section className="form-card danger-zone">
        <h3>অ্যাকাউন্ট মুছে ফেলো</h3>
        <p className="muted">তোমার প্রোফাইল, মেসেজ, পোস্ট ও উত্তর সব স্থায়ীভাবে মুছে যাবে।</p>
        <button className="btn danger" onClick={deleteAccount}>Delete my account</button>
      </section>
    </div>
  );
}
