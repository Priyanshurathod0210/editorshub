-- =====================================================================
-- 0009_early_access.sql: early access for new accounts.
--
-- Dailie opens to editors in waves. A new account can be created only for
-- an email that is approved here: approved by a platform admin, or by
-- redeeming an early access code. Accounts that already exist are never
-- affected (the gate runs only when an auth user is created).
--
--   early_access_requests  one row per email (landing form, a blocked
--                          sign-up or sign-in, a redeemed code, an admin)
--   early_access_codes     codes stored as SHA-256 only, with a use limit
--
-- Nobody writes these tables through the API: the app validates input and
-- calls the service_role-only functions below. Platform admins can read
-- both tables (admin_read); nobody else can read anything.
--
-- The gate itself lives in the database too: a BEFORE INSERT trigger on
-- auth.users refuses an unapproved email, so calling Supabase Auth
-- directly with the public anon key can't skip it. The app's server
-- actions check first so people see the early access screen instead of an
-- error. With EARLY_ACCESS=off the app approves each sign-up's email
-- itself (source 'open sign-up') before creating the account. Users added
-- by hand in the Supabase dashboard or by scripts need their email
-- approved first (approve_early_access_email).
-- =====================================================================

create table early_access_codes (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique check (code_hash ~ '^[0-9a-f]{64}$'),
  hint text not null check (length(hint) between 1 and 8),   -- last characters, to tell codes apart
  label text check (label is null or length(label) <= 80),
  max_uses integer not null default 1 check (max_uses between 1 and 10000),
  uses integer not null default 0 check (uses >= 0 and uses <= max_uses),
  expires_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  disabled_at timestamptz,
  created_at timestamptz not null default now()
);

create table early_access_requests (
  id uuid primary key default gen_random_uuid(),
  email text not null unique
    check (email = lower(btrim(email)) and length(email) between 3 and 254 and email like '%_@_%'),
  name text check (name is null or length(name) <= 80),
  edits text check (edits is null or length(edits) <= 120),   -- what kind of editing they do
  source text not null
    check (source in ('landing', 'sign-up attempt', 'sign-in attempt', 'code', 'open sign-up', 'admin')),
  status text not null default 'requested' check (status in ('requested', 'approved', 'declined')),
  code_id uuid references early_access_codes(id) on delete set null,
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  approved_by uuid references auth.users(id) on delete set null,
  declined_at timestamptz,
  signed_up_at timestamptz
);
create index on early_access_requests(status, created_at desc);

alter table early_access_codes enable row level security;
alter table early_access_requests enable row level security;
create policy admin_read on early_access_codes for select to authenticated using (public.is_platform_admin());
create policy admin_read on early_access_requests for select to authenticated using (public.is_platform_admin());

revoke all on early_access_codes, early_access_requests from anon, authenticated;
grant select on early_access_requests to authenticated;
-- The hash is never handed out, not even to admins.
grant select (id, hint, label, max_uses, uses, expires_at, created_by, disabled_at, created_at)
  on early_access_codes to authenticated;

-- What an email may do: 'account' (an auth user exists: sign in normally),
-- or its request's status ('approved' | 'requested' | 'declined'), or 'none'.
create or replace function early_access_status(p_email text) returns text
language plpgsql stable security definer set search_path = public as $$
declare e text := lower(btrim(coalesce(p_email, ''))); s text;
begin
  if exists (select 1 from auth.users u where lower(u.email) = e) then return 'account'; end if;
  select status into s from early_access_requests where email = e;
  return coalesce(s, 'none');
end $$;

-- Record interest. One row per email: a repeat fills in a missing name or
-- trade but never changes the status or the original source. Returns the
-- status after the call.
create or replace function request_early_access(p_email text, p_name text, p_edits text, p_source text)
returns text
language plpgsql security definer set search_path = public as $$
declare e text := lower(btrim(coalesce(p_email, ''))); s text;
begin
  insert into early_access_requests(email, name, edits, source)
  values (e, nullif(left(btrim(p_name), 80), ''), nullif(left(btrim(p_edits), 120), ''), p_source)
  on conflict (email) do update
     set name = coalesce(early_access_requests.name, excluded.name),
         edits = coalesce(early_access_requests.edits, excluded.edits)
  returning status into s;
  return s;
end $$;

-- Redeem a code for an email, atomically. 'approved' when the email may now
-- sign up (or already could, in which case no use is spent), 'invalid' for
-- an unknown, disabled, expired or used-up code (one answer for all, so
-- the form can't be used to probe codes).
create or replace function redeem_early_access_code(p_code_hash text, p_email text)
returns text
language plpgsql security definer set search_path = public as $$
declare e text := lower(btrim(coalesce(p_email, ''))); c early_access_codes;
begin
  if early_access_status(e) in ('account', 'approved') then return 'approved'; end if;
  select * into c from early_access_codes where code_hash = p_code_hash for update;
  if not found or c.disabled_at is not null or (c.expires_at is not null and c.expires_at <= now())
     or c.uses >= c.max_uses then
    return 'invalid';
  end if;
  update early_access_codes set uses = uses + 1 where id = c.id;
  insert into early_access_requests(email, source, status, code_id, approved_at)
  values (e, 'code', 'approved', c.id, now())
  on conflict (email) do update
     set status = 'approved', code_id = c.id, approved_at = now(), approved_by = null, declined_at = null;
  return 'approved';
end $$;

-- A platform admin approves or declines a request (or puts it back).
-- p_admin is re-checked here as well as in the server action.
create or replace function review_early_access(p_id uuid, p_status text, p_admin uuid)
returns early_access_requests
language plpgsql security definer set search_path = public as $$
declare r early_access_requests;
begin
  if not exists (select 1 from profiles where id = p_admin and is_platform_admin) then
    raise exception 'only a platform admin can review early access' using errcode = '42501';
  end if;
  if p_status not in ('requested', 'approved', 'declined') then
    raise exception 'unknown status %', p_status using errcode = '22023';
  end if;
  update early_access_requests
     set status = p_status,
         approved_at = case when p_status = 'approved' then now() end,
         approved_by = case when p_status = 'approved' then p_admin end,
         declined_at = case when p_status = 'declined' then now() end
   where id = p_id
  returning * into r;
  if not found then raise exception 'request not found' using errcode = 'P0002'; end if;
  return r;
end $$;

-- Approve an email directly: open sign-up (EARLY_ACCESS=off), scripts that
-- create users, or an admin adding someone by hand. Keeps an existing
-- approval as it is.
create or replace function approve_early_access_email(p_email text, p_source text, p_admin uuid default null)
returns void
language plpgsql security definer set search_path = public as $$
declare e text := lower(btrim(coalesce(p_email, '')));
begin
  insert into early_access_requests(email, source, status, approved_at, approved_by)
  values (e, p_source, 'approved', now(), p_admin)
  on conflict (email) do update
     set status = 'approved',
         approved_at = coalesce(early_access_requests.approved_at, now()),
         approved_by = coalesce(early_access_requests.approved_by, excluded.approved_by),
         declined_at = null
   where early_access_requests.status <> 'approved';
end $$;

-- The gate: a new auth user needs an approved email. Marks the request as
-- signed up (rolled back with the insert if Auth fails later).
create or replace function public.enforce_early_access() returns trigger
language plpgsql security definer set search_path = public as $$
declare e text := lower(btrim(coalesce(new.email, '')));
begin
  update early_access_requests set signed_up_at = coalesce(signed_up_at, now())
   where email = e and status = 'approved';
  if not found then
    raise exception 'Dailie is in early access: this email is not approved yet' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger early_access_gate before insert on auth.users
  for each row execute function public.enforce_early_access();

do $$
declare f text;
begin
  foreach f in array array[
    'early_access_status(text)', 'request_early_access(text, text, text, text)',
    'redeem_early_access_code(text, text)', 'review_early_access(uuid, text, uuid)',
    'approve_early_access_email(text, text, uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
