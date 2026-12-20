import React, { useCallback, useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Database, Flag, MessageCircle, ShieldCheck, Users } from 'lucide-react';
import { supabase, useCtx, errText, timeAgo, banInfo, untilText } from '../lib.js';
import { PageHeading } from '../ui.jsx';

function Stat({ label, value, icon }) {
  return <div className="stat-card"><div className="stat-icon">{icon}</div><span>{label}</span><b>{value ?? '—'}</b></div>;
}

export default function AdminPage() {
  const { isAdmin, setNotice } = useCtx();
  const [stats, setStats] = useState(null);
  const [reports, setReports] = useState([]);
  const [logs, setLogs] = useState([]);
  const [words, setWords] = useState([]);
  const [newWord, setNewWord] = useState('');
  const [newType, setNewType] = useState('word');
  const [q, setQ] = useState('');
  const [students, setStudents] = useState([]);

  const loadAll = useCallback(async () => {
    const [s, r, l, w] = await Promise.all([
      supabase.rpc('admin_stats'),
      supabase.from('reports')
        .select('id,reason,context,created_at,post_id,target_user_id,reporter:profiles!reports_reporter_id_fkey(full_name),target:profiles!reports_target_user_id_fkey(full_name)')
        .eq('resolved', false).order('created_at', { ascending: false }).limit(30),
      supabase.from('moderation_log')
        .select('id,source,snippet,created_at,user_id,user:profiles(full_name,banned_until)')
        .order('created_at', { ascending: false }).limit(20),
      supabase.from('banned_words').select('word,match_type').order('word'),
    ]);
    if (s.error) setNotice(errText(s.error)); else setStats(s.data);
    setReports(r.data || []);
    setLogs(l.data || []);
    setWords(w.data || []);
  }, [setNotice]);

  const loadStudents = useCallback(async () => {
    const term = q.trim().replace(/[,%()*\\]/g, ' ');
    let qy = supabase.from('profiles').select('id,full_name,college,is_banned,banned_until,role').order('created_at', { ascending: false }).limit(20);
    if (term) qy = qy.ilike('full_name', `%${term}%`);
    const { data } = await qy;
    setStudents(data || []);
  }, [q]);

  useEffect(() => { if (isAdmin) loadAll(); }, [isAdmin, loadAll]);
  useEffect(() => {
    if (!isAdmin) return undefined;
    const t = setTimeout(loadStudents, 300);
    return () => clearTimeout(t);
  }, [isAdmin, loadStudents]);

  if (!isAdmin) {
    return (
      <div className="content">
        <div className="restricted">
          <ShieldCheck size={42} />
          <h2>Owner access only</h2>
          <p>এই পেজ শুধু Admin-এর জন্য। Admin পরিচয় ডেটাবেসে যাচাই হয়।</p>
          <NavLink to="/" className="btn primary">Home</NavLink>
        </div>
      </div>
    );
  }

  async function setBan(id, banned) {
    const { error } = await supabase.rpc('admin_set_ban', { p_target: id, p_banned: banned });
    if (error) { setNotice(errText(error)); return; }
    setNotice(banned ? 'স্থায়ীভাবে ব্যান করা হয়েছে।' : 'আনব্যান করা হয়েছে।');
    loadAll(); loadStudents();
  }

  async function resolve(id) {
    const { error } = await supabase.from('reports').update({ resolved: true }).eq('id', id);
    if (error) { setNotice(errText(error)); return; }
    loadAll();
  }

  async function deletePost(id) {
    if (!window.confirm('পোস্ট মুছবে?')) return;
    const { error } = await supabase.from('posts').delete().eq('id', id);
    if (error) { setNotice(errText(error)); return; }
    setNotice('পোস্ট মোছা হয়েছে।');
    loadAll();
  }

  async function addWord(e) {
    e.preventDefault();
    const w = newWord.trim().toLowerCase();
    if (w.length < 2) return;
    const { error } = await supabase.from('banned_words').insert({ word: w, match_type: newType });
    if (error) { setNotice(error.code === '23505' ? 'শব্দটি আগেই আছে।' : errText(error)); return; }
    setNewWord('');
    loadAll();
  }

  async function removeWord(w) {
    await supabase.from('banned_words').delete().eq('word', w);
    loadAll();
  }

  return (
    <div className="content">
      <PageHeading eyebrow="OWNER CONTROL" title="Admin dashboard." description="ZOBAYEN-এর ব্যবস্থাপনা ও পর্যবেক্ষণ।" />
      <div className="stats-grid">
        <Stat label="Registered students" value={stats?.students} icon={<Users />} />
        <Stat label="Restricted accounts" value={stats?.restricted} icon={<ShieldCheck />} />
        <Stat label="Reports to review" value={stats?.open_reports} icon={<Flag />} />
        <Stat label="Messages" value={stats?.messages} icon={<MessageCircle />} />
      </div>
      <div className="admin-warning"><Database size={18} /> ডেটাবেস আকার: {stats?.db_mb ?? '—'} MB (ফ্রি সীমা ৫০০ MB, ৪০০ ছাড়ালে পুরোনো ডেটা পরিষ্কার করো)</div>

      <section className="form-card">
        <h3>Reports ({reports.length})</h3>
        {reports.length === 0 && <p className="muted">কোনো খোলা রিপোর্ট নেই।</p>}
        {reports.map((r) => (
          <div className="report-item" key={r.id}>
            <div className="post-meta"><span>{r.reporter?.full_name || '?'} → {r.target?.full_name || 'পোস্ট'}</span><span>{timeAgo(r.created_at)}</span></div>
            <p>{r.reason}</p>
            {r.context && <pre className="report-context">{r.context}</pre>}
            <div className="row-actions">
              {r.post_id && <NavLink className="outline-btn" to={`/community/${r.post_id}`}>পোস্ট দেখো</NavLink>}
              {r.post_id && <button className="outline-btn" onClick={() => deletePost(r.post_id)}>পোস্ট মোছো</button>}
              {r.target_user_id && <button className="outline-btn" onClick={() => setBan(r.target_user_id, true)}>ব্যান</button>}
              <button className="outline-btn" onClick={() => resolve(r.id)}>Resolved</button>
            </div>
          </div>
        ))}
      </section>

      <section className="form-card">
        <h3>অটো-ব্যানের লগ (অশালীন ভাষা)</h3>
        <p className="muted">ভুল ধরা পড়লে Unban দাও।</p>
        {logs.length === 0 && <p className="muted">এখনো কেউ ধরা পড়েনি।</p>}
        {logs.map((l) => {
          const info = banInfo({ banned_until: l.user?.banned_until });
          return (
            <div className="report-item" key={l.id}>
              <div className="post-meta"><span>{l.user?.full_name || '?'} · {l.source}</span><span>{timeAgo(l.created_at)}</span></div>
              <pre className="report-context">{l.snippet}</pre>
              <div className="row-actions">
                {info.restricted && <span className="muted tiny">ব্যান: {untilText(info.until)} পর্যন্ত</span>}
                <button className="outline-btn" onClick={() => setBan(l.user_id, false)}>Unban</button>
              </div>
            </div>
          );
        })}
      </section>

      <section className="form-card">
        <h3>অশালীন শব্দের তালিকা ({words.length})</h3>
        <form className="row-actions" onSubmit={addWord}>
          <input className="inline-input" value={newWord} onChange={(e) => setNewWord(e.target.value)} placeholder="নতুন শব্দ" maxLength={40} />
          <select className="inline-input" value={newType} onChange={(e) => setNewType(e.target.value)}>
            <option value="word">পুরো শব্দ</option>
            <option value="contains">বাক্যের ভেতরে থাকলেই</option>
          </select>
          <button className="btn primary">যোগ করো</button>
        </form>
        <div className="word-chips">
          {words.map((w) => <button key={w.word} className="chip" title={w.match_type} onClick={() => removeWord(w.word)}>{w.word} ×</button>)}
        </div>
        <p className="muted tiny">"পুরো শব্দ" ধরনে শব্দটি হুবহু মিললে ধরা পড়ে (ছোট শব্দে ভুল ধরা কমে)। "বাক্যের ভেতরে" ধরনে অক্ষরের মাঝে ফাঁকা দিয়ে লিখলেও ধরা পড়ে, তবে বড় ও স্পষ্ট শব্দেই এটা দিও। তালিকা কখনো সম্পূর্ণ হয় না, তাই Report ব্যবস্থাও চালু রাখো।</p>
      </section>

      <section className="form-card">
        <h3>Student management</h3>
        <input className="inline-input wide" value={q} onChange={(e) => setQ(e.target.value)} placeholder="নাম দিয়ে খোঁজো" />
        {students.map((s) => {
          const info = banInfo(s);
          return (
            <div className="row-between" key={s.id}>
              <span>{s.full_name} <small className="muted">{s.college}</small>{s.role === 'admin' && <span className="badge-admin">Admin</span>}{info.restricted && <span className="badge-ban">{info.permanent ? 'Banned' : 'Temp ban'}</span>}</span>
              {s.role !== 'admin' && (info.restricted
                ? <button className="outline-btn" onClick={() => setBan(s.id, false)}>Unban</button>
                : <button className="outline-btn" onClick={() => setBan(s.id, true)}>Ban</button>)}
            </div>
          );
        })}
      </section>
    </div>
  );
}
