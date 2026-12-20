# ZOBAYEN v2 — রাজশাহী স্টুডেন্ট কমিউনিটি

React + Vite + Supabase। সবকিছু **ফ্রি প্ল্যানে** চলার মতো করে বানানো (কার্ড লাগে না)।

## কী কী আছে
- আসল রেজিস্ট্রেশন/লগইন, পাসওয়ার্ড রিসেট, (ঐচ্ছিক) Google লগইন
- Find Students (সার্চ, বর্ষ/গ্রুপ ফিল্টার, Study partner) ও Random Match
- লাইভ প্রাইভেট চ্যাট (শুধু টেক্সট), আনরিড কাউন্ট
- Community: Admin-এর নোটিশ বোর্ড + প্রশ্ন-উত্তর
- Report, Block, নিজের অ্যাকাউন্ট ডিলিট
- Admin panel: রিপোর্ট, ব্যান/আনব্যান, অটো-ব্যানের লগ, অশালীন শব্দের তালিকা, ডেটাবেস সাইজ
- অশালীন ভাষা লিখলে **২ দিনের অটো-ব্যান** (ডেটাবেসের ভেতরে, এড়ানো যায় না)
- ফোন নম্বর শেয়ার আটকানো, স্প্যাম rate limit, নিরাপত্তা হেডার (CSP ইত্যাদি)
- PWA (ফোনের হোম স্ক্রিনে অ্যাপের মতো ইনস্টল), GitHub Actions দিয়ে Supabase pause ঠেকানো

---

## ধাপ ১: কম্পিউটারে চালানো

1. [nodejs.org](https://nodejs.org) থেকে Node.js (LTS) ইনস্টল করো।
2. এই ফোল্ডারে টার্মিনাল খুলে:
   ```bash
   npm install
   cp .env.example .env      # Windows-এ: copy .env.example .env
   ```
3. `.env` ফাইল পরের ধাপের মান দিয়ে ভরো, তারপর `npm run dev`।

## ধাপ ২: Supabase সেটআপ (ফ্রি)

1. [supabase.com](https://supabase.com) → New project (Free)। Region যতটা কাছে পাও (যেমন Singapore)।
2. **SQL Editor → New query** → `supabase/schema.sql` এর সবটা পেস্ট করে **Run**।
3. **Project Settings → API** থেকে **Project URL** ও **anon / publishable key** কপি করে `.env`-এ বসাও।
   - ⚠️ `service_role` / `secret` key **কখনো** `.env` বা কোডে দিও না।
4. **Authentication → URL Configuration:** Site URL = তোমার সাইটের ঠিকানা (প্রথমে `http://localhost:5173`, ডেপ্লয়ের পর আসল ঠিকানা)। Redirect URLs-এ দুটোই যোগ করো।
5. **Authentication → Sign In / Providers → Email:** "Confirm email" **চালু** রাখো, ন্যূনতম পাসওয়ার্ড দৈর্ঘ্য ৮ বা তার বেশি।
6. নিজের অ্যাকাউন্ট ওয়েবসাইটে খোলো, তারপর SQL Editor-এ (ইমেইল বদলে) একবার চালাও:
   ```sql
   update public.profiles set role = 'admin'
     where id = (select id from auth.users where email = 'YOUR_EMAIL@example.com');
   ```
   এরপর সাইডবারে **Owner Admin** দেখা যাবে।
7. **ইমেইল পাঠানোর সীমা:** Supabase-এর নিজস্ব ইমেইল সার্ভিসে প্রতি ঘণ্টায় খুব অল্প ইমেইল যায় (confirmation, রিসেট)। ইউজার বাড়লে সমস্যা হবে। তখন Authentication → SMTP Settings-এ কোনো ফ্রি ইমেইল সার্ভিসের SMTP বসাও। তাদের বর্তমান ফ্রি সীমা নিজে দেখে নিও।

## ধাপ ৩: ডেপ্লয় (ফ্রি)

1. কোড GitHub-এ আপলোড করো (`.env` আপলোড হবে না, `.gitignore`-এ আছে)।
2. [vercel.com](https://vercel.com) → Import → Framework: Vite। **Environment Variables**-এ `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (ও Google চালু করলে `VITE_ENABLE_GOOGLE=true`) বসাও → Deploy।
3. ডেপ্লয়ের ঠিকানা Supabase-এর Site URL ও Redirect URLs-এ যোগ করো (ধাপ ২.৪)।
4. ⚠️ **Vercel Hobby শুধু অবাণিজ্যিক ব্যবহারের জন্য।** বিজ্ঞাপন বা টাকা নেওয়া শুরু করলে নিয়ম ভাঙবে। সেক্ষেত্রে Netlify বা Cloudflare Pages ভেবে দেখো (`public/_redirects` ও `_headers` ফাইল তাদের জন্য তৈরি)।

## ধাপ ৪: Supabase ঘুমিয়ে পড়া ঠেকানো

ফ্রি প্রজেক্ট এক সপ্তাহ কম অ্যাক্টিভিটি থাকলে পজ হয়ে যায়।

1. GitHub রিপোজিটরি → **Settings → Secrets and variables → Actions** → `SUPABASE_URL` ও `SUPABASE_ANON_KEY` যোগ করো।
2. **Actions** ট্যাবে গিয়ে "Keep Supabase awake" একবার **Run workflow** দিয়ে পরীক্ষা করো (সবুজ টিক এলে ঠিক আছে)।
3. GitHub সাধারণত অনেকদিন কোনো কার্যকলাপ না থাকলে scheduled workflow বন্ধ করে দিতে পারে। মাঝে মাঝে Actions ট্যাব দেখে নিও।

## ধাপ ৫ (ঐচ্ছিক): Google লগইন
Google Cloud Console-এ OAuth Client বানিয়ে (ফ্রি) Supabase → Authentication → Providers → Google-এ বসাও, তারপর `VITE_ENABLE_GOOGLE=true` করে আবার ডেপ্লয় করো।

---

## নিরাপত্তা চেকলিস্ট (লঞ্চের আগে)

**আগে থেকেই কোডে আছে**
- [x] সব টেবিলে Row Level Security; কলাম-লেভেল অনুমতি (কেউ নিজেকে admin বানাতে পারে না)
- [x] Admin পরিচয় ডেটাবেসের `role` কলামে, ব্রাউজারে ইমেইল মেলানো নয়
- [x] অশালীন ভাষায় ২ দিনের অটো-ব্যান; ফোন নম্বর আটকানো
- [x] মেসেজ/পোস্ট/রিপোর্টের rate limit; দিনে ১৫ জনের বেশি নতুন মানুষকে মেসেজ নয়
- [x] Block, Report, অ্যাকাউন্ট ডিলিট
- [x] ইমেইল অন্যদের দেখা যায় না; ছবি/ফাইল আপলোড নেই
- [x] CSP, X-Frame-Options ইত্যাদি হেডার (`vercel.json`)

**তোমাকে নিজে করতে হবে**
- [ ] Supabase, GitHub ও Vercel অ্যাকাউন্টে **2-step verification** চালু করো (ফ্রি)
- [ ] Email confirmation চালু ও Redirect URLs ঠিক আছে কি দেখো
- [ ] প্রতি মাসে একবার Supabase → Database → Backups বা SQL দিয়ে ডেটা এক্সপোর্ট করে রাখো (ফ্রি প্ল্যানে অটো ব্যাকআপ নেই)
- [ ] Admin panel-এ নিয়মিত Reports ও অটো-ব্যানের লগ দেখো; ভুল ব্যান হলে Unban দাও
- [ ] ডেটাবেস সাইজ ৪০০ MB ছুঁলে পুরোনো মেসেজ পরিষ্কার করো
- [ ] লঞ্চের আগে ২-৩ জন বিশ্বস্ত মানুষ দিয়ে পরীক্ষা করো (ব্যান, ব্লক, রিপোর্ট সবই)

## পরের সংস্করণে ভাবার বিষয়
- প্রথমবার মেসেজ করলে প্রাপকের অনুমতি (message request)
- Cloudflare Turnstile/hCaptcha (Supabase Auth-এ ফ্রি) দিয়ে ভুয়া সাইন-আপ আটকানো
- ডার্ক মোড, ইংরেজি/বাংলা টগল, ছবি আপলোড (মডারেশনসহ, ছোট করে)
- কলেজ ইমেইল বা শিক্ষক-ভিত্তিক ভেরিফিকেশন

## ফাইল কাঠামো
```
supabase/schema.sql      ডেটাবেস, নিরাপত্তা ও ব্যান-সিস্টেম
src/App.jsx              মূল কাঠামো, লগইন, লাইভ ইনবক্স
src/pages/*.jsx          প্রতিটি পেজ
src/ui.jsx, src/lib.js   শেয়ার্ড অংশ
vercel.json              রিরাইট + নিরাপত্তা হেডার
.github/workflows/       Supabase জাগিয়ে রাখা
```

> ⚠️ এই কোড আমার পরিবেশে ইন্সটল করে চালিয়ে পরীক্ষা করা যায়নি (ইন্টারনেট বন্ধ ছিল)। প্রথমবার `npm run dev` চালালে কোনো এরর এলে সেটা কপি করে পাঠাও, ঠিক করে দেব।
