-- =====================================================================
-- 0002_rls.sql — row-level security, helper predicates, column grants.
-- Tenant isolation rule: a row is visible to an authenticated user only
-- when its editor_id belongs to an editor that user owns (or the user is
-- a platform admin, read-only).
-- =====================================================================

create or replace function public.owns_editor(eid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from editors e where e.id = eid and e.owner_id = auth.uid());
$$;

create or replace function public.is_platform_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false);
$$;

create or replace function public.editor_is_public(eid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from editors e where e.id = eid and e.published and not e.suspended);
$$;

-- Create a profile row for every new auth user.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Every new editor starts a 14-day Pro trial (see DECISIONS.md D-07).
create or replace function public.handle_new_editor() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into editor_subscriptions(editor_id, plan_key, status, trial_ends_at)
  values (new.id, 'pro', 'trialing', now() + interval '14 days')
  on conflict (editor_id) do nothing;
  return new;
end $$;
create trigger on_editor_created after insert on editors
  for each row execute function public.handle_new_editor();

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
create trigger editors_touch before update on editors for each row execute function touch_updated_at();
create trigger deliverables_touch before update on deliverables for each row execute function touch_updated_at();

-- ---------------------------------------------------------------------
-- Enable RLS everywhere. (Not FORCE: the only role that owns these tables is
-- the migration role, and SECURITY DEFINER functions owned by it must be able
-- to write rows no end-user policy allows, e.g. the trial subscription.)
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','editors','reserved_slugs','editor_payment_accounts','portfolio_projects',
    'testimonials','contact_messages','clients','client_access_links','engagements',
    'retainer_cycles','deliverables','deliverable_versions','comments','processing_jobs',
    'invoices','invoice_items','payment_events','download_events','products','orders',
    'plans','editor_subscriptions','audit_log'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Platform admins can read everything (never write through RLS; admin
-- actions go through audited server routes).
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','editors','portfolio_projects','testimonials','contact_messages','clients',
    'engagements','retainer_cycles','deliverables','deliverable_versions','comments',
    'processing_jobs','invoices','invoice_items','payment_events','download_events',
    'products','orders','editor_subscriptions','audit_log'
  ] loop
    execute format('create policy admin_read on public.%I for select to authenticated using (public.is_platform_admin())', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Column-level write restrictions. Default Supabase grants give
-- anon/authenticated full table privileges; we narrow UPDATE/INSERT so
-- money- and status-bearing columns can only change via the service-role
-- functions in 0003.
-- ---------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke insert, update, delete on all tables in schema public from authenticated;
grant select on all tables in schema public to anon, authenticated;

grant update (full_name) on profiles to authenticated;

grant insert (owner_id, slug, display_name, headline, bio, location, contact_email,
              avatar_url, character_key, template_key, theme, content)
  on editors to authenticated;
grant update (slug, custom_domain, display_name, headline, bio, location, contact_email,
              avatar_url, character_key, template_key, theme, content, published,
              shop_enabled, default_overage_policy, default_rollover_policy,
              default_cancel_policy, invoice_prefix, gstin, business_address)
  on editors to authenticated;

grant insert, update, delete on portfolio_projects, testimonials to authenticated;
grant update (read_at), delete on contact_messages to authenticated;
grant insert, update, delete on clients to authenticated;
grant update (revoked_at), delete on client_access_links to authenticated;

grant insert (editor_id, client_id, title, billing_type, retainer_amount_paise, slots_per_cycle,
              overage_price_paise, overage_policy, rollover_policy, cancel_policy)
  on engagements to authenticated;
grant update (title, status, slots_per_cycle, overage_price_paise, overage_policy,
              rollover_policy, cancel_policy)
  on engagements to authenticated;

grant insert (editor_id, engagement_id, client_id, title, description, price_paise)
  on deliverables to authenticated;
grant update (title, description, price_paise) on deliverables to authenticated;
grant delete on deliverables to authenticated;

grant insert (editor_id, author_type, author_name, deliverable_id, version_id, parent_id,
              timestamp_seconds, body)
  on comments to authenticated;
grant update (resolved) on comments to authenticated;

grant insert, update, delete on products to authenticated;

-- Secrets table: nobody but service_role, not even SELECT.
revoke all on editor_payment_accounts from anon, authenticated;

-- ---------------------------------------------------------------------
-- Policies
-- ---------------------------------------------------------------------
create policy own_profile_read on profiles for select to authenticated using (id = auth.uid());
create policy own_profile_update on profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy reserved_read on reserved_slugs for select using (true);
create policy plans_read on plans for select using (active);

-- editors
create policy editors_public_read on editors for select
  using (published and not suspended);
create policy editors_owner_read on editors for select to authenticated
  using (owner_id = auth.uid());
create policy editors_owner_insert on editors for insert to authenticated
  with check (owner_id = auth.uid());
create policy editors_owner_update on editors for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- portfolio + testimonials: public when the site is public
create policy projects_public_read on portfolio_projects for select
  using (published and public.editor_is_public(editor_id));
create policy projects_owner_all on portfolio_projects for all to authenticated
  using (public.owns_editor(editor_id)) with check (public.owns_editor(editor_id));

create policy testimonials_public_read on testimonials for select
  using (published and public.editor_is_public(editor_id));
create policy testimonials_owner_all on testimonials for all to authenticated
  using (public.owns_editor(editor_id)) with check (public.owns_editor(editor_id));

create policy contact_owner on contact_messages for all to authenticated
  using (public.owns_editor(editor_id)) with check (public.owns_editor(editor_id));

-- tenant-private tables: owner only
create policy clients_owner on clients for all to authenticated
  using (public.owns_editor(editor_id)) with check (public.owns_editor(editor_id));
create policy links_owner on client_access_links for all to authenticated
  using (public.owns_editor(editor_id)) with check (public.owns_editor(editor_id));

create policy engagements_owner on engagements for all to authenticated
  using (public.owns_editor(editor_id))
  with check (
    public.owns_editor(editor_id)
    and exists (select 1 from clients c where c.id = client_id and c.editor_id = engagements.editor_id)
  );

create policy cycles_owner_read on retainer_cycles for select to authenticated
  using (public.owns_editor(editor_id));

create policy deliverables_owner_read on deliverables for select to authenticated
  using (public.owns_editor(editor_id));
create policy deliverables_owner_insert on deliverables for insert to authenticated
  with check (
    public.owns_editor(editor_id)
    and exists (select 1 from engagements g
                where g.id = engagement_id and g.editor_id = deliverables.editor_id
                  and g.client_id = deliverables.client_id)
  );
-- Price/title edits only while nothing is paid or invoiced (see trigger in 0003).
create policy deliverables_owner_update on deliverables for update to authenticated
  using (public.owns_editor(editor_id) and unlocked_at is null)
  with check (public.owns_editor(editor_id));
create policy deliverables_owner_delete on deliverables for delete to authenticated
  using (public.owns_editor(editor_id) and unlocked_at is null
         and not exists (select 1 from invoice_items ii join invoices i on i.id = ii.invoice_id
                         where ii.deliverable_id = deliverables.id and i.status in ('issued','paid')));

create policy versions_owner_read on deliverable_versions for select to authenticated
  using (public.owns_editor(editor_id));

create policy comments_owner_read on comments for select to authenticated
  using (public.owns_editor(editor_id));
create policy comments_owner_insert on comments for insert to authenticated
  with check (public.owns_editor(editor_id) and author_type = 'editor'
              and exists (select 1 from deliverables d where d.id = deliverable_id and d.editor_id = comments.editor_id));
create policy comments_owner_update on comments for update to authenticated
  using (public.owns_editor(editor_id)) with check (public.owns_editor(editor_id));

create policy jobs_owner_read on processing_jobs for select to authenticated
  using (public.owns_editor(editor_id));
create policy invoices_owner_read on invoices for select to authenticated
  using (public.owns_editor(editor_id));
create policy invoice_items_owner_read on invoice_items for select to authenticated
  using (public.owns_editor(editor_id));
create policy payment_events_owner_read on payment_events for select to authenticated
  using (public.owns_editor(editor_id));
create policy downloads_owner_read on download_events for select to authenticated
  using (public.owns_editor(editor_id));

create policy products_public_read on products for select
  using (published and exists (select 1 from editors e where e.id = editor_id
                               and e.published and not e.suspended and e.shop_enabled));
create policy products_owner_all on products for all to authenticated
  using (public.owns_editor(editor_id)) with check (public.owns_editor(editor_id));

create policy orders_owner_read on orders for select to authenticated
  using (public.owns_editor(editor_id));
create policy subs_owner_read on editor_subscriptions for select to authenticated
  using (public.owns_editor(editor_id));
create policy audit_owner_read on audit_log for select to authenticated
  using (public.owns_editor(editor_id));
