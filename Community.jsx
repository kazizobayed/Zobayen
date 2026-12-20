import React, { useCallback, useEffect, useState } from 'react';
import { NavLink, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Flag, Megaphone, MessageSquare, Plus, Trash2 } from 'lucide-react';
import { supabase, useCtx, errText, timeAgo, checkModeration } from '../lib.js';
import { Avatar, PageHeading, ReportDialog, RestrictedNote, RudeNote } from '../ui.jsx';

export function CommunityPage() {
  const { isAdmin, ban, setNotice, refreshProfile } = useCtx();
  const { session } = useCtx();
  const [tab, setTab] = useState('question');
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [kind, setKind] = useState('question');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from('posts')
      .select('id,title,body,created_at,author_id,author:profiles(full_name,role),answers(count)')
      .eq('kind', tab).order('created_at', { ascending: false }).limit(40);
    setLoading(false);
    if (error) { setNotice(errText(error)); return; }
    setPosts(data || []);
  }, [tab, setNotice]);

  useEffect(() => { load(); }, [load]);

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const { data, error } = await supabase.from('posts')
      .insert({ author_id: session.user.id, kind: isAdmin ? kind : 'question', title: title.trim(), body: body.trim() })
      .select('id');
    setBusy(false);
    if (error) { setNotice(errText(error)); return; }
    if (await checkModeration(data, refreshProfile, setNotice)) { setOpen(false); setTitle(''); setBody(''); return; }
    setTitle(''); setBody(''); setOpen(false);
    if (isAdmin && kind !== tab) setTab(kind); else load();
  }

  return (
    <div className="content">
      <PageHeading eyebrow="COMMUNITY" title="Learn better, together." description="নোটিশ দেখো, পড়াশোনার প্রশ্ন করো এবং অন্যদের সাহায্য করো।"
        action={<button className="btn primary" onClick={() => setOpen(!open)} disabled={ban.restricted}><Plus size={16} /> {isAdmin ? 'New post' : 'Ask question'}</button>} />
      <RestrictedNote />
      {open && (
        <form className="form-card" onSubmit={submit}>
          {isAdmin && (
            <label>ধরন<select value={kind} onChange={(e) => setKind(e.target.value)}><option value="question">Question</option><option value="notice">Notice (সবাই দেখবে)</option></select></label>
          )}
          <label>Title<input required minLength={3} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="সংক্ষিপ্ত শিরোনাম" /></label>
          <label>Details<textarea required maxLength={2000} rows={5} value={body} onChange={(e) => setBody(e.target.value)} placeholder="বিস্তারিত লেখো" /></label>
          <RudeNote />
          <button className="btn primary" disabled={busy}>{busy ? 'Posting...' : 'Post'}</button>
        </form>
      )}
      <div className="tabs">
        <button className={tab === 'question' ? 'active' : ''} onClick={() => setTab('question')}><MessageSquare size={15} /> প্রশ্ন-উত্তর</button>
        <button className={tab === 'notice' ? 'active' : ''} onClick={() => setTab('notice')}><Megaphone size={15} /> নোটিশ</button>
      </div>
      {loading && <div className="empty-note">লোড হচ্ছে...</div>}
      {!loading && posts.length === 0 && <div className="empty-note">এখনো কিছু নেই।</div>}
      <div className="post-list">
        {posts.map((p) => (
          <NavLink key={p.id} to={`/community/${p.id}`} className="post-card">
            <h3>{p.title}</h3>
            <p>{p.body.slice(0, 140)}{p.body.length > 140 ? '…' : ''}</p>
            <div className="post-meta">
              <span>{p.author?.full_name || 'Student'}{p.author?.role === 'admin' && <span className="badge-admin">Admin</span>}</span>
              <span>{timeAgo(p.created_at)}</span>
              {tab === 'question' && <span>{p.answers?.[0]?.count || 0} উত্তর</span>}
            </div>
          </NavLink>
        ))}
      </div>
    </div>
  );
}

export function PostPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { session, isAdmin, ban, setNotice, refreshProfile } = useCtx();
  const me = session.user.id;
  const [post, setPost] = useState(undefined);
  const [answers, setAnswers] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState(false);

  const load = useCallback(async () => {
    const [{ data: p }, { data: a }] = await Promise.all([
      supabase.from('posts').select('id,kind,title,body,created_at,author_id,author:profiles(full_name,role)').eq('id', id).maybeSingle(),
      supabase.from('answers').select('id,body,created_at,author_id,author:profiles(full_name,role)').eq('post_id', id).order('created_at'),
    ]);
    setPost(p || null);
    setAnswers(a || []);
  }, [id]);

  useEffect(() => { load(); }, [load]);

  async function answer(e) {
    e.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    const { data, error } = await supabase.from('answers').insert({ post_id: Number(id), author_id: me, body }).select('id');
    setBusy(false);
    if (error) { setNotice(errText(error)); return; }
    if (await checkModeration(data, refreshProfile, setNotice)) { setText(''); return; }
    setText('');
    load();
  }

  async function remove(table, rowId, after) {
    if (!window.confirm('মুছে ফেলবে?')) return;
    const { error } = await supabase.from(table).delete().eq('id', rowId);
    if (error) { setNotice(errText(error)); return; }
    after();
  }

  if (post === undefined) return <div className="content"><div className="loader center-loader" /></div>;
  if (post === null) {
    return <div className="content"><div className="empty-note">পোস্টটি পাওয়া যায়নি।</div><NavLink to="/community" className="btn outline">ফিরে যাও</NavLink></div>;
  }

  return (
    <div className="content narrow">
      <button className="link-btn back-link" onClick={() => navigate('/community')}><ArrowLeft size={15} /> Community</button>
      <article className="post-full">
        <div className="eyebrow">{post.kind === 'notice' ? 'NOTICE' : 'QUESTION'}</div>
        <h1>{post.title}</h1>
        <div className="post-meta">
          <span><Avatar id={post.author_id} name={post.author?.full_name} />{post.author?.full_name || 'Student'}{post.author?.role === 'admin' && <span className="badge-admin">Admin</span>}</span>
          <span>{timeAgo(post.created_at)}</span>
        </div>
        <p className="post-body">{post.body}</p>
        <div className="post-actions">
          {post.author_id !== me && <button className="link-btn" onClick={() => setReport(true)}><Flag size={14} /> Report</button>}
          {(post.author_id === me || isAdmin) && <button className="link-btn danger-text" onClick={() => remove('posts', post.id, () => navigate('/community'))}><Trash2 size={14} /> Delete</button>}
        </div>
      </article>

      {post.kind === 'question' && (
        <section className="answers">
          <h2>{answers.length} টি উত্তর</h2>
          {answers.map((a) => (
            <div className="answer-card" key={a.id}>
              <div className="post-meta">
                <span>{a.author?.full_name || 'Student'}{a.author?.role === 'admin' && <span className="badge-admin">Admin</span>}</span>
                <span>{timeAgo(a.created_at)}</span>
                {(a.author_id === me || isAdmin) && <button className="link-btn danger-text" onClick={() => remove('answers', a.id, load)} aria-label="Delete answer"><Trash2 size={13} /></button>}
              </div>
              <p>{a.body}</p>
            </div>
          ))}
          <RestrictedNote />
          <form className="form-card" onSubmit={answer}>
            <label>তোমার উত্তর<textarea required maxLength={1000} rows={3} value={text} onChange={(e) => setText(e.target.value)} disabled={ban.restricted} placeholder="সাহায্য করো" /></label>
            <RudeNote />
            <button className="btn primary" disabled={busy || ban.restricted}>{busy ? 'Posting...' : 'Answer'}</button>
          </form>
        </section>
      )}
      {report && <ReportDialog targetUserId={post.author_id} postId={post.id} title="Report post" onClose={() => setReport(false)} />}
    </div>
  );
}
