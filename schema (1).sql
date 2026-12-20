-- ============================================================
-- ZOBAYEN v2 — Supabase schema (সম্পূর্ণ ফ্রি প্ল্যানে চলবে)
-- Supabase → SQL Editor → New query → সবটা পেস্ট করে Run করো।
-- বারবার চালালেও সমস্যা নেই (idempotent)।
-- ============================================================

-- ---------- 1) profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  college text not null default '',
  year text not null default 'Inter 1st Year',
  group_name text not null default 'Science',
  created_at timestamptz not null default now()
);
alter table public.profiles add column if not exists bio text not null default '';
alter table public.profiles add column if not exists looking_for_study boolean not null default false;
alter table public.profiles add column if not exists role text not null default 'user';
alter table public.profiles add column if not exists is_banned boolean not null default false;      -- স্থায়ী ব্যান (শুধু admin দিতে পারে)
alter table public.profiles add column if not exists banned_until timestamptz;                       -- সাময়িক ব্যান (অশালীন ভাষায় অটো ২ দিন)

do $$ begin
  alter table public.profiles add constraint profiles_checks check (
    char_length(full_name) between 1 and 60 and char_length(college) <= 80 and char_length(bio) <= 200
    and year in ('Inter 1st Year','Inter 2nd Year')
    and group_name in ('Science','Humanities','Commerce')
    and role in ('user','admin'));
exception when duplicate_object then null; end $$;

-- ---------- 2) অন্যান্য টেবিল ----------
create table if not exists public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table if not exists public.messages (
  id bigint generated always as identity primary key,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (sender_id <> receiver_id)
);
create index if not exists messages_receiver_idx on public.messages (receiver_id, created_at desc);
create index if not exists messages_sender_idx on public.messages (sender_id, created_at desc);

create table if not exists public.posts (
  id bigint generated always as identity primary key,
  author_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('notice','question')),
  title text not null check (char_length(title) between 3 and 120),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists posts_kind_idx on public.posts (kind, created_at desc);

create table if not exists public.answers (
  id bigint generated always as identity primary key,
  post_id bigint not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists answers_post_idx on public.answers (post_id, created_at);

create table if not exists public.reports (
  id bigint generated always as identity primary key,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_user_id uuid references public.profiles(id) on delete cascade,
  post_id bigint references public.posts(id) on delete set null,
  reason text not null check (char_length(reason) between 3 and 300),
  context text not null default '' check (char_length(context) <= 1500),
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

-- অশালীন শব্দের তালিকা (admin পরে নিজেই বাড়াতে/কমাতে পারবে)
-- match_type: 'word' = পুরো শব্দ মিললে, 'contains' = বাক্যের ভেতরে (ফাঁকা দিয়ে লিখলেও) থাকলে
create table if not exists public.banned_words (
  word text primary key check (word = lower(word) and char_length(word) between 2 and 40),
  match_type text not null default 'word' check (match_type in ('word','contains'))
);

create table if not exists public.moderation_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  source text not null,
  snippet text not null default '',
  created_at timestamptz not null default now()
);

-- শুরুর তালিকা (ইংরেজি + বাংলা + Banglish)। এটা সম্পূর্ণ নয়, admin panel থেকে আরও যোগ করো।
insert into public.banned_words (word, match_type) values
  ('fuck','contains'),('motherfucker','contains'),('bitch','contains'),
  ('shit','word'),('bastard','word'),('asshole','word'),('dick','word'),
  ('pussy','word'),('slut','word'),('whore','word'),('cunt','word'),
  ('madarchod','contains'),('bokachoda','contains'),('chudi','word'),('choda','word'),
  ('chuda','word'),('khanki','word'),('magi','word'),('harami','word'),('haramjada','word'),
  ('মাদারচোদ','contains'),('বোকাচোদা','contains'),('চুদি','word'),('চোদা','word'),
  ('চুদা','word'),('খানকি','word'),('মাগি','word'),('মাগী','word'),('হারামি','word'),
  ('হারামজাদা','word'),('বেশ্যা','word'),('শুয়োর','word'),('শুওর','word'),('বাল','word')
on conflict (word) do nothing;

-- ---------- 3) ফাংশন ----------
create or replace function public.is_admin() returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.profiles
                 where id = auth.uid() and role = 'admin' and not is_banned);
$$;

create or replace function public.is_restricted(p_user uuid) returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.profiles
                 where id = p_user and (is_banned or coalesce(banned_until, '-infinity'::timestamptz) > now()));
$$;

create or replace function public.can_message(target uuid) returns boolean
language sql security definer set search_path = public stable as $$
  select auth.uid() is not null and auth.uid() <> target
    and not public.is_restricted(auth.uid())
    and exists (select 1 from public.profiles where id = target)
    and not public.is_restricted(target)
    and not exists (select 1 from public.blocks b
                    where (b.blocker_id = target and b.blocked_id = auth.uid())
                       or (b.blocker_id = auth.uid() and b.blocked_id = target));
$$;

-- নতুন ইউজার সাইন-আপ করলে প্রোফাইল নিজে নিজে তৈরি হবে (ইমেইল confirmation চালু থাকলেও কাজ করবে)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare nm text;
begin
  nm := left(coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
                      nullif(trim(new.raw_user_meta_data->>'name'), ''),
                      split_part(new.email, '@', 1), 'Student'), 60);
  if public.has_rude_text(nm) then nm := 'Student'; end if;
  insert into public.profiles (id, full_name, college, year, group_name)
  values (
    new.id, nm,
    case when public.has_rude_text(new.raw_user_meta_data->>'college') then '' else left(coalesce(new.raw_user_meta_data->>'college', ''), 80) end,
    case when new.raw_user_meta_data->>'year' in ('Inter 1st Year','Inter 2nd Year')
         then new.raw_user_meta_data->>'year' else 'Inter 1st Year' end,
    case when new.raw_user_meta_data->>'group_name' in ('Science','Humanities','Commerce')
         then new.raw_user_meta_data->>'group_name' else 'Science' end)
  on conflict (id) do nothing;
  return new;
end $$;

-- অশালীন ভাষা শনাক্ত
create or replace function public.has_rude_text(p_text text) returns boolean
language plpgsql security definer set search_path = public stable as $$
declare t text; toks text[]; squashed text;
begin
  if p_text is null or p_text = '' then return false; end if;
  t := lower(p_text);
  toks := regexp_split_to_array(t, '[\s[:punct:]।]+');
  squashed := regexp_replace(t, '[\s[:punct:]।]+', '', 'g');
  return exists (
    select 1 from public.banned_words w
    where (w.match_type = 'word' and w.word = any (toks))
       or (w.match_type = 'contains' and position(w.word in squashed) > 0));
end $$;

-- অশালীন হলে ২ দিনের জন্য ব্যান + log; true ফেরত দিলে ওই লেখা সেভ হবে না
create or replace function public.moderate_text(p_user uuid, p_source text, p_text text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_rude_text(p_text) then return false; end if;
  if exists (select 1 from public.profiles where id = p_user and role = 'admin') then return false; end if;
  update public.profiles set banned_until = now() + interval '2 days' where id = p_user;
  insert into public.moderation_log (user_id, source, snippet) values (p_user, p_source, left(p_text, 200));
  return true;
end $$;

-- ফোন নম্বর শেয়ার আটকানো (বাংলা অঙ্ক সহ)। অনেক শিক্ষার্থী অপ্রাপ্তবয়স্ক, তাই নিরাপত্তার জন্য।
create or replace function public.has_phone_number(p_text text) returns boolean
language sql immutable as $$
  select translate(coalesce(p_text, ''), '০১২৩৪৫৬৭৮৯', '0123456789')
         ~ '(\+?\s*88)?[\s.-]*0[\s.-]*1[\s.-]*[3-9]([\s.-]*[0-9]){8}';
$$;

create or replace function public.trg_moderate_messages() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() and public.has_phone_number(new.body) then
    raise exception 'নিরাপত্তার জন্য ফোন নম্বর শেয়ার করা যাবে না।';
  end if;
  if public.moderate_text(new.sender_id, 'message', new.body) then return null; end if;
  return new;
end $$;

create or replace function public.trg_moderate_posts() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() and public.has_phone_number(new.title || ' ' || new.body) then
    raise exception 'নিরাপত্তার জন্য ফোন নম্বর শেয়ার করা যাবে না।';
  end if;
  if public.moderate_text(new.author_id, 'post', new.title || ' ' || new.body) then return null; end if;
  return new;
end $$;

create or replace function public.trg_moderate_answers() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() and public.has_phone_number(new.body) then
    raise exception 'নিরাপত্তার জন্য ফোন নম্বর শেয়ার করা যাবে না।';
  end if;
  if public.moderate_text(new.author_id, 'answer', new.body) then return null; end if;
  return new;
end $$;

create or replace function public.trg_moderate_profiles() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.full_name is distinct from old.full_name or new.bio is distinct from old.bio
      or new.college is distinct from old.college)
     and public.moderate_text(new.id, 'profile', new.full_name || ' ' || new.bio || ' ' || new.college) then
    return null;
  end if;
  return new;
end $$;

-- ফ্রি কোটা বাঁচাতে স্প্যাম আটকানো (rate limit)
create or replace function public.trg_limit_messages() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.messages
      where sender_id = new.sender_id and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'অনেক দ্রুত মেসেজ পাঠাচ্ছ, একটু অপেক্ষা করো।';
  end if;
  if not exists (select 1 from public.messages
                 where sender_id = new.sender_id and receiver_id = new.receiver_id)
     and (select count(distinct receiver_id) from public.messages
          where sender_id = new.sender_id and created_at > now() - interval '1 day') >= 15 then
    raise exception 'আজ অনেক নতুন মানুষকে মেসেজ করা হয়ে গেছে। কাল আবার চেষ্টা করো।';
  end if;
  return new;
end $$;

create or replace function public.trg_limit_posts() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() and (select count(*) from public.posts
      where author_id = new.author_id and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'এক ঘণ্টায় সর্বোচ্চ ৫টি পোস্ট করা যায়।';
  end if;
  return new;
end $$;

create or replace function public.trg_limit_answers() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.answers
      where author_id = new.author_id and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'এক ঘণ্টায় সর্বোচ্চ ৩০টি উত্তর দেওয়া যায়।';
  end if;
  return new;
end $$;

create or replace function public.trg_limit_reports() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.reports
      where reporter_id = new.reporter_id and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'এক ঘণ্টায় সর্বোচ্চ ১০টি রিপোর্ট করা যায়।';
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- trigger-এর নাম a_ দিয়ে শুরু, যাতে অশালীনতা আগে ধরা পড়ে
drop trigger if exists a_moderate_messages on public.messages;
create trigger a_moderate_messages before insert on public.messages for each row execute function public.trg_moderate_messages();
drop trigger if exists a_moderate_posts on public.posts;
create trigger a_moderate_posts before insert on public.posts for each row execute function public.trg_moderate_posts();
drop trigger if exists a_moderate_answers on public.answers;
create trigger a_moderate_answers before insert on public.answers for each row execute function public.trg_moderate_answers();
drop trigger if exists a_moderate_profiles on public.profiles;
create trigger a_moderate_profiles before update on public.profiles for each row execute function public.trg_moderate_profiles();

drop trigger if exists b_limit_messages on public.messages;
create trigger b_limit_messages before insert on public.messages for each row execute function public.trg_limit_messages();
drop trigger if exists b_limit_posts on public.posts;
create trigger b_limit_posts before insert on public.posts for each row execute function public.trg_limit_posts();
drop trigger if exists b_limit_answers on public.answers;
create trigger b_limit_answers before insert on public.answers for each row execute function public.trg_limit_answers();
drop trigger if exists b_limit_reports on public.reports;
create trigger b_limit_reports before insert on public.reports for each row execute function public.trg_limit_reports();

-- আগের ইউজারদের প্রোফাইল না থাকলে বানিয়ে দেওয়া
insert into public.profiles (id, full_name)
select u.id, left(coalesce(nullif(trim(u.raw_user_meta_data->>'full_name'), ''), split_part(u.email, '@', 1), 'Student'), 60)
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);

-- Random Match: আসল ইউজারদের মধ্য থেকে একজন (ব্লক/ব্যান বাদ দিয়ে)
create or replace function public.random_student(p_year text default null, p_group text default null)
returns table (id uuid, full_name text, college text, year text, group_name text, bio text, looking_for_study boolean, role text)
language sql security definer set search_path = public as $$
  select p.id, p.full_name, p.college, p.year, p.group_name, p.bio, p.looking_for_study, p.role
  from public.profiles p
  where auth.uid() is not null and p.id <> auth.uid()
    and not p.is_banned and coalesce(p.banned_until, '-infinity'::timestamptz) <= now()
    and (p_year is null or p.year = p_year)
    and (p_group is null or p.group_name = p_group)
    and not exists (select 1 from public.blocks b
                    where (b.blocker_id = p.id and b.blocked_id = auth.uid())
                       or (b.blocker_id = auth.uid() and b.blocked_id = p.id))
  order by random() limit 1;
$$;

-- Admin dashboard-এর সংখ্যা (db_mb দিয়ে ফ্রি ৫০০ MB সীমা নজরে রাখো)
create or replace function public.admin_stats() returns json
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return json_build_object(
    'students', (select count(*) from public.profiles),
    'restricted', (select count(*) from public.profiles where is_banned or coalesce(banned_until, '-infinity'::timestamptz) > now()),
    'open_reports', (select count(*) from public.reports where not resolved),
    'posts', (select count(*) from public.posts),
    'messages', (select count(*) from public.messages),
    'db_mb', round(pg_database_size(current_database()) / 1048576.0, 1));
end $$;

-- ব্যান / আনব্যান (আনব্যান করলে সাময়িক ব্যানও উঠে যায়)
create or replace function public.admin_set_ban(p_target uuid, p_banned boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  update public.profiles
     set is_banned = p_banned,
         banned_until = case when p_banned then banned_until else null end
   where id = p_target and id <> auth.uid() and role <> 'admin';
end $$;

-- নিজের অ্যাকাউন্ট ও সব ডেটা মুছে ফেলা
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'not allowed'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- Supabase "pause" ঠেকাতে GitHub Actions এই ফাংশন ডাকবে (কোনো ডেটা ফেরত দেয় না)
create or replace function public.ping() returns timestamptz
language sql stable as $$ select now(); $$;

-- ---------- 4) অনুমতি (grants) ----------
revoke all on public.profiles, public.blocks, public.messages, public.posts, public.answers,
              public.reports, public.banned_words, public.moderation_log from anon, authenticated;

grant select on public.profiles to authenticated;
grant insert (id, full_name, college, year, group_name, bio, looking_for_study) on public.profiles to authenticated;
grant update (full_name, college, year, group_name, bio, looking_for_study) on public.profiles to authenticated;

grant select, insert, delete on public.blocks to authenticated;
grant select on public.messages to authenticated;
grant insert (sender_id, receiver_id, body) on public.messages to authenticated;
grant update (read_at) on public.messages to authenticated;
grant select, delete on public.posts to authenticated;
grant insert (author_id, kind, title, body) on public.posts to authenticated;
grant select, delete on public.answers to authenticated;
grant insert (post_id, author_id, body) on public.answers to authenticated;
grant select on public.reports to authenticated;
grant insert (reporter_id, target_user_id, post_id, reason, context) on public.reports to authenticated;
grant update (resolved) on public.reports to authenticated;
grant select, insert, delete on public.banned_words to authenticated;
grant select on public.moderation_log to authenticated;

revoke all on function public.random_student(text, text), public.admin_stats(),
  public.admin_set_ban(uuid, boolean), public.delete_my_account(), public.can_message(uuid),
  public.is_admin(), public.is_restricted(uuid), public.has_rude_text(text),
  public.moderate_text(uuid, text, text), public.has_phone_number(text) from public, anon, authenticated;
grant execute on function public.random_student(text, text), public.admin_stats(),
  public.admin_set_ban(uuid, boolean), public.delete_my_account(), public.can_message(uuid),
  public.is_admin(), public.is_restricted(uuid) to authenticated;
revoke all on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;

-- ---------- 5) Row Level Security ----------
alter table public.profiles enable row level security;
alter table public.blocks enable row level security;
alter table public.messages enable row level security;
alter table public.posts enable row level security;
alter table public.answers enable row level security;
alter table public.reports enable row level security;
alter table public.banned_words enable row level security;
alter table public.moderation_log enable row level security;

-- profiles
drop policy if exists "Profiles can be read by authenticated users" on public.profiles;
drop policy if exists "Users can create their own profile" on public.profiles;
drop policy if exists "Users can update their own profile" on public.profiles;
drop policy if exists "profiles_select" on public.profiles;
drop policy if exists "profiles_insert" on public.profiles;
drop policy if exists "profiles_update" on public.profiles;
create policy "profiles_select" on public.profiles for select to authenticated
  using (not is_banned or id = auth.uid() or public.is_admin());
create policy "profiles_insert" on public.profiles for insert to authenticated
  with check (id = auth.uid());
create policy "profiles_update" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- blocks
drop policy if exists "blocks_select" on public.blocks;
drop policy if exists "blocks_insert" on public.blocks;
drop policy if exists "blocks_delete" on public.blocks;
create policy "blocks_select" on public.blocks for select to authenticated using (blocker_id = auth.uid());
create policy "blocks_insert" on public.blocks for insert to authenticated with check (blocker_id = auth.uid());
create policy "blocks_delete" on public.blocks for delete to authenticated using (blocker_id = auth.uid());

-- messages
drop policy if exists "messages_select" on public.messages;
drop policy if exists "messages_insert" on public.messages;
drop policy if exists "messages_update" on public.messages;
create policy "messages_select" on public.messages for select to authenticated
  using (sender_id = auth.uid() or receiver_id = auth.uid());
create policy "messages_insert" on public.messages for insert to authenticated
  with check (sender_id = auth.uid() and public.can_message(receiver_id));
create policy "messages_update" on public.messages for update to authenticated
  using (receiver_id = auth.uid()) with check (receiver_id = auth.uid());

-- posts (notice শুধু admin দিতে পারবে)
drop policy if exists "posts_select" on public.posts;
drop policy if exists "posts_insert" on public.posts;
drop policy if exists "posts_delete" on public.posts;
create policy "posts_select" on public.posts for select to authenticated using (true);
create policy "posts_insert" on public.posts for insert to authenticated
  with check (author_id = auth.uid() and not public.is_restricted(auth.uid())
              and (kind = 'question' or public.is_admin()));
create policy "posts_delete" on public.posts for delete to authenticated
  using (author_id = auth.uid() or public.is_admin());

-- answers
drop policy if exists "answers_select" on public.answers;
drop policy if exists "answers_insert" on public.answers;
drop policy if exists "answers_delete" on public.answers;
create policy "answers_select" on public.answers for select to authenticated using (true);
create policy "answers_insert" on public.answers for insert to authenticated
  with check (author_id = auth.uid() and not public.is_restricted(auth.uid()));
create policy "answers_delete" on public.answers for delete to authenticated
  using (author_id = auth.uid() or public.is_admin());

-- reports (শুধু admin দেখবে)
drop policy if exists "reports_insert" on public.reports;
drop policy if exists "reports_select" on public.reports;
drop policy if exists "reports_update" on public.reports;
create policy "reports_insert" on public.reports for insert to authenticated with check (reporter_id = auth.uid());
create policy "reports_select" on public.reports for select to authenticated using (public.is_admin());
create policy "reports_update" on public.reports for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- banned_words ও moderation_log (শুধু admin)
drop policy if exists "words_select" on public.banned_words;
drop policy if exists "words_insert" on public.banned_words;
drop policy if exists "words_delete" on public.banned_words;
create policy "words_select" on public.banned_words for select to authenticated using (public.is_admin());
create policy "words_insert" on public.banned_words for insert to authenticated with check (public.is_admin());
create policy "words_delete" on public.banned_words for delete to authenticated using (public.is_admin());
drop policy if exists "modlog_select" on public.moderation_log;
create policy "modlog_select" on public.moderation_log for select to authenticated using (public.is_admin());

-- ---------- 6) Realtime (লাইভ চ্যাট) ----------
do $$ begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null; end $$;

-- ---------- 7) নিজেকে Admin বানানো ----------
-- আগে ওয়েবসাইটে নিজের অ্যাকাউন্ট খোলো, তারপর নিচের লাইনটার শুরুর -- তুলে
-- ইমেইল বদলে একবার Run করো:
-- update public.profiles set role = 'admin'
--   where id = (select id from auth.users where email = 'YOUR_EMAIL@example.com');

-- ---------- 8) নিরাপত্তা কড়াকড়ি (Supabase advisor-এর পরামর্শ অনুযায়ী) ----------
alter function public.ping() set search_path = public;
alter function public.has_phone_number(text) set search_path = public;
-- ট্রিগার ফাংশন API দিয়ে কারও ডাকার দরকার নেই; ট্রিগার চালাতে EXECUTE লাগে না
revoke execute on function
  public.handle_new_user(),
  public.trg_moderate_messages(), public.trg_moderate_posts(),
  public.trg_moderate_answers(), public.trg_moderate_profiles(),
  public.trg_limit_messages(), public.trg_limit_posts(),
  public.trg_limit_answers(), public.trg_limit_reports()
from public, anon, authenticated;
