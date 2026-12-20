import React, { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { supabase, useCtx, errText, YEARS, GROUPS } from '../lib.js';
import { PageHeading, StudentCard } from '../ui.jsx';

const PAGE = 18;

export default function DiscoverPage() {
  const { session, blockedIds, setNotice } = useCtx();
  const [q, setQ] = useState('');
  const [year, setYear] = useState('');
  const [group, setGroup] = useState('');
  const [study, setStudy] = useState(false);
  const [rows, setRows] = useState([]);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(true);
  const reqId = useRef(0);

  async function load(from, replace) {
    const id = ++reqId.current;
    setBusy(true);
    const term = q.trim().replace(/[,%()*\\]/g, ' ');
    let qy = supabase.from('profiles')
      .select('id,full_name,college,year,group_name,bio,looking_for_study,role')
      .eq('is_banned', false).neq('id', session.user.id)
      .or(`banned_until.is.null,banned_until.lt.${new Date().toISOString()}`)
      .order('created_at', { ascending: false })
      .range(from, from + PAGE - 1);
    if (term) qy = qy.or(`full_name.ilike.%${term}%,college.ilike.%${term}%`);
    if (year) qy = qy.eq('year', year);
    if (group) qy = qy.eq('group_name', group);
    if (study) qy = qy.eq('looking_for_study', true);
    const { data, error } = await qy;
    if (id !== reqId.current) return;
    setBusy(false);
    if (error) { setNotice(errText(error)); return; }
    setRows((prev) => (replace ? data : [...prev, ...data]));
    setMore(data.length === PAGE);
  }

  useEffect(() => {
    const t = setTimeout(() => load(0, true), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, year, group, study]);

  const visible = rows.filter((s) => !blockedIds.has(s.id));

  return (
    <div className="content">
      <PageHeading eyebrow="DISCOVER" title="Find your people." description="রাজশাহীর শিক্ষার্থীদের খুঁজে নাও এবং নতুন পরিচয় তৈরি করো।" />
      <div className="filter-bar">
        <div className="search-box"><Search size={18} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="নাম বা কলেজ দিয়ে খুঁজুন" /></div>
        <select value={year} onChange={(e) => setYear(e.target.value)} aria-label="Year"><option value="">All years</option>{YEARS.map((y) => <option key={y}>{y}</option>)}</select>
        <select value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Group"><option value="">All groups</option>{GROUPS.map((g) => <option key={g}>{g}</option>)}</select>
        <label className="toggle"><input type="checkbox" checked={study} onChange={(e) => setStudy(e.target.checked)} /> Study partner</label>
      </div>
      <div className="result-line">{busy && rows.length === 0 ? 'খোঁজা হচ্ছে...' : `${visible.length} জন পাওয়া গেছে`}</div>
      <div className="student-grid">{visible.map((s) => <StudentCard key={s.id} student={s} />)}</div>
      {!busy && visible.length === 0 && <div className="empty-note">কাউকে পাওয়া যায়নি। ফিল্টার বদলে দেখো।</div>}
      {more && <div className="row-center"><button className="btn outline" disabled={busy} onClick={() => load(rows.length, false)}>আরও দেখো</button></div>}
    </div>
  );
}
