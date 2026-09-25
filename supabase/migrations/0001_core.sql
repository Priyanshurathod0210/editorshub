-- =====================================================================
-- 0001_core.sql — tenants, portfolio, clients, delivery, billing, shop,
-- platform plans. Row-level security is enabled on every table.
--
-- Money is stored as integer paise (INR * 100). Never floats.
--
-- Access model (see SECURITY.md):
--   * Editors (authenticated) read/write their own tenant rows through RLS.
--   * Clients never get a database session. They reach the app through a
--     hashed, expiring access token; the server verifies it and then acts
--     with the service role, scoped to that client's rows.
--   * State transitions that involve money (approve, invoice paid, unlock,
--     retainer cycles) are SECURITY DEFINER functions executable only by
--     service_role. Editors cannot set unlocked_at or mark invoices paid
--     by writing columns directly.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------
create type billing_type as enum ('one_time', 'retainer', 'open_tab');
create type engagement_status as enum ('active', 'paused', 'cancelled', 'completed');
create type deliverable_status as enum ('draft', 'in_review', 'changes_requested', 'approved');
create type processing_status as enum ('pending', 'processing', 'ready', 'failed');
create type invoice_kind as enum ('one_time', 'batch', 'retainer_cycle', 'overage', 'manual');
create type invoice_status as enum ('draft', 'issued', 'paid', 'void');
create type cycle_status as enum ('pending_payment', 'paid', 'failed', 'cancelled', 'closed');
create type overage_policy as enum ('topup_invoice', 'hard_cap');
create type rollover_policy as enum ('expire', 'rollover', 'unlimited');
create type cancel_policy as enum ('finish_cycle', 'lock_immediately');
create type unlock_reason as enum ('invoice_paid', 'retainer', 'free');
create type order_status as enum ('created', 'paid', 'failed', 'refunded');
create type sub_status as enum ('trialing', 'active', 'past_due', 'cancelled', 'expired');

-- ---------------------------------------------------------------------
-- Profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  is_platform_admin boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Editors (the tenant)
-- ---------------------------------------------------------------------
create table editors (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  slug text not null unique
    check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$'),
  custom_domain text unique,
  display_name text not null,
  headline text,
  bio text,
  location text,
  contact_email text,
  avatar_url text,
  -- 'upload' uses avatar_url; anything else is a built-in character key.
  character_key text not null default 'clapper',
  template_key text not null default 'timecode',
  -- Curated per-template choices: { palette: 'ember', display_font: 'serif' }
  theme jsonb not null default '{}'::jsonb,
  -- Free-form sections the templates render: services, process, stats, socials.
  content jsonb not null default '{}'::jsonb,
  published boolean not null default false,
  shop_enabled boolean not null default false,
  suspended boolean not null default false,
  -- Retainer policy defaults (overridable per engagement). See DECISIONS.md.
  default_overage_policy overage_policy not null default 'topup_invoice',
  default_rollover_policy rollover_policy not null default 'expire',
  default_cancel_policy cancel_policy not null default 'finish_cycle',
  invoice_prefix text not null default 'INV',
  next_invoice_seq integer not null default 1,
  gstin text,
  business_address text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Reserved subdomains that can never be an editor slug.
create table reserved_slugs (slug text primary key);
insert into reserved_slugs(slug) values
  ('www'),('app'),('api'),('admin'),('dashboard'),('mail'),('static'),
  ('assets'),('cdn'),('help'),('support'),('status'),('blog'),('docs'),
  ('billing'),('login'),('signup'),('auth'),('portal'),('shop'),('pay');

create or replace function check_slug_not_reserved() returns trigger
language plpgsql as $$
begin
  if exists (select 1 from reserved_slugs r where r.slug = new.slug) then
    raise exception 'slug "%" is reserved', new.slug using errcode = '23514';
  end if;
  return new;
end $$;
create trigger editors_slug_reserved before insert or update of slug on editors
  for each row execute function check_slug_not_reserved();

-- Editors' own Razorpay credentials (client money goes straight to the
-- editor). Secrets are AES-GCM encrypted by the app before insert. No
-- RLS policy grants SELECT on this table: only service_role can read it.
create table editor_payment_accounts (
  editor_id uuid primary key references editors(id) on delete cascade,
  razorpay_key_id text not null,
  razorpay_key_secret_enc text not null,
  razorpay_webhook_secret_enc text,
  mode text not null default 'test' check (mode in ('test','live')),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Portfolio
-- ---------------------------------------------------------------------
create table portfolio_projects (
  id uuid primary key default gen_random_uuid(),
  editor_id uuid not null references editors(id) on delete cascade,
  title text not null,
  client_name text,
  category text,
  year integer,
  role text,
  description text,
  -- YouTube / Vimeo / direct mp4 URL
  video_url text,
  thumbnail_url text,
  aspect text not null default '16:9' check (aspect in ('16:9','9:16','1:1','4:5','2.39:1')),
  featured boolean not null default false,
  published boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index on portfolio_projects(editor_id, sort_order);

create table testimonials (
  id uuid primary key default gen_random_uuid(),
  editor_id uuid not null references editors(id) on delete cascade,
  quote text not null,
  author text not null,
  role text,
  published boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table contact_messages (
  id uuid primary key default gen_random_uuid(),
  editor_id uuid not null references editors(id) on delete cascade,
  name text not null,
  email text not null,
  budget text,
  message text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Clients & engagements
-- ---------------------------------------------------------------------
create table clients (
  id uuid primary key default gen_random_uuid(),
  editor_id uuid not null references editors(id) on delete cascade,
  name text not null,
  email text,
  company text,
  phone text,
  notes text,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index on clients(editor_id);

-- One unguessable link per client = the client's portal (one dashboard
-- per client-editor relationship, across all billing types). Only the
-- SHA-256 hash of the token is stored.
create table client_access_links (
  id uuid primary key default gen_random_uuid(),
  editor_id uuid not null references editors(id) on delete cascade,
  client_id uuid not null references clients(id) on delete cascade,
  token_hash text not null unique,
  -- AES-GCM (app key) copy so the editor can re-copy the link and emails can
  -- include it. A database leak alone still yields no working links.
  token_enc text,
  expires_at timestamptz,
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);

create table engagements (
  id uuid primary key default gen_random_uuid(),
  editor_id uuid not null references editors(id) on delete cascade,
  client_id uuid not null references clients(id) on delete cascade,
  title text not null,
  billing_type billing_type not null,
  status engagement_status not null default 'active',
  -- open_tab: the client's acceptance of the platform liability waiver.
  consent_accepted_at timestamptz,
  consent_version text,
  -- retainer terms
  retainer_amount_paise integer check (retainer_amount_paise is null or retainer_amount_paise >= 0),
  slots_per_cycle integer check (slots_per_cycle is null or slots_per_cycle > 0),
  overage_price_paise integer check (overage_price_paise is null or overage_price_paise >= 0),
  overage_policy overage_policy,
  rollover_policy rollover_policy,
  cancel_policy cancel_policy,
  razorpay_plan_id text,
  razorpay_subscription_id text unique,
  subscription_status text,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  check (billing_type <> 'retainer' or retainer_amount_paise is not null)
);
create index on engagements(editor_id);
create index on engagements(client_id);

create table retainer_cycles (
  id uuid primary key default gen_random_uuid(),
  editor_id uuid not null references editors(id) on delete cascade,
  engagement_id uuid not null references engagements(id) on delete cascade,
  period_start timestamptz not null,
  period_end timestamptz not null,
  -- null = unlimited within the cycle
  slots_allowed integer,
  slots_used integer not null default 0,
  carried_over integer not null default 0,
  status cycle_status not null default 'pending_payment',
  razorpay_payment_id text unique,
  invoice_id uuid,
  created_at timestamptz not null default now(),
  check (period_end > period_start)
);
create index on retainer_cycles(engagement_id, period_start);

-- ---------------------------------------------------------------------
-- Deliverables & versions & comments
-- ---------------------------------------------------------------------
create table deliverables (
  id uuid primary key default gen_random_uuid(),
  editor_id uuid not null references editors(id) on delete cascade,
  engagement_id uuid not null references engagements(id) on delete cascade,
  client_id uuid not null references clients(id) on delete cascade,
  title text not null,
  description text,
  -- Shown to the client from the moment it's uploaded (pricing transparency).
  price_paise integer not null default 0 check (price_paise >= 0),
  status deliverable_status not null default 'draft',
  current_version_id uuid,
  approved_version_id uuid,
  approved_at timestamptz,
  -- Retainer: the cycle this approval counted against.
  retainer_cycle_id uuid references retainer_cycles(id) on delete set null,
  -- Approved under a retainer but waiting (hard cap / unpaid cycle).
  awaiting_cycle boolean not null default false,
  unlocked_at timestamptz,
  unlock_reason unlock_reason,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on deliverables(editor_id);
create index on deliverables(engagement_id);

create table deliverable_versions (
  id uuid primary key default gen_random_uuid(),
  editor_id uuid not null references editors(id) on delete cascade,
  deliverable_id uuid not null references deliverables(id) on delete cascade,
  version_number integer not null,
  master_path text not null,          -- bucket: masters (private)
  master_bytes bigint,
  preview_path text,                   -- bucket: previews (private)
  poster_path text,                    -- bucket: previews (private)
  processing processing_status not null default 'pending',
  processing_error text,
  duration_seconds numeric,
  notes text,
  created_at timestamptz not null default now(),
  unique (deliverable_id, version_number)
);

alter table deliverables
  add constraint deliverables_current_version_fk foreign key (current_version_id)
    references deliverable_versions(id) on delete set null,
  add constraint deliverables_approved_version_fk foreign key (approved_version_id)
    references deliverable_versions(id) on delete set null;

create table comments (
  id uuid primary key default gen_random_uuid(),
  editor_id uuid not null references editors(id) on delete cascade,
  deliverable_id uuid not null references deliverables(id) on delete cascade,
  version_id uuid references deliverable_versions(id) on delete cascade,
  parent_id uuid references comments(id) on delete cascade,
  author_type text not null check (author_type in ('client','editor')),
  author_name text not null,
  timestamp_seconds numeric check (timestamp_seconds is null or timestamp_seconds >= 0),
  body text not null check (length(body) between 1 and 4000),
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);
create index on comments(deliverable_id, created_at);

-- Worker queue for ffmpeg watermarking.
create table processing_jobs (
  id uuid primary key default gen_random_uuid(),
  editor_id uuid not null references editors(id) on delete cascade,
  version_id uuid not null unique references deliverable_versions(id) on delete cascade,
  status processing_status not null default 'pending',
  attempts integer not null default 0,
  locked_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Invoices & payments
-- ---------------------------------------------------------------------
create table invoices (
  id uuid primary key default gen_random_uuid(),
  editor_id uuid not null references editors(id) on delete cascade,
  client_id uuid not null references clients(id) on delete cascade,
  engagement_id uuid references engagements(id) on delete set null,
  number text not null,
  kind invoice_kind not null,
  status invoice_status not null default 'draft',
  currency text not null default 'INR',
  subtotal_paise integer not null default 0 check (subtotal_paise >= 0),
  tax_paise integer not null default 0 check (tax_paise >= 0),
  total_paise integer not null default 0 check (total_paise >= 0),
  notes text,
  due_at timestamptz,
  issued_at timestamptz,
  paid_at timestamptz,
  paid_via text,                       -- 'razorpay' | 'offline' | 'retainer' | 'free'
  razorpay_order_id text unique,
  razorpay_payment_id text unique,
  created_at timestamptz not null default now(),
  unique (editor_id, number)
);
create index on invoices(editor_id, status);

alter table retainer_cycles add constraint retainer_cycles_invoice_fk
  foreign key (invoice_id) references invoices(id) on delete set null;

create table invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references invoices(id) on delete cascade,
  editor_id uuid not null references editors(id) on delete cascade,
  deliverable_id uuid references deliverables(id) on delete set null,
  description text not null,
  amount_paise integer not null check (amount_paise >= 0),
  created_at timestamptz not null default now()
);
create index on invoice_items(deliverable_id);

-- Raw record of every verified payment / webhook, for audit.
create table payment_events (
  id uuid primary key default gen_random_uuid(),
  editor_id uuid references editors(id) on delete set null,
  source text not null,                -- 'checkout' | 'webhook' | 'simulator' | 'offline'
  event_type text not null,
  external_id text,                    -- razorpay event id / payment id
  invoice_id uuid references invoices(id) on delete set null,
  amount_paise integer,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
-- Webhook idempotency: one row per (source, external_id).
create unique index payment_events_dedupe on payment_events(source, external_id)
  where external_id is not null;

create table download_events (
  id uuid primary key default gen_random_uuid(),
  editor_id uuid not null references editors(id) on delete cascade,
  deliverable_id uuid references deliverables(id) on delete cascade,
  order_id uuid,
  ip text,
  user_agent text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Shop
-- ---------------------------------------------------------------------
create table products (
  id uuid primary key default gen_random_uuid(),
  editor_id uuid not null references editors(id) on delete cascade,
  title text not null,
  description text,
  kind text not null default 'digital' check (kind in ('digital')),
  price_paise integer not null check (price_paise >= 100),
  cover_url text,
  file_path text,                      -- bucket: shop-files (private)
  published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  editor_id uuid not null references editors(id) on delete cascade,
  product_id uuid not null references products(id) on delete restrict,
  buyer_name text,
  buyer_email text not null,
  amount_paise integer not null,
  status order_status not null default 'created',
  razorpay_order_id text unique,
  razorpay_payment_id text unique,
  download_token_hash text unique,
  download_expires_at timestamptz,
  download_count integer not null default 0,
  max_downloads integer not null default 5,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Platform plans (the editor's subscription to the platform). Kept
-- entirely separate from the editor's own client/shop payments.
-- ---------------------------------------------------------------------
create table plans (
  key text primary key,
  name text not null,
  price_paise integer not null,
  interval text not null check (interval in ('monthly','yearly')),
  storage_gb integer not null,
  features jsonb not null,
  razorpay_plan_id text,
  active boolean not null default true,
  sort_order integer not null default 0
);

insert into plans(key, name, price_paise, interval, storage_gb, features, sort_order) values
  ('portfolio', 'Portfolio', 14900, 'monthly', 5,
     '{"portfolio":true,"custom_domain":false,"shop":false,"client_delivery":false}', 1),
  ('studio', 'Studio', 29900, 'monthly', 25,
     '{"portfolio":true,"custom_domain":true,"shop":true,"client_delivery":false}', 2),
  ('pro', 'Pro', 119900, 'monthly', 250,
     '{"portfolio":true,"custom_domain":true,"shop":true,"client_delivery":true}', 3);

create table editor_subscriptions (
  editor_id uuid primary key references editors(id) on delete cascade,
  plan_key text not null references plans(key),
  status sub_status not null default 'trialing',
  trial_ends_at timestamptz,
  current_period_end timestamptz,
  razorpay_subscription_id text unique,
  cancel_at_period_end boolean not null default false,
  updated_at timestamptz not null default now()
);

create table audit_log (
  id bigint generated always as identity primary key,
  editor_id uuid references editors(id) on delete set null,
  actor text not null,                 -- 'editor:<uid>' | 'client:<id>' | 'system' | 'admin:<uid>'
  action text not null,
  target text,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index on audit_log(editor_id, created_at desc);
