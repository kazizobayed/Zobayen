import React, { useState } from 'react';
import { LockKeyhole, ShieldCheck, Sparkles } from 'lucide-react';
import { supabase, useCtx, errText } from '../lib.js';
import { PageHeading, StudentCard } from '../ui.jsx';

export default function MatchPage() {
  const { profile, setNotice } = useCtx();
  const [sameYear, setSameYear] = useState(true);
  const [sameGroup, setSameGroup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState(null);
  const [empty, setEmpty] = useState(false);

  async function find() {
    setBusy(true); setEmpty(false); setFound(null);
    const [res] = await Promise.all([
      supabase.rpc('random_student', {
        p_year: sameYear ? profile?.year ?? null : null,
        p_group: sameGroup ? profile?.group_name ?? null : null,
      }),
      new Promise((r) => setTimeout(r, 700)),
    ]);
    setBusy(false);
    if (res.error) { setNotice(errText(res.error)); return; }
    if (res.data?.length) setFound(res.data[0]); else setEmpty(true);
  }

  return (
    <div className="content narrow">
      <PageHeading eyebrow="RANDOM MATCH" title="A new connection awaits." description="নতুন একজন শিক্ষার্থীর সঙ্গে পরিচিত হও।" />
      <div className="match-panel">
        <div className="match-glow"><div className="match-symbol"><Sparkles size={48} /></div></div>
        <h2>{busy ? 'শিক্ষার্থী খোঁজা হচ্ছে...' : found ? 'একজন শিক্ষার্থী পাওয়া গেছে!' : 'Ready to meet someone new?'}</h2>
        <div className="match-options">
          <label className="toggle"><input type="checkbox" checked={sameYear} onChange={(e) => setSameYear(e.target.checked)} /> একই বর্ষ</label>
          <label className="toggle"><input type="checkbox" checked={sameGroup} onChange={(e) => setSameGroup(e.target.checked)} /> একই গ্রুপ</label>
        </div>
        {found && <div className="match-result"><StudentCard student={found} /></div>}
        {empty && <p>এই ফিল্টারে এখন কাউকে পাওয়া যায়নি। ফিল্টার কমিয়ে আবার চেষ্টা করো।</p>}
        <button className="btn primary large" onClick={find} disabled={busy}>{busy ? 'Searching...' : found ? 'Try another' : 'Find a match'} <Sparkles size={17} /></button>
        <div className="match-rules"><span><ShieldCheck size={15} /> Stay respectful</span><span><LockKeyhole size={15} /> Keep details private</span></div>
      </div>
    </div>
  );
}
