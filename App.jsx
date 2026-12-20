import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import {
  Bell, BookOpen, Compass, Home, LogOut, MessageCircle, Search, ShieldCheck,
  Menu, X, Sparkles, UserRound, Megaphone, ScrollText, ShieldAlert,
} from 'lucide-react';
import { AppCtx, supabase, banInfo, untilText } from './lib.js';
import { RequireAuth } from './ui.jsx';
import HomePage from './pages/Home.jsx';
import { AuthPage, ForgotPage, ResetPage } from './pages/Auth.jsx';
import DiscoverPage from './pages/Discover.jsx';
import MatchPage from './pages/Match.jsx';
import MessagesPage from './pages/Messages.jsx';
import { CommunityPage, PostPage } from './pages/Community.jsx';
import ProfilePage from './pages/Profile.jsx';
import AdminPage from './pages/Admin.jsx';
import RulesPage from './pages/Rules.jsx';

export default function App() {
  const navigate = useNavigate();
  const navRef = useRef(navigate);
  navRef.current = navigate;
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [notice, setNotice] = useState('');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [unread, setUnread] = useState(0);
  const [incoming, setIncoming] = useState(null);
  const [msgTick, setMsgTick] = useState(0);
  const [blockedIds, setBlockedIds] = useState(new Set());

  const uid = session?.user?.id;

  // লগইন অবস্থা
  useEffect(() => {
    if (!supabase) return undefined;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      if (event === 'PASSWORD_RECOVERY') navRef.current('/reset');
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!supabase || !uid) { setProfile(null); return null; }
    const { data } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle();
    setProfile(data || null);
    return data || null;
  }, [uid]);

  const refreshUnread = useCallback(async () => {
    if (!supabase || !uid) { setUnread(0); return; }
    const { count } = await supabase.from('messages').select('id', { count: 'exact', head: true })
      .eq('receiver_id', uid).is('read_at', null);
    setUnread(count || 0);
  }, [uid]);

  const reloadBlocks = useCallback(async () => {
    if (!supabase || !uid) { setBlockedIds(new Set()); return; }
    const { data } = await supabase.from('blocks').select('blocked_id').eq('blocker_id', uid);
    setBlockedIds(new Set((data || []).map((b) => b.blocked_id)));
  }, [uid]);

  useEffect(() => { refreshProfile(); refreshUnread(); reloadBlocks(); }, [refreshProfile, refreshUnread, reloadBlocks]);

  // একটি মাত্র realtime channel: নতুন মেসেজ এলে জানায় (ফ্রি প্ল্যানের connection সীমা বাঁচাতে)
  useEffect(() => {
    if (!supabase || !uid) return undefined;
    const channel = supabase.channel(`inbox-${uid}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `receiver_id=eq.${uid}` },
        (payload) => { setIncoming(payload.new); refreshUnread(); })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [uid, refreshUnread]);

  const ban = useMemo(() => banInfo(profile), [profile]);
  const isAdmin = profile?.role === 'admin' && !profile?.is_banned;

  async function signOut() {
    if (supabase) await supabase.auth.signOut();
    setSession(null); setProfile(null); setUnread(0);
    navigate('/');
  }

  const ctx = useMemo(() => ({
    session, profile, isAdmin, ban, setNotice, unread, incoming, msgTick,
    touchMessages: () => setMsgTick((t) => t + 1),
    refreshProfile, refreshUnread, blockedIds, reloadBlocks,
  }), [session, profile, isAdmin, ban, unread, incoming, msgTick, refreshProfile, refreshUnread, blockedIds, reloadBlocks]);

  if (loading) return <div className="center-screen"><div className="loader" /><p>লোড হচ্ছে...</p></div>;

  const close = () => setMobileMenu(false);
  const guard = (el) => <RequireAuth>{el}</RequireAuth>;

  return (
    <AppCtx.Provider value={ctx}>
      <div className="app-shell">
        <aside className={`sidebar ${mobileMenu ? 'open' : ''}`}>
          <div className="brand"><div className="brand-mark">Z</div><div><b>ZOBAYEN</b><small>CONNECT · CHAT · GROW</small></div></div>
          <div className="sidebar-label">MENU</div>
          <nav>
            <SideLink to="/" icon={<Home size={18} />} label="Home" close={close} />
            <SideLink to="/discover" icon={<Compass size={18} />} label="Find Students" close={close} />
            <SideLink to="/match" icon={<Sparkles size={18} />} label="Random Match" close={close} />
            <SideLink to="/messages" icon={<MessageCircle size={18} />} label="Messages" badge={unread} close={close} />
            <SideLink to="/community" icon={<Megaphone size={18} />} label="Community" close={close} />
            <SideLink to="/profile" icon={<UserRound size={18} />} label="My Profile" close={close} />
            <SideLink to="/rules" icon={<ScrollText size={18} />} label="Rules & Safety" close={close} />
            {isAdmin && <SideLink to="/admin" icon={<ShieldCheck size={18} />} label="Owner Admin" close={close} />}
          </nav>
          <div className="sidebar-bottom">
            <div className="help-card"><BookOpen size={18} /><b>Be kind. Stay safe.</b><span>ব্যক্তিগত তথ্য গোপন রাখো। সমস্যা হলে Report করো।</span></div>
            {session ? <button className="nav-logout" onClick={signOut}><LogOut size={17} /> Log out</button> : <span className="muted tiny">Rajshahi, Bangladesh</span>}
          </div>
        </aside>
        {mobileMenu && <button className="scrim" onClick={close} aria-label="Close menu" />}
        <main className="main-area">
          <header className="topbar">
            <button className="icon-button mobile-only" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Menu">{mobileMenu ? <X /> : <Menu />}</button>
            <div className="breadcrumb">Rajshahi <span>/</span> Student Community</div>
            <div className="top-actions">
              <NavLink to="/messages" className="icon-button" title="Messages" aria-label="Messages">
                <Bell size={19} />{unread > 0 && <i />}
              </NavLink>
              {session
                ? <NavLink to="/profile" className="user-chip"><div className="avatar mini">{(profile?.full_name || session.user.email || 'Z').slice(0, 1).toUpperCase()}</div><span>{profile?.full_name || 'Student'}</span></NavLink>
                : <NavLink className="top-login" to="/login">Log in</NavLink>}
            </div>
          </header>
          {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss">×</button></div>}
          {ban.restricted && !ban.permanent && (
            <div className="notice danger" role="status"><ShieldAlert size={16} /> অশালীন ভাষার কারণে তোমার অ্যাকাউন্ট {untilText(ban.until)} পর্যন্ত সীমিত।</div>
          )}
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/register" element={<AuthPage mode="register" />} />
            <Route path="/forgot" element={<ForgotPage />} />
            <Route path="/reset" element={<ResetPage />} />
            <Route path="/discover" element={guard(<DiscoverPage />)} />
            <Route path="/match" element={guard(<MatchPage />)} />
            <Route path="/messages" element={guard(<MessagesPage />)} />
            <Route path="/messages/:id" element={guard(<MessagesPage />)} />
            <Route path="/community" element={guard(<CommunityPage />)} />
            <Route path="/community/:id" element={guard(<PostPage />)} />
            <Route path="/profile" element={guard(<ProfilePage />)} />
            <Route path="/admin" element={guard(<AdminPage />)} />
            <Route path="/rules" element={<RulesPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <footer className="footer">© 2026 ZOBAYEN <span>Made by Zobayed</span><span>Be kind. Stay safe.</span></footer>
        </main>
        <nav className="mobile-nav">
          <MobileLink to="/" icon={<Home />} label="Home" />
          <MobileLink to="/discover" icon={<Search />} label="Discover" />
          <MobileLink to="/match" icon={<Sparkles />} label="Match" />
          <MobileLink to="/messages" icon={<MessageCircle />} label="Chat" badge={unread} />
          <MobileLink to="/community" icon={<Megaphone />} label="Community" />
        </nav>
      </div>
    </AppCtx.Provider>
  );
}

function SideLink({ to, icon, label, badge, close }) {
  return (
    <NavLink to={to} end={to === '/'} onClick={close} className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`}>
      {icon}<span>{label}</span>{badge > 0 && <em>{badge > 99 ? '99+' : badge}</em>}
    </NavLink>
  );
}

function MobileLink({ to, icon, label, badge }) {
  return (
    <NavLink to={to} end={to === '/'} className={({ isActive }) => `mobile-link ${isActive ? 'active' : ''}`}>
      <span className="mobile-icon">{icon}{badge > 0 && <i />}</span><span>{label}</span>
    </NavLink>
  );
}
