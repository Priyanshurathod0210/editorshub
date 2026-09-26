-- =====================================================================
-- 0003_delivery_billing_logic.sql â€” the one unlock rule, as code.
--
--   A deliverable unlocks when its linked invoice is paid, OR immediately
--   on approval if it falls under an active, already-paid retainer cycle.
--
-- The three billing types are usage patterns of that rule:
--   one_time  approval auto-issues a 1-item invoice; paid => unlock.
--   retainer  approval consumes a slot in the active paid cycle => unlock.
--             No slot / no paid cycle => overage invoice or wait (policy).
--   open_tab  approval does nothing to money; the editor bundles 1..N
--             deliverables into a batch invoice; paid => all unlock.
--
-- Every function here is SECURITY DEFINER and executable only by
-- service_role. The app calls them after verifying who the caller is.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Guards
-- ---------------------------------------------------------------------

-- Price is frozen once the deliverable sits on an issued or paid invoice.
create or replace function guard_deliverable_price() returns trigger
language plpgsql as $$
begin
  if new.price_paise is distinct from old.price_paise and exists (
      select 1 from invoice_items ii join invoices i on i.id = ii.invoice_id
      where ii.deliverable_id = new.id and i.status in ('issued','paid')) then
    raise exception 'price is locked: deliverable is on an issued invoice' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger deliverables_price_guard before update of price_paise on deliverables
  for each row execute function guard_deliverable_price();

-- Invoices: paid/void are terminal; totals can't change after issue.
create or replace function guard_invoice_transition() returns trigger
language plpgsql as $$
begin
  if old.status = 'paid' and new.status <> 'paid' then
    raise exception 'paid invoices are final' using errcode = 'P0001';
  end if;
  if old.status = 'void' and new.status <> 'void' then
    raise exception 'void invoices are final' using errcode = 'P0001';
  end if;
  if old.status in ('issued','paid') and new.total_paise <> old.total_paise then
    raise exception 'invoice total is locked after issue' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger invoices_transition_guard before update on invoices
  for each row execute function guard_invoice_transition();

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------
create or replace function next_invoice_number(p_editor uuid) returns text
language plpgsql security definer set search_path = public as $$
declare v_prefix text; v_seq int;
begin
  update editors set next_invoice_seq = next_invoice_seq + 1
   where id = p_editor
   returning invoice_prefix, next_invoice_seq - 1 into v_prefix, v_seq;
  if v_seq is null then raise exception 'editor not found'; end if;
  return v_prefix || '-' || lpad(v_seq::text, 4, '0');
end $$;

create or replace function log_audit(p_editor uuid, p_actor text, p_action text, p_target text, p_meta jsonb default '{}')
returns void language sql security definer set search_path = public as $$
  insert into audit_log(editor_id, actor, action, target, meta)
  values (p_editor, coalesce(p_actor, 'system'), p_action, p_target, coalesce(p_meta, '{}'::jsonb));
$$;

-- The engagement's effective policy (engagement override, else editor default).
create or replace function effective_policies(p_engagement uuid,
  out overage overage_policy, out rollover rollover_policy, out cancel cancel_policy)
language sql stable security definer set search_path = public as $$
  select coalesce(g.overage_policy, e.default_overage_policy),
         coalesce(g.rollover_policy, e.default_rollover_policy),
         coalesce(g.cancel_policy, e.default_cancel_policy)
    from engagements g join editors e on e.id = g.editor_id
   where g.id = p_engagement;
$$;

-- The paid cycle covering "now" (or p_at), if any.
create or replace function active_cycle(p_engagement uuid, p_at timestamptz default now())
returns retainer_cycles
language sql stable security definer set search_path = public as $$
  select c.* from retainer_cycles c
   where c.engagement_id = p_engagement
     and c.status = 'paid'
     and p_at >= c.period_start and p_at < c.period_end
   order by c.period_start desc
   limit 1;
$$;

-- Internal: unlock one deliverable (idempotent).
create or replace function _unlock(p_deliverable uuid, p_reason unlock_reason) returns boolean
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update deliverables
     set unlocked_at = now(), unlock_reason = p_reason, awaiting_cycle = false
   where id = p_deliverable and unlocked_at is null;
  get diagnostics n = row_count;
  return n > 0;
end $$;

-- ---------------------------------------------------------------------
-- Invoices
-- ---------------------------------------------------------------------

-- p_items: [{ "deliverable_id": uuid|null, "description": text, "amount_paise": int }]
create or replace function create_invoice(
  p_editor uuid, p_client uuid, p_engagement uuid, p_kind invoice_kind,
  p_items jsonb, p_notes text default null, p_due_days int default 7,
  p_tax_paise int default 0
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_invoice uuid; v_item jsonb; v_total int := 0; v_d deliverables;
  v_amount int; v_number text;
begin
  if not exists (select 1 from clients where id = p_client and editor_id = p_editor) then
    raise exception 'client does not belong to editor' using errcode = 'P0001';
  end if;
  if p_engagement is not null and not exists (
      select 1 from engagements where id = p_engagement and editor_id = p_editor and client_id = p_client) then
    raise exception 'engagement does not belong to editor/client' using errcode = 'P0001';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'invoice needs at least one item' using errcode = 'P0001';
  end if;

  v_number := next_invoice_number(p_editor);
  insert into invoices(editor_id, client_id, engagement_id, number, kind, status, notes, due_at, tax_paise)
  values (p_editor, p_client, p_engagement, v_number, p_kind, 'draft', p_notes,
          now() + make_interval(days => greatest(coalesce(p_due_days, 7), 0)), greatest(coalesce(p_tax_paise,0),0))
  returning id into v_invoice;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_amount := (v_item->>'amount_paise')::int;
    if v_amount is null or v_amount < 0 then
      raise exception 'invalid item amount' using errcode = 'P0001';
    end if;
    if v_item ? 'deliverable_id' and nullif(v_item->>'deliverable_id','') is not null then
      select * into v_d from deliverables where id = (v_item->>'deliverable_id')::uuid for update;
      if not found or v_d.editor_id <> p_editor or v_d.client_id <> p_client then
        raise exception 'deliverable does not belong to this client' using errcode = 'P0001';
      end if;
      if v_d.unlocked_at is not null then
        raise exception 'deliverable "%" is already unlocked', v_d.title using errcode = 'P0001';
      end if;
      if exists (select 1 from invoice_items ii join invoices i on i.id = ii.invoice_id
                  where ii.deliverable_id = v_d.id and i.status = 'issued' and i.id <> v_invoice) then
        raise exception 'deliverable "%" is already on an open invoice', v_d.title using errcode = 'P0001';
      end if;
      insert into invoice_items(invoice_id, editor_id, deliverable_id, description, amount_paise)
      values (v_invoice, p_editor, v_d.id, coalesce(nullif(v_item->>'description',''), v_d.title), v_amount);
    else
      insert into invoice_items(invoice_id, editor_id, description, amount_paise)
      values (v_invoice, p_editor, coalesce(nullif(v_item->>'description',''), 'Item'), v_amount);
    end if;
    v_total := v_total + v_amount;
  end loop;

  update invoices
     set subtotal_paise = v_total,
         total_paise = v_total + tax_paise,
         status = 'issued',
         issued_at = now()
   where id = v_invoice;

  perform log_audit(p_editor, 'system', 'invoice.issued', v_invoice::text,
                    jsonb_build_object('number', v_number, 'kind', p_kind, 'total', v_total));

  -- A zero-total invoice is settled immediately.
  if v_total + greatest(coalesce(p_tax_paise,0),0) = 0 then
    perform mark_invoice_paid(v_invoice, 'free', null, 0);
  end if;
  return v_invoice;
end $$;

-- Idempotent. p_amount_paise (when given) must equal the invoice total â€”
-- we never trust a client-reported amount; callers pass the amount that
-- Razorpay reports for the verified payment.
create or replace function mark_invoice_paid(
  p_invoice uuid, p_via text, p_payment_id text default null, p_amount_paise int default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_inv invoices; v_unlocked int := 0; r record; v_cycle uuid; v_last_end timestamptz;
begin
  select * into v_inv from invoices where id = p_invoice for update;
  if not found then raise exception 'invoice not found' using errcode = 'P0002'; end if;
  if v_inv.status = 'paid' then
    return jsonb_build_object('already_paid', true, 'invoice_id', v_inv.id);
  end if;
  if v_inv.status <> 'issued' then
    raise exception 'invoice % is %, cannot be paid', v_inv.number, v_inv.status using errcode = 'P0001';
  end if;
  if p_amount_paise is not null and p_amount_paise <> v_inv.total_paise then
    raise exception 'amount mismatch: paid % expected %', p_amount_paise, v_inv.total_paise using errcode = 'P0001';
  end if;

  update invoices set status = 'paid', paid_at = now(), paid_via = p_via,
         razorpay_payment_id = coalesce(p_payment_id, razorpay_payment_id)
   where id = p_invoice;

  for r in select deliverable_id from invoice_items
            where invoice_id = p_invoice and deliverable_id is not null loop
    if _unlock(r.deliverable_id, case when v_inv.total_paise = 0 then 'free'::unlock_reason
                                      else 'invoice_paid'::unlock_reason end) then
      v_unlocked := v_unlocked + 1;
    end if;
  end loop;

  -- A paid retainer invoice funds a cycle (prepaid manual retainer).
  if v_inv.kind = 'retainer_cycle' and v_inv.engagement_id is not null then
    select max(period_end) into v_last_end from retainer_cycles
     where engagement_id = v_inv.engagement_id and status in ('paid','closed');
    v_cycle := open_retainer_cycle(v_inv.engagement_id,
                 greatest(now(), coalesce(v_last_end, now())), null,
                 coalesce(p_payment_id, 'invoice:' || v_inv.id::text), v_inv.total_paise, v_inv.id);
  end if;

  perform log_audit(v_inv.editor_id, 'system', 'invoice.paid', v_inv.id::text,
    jsonb_build_object('via', p_via, 'payment_id', p_payment_id, 'unlocked', v_unlocked));
  return jsonb_build_object('already_paid', false, 'invoice_id', v_inv.id,
                            'unlocked', v_unlocked, 'cycle_id', v_cycle);
end $$;

create or replace function void_invoice(p_invoice uuid, p_actor text default 'system') returns void
language plpgsql security definer set search_path = public as $$
declare v_inv invoices;
begin
  select * into v_inv from invoices where id = p_invoice for update;
  if not found then raise exception 'invoice not found' using errcode = 'P0002'; end if;
  if v_inv.status = 'paid' then raise exception 'paid invoices cannot be voided' using errcode = 'P0001'; end if;
  update invoices set status = 'void' where id = p_invoice;
  perform log_audit(v_inv.editor_id, p_actor, 'invoice.void', p_invoice::text, '{}');
end $$;

-- ---------------------------------------------------------------------
-- Retainer cycles
-- ---------------------------------------------------------------------

-- Assign approved-but-waiting deliverables to the paid cycle covering now,
-- FIFO by approval time, while slots remain. Safe to call any time.
create or replace function drain_retainer_queue(p_engagement uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare c retainer_cycles; d record; n int := 0;
begin
  c := active_cycle(p_engagement);
  if c.id is null then return 0; end if;
  for d in select id from deliverables
            where engagement_id = p_engagement and awaiting_cycle and unlocked_at is null
              and status = 'approved'
            order by approved_at asc
            for update loop
    select * into c from retainer_cycles where id = c.id for update;
    exit when c.slots_allowed is not null and c.slots_used >= c.slots_allowed;
    update retainer_cycles set slots_used = slots_used + 1 where id = c.id;
    update deliverables set retainer_cycle_id = c.id where id = d.id;
    if _unlock(d.id, 'retainer') then n := n + 1; end if;
  end loop;
  return n;
end $$;

create or replace function drain_all_retainer_queues() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select distinct engagement_id from deliverables
            where awaiting_cycle and unlocked_at is null loop
    n := n + drain_retainer_queue(r.engagement_id);
  end loop;
  return n;
end $$;

-- Opens (or returns, idempotently by p_payment_ref) a paid cycle, closes
-- earlier cycles, applies the rollover policy, then drains any approved
-- deliverables that were waiting for a paid slot (FIFO by approval time).
create or replace function open_retainer_cycle(
  p_engagement uuid, p_start timestamptz, p_end timestamptz,
  p_payment_ref text, p_amount_paise int, p_invoice uuid default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  g engagements; pol record; v_prev retainer_cycles; v_carry int := 0;
  v_slots int; v_cycle uuid; v_inv uuid; v_end timestamptz; d record;
begin
  select id into v_cycle from retainer_cycles where razorpay_payment_id = p_payment_ref;
  if found then return v_cycle; end if;

  select * into g from engagements where id = p_engagement for update;
  if not found or g.billing_type <> 'retainer' then
    raise exception 'not a retainer engagement' using errcode = 'P0001';
  end if;
  select * into pol from effective_policies(p_engagement);

  v_end := coalesce(p_end, p_start + interval '1 month');

  select * into v_prev from retainer_cycles
   where engagement_id = p_engagement and status = 'paid'
   order by period_start desc limit 1;

  if g.slots_per_cycle is null or pol.rollover = 'unlimited' then
    v_slots := null;
  else
    if pol.rollover = 'rollover' and v_prev.id is not null and v_prev.slots_allowed is not null then
      -- carry at most one cycle's worth of unused slots
      v_carry := least(greatest(v_prev.slots_allowed - v_prev.slots_used, 0), g.slots_per_cycle);
    end if;
    v_slots := g.slots_per_cycle + v_carry;
  end if;

  update retainer_cycles set status = 'closed'
   where engagement_id = p_engagement and status = 'paid' and period_end <= p_start;

  -- Accounting record: a paid invoice for the cycle (unless the cycle was
  -- funded by an existing retainer invoice).
  v_inv := p_invoice;
  if v_inv is null then
    insert into invoices(editor_id, client_id, engagement_id, number, kind, status,
                         subtotal_paise, total_paise, issued_at, paid_at, paid_via, razorpay_payment_id)
    values (g.editor_id, g.client_id, g.id, next_invoice_number(g.editor_id), 'retainer_cycle', 'paid',
            coalesce(p_amount_paise,0), coalesce(p_amount_paise,0), now(), now(), 'retainer',
            case when p_payment_ref like 'pay_%' then p_payment_ref end)
    returning id into v_inv;
    insert into invoice_items(invoice_id, editor_id, description, amount_paise)
    values (v_inv, g.editor_id,
            g.title || ' â€” retainer ' || to_char(p_start, 'DD Mon YYYY') || ' to ' || to_char(v_end, 'DD Mon YYYY'),
            coalesce(p_amount_paise,0));
  end if;

  insert into retainer_cycles(editor_id, engagement_id, period_start, period_end, slots_allowed,
                              carried_over, status, razorpay_payment_id, invoice_id)
  values (g.editor_id, g.id, p_start, v_end, v_slots, v_carry, 'paid', p_payment_ref, v_inv)
  returning id into v_cycle;

  update engagements set subscription_status = 'active' where id = g.id;

  -- Drain the waiting queue into the new cycle (only if it covers now; a
  -- prepaid future cycle is drained by the worker tick when it starts).
  perform drain_retainer_queue(g.id);

  perform log_audit(g.editor_id, 'system', 'retainer.cycle_opened', v_cycle::text,
    jsonb_build_object('slots', v_slots, 'carried', v_carry, 'payment', p_payment_ref));
  return v_cycle;
end $$;

create or replace function record_retainer_failure(p_engagement uuid, p_ref text) returns void
language plpgsql security definer set search_path = public as $$
declare g engagements;
begin
  select * into g from engagements where id = p_engagement;
  if not found then return; end if;
  update engagements set subscription_status = 'past_due' where id = p_engagement;
  perform log_audit(g.editor_id, 'system', 'retainer.payment_failed', p_engagement::text,
                    jsonb_build_object('ref', p_ref));
end $$;

-- mode null => the engagement's effective cancel policy.
create or replace function cancel_retainer(p_engagement uuid, p_mode cancel_policy default null,
                                           p_actor text default 'system') returns void
language plpgsql security definer set search_path = public as $$
declare g engagements; v_mode cancel_policy;
begin
  select * into g from engagements where id = p_engagement for update;
  if not found or g.billing_type <> 'retainer' then
    raise exception 'not a retainer engagement' using errcode = 'P0001';
  end if;
  v_mode := coalesce(p_mode, (select cancel from effective_policies(p_engagement)));
  update engagements set status = 'cancelled', cancelled_at = now(), subscription_status = 'cancelled'
   where id = p_engagement;
  if v_mode = 'lock_immediately' then
    update retainer_cycles set status = 'cancelled'
     where engagement_id = p_engagement and status = 'paid';
  end if;
  perform log_audit(g.editor_id, p_actor, 'retainer.cancelled', p_engagement::text,
                    jsonb_build_object('mode', v_mode));
end $$;

-- ---------------------------------------------------------------------
-- Review flow
-- ---------------------------------------------------------------------

create or replace function register_version(p_deliverable uuid, p_master_path text,
                                            p_bytes bigint, p_notes text default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare d deliverables; v_num int; v_id uuid;
begin
  select * into d from deliverables where id = p_deliverable for update;
  if not found then raise exception 'deliverable not found' using errcode = 'P0002'; end if;
  if d.status = 'approved' then
    raise exception 'deliverable is approved; create a new deliverable for further changes'
      using errcode = 'P0001';
  end if;
  select coalesce(max(version_number), 0) + 1 into v_num
    from deliverable_versions where deliverable_id = d.id;
  insert into deliverable_versions(editor_id, deliverable_id, version_number, master_path, master_bytes, notes)
  values (d.editor_id, d.id, v_num, p_master_path, p_bytes, p_notes)
  returning id into v_id;
  insert into processing_jobs(editor_id, version_id) values (d.editor_id, v_id);
  update deliverables set current_version_id = v_id where id = d.id;
  return v_id;
end $$;

create or replace function claim_processing_job() returns processing_jobs
language plpgsql security definer set search_path = public as $$
declare j processing_jobs;
begin
  select * into j from processing_jobs
   where (status = 'pending')
      or (status = 'processing' and locked_at < now() - interval '30 minutes')
   order by created_at
   limit 1
   for update skip locked;
  if not found then return null; end if;
  update processing_jobs set status = 'processing', locked_at = now(), attempts = attempts + 1
   where id = j.id returning * into j;
  update deliverable_versions set processing = 'processing' where id = j.version_id;
  return j;
end $$;

create or replace function complete_processing_job(p_job uuid, p_preview text, p_poster text,
                                                   p_duration numeric) returns void
language plpgsql security definer set search_path = public as $$
declare j processing_jobs; v deliverable_versions;
begin
  select * into j from processing_jobs where id = p_job for update;
  if not found then return; end if;
  update processing_jobs set status = 'ready', locked_at = null, last_error = null where id = p_job;
  update deliverable_versions
     set processing = 'ready', preview_path = p_preview, poster_path = p_poster,
         duration_seconds = p_duration, processing_error = null
   where id = j.version_id returning * into v;
  -- Newest ready version puts the deliverable into review.
  update deliverables set status = 'in_review'
   where id = v.deliverable_id and current_version_id = v.id and status <> 'approved';
end $$;

create or replace function fail_processing_job(p_job uuid, p_error text) returns void
language plpgsql security definer set search_path = public as $$
declare j processing_jobs;
begin
  select * into j from processing_jobs where id = p_job for update;
  if not found then return; end if;
  update processing_jobs
     set status = case when attempts >= 3 then 'failed'::processing_status else 'pending'::processing_status end,
         locked_at = null, last_error = left(p_error, 2000)
   where id = p_job;
  update deliverable_versions
     set processing = case when j.attempts >= 3 then 'failed'::processing_status else 'pending'::processing_status end,
         processing_error = left(p_error, 2000)
   where id = j.version_id;
end $$;

create or replace function request_changes(p_deliverable uuid, p_actor text) returns void
language plpgsql security definer set search_path = public as $$
declare d deliverables;
begin
  select * into d from deliverables where id = p_deliverable for update;
  if not found then raise exception 'deliverable not found' using errcode = 'P0002'; end if;
  if d.status <> 'in_review' then
    raise exception 'deliverable is not in review' using errcode = 'P0001';
  end if;
  update deliverables set status = 'changes_requested' where id = d.id;
  perform log_audit(d.editor_id, p_actor, 'deliverable.changes_requested', d.id::text, '{}');
end $$;

-- Returns { unlocked: bool, invoice_id: uuid|null, awaiting_cycle: bool }
create or replace function approve_deliverable(p_deliverable uuid, p_version uuid, p_actor text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  d deliverables; g engagements; v deliverable_versions; pol record;
  c retainer_cycles; v_invoice uuid; v_unlocked boolean := false; v_amount int;
begin
  select * into d from deliverables where id = p_deliverable for update;
  if not found then raise exception 'deliverable not found' using errcode = 'P0002'; end if;
  if d.status = 'approved' then
    return jsonb_build_object('unlocked', d.unlocked_at is not null, 'invoice_id', null,
                              'awaiting_cycle', d.awaiting_cycle, 'already', true);
  end if;
  if d.status not in ('in_review','changes_requested') then
    raise exception 'deliverable is not ready for approval' using errcode = 'P0001';
  end if;
  select * into v from deliverable_versions where id = p_version and deliverable_id = d.id;
  if not found or v.processing <> 'ready' or d.current_version_id <> v.id then
    raise exception 'only the latest ready version can be approved' using errcode = 'P0001';
  end if;
  select * into g from engagements where id = d.engagement_id;

  update deliverables set status = 'approved', approved_at = now(), approved_version_id = v.id
   where id = d.id;
  perform log_audit(d.editor_id, p_actor, 'deliverable.approved', d.id::text,
                    jsonb_build_object('version', v.version_number));

  if d.unlocked_at is not null then
    return jsonb_build_object('unlocked', true, 'invoice_id', null, 'awaiting_cycle', false);
  end if;

  if g.billing_type = 'one_time' then
    select i.id into v_invoice from invoice_items ii join invoices i on i.id = ii.invoice_id
     where ii.deliverable_id = d.id and i.status = 'issued' limit 1;
    if v_invoice is null then
      v_invoice := create_invoice(d.editor_id, d.client_id, g.id, 'one_time',
        jsonb_build_array(jsonb_build_object('deliverable_id', d.id, 'description', d.title,
                                             'amount_paise', d.price_paise)));
    end if;
    v_unlocked := (select unlocked_at is not null from deliverables where id = d.id);

  elsif g.billing_type = 'retainer' then
    c := active_cycle(g.id);
    if c.id is not null and (c.slots_allowed is null or c.slots_used < c.slots_allowed) then
      update retainer_cycles set slots_used = slots_used + 1 where id = c.id;
      update deliverables set retainer_cycle_id = c.id where id = d.id;
      v_unlocked := _unlock(d.id, 'retainer');
    else
      select * into pol from effective_policies(g.id);
      v_amount := coalesce(nullif(d.price_paise, 0), g.overage_price_paise, 0);
      if c.id is not null and pol.overage = 'topup_invoice' and v_amount > 0 then
        -- Slots used up in a paid cycle: soft cap, one-off top-up invoice.
        v_invoice := create_invoice(d.editor_id, d.client_id, g.id, 'overage',
          jsonb_build_array(jsonb_build_object('deliverable_id', d.id,
                            'description', d.title || ' (over retainer)', 'amount_paise', v_amount)));
      else
        -- Hard cap, unpaid/failed cycle, or between cycles: wait for the next paid cycle.
        update deliverables set awaiting_cycle = true where id = d.id;
      end if;
    end if;

  else -- open_tab: stays locked until the editor's batch invoice is paid.
    null;
  end if;

  select * into d from deliverables where id = d.id;
  return jsonb_build_object('unlocked', d.unlocked_at is not null, 'invoice_id', v_invoice,
                            'awaiting_cycle', d.awaiting_cycle);
end $$;

-- Defence in depth for the download route: re-derive the unlock from the
-- ledger instead of trusting the unlocked_at flag alone.
create or replace function deliverable_download_allowed(p_deliverable uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from deliverables d
     where d.id = p_deliverable
       and d.unlocked_at is not null
       and coalesce(d.approved_version_id, d.current_version_id) is not null
       and (
         (d.unlock_reason in ('invoice_paid','free') and exists (
            select 1 from invoice_items ii join invoices i on i.id = ii.invoice_id
             where ii.deliverable_id = d.id and i.status = 'paid'))
         or
         (d.unlock_reason = 'retainer' and exists (
            select 1 from retainer_cycles c where c.id = d.retainer_cycle_id
               and c.status in ('paid','closed','cancelled')))
       )
  );
$$;

-- ---------------------------------------------------------------------
-- Shop
-- ---------------------------------------------------------------------
create or replace function mark_order_paid(p_order uuid, p_payment_id text, p_amount_paise int,
                                           p_token_hash text, p_expires timestamptz) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  select * into o from orders where id = p_order for update;
  if not found then raise exception 'order not found' using errcode = 'P0002'; end if;
  if o.status = 'paid' then return jsonb_build_object('already_paid', true); end if;
  if p_amount_paise <> o.amount_paise then
    raise exception 'amount mismatch' using errcode = 'P0001';
  end if;
  update orders set status = 'paid', paid_at = now(), razorpay_payment_id = p_payment_id,
         download_token_hash = p_token_hash, download_expires_at = p_expires
   where id = p_order;
  perform log_audit(o.editor_id, 'system', 'order.paid', o.id::text, jsonb_build_object('payment', p_payment_id));
  return jsonb_build_object('already_paid', false);
end $$;

-- ---------------------------------------------------------------------
-- Lock every function down to service_role.
-- ---------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'next_invoice_number(uuid)',
    'log_audit(uuid,text,text,text,jsonb)',
    'effective_policies(uuid)',
    'active_cycle(uuid,timestamptz)',
    '_unlock(uuid,unlock_reason)',
    'create_invoice(uuid,uuid,uuid,invoice_kind,jsonb,text,int,int)',
    'mark_invoice_paid(uuid,text,text,int)',
    'void_invoice(uuid,text)',
    'open_retainer_cycle(uuid,timestamptz,timestamptz,text,int,uuid)',
    'record_retainer_failure(uuid,text)',
    'drain_retainer_queue(uuid)',
    'drain_all_retainer_queues()',
    'cancel_retainer(uuid,cancel_policy,text)',
    'register_version(uuid,text,bigint,text)',
    'claim_processing_job()',
    'complete_processing_job(uuid,text,text,numeric)',
    'fail_processing_job(uuid,text)',
    'request_changes(uuid,text)',
    'approve_deliverable(uuid,uuid,text)',
    'deliverable_download_allowed(uuid)',
    'mark_order_paid(uuid,text,int,text,timestamptz)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
