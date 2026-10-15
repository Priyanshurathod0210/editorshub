-- =====================================================================
-- 0008_feedback_errors.sql: problem reports and error tracking.
--
-- Both land in the platform admin panel (/admin); neither sends email.
--
-- feedback_reports: an editor's "Report a problem" note from the dashboard.
--   Written only by the server (requireEditor, then the service role, with
--   a rate limit). The editor can read their own reports; admins read all.
--
-- error_events: errors people hit, grouped by a fingerprint the server
--   computes (never the browser). One row per group with a count and first
--   and last sighting. Written only through record_error_event(), which
--   upserts by fingerprint in one statement so concurrent errors can't race.
--   Admins read; nobody else, since a stack or path may mention any tenant.
--
-- Status changes (resolve, reopen) are made by the admin server actions with
-- the service role after requirePlatformAdmin(); no end-user role can write.
-- =====================================================================

create table feedback_reports (
  id uuid primary key default gen_random_uuid(),
  editor_id uuid references editors(id) on delete set null,
  user_id uuid references profiles(id) on delete set null,
  path text check (path is null or length(path) <= 500),
  message text not null check (length(btrim(message)) between 1 and 2000),
  user_agent text check (user_agent is null or length(user_agent) <= 400),
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  check ((status = 'resolved') = (resolved_at is not null))
);
create index on feedback_reports(created_at desc);
create index on feedback_reports(user_id, created_at desc);
create index on feedback_reports(editor_id);

alter table feedback_reports enable row level security;
create policy feedback_owner_read on feedback_reports for select to authenticated
  using (public.owns_editor(editor_id));
create policy admin_read on feedback_reports for select to authenticated
  using (public.is_platform_admin());

revoke all on feedback_reports from anon, authenticated;
grant select on feedback_reports to authenticated;

create table error_events (
  id uuid primary key default gen_random_uuid(),
  fingerprint text not null unique check (fingerprint ~ '^[0-9a-f]{16,64}$'),
  source text not null check (source in ('server', 'client', 'worker')),
  message text not null check (length(message) <= 1000),
  stack text check (stack is null or length(stack) <= 8000),
  path text check (path is null or length(path) <= 500),
  digest text check (digest is null or length(digest) <= 100),
  editor_id uuid references editors(id) on delete set null,
  count integer not null default 1 check (count >= 1),
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  resolved boolean not null default false
);
create index on error_events(resolved, last_seen desc);

alter table error_events enable row level security;
create policy admin_read on error_events for select to authenticated
  using (public.is_platform_admin());

revoke all on error_events from anon, authenticated;
grant select on error_events to authenticated;

-- Record one sighting. A new fingerprint opens a group; a known one bumps
-- count and last_seen and takes the latest stack, path and digest. A group
-- that was marked resolved reopens when it happens again. Inputs are
-- truncated here as well as in the app. To keep a flood of distinct errors
-- (say, a script posting junk to the client endpoint) from filling the
-- table, at most 500 new groups open per hour; past that, sightings of
-- unknown errors are dropped (known groups still count). Returns the
-- group's id, or null when dropped.
create or replace function record_error_event(
  p_fingerprint text, p_source text, p_message text, p_stack text,
  p_path text, p_digest text, p_editor uuid
) returns uuid
language plpgsql security definer set search_path = public as $$
declare rid uuid;
begin
  if p_source not in ('server', 'client', 'worker') then
    raise exception 'bad error source' using errcode = 'P0001';
  end if;
  if p_editor is not null and not exists (select 1 from editors where id = p_editor) then
    p_editor := null;
  end if;

  update error_events
     set count = count + 1, last_seen = now(), resolved = false,
         stack = coalesce(left(p_stack, 8000), stack),
         path = coalesce(left(p_path, 500), path),
         digest = coalesce(left(p_digest, 100), digest),
         editor_id = coalesce(p_editor, editor_id)
   where fingerprint = p_fingerprint
  returning id into rid;
  if found then return rid; end if;

  if (select count(*) from error_events where first_seen > now() - interval '1 hour') >= 500 then
    return null;
  end if;

  insert into error_events(fingerprint, source, message, stack, path, digest, editor_id)
  values (p_fingerprint, p_source, coalesce(nullif(left(p_message, 1000), ''), '(no message)'),
          left(p_stack, 8000), left(p_path, 500), left(p_digest, 100), p_editor)
  on conflict (fingerprint) do update
     set count = error_events.count + 1, last_seen = now(), resolved = false,
         stack = coalesce(excluded.stack, error_events.stack),
         path = coalesce(excluded.path, error_events.path),
         digest = coalesce(excluded.digest, error_events.digest),
         editor_id = coalesce(excluded.editor_id, error_events.editor_id)
  returning id into rid;
  return rid;
end $$;

revoke execute on function public.record_error_event(text, text, text, text, text, text, uuid) from public, anon, authenticated;
grant execute on function public.record_error_event(text, text, text, text, text, text, uuid) to service_role;
