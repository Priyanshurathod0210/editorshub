-- =====================================================================
-- 0010_admin_team.sql: the admin team, with an authenticator app.
--
-- Until now /admin trusted profiles.is_platform_admin, set by hand in SQL.
-- From here the console is for members of platform_team only, and each
-- opening needs a current code from the member's authenticator app (TOTP,
-- RFC 6238). The app checks the code; this file keeps the state that has
-- to be atomic: who is on the team, the encrypted secret, the last code
-- step used (no replays), wrong-code counting and the 15-minute lock.
--
--   owner   one per platform. The first one enrolls themselves: a signed-in
--           account whose email is ADMIN_OWNER_EMAIL, or one already
--           flagged is_platform_admin. After that nobody self-enrolls.
--   admin   added by the owner by the email of an existing account; they
--           set up their own authenticator on their first visit.
--
-- profiles.is_platform_admin follows membership (a trigger), so the
-- admin_read policies from 0002 keep working for exactly the team.
--
-- Secrets: the TOTP secret is AES-256-GCM encrypted by the app
-- (APP_ENCRYPTION_KEY) and recovery codes are stored as SHA-256 only. No
-- API role can read those columns or write anything; every change goes
-- through the service_role-only functions below.
-- =====================================================================

create table platform_team (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null check (email = lower(btrim(email)) and length(email) between 3 and 254),
  role text not null default 'admin' check (role in ('owner', 'admin')),
  totp_secret_enc text,                      -- base64(iv | tag | ciphertext), app-encrypted
  recovery_hashes text[] not null default '{}',
  enrolled_at timestamptz,
  last_used_step bigint,                     -- highest 30-second step accepted: older codes are refused
  failed_attempts integer not null default 0 check (failed_attempts >= 0),
  locked_until timestamptz,
  sessions_after timestamptz not null default now(),   -- unlocks issued before this are void (Lock, reset)
  last_unlock_at timestamptz,
  added_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check ((enrolled_at is null) = (totp_secret_enc is null))
);
-- One owner, ever at a time.
create unique index platform_team_one_owner on platform_team ((true)) where role = 'owner';

alter table platform_team enable row level security;
create policy admin_read on platform_team for select to authenticated using (public.is_platform_admin());
revoke all on platform_team from anon, authenticated;
-- Admins may see who is on the team; never the secret, recovery codes or counters.
grant select (user_id, email, role, enrolled_at, last_unlock_at, added_by, created_at)
  on platform_team to authenticated;

-- Keep profiles.is_platform_admin in step with membership.
create or replace function public.sync_platform_admin_flag() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update profiles set is_platform_admin = true where id = new.user_id;
    return new;
  end if;
  update profiles set is_platform_admin = false where id = old.user_id;
  return old;
end $$;
create trigger platform_team_flag after insert or delete on platform_team
  for each row execute function public.sync_platform_admin_flag();

create or replace function public.platform_team_epoch_ms(t timestamptz) returns bigint
language sql stable as $$ select floor(extract(epoch from t) * 1000)::bigint $$;

-- Raises unless p_uid is the enrolled owner.
create or replace function public.platform_team_assert_owner(p_uid uuid) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from platform_team where user_id = p_uid and role = 'owner' and enrolled_at is not null) then
    raise exception 'Only the owner can change the team.' using errcode = '42501';
  end if;
end $$;

-- Save a member's authenticator once they have typed a matching code.
-- A team member without one enrolls their own. With no owner yet, an
-- eligible account (email = p_owner_email, or already flagged as platform
-- admin) becomes the owner; from then on the team is the only source of
-- platform admins, so stray flags are cleared. Returns {role, iat}: iat is
-- the unlock time in ms, used for the unlock cookie.
create or replace function enroll_platform_member(p_uid uuid, p_secret_enc text, p_recovery_hashes text[], p_step bigint, p_owner_email text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare m platform_team; u_email text; flagged boolean; want text := nullif(lower(btrim(coalesce(p_owner_email, ''))), '');
begin
  if p_secret_enc is null or length(p_secret_enc) < 40 then
    raise exception 'missing secret' using errcode = '22023';
  end if;
  if coalesce(array_length(p_recovery_hashes, 1), 0) not between 4 and 16
     or exists (select 1 from unnest(p_recovery_hashes) h where h !~ '^[0-9a-f]{64}$') then
    raise exception 'bad recovery codes' using errcode = '22023';
  end if;
  -- One enrolment at a time, so two people can't both become the first owner.
  lock table platform_team in share row exclusive mode;
  select * into m from platform_team where user_id = p_uid for update;
  if found then
    if m.enrolled_at is not null then
      raise exception 'This account already has an authenticator.' using errcode = '23505';
    end if;
    update platform_team
       set totp_secret_enc = p_secret_enc, recovery_hashes = p_recovery_hashes, enrolled_at = now(),
           last_used_step = p_step, failed_attempts = 0, locked_until = null,
           sessions_after = now(), last_unlock_at = now()
     where user_id = p_uid;
    return jsonb_build_object('role', m.role, 'iat', platform_team_epoch_ms(now()));
  end if;

  if exists (select 1 from platform_team where role = 'owner') then
    raise exception 'Only the owner can add people to the admin team.' using errcode = '42501';
  end if;
  select lower(btrim(email)) into u_email from auth.users where id = p_uid;
  if u_email is null then
    raise exception 'account not found' using errcode = 'P0002';
  end if;
  select is_platform_admin into flagged from profiles where id = p_uid;
  if not (coalesce(flagged, false) or (want is not null and u_email = want)) then
    raise exception 'This account can''t set up the admin console.' using errcode = '42501';
  end if;
  insert into platform_team(user_id, email, role, totp_secret_enc, recovery_hashes, enrolled_at, last_used_step, last_unlock_at)
  values (p_uid, u_email, 'owner', p_secret_enc, p_recovery_hashes, now(), p_step, now());
  update profiles set is_platform_admin = false
   where is_platform_admin and id not in (select user_id from platform_team);
  return jsonb_build_object('role', 'owner', 'iat', platform_team_epoch_ms(now()));
end $$;

-- Count a code attempt before checking it, so parallel guesses can't race
-- past the limit. The fifth attempt in a row sets a 15-minute lock (that
-- attempt is still checked). Returns the attempts used in this run, or -1
-- while locked, or -2 when the member has no authenticator.
create or replace function platform_unlock_attempt(p_uid uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare m platform_team; n integer;
begin
  select * into m from platform_team where user_id = p_uid for update;
  if not found or m.enrolled_at is null then return -2; end if;
  if m.locked_until is not null and m.locked_until > now() then return -1; end if;
  n := case when m.locked_until is not null then 1 else m.failed_attempts + 1 end;
  update platform_team
     set failed_attempts = n,
         locked_until = case when n >= 5 then now() + interval '15 minutes' end
   where user_id = p_uid;
  return n;
end $$;

-- A code matched. Refuses a step at or below the last one used (replay).
-- Clears the count and the lock. Returns the unlock time in ms, or null.
create or replace function platform_unlock_success(p_uid uuid, p_step bigint) returns bigint
language plpgsql security definer set search_path = public as $$
begin
  update platform_team
     set last_used_step = p_step, failed_attempts = 0, locked_until = null, last_unlock_at = now()
   where user_id = p_uid and enrolled_at is not null
     and (last_used_step is null or last_used_step < p_step);
  if not found then return null; end if;
  return platform_team_epoch_ms(now());
end $$;

-- Spend a recovery code (by hash). Each works once. Returns the unlock time
-- in ms, or null when it isn't one of the member's unused codes.
create or replace function platform_use_recovery_code(p_uid uuid, p_hash text) returns bigint
language plpgsql security definer set search_path = public as $$
begin
  update platform_team
     set recovery_hashes = array_remove(recovery_hashes, p_hash), failed_attempts = 0,
         locked_until = null, last_unlock_at = now()
   where user_id = p_uid and enrolled_at is not null and p_hash = any(recovery_hashes);
  if not found then return null; end if;
  return platform_team_epoch_ms(now());
end $$;

-- Lock: every unlock this member made so far stops working.
create or replace function platform_lock_sessions(p_uid uuid) returns void
language sql security definer set search_path = public as $$
  update platform_team set sessions_after = now() where user_id = p_uid;
$$;

-- The owner adds a member by the email of an existing Dailie account.
create or replace function add_platform_member(p_owner uuid, p_email text) returns uuid
language plpgsql security definer set search_path = public as $$
declare e text := lower(btrim(coalesce(p_email, ''))); uid uuid;
begin
  perform platform_team_assert_owner(p_owner);
  select id into uid from auth.users where lower(btrim(email)) = e limit 1;
  if uid is null then
    raise exception 'No Dailie account uses %. Ask them to sign up first, then add them.', e using errcode = 'P0002';
  end if;
  if exists (select 1 from platform_team where user_id = uid) then
    raise exception '% is already on the team.', e using errcode = '23505';
  end if;
  insert into platform_team(user_id, email, role, added_by) values (uid, e, 'admin', p_owner);
  return uid;
end $$;

-- The owner removes a member (never themselves). Returns their email.
create or replace function remove_platform_member(p_owner uuid, p_uid uuid) returns text
language plpgsql security definer set search_path = public as $$
declare e text;
begin
  perform platform_team_assert_owner(p_owner);
  if p_uid = p_owner then
    raise exception 'You can''t remove yourself from the team.' using errcode = '42501';
  end if;
  delete from platform_team where user_id = p_uid and role <> 'owner' returning email into e;
  if e is null then raise exception 'Not on the team.' using errcode = 'P0002'; end if;
  return e;
end $$;

-- The owner resets a member's authenticator (a lost phone): the member sets
-- up a new one on their next visit, and any open console of theirs locks.
create or replace function reset_platform_member_totp(p_owner uuid, p_uid uuid) returns text
language plpgsql security definer set search_path = public as $$
declare e text;
begin
  perform platform_team_assert_owner(p_owner);
  update platform_team
     set totp_secret_enc = null, recovery_hashes = '{}', enrolled_at = null, last_used_step = null,
         failed_attempts = 0, locked_until = null, sessions_after = now()
   where user_id = p_uid
  returning email into e;
  if e is null then raise exception 'Not on the team.' using errcode = 'P0002'; end if;
  return e;
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'sync_platform_admin_flag()', 'platform_team_assert_owner(uuid)',
    'enroll_platform_member(uuid, text, text[], bigint, text)', 'platform_unlock_attempt(uuid)',
    'platform_unlock_success(uuid, bigint)', 'platform_use_recovery_code(uuid, text)',
    'platform_lock_sessions(uuid)', 'add_platform_member(uuid, text)',
    'remove_platform_member(uuid, uuid)', 'reset_platform_member_totp(uuid, uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
