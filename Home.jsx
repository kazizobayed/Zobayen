import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { ArrowRight, BookOpen, GraduationCap, Megaphone, MessageCircle, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { supabase, useCtx, timeAgo } from '../lib.js';
import { StudentCard } from '../ui.jsx';

function Feature({ icon, title, desc, to, tone }) {
  return (
    <NavLink to={to} className="feature-card">
      <div className={`feature-icon ${tone}`}>{icon}</div>
      <h3>{title}</h3>
      <p>{desc}</p>
      <span className="card-arrow"><ArrowRight size={17} /></span>
    </NavLink>
  );
}

export default function HomePage() {
  const { session, profile, blockedIds } = useCtx();
  const [students, setStudents] = useState([]);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    if (!supabase || !session) { setStudents([]); setNotice(null); return; }
    const nowIso = new Date().toISOString();
    supabase.from('profiles')
      .select('id,full_name,college,year,group_name,bio,looking_for_study,role')
      .eq('is_banned', false).neq('id', session.user.id)
      .or(`banned_until.is.null,banned_until.lt.${nowIso}`)
      .order('created_at', { ascending: false }).limit(6)
      .then(({ data }) => setStudents(data || []));
    supabase.from('posts').select('id,title,created_at').eq('kind', 'notice')
      .order('created_at', { ascending: false }).limit(1)
      .then(({ data }) => setNotice(data?.[0] || null));
  }, [session]);

  const shown = students.filter((s) => !blockedIds.has(s.id)).slice(0, 3);

  return (
    <div className="content">
      <section className="hero">
        <div className="hero-copy">
          <div className="hero-pill"><Sparkles size={14} /> YOUR STUDENT COMMUNITY</div>
          <h1>Meet. Connect.<br /><span>Grow together.</span></h1>
          <p>রাজশাহীর শিক্ষার্থীদের জন্য নতুন বন্ধু, পড়ার সঙ্গী এবং সুন্দর একটি কমিউনিটি।</p>
          <div className="hero-buttons">
            <NavLink to="/discover" className="btn primary">Find students <ArrowRight size={17} /></NavLink>
            <NavLink to="/match" className="btn ghost">Random match <Sparkles size={16} /></NavLink>
          </div>
          <div className="hero-trust">
            <span><i className="online-dot" /> Student-first community</span>
            <span><ShieldCheck size={15} /> Safety matters</span>
          </div>
        </div>
        <div className="hero-art">
          <div className="orbit orbit-one" /><div className="orbit orbit-two" />
          <div className="hero-orb"><GraduationCap size={78} /></div>
          <div className="float-card float-top"><span className="float-icon purple"><Users size={17} /></span><div><b>Find your people</b><small>Students around Rajshahi</small></div></div>
          <div className="float-card float-bottom"><span className="float-icon green"><MessageCircle size={17} /></span><div><b>Study together</b><small>Learn and grow as a team</small></div></div>
        </div>
      </section>

      {!session && (
        <section className="welcome-strip">
          <div><b>তোমার student community-তে যোগ দাও</b><span>অ্যাকাউন্ট তৈরি করে শিক্ষার্থীদের সঙ্গে যুক্ত হও।</span></div>
          <NavLink to="/register" className="btn primary">Create account <ArrowRight size={16} /></NavLink>
        </section>
      )}
      {session && (
        <section className="welcome-strip">
          <div><b>স্বাগতম, {profile?.full_name || 'Student'}!</b><span>আজ নতুন কারও সঙ্গে পরিচিত হও, অথবা study partner খুঁজে নাও।</span></div>
          <NavLink to="/discover" className="btn primary">Explore students <ArrowRight size={16} /></NavLink>
        </section>
      )}
      {notice && (
        <NavLink to={`/community/${notice.id}`} className="welcome-strip notice-strip">
          <div><b><Megaphone size={14} /> নোটিশ: {notice.title}</b><span>{timeAgo(notice.created_at)}</span></div>
          <ArrowRight size={16} />
        </NavLink>
      )}

      <section className="section-block">
        <div className="section-title"><div><div className="eyebrow">EXPLORE ZOBAYEN</div><h2>একসাথে এগিয়ে যাও</h2></div><span className="subtle">Made for Rajshahi students</span></div>
        <div className="feature-grid">
          <Feature icon={<Users />} title="Find Students" desc="কলেজ, বর্ষ ও গ্রুপ অনুযায়ী শিক্ষার্থী খুঁজে নাও।" to="/discover" tone="blue" />
          <Feature icon={<Sparkles />} title="Random Match" desc="নতুন শিক্ষার্থীর সঙ্গে পরিচিত হওয়ার সুযোগ।" to="/match" tone="violet" />
          <Feature icon={<MessageCircle />} title="Private Chat" desc="পরিচিত শিক্ষার্থীর সঙ্গে ব্যক্তিগতভাবে কথা বলো।" to="/messages" tone="green" />
          <Feature icon={<BookOpen />} title="Community" desc="নোটিশ দেখো, পড়াশোনার প্রশ্ন করো ও উত্তর দাও।" to="/community" tone="amber" />
        </div>
      </section>

      {shown.length > 0 && (
        <section className="section-block">
          <div className="section-title"><div><div className="eyebrow">COMMUNITY</div><h2>নতুন শিক্ষার্থীরা</h2></div><NavLink to="/discover" className="text-link">সব দেখো <ArrowRight size={15} /></NavLink></div>
          <div className="student-grid">{shown.map((s) => <StudentCard key={s.id} student={s} />)}</div>
        </section>
      )}

      <div className="safety-note">
        <ShieldCheck size={21} />
        <div>
          <b>নিরাপদ কমিউনিটি, সবার দায়িত্ব</b>
          <p>ব্যক্তিগত তথ্য গোপন রাখো। অপরিচিত কারও সঙ্গে ঠিকানা, ফোন নম্বর বা সংবেদনশীল ছবি শেয়ার কোরো না। বিস্তারিত <NavLink to="/rules">Rules & Safety</NavLink> পেজে।</p>
        </div>
      </div>
    </div>
  );
}
