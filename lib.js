import { createContext, useContext } from 'react';
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const supabase = url && key ? createClient(url, key) : null;

export const YEARS = ['Inter 1st Year', 'Inter 2nd Year'];
export const GROUPS = ['Science', 'Humanities', 'Commerce'];
export const googleEnabled = import.meta.env.VITE_ENABLE_GOOGLE === 'true';

export const AppCtx = createContext(null);
export const useCtx = () => useContext(AppCtx);

const COLORS = ['rose', 'blue', 'violet', 'amber'];
export function colorOf(id = '') {
  let h = 0;
  for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return COLORS[h % COLORS.length];
}

export function initialsOf(name = '') {
  const p = String(name).trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] || 'Z') + (p[1]?.[0] || '')).toUpperCase();
}

export function timeAgo(iso) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'এইমাত্র';
  if (s < 3600) return `${Math.floor(s / 60)} মিনিট আগে`;
  if (s < 86400) return `${Math.floor(s / 3600)} ঘণ্টা আগে`;
  return `${Math.floor(s / 86400)} দিন আগে`;
}

export function clockTime(iso) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function errText(e) {
  return e?.message || 'কিছু সমস্যা হয়েছে, আবার চেষ্টা করো।';
}

// সাময়িক বা স্থায়ী ব্যান কি না
export function banInfo(profile) {
  if (!profile) return { restricted: false };
  if (profile.is_banned) return { restricted: true, permanent: true };
  if (profile.banned_until && new Date(profile.banned_until) > new Date()) {
    return { restricted: true, permanent: false, until: new Date(profile.banned_until) };
  }
  return { restricted: false };
}

export function untilText(date) {
  return date.toLocaleString('bn-BD', { dateStyle: 'medium', timeStyle: 'short' });
}

// ডেটাবেস trigger অশালীন লেখা চুপচাপ বাতিল করে ব্যান দেয়। তখন insert/update থেকে কোনো row ফেরত আসে না।
// এই ফাংশন প্রোফাইল নতুন করে এনে ব্যবহারকারীকে কারণ জানায়। true ফেরত দিলে ধরা পড়েছে।
export async function checkModeration(rows, refreshProfile, setNotice) {
  if (rows && rows.length) return false;
  const fresh = await refreshProfile();
  const info = banInfo(fresh);
  if (info.restricted && !info.permanent) {
    setNotice(`অশালীন ভাষা ব্যবহার করায় তোমার অ্যাকাউন্ট ${untilText(info.until)} পর্যন্ত সীমিত করা হয়েছে।`);
    return true;
  }
  return false;
}
