-- =====================================================================
-- 0007_payout_details.sql: editors get paid directly (beta, no Razorpay).
--
-- An editor saves their UPI ID (and optionally a QR image of their own) and
-- their bank account. The client portal shows these on an open invoice; the
-- client pays the editor outside the platform and the editor clicks "Mark as
-- paid", which runs mark_invoice_paid as before. Nothing here changes an
-- invoice's status or unlocks anything.
--
-- The QR image lives privately at masters/<editor>/payout/<file>; the portal
-- signs a short link to it only after resolving the client's token. The
-- check below keeps an editor from pointing it at any other file.
--
-- A client can also say "I've paid" with a UPI reference. That is only a
-- note on the invoice for the editor (written by the portal with the
-- service role), not a status change.
-- =====================================================================

create table editor_payout_details (
  editor_id uuid primary key references editors(id) on delete cascade,
  upi_id text check (upi_id is null or upi_id ~ '^[a-z0-9][a-z0-9._-]{0,63}@[a-z][a-z0-9]{1,31}$'),
  upi_payee_name text check (upi_payee_name is null or length(upi_payee_name) between 1 and 60),
  upi_qr_path text check (
    upi_qr_path is null
    or (upi_qr_path like editor_id::text || '/payout/%'
        and upi_qr_path !~ '\.\.'
        and upi_qr_path ~ '\.(png|jpe?g|webp)$'
        and length(upi_qr_path) <= 200)
  ),
  bank_account_name text check (bank_account_name is null or length(bank_account_name) between 1 and 60),
  bank_account_number text check (bank_account_number is null or bank_account_number ~ '^[0-9]{9,18}$'),
  bank_ifsc text check (bank_ifsc is null or bank_ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  bank_name text check (bank_name is null or length(bank_name) <= 60),
  updated_at timestamptz not null default now(),
  -- A UPI ID always travels with the name it's registered to.
  check ((upi_id is null) = (upi_payee_name is null)),
  -- Bank details are all there or not at all (the bank's name is optional).
  check ((bank_account_name is null) = (bank_account_number is null)
     and (bank_account_number is null) = (bank_ifsc is null)),
  check (bank_name is null or bank_account_number is not null)
);

create trigger editor_payout_details_touch before update on editor_payout_details
  for each row execute function touch_updated_at();

alter table editor_payout_details enable row level security;
create policy payout_owner_all on editor_payout_details for all to authenticated
  using (public.owns_editor(editor_id)) with check (public.owns_editor(editor_id));
create policy admin_read on editor_payout_details for select to authenticated
  using (public.is_platform_admin());

revoke all on editor_payout_details from anon, authenticated;
grant select, delete on editor_payout_details to authenticated;
grant insert (editor_id, upi_id, upi_payee_name, upi_qr_path, bank_account_name,
              bank_account_number, bank_ifsc, bank_name)
  on editor_payout_details to authenticated;
grant update (upi_id, upi_payee_name, upi_qr_path, bank_account_name,
              bank_account_number, bank_ifsc, bank_name)
  on editor_payout_details to authenticated;

-- The client's "I've paid" note. Editors can read it (table-level select from
-- 0002) but not write it: authenticated has no update grant on invoices.
alter table invoices
  add column client_reported_paid_at timestamptz,
  add column client_payment_ref text check (client_payment_ref is null or length(client_payment_ref) <= 100);
