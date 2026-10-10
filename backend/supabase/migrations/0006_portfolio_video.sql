-- =====================================================================
-- 0006_portfolio_video.sql: uploaded portfolio videos.
--
-- An editor can upload an MP4 for a portfolio project instead of pasting a
-- YouTube/Vimeo link. The original lands privately in masters/<editor>/
-- portfolio/; the worker converts it to a web copy (1080p H.264 + poster)
-- in public-assets/<editor>/work-video/<project>/ and points the project's
-- video_url at it. This table is the worker's queue and the dashboard's
-- status line. One row per project: a new upload replaces the old job.
--
-- Editors can read their own rows; only service_role functions write them.
-- =====================================================================

create table media_jobs (
  id uuid primary key default gen_random_uuid(),
  editor_id uuid not null references editors(id) on delete cascade,
  project_id uuid not null unique references portfolio_projects(id) on delete cascade,
  source_path text not null check (length(source_path) between 1 and 500),
  source_bytes bigint not null check (source_bytes > 0),
  source_name text check (source_name is null or length(source_name) <= 200),
  status processing_status not null default 'pending',
  attempts integer not null default 0,
  locked_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on media_jobs(status, created_at);
create index on media_jobs(editor_id);

alter table media_jobs enable row level security;
create policy media_jobs_owner_read on media_jobs for select to authenticated
  using (public.owns_editor(editor_id));
create policy admin_read on media_jobs for select to authenticated
  using (public.is_platform_admin());

revoke all on media_jobs from anon, authenticated;
grant select on media_jobs to authenticated;

-- Queue (or re-queue) the conversion of an uploaded original. The caller
-- (a server action) has already checked the editor owns the project and
-- that the path sits under that editor's portfolio folder; this re-checks
-- both so the function is safe on its own. Returns the path of the
-- original it replaced, if any, so the caller can delete it.
create or replace function queue_media_job(p_project uuid, p_path text, p_bytes bigint, p_name text)
returns text
language plpgsql security definer set search_path = public as $$
declare pr portfolio_projects; old_path text;
begin
  select * into pr from portfolio_projects where id = p_project;
  if not found then raise exception 'project not found' using errcode = 'P0002'; end if;
  if p_path is null or p_path not like pr.editor_id::text || '/portfolio/%' or p_path like '%..%' then
    raise exception 'upload path does not belong to this editor' using errcode = 'P0001';
  end if;
  select source_path into old_path from media_jobs where project_id = p_project for update;
  insert into media_jobs(editor_id, project_id, source_path, source_bytes, source_name)
  values (pr.editor_id, p_project, p_path, p_bytes, left(p_name, 200))
  on conflict (project_id) do update
     set source_path = excluded.source_path, source_bytes = excluded.source_bytes,
         source_name = excluded.source_name, status = 'pending', attempts = 0,
         locked_at = null, last_error = null, updated_at = now();
  return case when old_path is distinct from p_path then old_path end;
end $$;

create or replace function claim_media_job() returns media_jobs
language plpgsql security definer set search_path = public as $$
declare j media_jobs;
begin
  select * into j from media_jobs
   where status = 'pending'
      or (status = 'processing' and locked_at < now() - interval '60 minutes')
   order by created_at
   limit 1
   for update skip locked;
  if not found then return null; end if;
  update media_jobs set status = 'processing', locked_at = now(), attempts = attempts + 1, updated_at = now()
   where id = j.id returning * into j;
  return j;
end $$;

-- Points the project at its web copy. p_source must still be the job's
-- original: if the editor uploaded a different file (or removed the video)
-- while this one was converting, nothing changes and false comes back, so
-- the worker deletes what it made. The poster becomes the thumbnail only
-- when the editor hasn't chosen one.
create or replace function complete_media_job(p_job uuid, p_source text, p_video_url text, p_poster_url text)
returns boolean
language plpgsql security definer set search_path = public as $$
declare j media_jobs;
begin
  select * into j from media_jobs where id = p_job for update;
  if not found or j.source_path <> p_source then return false; end if;
  update media_jobs set status = 'ready', locked_at = null, last_error = null, updated_at = now() where id = j.id;
  update portfolio_projects
     set video_url = p_video_url,
         thumbnail_url = coalesce(thumbnail_url, p_poster_url)
   where id = j.project_id;
  return true;
end $$;

create or replace function fail_media_job(p_job uuid, p_source text, p_error text) returns void
language plpgsql security definer set search_path = public as $$
declare j media_jobs;
begin
  select * into j from media_jobs where id = p_job for update;
  if not found or j.source_path <> p_source then return; end if;
  update media_jobs
     set status = case when attempts >= 3 then 'failed'::processing_status else 'pending'::processing_status end,
         locked_at = null, last_error = left(p_error, 2000), updated_at = now()
   where id = j.id;
end $$;

-- The editor removed the uploaded video or pasted a link instead.
-- Returns the original's path so the caller can delete it.
create or replace function cancel_media_job(p_project uuid) returns text
language plpgsql security definer set search_path = public as $$
declare old_path text;
begin
  delete from media_jobs where project_id = p_project returning source_path into old_path;
  return old_path;
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'queue_media_job(uuid, text, bigint, text)', 'claim_media_job()',
    'complete_media_job(uuid, text, text, text)', 'fail_media_job(uuid, text, text)',
    'cancel_media_job(uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
