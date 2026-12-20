import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, MessageCircle, Send } from 'lucide-react';
import { supabase, useCtx, errText, timeAgo, clockTime, checkModeration } from '../lib.js';
import { Avatar, PageHeading, RestrictedNote, RudeNote, UserMenu } from '../ui.jsx';

export default function MessagesPage() {
  const { id } = useParams();
  return (
    <div className="content">
      <PageHeading eyebrow="MESSAGES" title="Your conversations." description="শিক্ষার্থীদের সঙ্গে ব্যক্তিগত কথোপকথন।" />
      <div className={`messages-wrap ${id ? 'has-thread' : ''}`}>
        <ConversationList activeId={id} />
        {id ? <Thread key={id} otherId={id} /> : (
          <div className="thread thread-empty">
            <div className="empty-icon"><MessageCircle size={34} /></div>
            <h3>একটি কথোপকথন বেছে নাও</h3>
            <p>নতুন কারও সঙ্গে কথা শুরু করতে Find Students থেকে Message বাটনে চাপো।</p>
            <NavLink to="/discover" className="btn primary">Find students</NavLink>
          </div>
        )}
      </div>
    </div>
  );
}

function ConversationList({ activeId }) {
  const { session, incoming, msgTick, blockedIds } = useCtx();
  const me = session.user.id;
  const [items, setItems] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data: msgs } = await supabase.from('messages')
        .select('id,sender_id,receiver_id,body,created_at,read_at')
        .or(`sender_id.eq.${me},receiver_id.eq.${me}`)
        .order('created_at', { ascending: false }).limit(400);
      const map = new Map();
      for (const m of msgs || []) {
        const other = m.sender_id === me ? m.receiver_id : m.sender_id;
        const e = map.get(other) || { other, last: m, unread: 0 };
        if (m.receiver_id === me && !m.read_at) e.unread += 1;
        map.set(other, e);
      }
      const ids = [...map.keys()];
      let people = [];
      if (ids.length) {
        const { data } = await supabase.from('profiles').select('id,full_name').in('id', ids);
        people = data || [];
      }
      if (!alive) return;
      const byId = new Map(people.map((p) => [p.id, p]));
      setItems([...map.values()].filter((e) => byId.has(e.other)).map((e) => ({ ...e, name: byId.get(e.other).full_name })));
      setLoaded(true);
    })();
    return () => { alive = false; };
  }, [me, incoming, msgTick]);

  const visible = items.filter((e) => !blockedIds.has(e.other));

  return (
    <div className="conv-list">
      {loaded && visible.length === 0 && <div className="empty-note">এখনো কোনো কথোপকথন নেই।</div>}
      {visible.map((e) => (
        <NavLink key={e.other} to={`/messages/${e.other}`} className={`conv-item ${activeId === e.other ? 'active' : ''}`}>
          <Avatar id={e.other} name={e.name} />
          <div className="conv-text">
            <b>{e.name}</b>
            <span>{(e.last.sender_id === me ? 'তুমি: ' : '') + e.last.body.slice(0, 40)}</span>
          </div>
          <div className="conv-meta"><small>{timeAgo(e.last.created_at)}</small>{e.unread > 0 && <em>{e.unread}</em>}</div>
        </NavLink>
      ))}
    </div>
  );
}

function Thread({ otherId }) {
  const { session, incoming, touchMessages, refreshUnread, refreshProfile, setNotice, blockedIds, reloadBlocks, ban } = useCtx();
  const me = session.user.id;
  const navigate = useNavigate();
  const [other, setOther] = useState(undefined);
  const [msgs, setMsgs] = useState([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);
  const iBlocked = blockedIds.has(otherId);

  async function markRead() {
    const { data } = await supabase.from('messages').update({ read_at: new Date().toISOString() })
      .eq('receiver_id', me).eq('sender_id', otherId).is('read_at', null).select('id');
    if (data?.length) { refreshUnread(); touchMessages(); }
  }

  useEffect(() => {
    let alive = true;
    (async () => {
      const [{ data: p }, { data: list }] = await Promise.all([
        supabase.from('profiles').select('id,full_name,is_banned').eq('id', otherId).maybeSingle(),
        supabase.from('messages').select('id,sender_id,receiver_id,body,created_at')
          .or(`and(sender_id.eq.${me},receiver_id.eq.${otherId}),and(sender_id.eq.${otherId},receiver_id.eq.${me})`)
          .order('created_at', { ascending: false }).limit(100),
      ]);
      if (!alive) return;
      setOther(p || null);
      setMsgs((list || []).reverse());
      markRead();
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otherId]);

  useEffect(() => {
    if (incoming && incoming.sender_id === otherId) {
      setMsgs((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]));
      markRead();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incoming]);

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [msgs.length]);

  async function send(e) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    const { data, error } = await supabase.from('messages')
      .insert({ sender_id: me, receiver_id: otherId, body }).select('id,sender_id,receiver_id,body,created_at');
    setSending(false);
    if (error) { setNotice(errText(error)); return; }
    if (await checkModeration(data, refreshProfile, setNotice)) { setDraft(''); return; }
    if (!data?.length) { setNotice('মেসেজ পাঠানো যায়নি।'); return; }
    setMsgs((prev) => [...prev, data[0]]);
    setDraft('');
    touchMessages();
  }

  async function unblock() {
    await supabase.from('blocks').delete().eq('blocker_id', me).eq('blocked_id', otherId);
    await reloadBlocks();
  }

  if (other === undefined) return <div className="thread"><div className="loader center-loader" /></div>;
  if (other === null) {
    return (
      <div className="thread thread-empty">
        <p>এই ব্যবহারকারী পাওয়া যায়নি।</p>
        <NavLink to="/messages" className="btn outline">ফিরে যাও</NavLink>
      </div>
    );
  }

  const context = msgs.slice(-6).map((m) => `${m.sender_id === me ? 'Reporter' : other.full_name}: ${m.body}`).join('\n');
  const canWrite = !iBlocked && !ban.restricted && !other.is_banned;

  return (
    <div className="thread">
      <div className="thread-head">
        <button className="icon-button small back-btn" onClick={() => navigate('/messages')} aria-label="Back"><ArrowLeft size={18} /></button>
        <Avatar id={other.id} name={other.full_name} />
        <b>{other.full_name}</b>
        <UserMenu user={other} context={context} />
      </div>
      <div className="thread-body">
        {msgs.length === 0 && <div className="empty-note">এখনো কোনো মেসেজ নেই। সুন্দরভাবে শুরু করো।</div>}
        {msgs.map((m) => (
          <div key={m.id} className={`bubble ${m.sender_id === me ? 'mine' : 'theirs'}`}>
            <p>{m.body}</p><small>{clockTime(m.created_at)}</small>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <RestrictedNote />
      {iBlocked ? (
        <div className="thread-note">তুমি এই ব্যবহারকারীকে ব্লক করেছ। <button className="link-btn" onClick={unblock}>Unblock</button></div>
      ) : (
        <form className="chat-compose" onSubmit={send}>
          <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={1000} disabled={!canWrite}
            placeholder={canWrite ? 'একটি মেসেজ লিখুন...' : 'এখন মেসেজ পাঠানো যাবে না'} />
          <button className="send-button" disabled={!canWrite || sending || !draft.trim()} aria-label="Send"><Send size={18} /></button>
        </form>
      )}
      <RudeNote />
    </div>
  );
}
