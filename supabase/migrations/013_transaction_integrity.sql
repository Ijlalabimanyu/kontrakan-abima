-- Additive transaction integrity layer. Do not apply to production until the
-- deployed schema baseline and RPC signatures have been verified.

CREATE TABLE public.contract_termination_events (
  id UUID PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  contract_id UUID NOT NULL,
  tenant_id UUID NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('TERMINATED', 'CANCELLED')),
  effective_date DATE NOT NULL,
  original_end_date DATE,
  reason TEXT,
  idempotency_key TEXT NOT NULL,
  actor_id UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT contract_termination_events_id_owner_unique UNIQUE (id, owner_id),
  CONSTRAINT contract_termination_events_idempotency_unique
    UNIQUE (owner_id, idempotency_key),
  CONSTRAINT contract_termination_events_contract_owner_fk
    FOREIGN KEY (contract_id, owner_id)
    REFERENCES public.rental_contracts(id, owner_id),
  CONSTRAINT contract_termination_events_tenant_owner_fk
    FOREIGN KEY (tenant_id, owner_id)
    REFERENCES public.tenants(id, owner_id)
);

CREATE TABLE public.rental_invoice_adjustments (
  id UUID PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL,
  contract_id UUID NOT NULL,
  termination_event_id UUID NOT NULL,
  adjustment_type TEXT NOT NULL
    CHECK (adjustment_type IN ('PRORATION', 'CANCELLATION')),
  amount NUMERIC(15, 2) NOT NULL CHECK (amount <> 0),
  reason TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  actor_id UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT rental_invoice_adjustments_id_owner_unique UNIQUE (id, owner_id),
  CONSTRAINT rental_invoice_adjustments_idempotency_unique
    UNIQUE (owner_id, idempotency_key),
  CONSTRAINT rental_invoice_adjustments_invoice_owner_fk
    FOREIGN KEY (invoice_id, owner_id)
    REFERENCES public.rental_invoices(id, owner_id),
  CONSTRAINT rental_invoice_adjustments_contract_owner_fk
    FOREIGN KEY (contract_id, owner_id)
    REFERENCES public.rental_contracts(id, owner_id),
  CONSTRAINT rental_invoice_adjustments_termination_owner_fk
    FOREIGN KEY (termination_event_id, owner_id)
    REFERENCES public.contract_termination_events(id, owner_id)
);

CREATE INDEX rental_invoice_adjustments_invoice_idx
  ON public.rental_invoice_adjustments(owner_id, invoice_id);

CREATE TABLE public.tenant_credit_ledger (
  id UUID PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('ISSUE', 'APPLY', 'REFUND', 'REVERSAL')),
  amount NUMERIC(15, 2) NOT NULL CHECK (amount > 0),
  invoice_id UUID,
  contract_id UUID,
  termination_event_id UUID,
  invoice_adjustment_id UUID,
  reverses_entry_id UUID,
  idempotency_key TEXT NOT NULL,
  actor_id UUID NOT NULL REFERENCES auth.users(id),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT tenant_credit_ledger_id_owner_unique UNIQUE (id, owner_id),
  CONSTRAINT tenant_credit_ledger_idempotency_unique
    UNIQUE (owner_id, idempotency_key),
  CONSTRAINT tenant_credit_ledger_tenant_owner_fk
    FOREIGN KEY (tenant_id, owner_id)
    REFERENCES public.tenants(id, owner_id),
  CONSTRAINT tenant_credit_ledger_invoice_owner_fk
    FOREIGN KEY (invoice_id, owner_id)
    REFERENCES public.rental_invoices(id, owner_id),
  CONSTRAINT tenant_credit_ledger_contract_owner_fk
    FOREIGN KEY (contract_id, owner_id)
    REFERENCES public.rental_contracts(id, owner_id),
  CONSTRAINT tenant_credit_ledger_termination_owner_fk
    FOREIGN KEY (termination_event_id, owner_id)
    REFERENCES public.contract_termination_events(id, owner_id),
  CONSTRAINT tenant_credit_ledger_adjustment_owner_fk
    FOREIGN KEY (invoice_adjustment_id, owner_id)
    REFERENCES public.rental_invoice_adjustments(id, owner_id),
  CONSTRAINT tenant_credit_ledger_reversal_owner_fk
    FOREIGN KEY (reverses_entry_id, owner_id)
    REFERENCES public.tenant_credit_ledger(id, owner_id),
  CONSTRAINT tenant_credit_ledger_entry_shape_check CHECK (
    (entry_type = 'ISSUE' AND invoice_id IS NOT NULL AND contract_id IS NOT NULL
      AND termination_event_id IS NOT NULL AND reverses_entry_id IS NULL)
    OR (entry_type = 'APPLY' AND invoice_id IS NOT NULL AND contract_id IS NOT NULL
      AND termination_event_id IS NULL AND reverses_entry_id IS NULL)
    OR (entry_type = 'REFUND' AND invoice_id IS NULL AND contract_id IS NULL
      AND termination_event_id IS NULL AND reverses_entry_id IS NULL)
    OR (entry_type = 'REVERSAL' AND reverses_entry_id IS NOT NULL
      AND invoice_id IS NULL AND contract_id IS NULL AND termination_event_id IS NULL)
  )
);

CREATE INDEX tenant_credit_ledger_tenant_idx
  ON public.tenant_credit_ledger(owner_id, tenant_id, created_at);
CREATE INDEX tenant_credit_ledger_invoice_idx
  ON public.tenant_credit_ledger(owner_id, invoice_id)
  WHERE invoice_id IS NOT NULL;

CREATE TABLE public.contract_termination_schedules (
  id UUID PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  contract_id UUID NOT NULL,
  effective_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'SCHEDULED'
    CHECK (status IN ('SCHEDULED', 'EXECUTED', 'CANCELLED')),
  reason TEXT,
  idempotency_key TEXT NOT NULL,
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  last_attempt_at TIMESTAMPTZ,
  last_error_code TEXT,
  termination_event_id UUID,
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT contract_termination_schedules_id_owner_unique UNIQUE (id, owner_id),
  CONSTRAINT contract_termination_schedules_idempotency_unique
    UNIQUE (owner_id, idempotency_key),
  CONSTRAINT contract_termination_schedules_contract_owner_fk
    FOREIGN KEY (contract_id, owner_id)
    REFERENCES public.rental_contracts(id, owner_id),
  CONSTRAINT contract_termination_schedules_event_owner_fk
    FOREIGN KEY (termination_event_id, owner_id)
    REFERENCES public.contract_termination_events(id, owner_id)
);

CREATE UNIQUE INDEX contract_termination_schedules_one_open_contract
  ON public.contract_termination_schedules(contract_id)
  WHERE status = 'SCHEDULED';
CREATE INDEX contract_termination_schedules_due_idx
  ON public.contract_termination_schedules(status, next_attempt_at, effective_date);

CREATE TABLE public.contract_termination_schedule_events (
  id UUID PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  schedule_id UUID NOT NULL,
  event_type TEXT NOT NULL
    CHECK (event_type IN ('SCHEDULED', 'RESCHEDULED', 'CANCELLED', 'EXECUTED', 'FAILED')),
  previous_effective_date DATE,
  effective_date DATE,
  reason TEXT,
  error_code TEXT,
  idempotency_key TEXT NOT NULL,
  actor_id UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT contract_termination_schedule_events_idempotency_unique
    UNIQUE (owner_id, idempotency_key),
  CONSTRAINT contract_termination_schedule_events_schedule_owner_fk
    FOREIGN KEY (schedule_id, owner_id)
    REFERENCES public.contract_termination_schedules(id, owner_id)
);

CREATE INDEX contract_termination_schedule_events_schedule_idx
  ON public.contract_termination_schedule_events(owner_id, schedule_id, created_at);

ALTER TABLE public.contract_termination_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rental_invoice_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_credit_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contract_termination_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contract_termination_schedule_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners can view own termination events"
  ON public.contract_termination_events FOR SELECT TO authenticated
  USING (owner_id = (SELECT auth.uid()));
CREATE POLICY "Owners can view own invoice adjustments"
  ON public.rental_invoice_adjustments FOR SELECT TO authenticated
  USING (owner_id = (SELECT auth.uid()));
CREATE POLICY "Owners can view own tenant credit ledger"
  ON public.tenant_credit_ledger FOR SELECT TO authenticated
  USING (owner_id = (SELECT auth.uid()));
CREATE POLICY "Owners can view own termination schedules"
  ON public.contract_termination_schedules FOR SELECT TO authenticated
  USING (owner_id = (SELECT auth.uid()));
CREATE POLICY "Owners can view own termination schedule events"
  ON public.contract_termination_schedule_events FOR SELECT TO authenticated
  USING (owner_id = (SELECT auth.uid()));

REVOKE ALL ON TABLE
  public.contract_termination_events,
  public.rental_invoice_adjustments,
  public.tenant_credit_ledger,
  public.contract_termination_schedules,
  public.contract_termination_schedule_events
FROM anon, authenticated;
GRANT SELECT ON TABLE
  public.contract_termination_events,
  public.rental_invoice_adjustments,
  public.tenant_credit_ledger,
  public.contract_termination_schedules,
  public.contract_termination_schedule_events
TO authenticated;

-- Critical invariants must only be changed through the transaction RPCs.
REVOKE INSERT, UPDATE, DELETE ON TABLE
  public.rental_contracts,
  public.rental_invoices,
  public.rental_invoice_payments
FROM anon, authenticated;
GRANT SELECT ON TABLE
  public.rental_contracts,
  public.rental_invoices,
  public.rental_invoice_payments
TO authenticated;

CREATE OR REPLACE FUNCTION public._owner_local_date(p_owner_id UUID)
RETURNS DATE
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (pg_catalog.now() AT TIME ZONE COALESCE(
    (SELECT s.timezone FROM public.owner_settings AS s WHERE s.owner_id = p_owner_id),
    'Asia/Jakarta'
  ))::DATE;
$$;

CREATE OR REPLACE FUNCTION public._tenant_credit_balance(
  p_owner_id UUID,
  p_tenant_id UUID
)
RETURNS NUMERIC
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(SUM(
    CASE entry.entry_type
      WHEN 'ISSUE' THEN entry.amount
      WHEN 'APPLY' THEN -entry.amount
      WHEN 'REFUND' THEN -entry.amount
      WHEN 'REVERSAL' THEN
        CASE source.entry_type
          WHEN 'ISSUE' THEN -entry.amount
          ELSE entry.amount
        END
      ELSE 0
    END
  ), 0)
  FROM public.tenant_credit_ledger AS entry
  LEFT JOIN public.tenant_credit_ledger AS source
    ON source.id = entry.reverses_entry_id
   AND source.owner_id = entry.owner_id
  WHERE entry.owner_id = p_owner_id
    AND entry.tenant_id = p_tenant_id;
$$;

CREATE OR REPLACE FUNCTION public._invoice_credit_applied(
  p_owner_id UUID,
  p_invoice_id UUID
)
RETURNS NUMERIC
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(SUM(
    CASE
      WHEN entry.entry_type = 'APPLY' THEN entry.amount
      WHEN entry.entry_type = 'REVERSAL' AND source.entry_type = 'APPLY'
        THEN -entry.amount
      ELSE 0
    END
  ), 0)
  FROM public.tenant_credit_ledger AS entry
  LEFT JOIN public.tenant_credit_ledger AS source
    ON source.id = entry.reverses_entry_id
   AND source.owner_id = entry.owner_id
  WHERE entry.owner_id = p_owner_id
    AND entry.invoice_id = p_invoice_id
    AND entry.entry_type = 'APPLY'
       OR (
         entry.owner_id = p_owner_id
         AND entry.entry_type = 'REVERSAL'
         AND source.entry_type = 'APPLY'
         AND source.invoice_id = p_invoice_id
       );
$$;

CREATE OR REPLACE FUNCTION public._reverse_credit_application(
  p_owner_id UUID,
  p_entry_id UUID,
  p_amount NUMERIC,
  p_idempotency_key TEXT,
  p_actor_id UUID,
  p_notes TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id UUID;
  v_entry_amount NUMERIC;
  v_entry_type TEXT;
  v_reversed NUMERIC;
  v_id UUID;
BEGIN
  SELECT tenant_id
    INTO v_tenant_id
  FROM public.tenant_credit_ledger
  WHERE id = p_entry_id
    AND owner_id = p_owner_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Credit ledger entry not found';
  END IF;

  PERFORM 1
  FROM public.tenants
  WHERE id = v_tenant_id
    AND owner_id = p_owner_id
  FOR UPDATE;

  SELECT amount, entry_type
    INTO v_entry_amount, v_entry_type
  FROM public.tenant_credit_ledger
  WHERE id = p_entry_id
    AND owner_id = p_owner_id
  FOR UPDATE;

  IF v_entry_type <> 'APPLY' THEN
    RAISE EXCEPTION 'Only credit applications can be reversed';
  END IF;

  SELECT COALESCE(SUM(amount), 0)
    INTO v_reversed
  FROM public.tenant_credit_ledger
  WHERE owner_id = p_owner_id
    AND entry_type = 'REVERSAL'
    AND reverses_entry_id = p_entry_id;

  IF p_amount IS NULL OR p_amount <= 0 OR p_amount > v_entry_amount - v_reversed THEN
    RAISE EXCEPTION 'Invalid credit reversal amount';
  END IF;

  INSERT INTO public.tenant_credit_ledger (
    owner_id, tenant_id, entry_type, amount, reverses_entry_id,
    idempotency_key, actor_id, notes
  )
  VALUES (
    p_owner_id, v_tenant_id, 'REVERSAL', p_amount, p_entry_id,
    p_idempotency_key, p_actor_id, NULLIF(pg_catalog.btrim(p_notes), '')
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public._reconcile_termination_invoices(
  p_owner_id UUID,
  p_contract_id UUID,
  p_event_id UUID,
  p_effective_date DATE,
  p_actor_id UUID,
  p_cancel_all BOOLEAN
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_contract_start DATE;
  v_monthly_price NUMERIC;
  v_invoice RECORD;
  v_period_end DATE;
  v_billable_start DATE;
  v_billable_end DATE;
  v_target NUMERIC;
  v_current NUMERIC;
  v_delta NUMERIC;
  v_cash NUMERIC;
  v_applied NUMERIC;
  v_reverse NUMERIC;
  v_entry RECORD;
  v_entry_net NUMERIC;
  v_adjustment_id UUID;
  v_status TEXT;
BEGIN
  SELECT start_date, monthly_price
    INTO v_contract_start, v_monthly_price
  FROM public.rental_contracts
  WHERE id = p_contract_id
    AND owner_id = p_owner_id;

  FOR v_invoice IN
    SELECT id, billing_period, amount, status
    FROM public.rental_invoices
    WHERE owner_id = p_owner_id
      AND contract_id = p_contract_id
      AND (
        p_cancel_all
        OR billing_period >= pg_catalog.date_trunc('month', p_effective_date)::DATE
      )
    ORDER BY billing_period, id
    FOR UPDATE
  LOOP
    v_period_end := (v_invoice.billing_period + INTERVAL '1 month - 1 day')::DATE;

    IF p_cancel_all OR v_invoice.billing_period > pg_catalog.date_trunc('month', p_effective_date)::DATE THEN
      v_target := 0;
    ELSE
      v_billable_start := GREATEST(v_contract_start, v_invoice.billing_period);
      v_billable_end := LEAST(p_effective_date, v_period_end);
      IF v_billable_end < v_billable_start THEN
        v_target := 0;
      ELSE
        v_target := pg_catalog.round(
          v_monthly_price
          * (v_billable_end - v_billable_start + 1)
          / (v_period_end - v_invoice.billing_period + 1),
          0
        );
      END IF;
    END IF;

    SELECT v_invoice.amount + COALESCE(SUM(adjustment.amount), 0)
      INTO v_current
    FROM public.rental_invoice_adjustments AS adjustment
    WHERE adjustment.owner_id = p_owner_id
      AND adjustment.invoice_id = v_invoice.id;

    v_delta := v_target - v_current;
    v_adjustment_id := NULL;

    IF v_delta <> 0 THEN
      INSERT INTO public.rental_invoice_adjustments (
        owner_id, invoice_id, contract_id, termination_event_id,
        adjustment_type, amount, reason, idempotency_key, actor_id
      )
      VALUES (
        p_owner_id,
        v_invoice.id,
        p_contract_id,
        p_event_id,
        CASE WHEN v_target = 0 THEN 'CANCELLATION' ELSE 'PRORATION' END,
        v_delta,
        CASE
          WHEN v_target = 0 THEN 'Invoice cancelled by contract event'
          ELSE 'Final billing period prorated through ' || p_effective_date::TEXT
        END,
        'termination-adjustment:' || p_event_id::TEXT || ':' || v_invoice.id::TEXT,
        p_actor_id
      )
      ON CONFLICT (owner_id, idempotency_key) DO NOTHING
      RETURNING id INTO v_adjustment_id;
    END IF;

    SELECT COALESCE(SUM(payment.amount), 0)
      INTO v_cash
    FROM public.rental_invoice_payments AS payment
    WHERE payment.owner_id = p_owner_id
      AND payment.invoice_id = v_invoice.id;

    v_applied := public._invoice_credit_applied(p_owner_id, v_invoice.id);
    v_reverse := GREATEST(v_applied - GREATEST(v_target - v_cash, 0), 0);

    IF v_reverse > 0 THEN
      FOR v_entry IN
        SELECT entry.id, entry.amount,
          entry.amount - COALESCE((
            SELECT SUM(reversal.amount)
            FROM public.tenant_credit_ledger AS reversal
            WHERE reversal.owner_id = p_owner_id
              AND reversal.entry_type = 'REVERSAL'
              AND reversal.reverses_entry_id = entry.id
          ), 0) AS remaining_amount
        FROM public.tenant_credit_ledger AS entry
        WHERE entry.owner_id = p_owner_id
          AND entry.invoice_id = v_invoice.id
          AND entry.entry_type = 'APPLY'
        ORDER BY entry.created_at, entry.id
      LOOP
        EXIT WHEN v_reverse <= 0;
        v_entry_net := LEAST(v_entry.remaining_amount, v_reverse);
        IF v_entry_net > 0 THEN
          PERFORM public._reverse_credit_application(
            p_owner_id,
            v_entry.id,
            v_entry_net,
            'termination-reversal:' || p_event_id::TEXT || ':' || v_entry.id::TEXT,
            p_actor_id,
            'Credit reconciliation for contract termination'
          );
          v_reverse := v_reverse - v_entry_net;
        END IF;
      END LOOP;
    END IF;

    IF v_cash > v_target THEN
      INSERT INTO public.tenant_credit_ledger (
        owner_id, tenant_id, entry_type, amount, invoice_id, contract_id,
        termination_event_id, invoice_adjustment_id, idempotency_key,
        actor_id, notes
      )
      SELECT
        p_owner_id,
        contract.tenant_id,
        'ISSUE',
        v_cash - v_target,
        v_invoice.id,
        p_contract_id,
        p_event_id,
        v_adjustment_id,
        'termination-overpayment:' || p_event_id::TEXT || ':' || v_invoice.id::TEXT,
        p_actor_id,
        'Cash retained as tenant credit after invoice reconciliation'
      FROM public.rental_contracts AS contract
      WHERE contract.id = p_contract_id
        AND contract.owner_id = p_owner_id
      ON CONFLICT (owner_id, idempotency_key) DO NOTHING;
    END IF;

    IF v_target = 0 AND v_invoice.status <> 'PAID' THEN
      UPDATE public.rental_invoices
      SET status = 'CANCELLED', updated_at = pg_catalog.now()
      WHERE id = v_invoice.id AND owner_id = p_owner_id;
    ELSIF v_target > 0 THEN
      v_applied := public._invoice_credit_applied(p_owner_id, v_invoice.id);
      IF v_cash + v_applied >= v_target THEN
        v_status := 'PAID';
      ELSIF v_cash + v_applied > 0 THEN
        v_status := 'PARTIAL';
      ELSE
        v_status := 'UNPAID';
      END IF;

      UPDATE public.rental_invoices
      SET status = v_status, updated_at = pg_catalog.now()
      WHERE id = v_invoice.id AND owner_id = p_owner_id;
    END IF;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public._owner_local_date(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._tenant_credit_balance(UUID, UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._invoice_credit_applied(UUID, UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._reverse_credit_application(UUID, UUID, NUMERIC, TEXT, UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._reconcile_termination_invoices(UUID, UUID, UUID, DATE, UUID, BOOLEAN) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.create_rental_contract(
  p_room_id UUID,
  p_tenant_id UUID,
  p_start_date DATE,
  p_end_date DATE,
  p_monthly_price NUMERIC,
  p_payment_due_day INTEGER
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_id UUID := auth.uid();
  v_contract_id UUID;
BEGIN
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  IF p_start_date IS NULL OR (p_end_date IS NOT NULL AND p_end_date < p_start_date)
     OR p_monthly_price IS NULL OR p_monthly_price <= 0
     OR p_payment_due_day NOT BETWEEN 1 AND 28 THEN
    RAISE EXCEPTION 'Invalid contract details';
  END IF;

  PERFORM 1
  FROM public.rooms
  WHERE id = p_room_id AND owner_id = v_owner_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Room not found';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.tenants
    WHERE id = p_tenant_id AND owner_id = v_owner_id
  ) THEN
    RAISE EXCEPTION 'Tenant not found';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.rooms
    WHERE id = p_room_id AND owner_id = v_owner_id AND status = 'AVAILABLE'
  ) THEN
    RAISE EXCEPTION 'Room is not available';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.rental_contracts
    WHERE room_id = p_room_id AND owner_id = v_owner_id AND status = 'ACTIVE'
  ) THEN
    RAISE EXCEPTION 'Room already has an active contract';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.room_bookings
    WHERE room_id = p_room_id AND owner_id = v_owner_id
      AND (
        status = 'CONFIRMED'
        OR (status = 'PENDING_PAYMENT' AND expires_at > pg_catalog.now())
      )
  ) THEN
    RAISE EXCEPTION 'Room has an active booking';
  END IF;

  INSERT INTO public.rental_contracts (
    owner_id, room_id, tenant_id, start_date, end_date,
    monthly_price, payment_due_day, status
  )
  VALUES (
    v_owner_id, p_room_id, p_tenant_id, p_start_date, p_end_date,
    p_monthly_price, p_payment_due_day, 'ACTIVE'
  )
  RETURNING id INTO v_contract_id;

  IF p_start_date <= public._owner_local_date(v_owner_id) THEN
    UPDATE public.rooms
    SET status = 'OCCUPIED'
    WHERE id = p_room_id AND owner_id = v_owner_id AND status = 'AVAILABLE';
  END IF;

  RETURN v_contract_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_rental_contract(
  p_contract_id UUID,
  p_room_id UUID,
  p_tenant_id UUID,
  p_start_date DATE,
  p_end_date DATE,
  p_monthly_price NUMERIC,
  p_payment_due_day INTEGER
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_id UUID := auth.uid();
  v_old_room_id UUID;
  v_locked_room_id UUID;
BEGIN
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  IF p_start_date IS NULL OR (p_end_date IS NOT NULL AND p_end_date < p_start_date)
     OR p_monthly_price IS NULL OR p_monthly_price <= 0
     OR p_payment_due_day NOT BETWEEN 1 AND 28 THEN
    RAISE EXCEPTION 'Invalid contract details';
  END IF;

  SELECT room_id INTO v_old_room_id
  FROM public.rental_contracts
  WHERE id = p_contract_id AND owner_id = v_owner_id AND status = 'ACTIVE';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active contract not found';
  END IF;

  FOR v_locked_room_id IN
    SELECT room.id
    FROM public.rooms AS room
    WHERE room.owner_id = v_owner_id
      AND room.id IN (v_old_room_id, p_room_id)
    ORDER BY room.id
    FOR UPDATE
  LOOP
    NULL;
  END LOOP;

  PERFORM 1
  FROM public.rental_contracts
  WHERE id = p_contract_id AND owner_id = v_owner_id
    AND status = 'ACTIVE' AND room_id = v_old_room_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Contract changed; retry the update';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.tenants
    WHERE id = p_tenant_id AND owner_id = v_owner_id
  ) THEN
    RAISE EXCEPTION 'Tenant not found';
  END IF;

  IF p_room_id <> v_old_room_id AND NOT EXISTS (
    SELECT 1 FROM public.rooms
    WHERE id = p_room_id AND owner_id = v_owner_id AND status = 'AVAILABLE'
  ) THEN
    RAISE EXCEPTION 'Target room is not available';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.rental_contracts
    WHERE room_id = p_room_id AND owner_id = v_owner_id
      AND status = 'ACTIVE' AND id <> p_contract_id
  ) THEN
    RAISE EXCEPTION 'Room already has an active contract';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.room_bookings
    WHERE room_id = p_room_id AND owner_id = v_owner_id
      AND (
        status = 'CONFIRMED'
        OR (status = 'PENDING_PAYMENT' AND expires_at > pg_catalog.now())
      )
  ) THEN
    RAISE EXCEPTION 'Room has an active booking';
  END IF;

  UPDATE public.rental_contracts
  SET room_id = p_room_id,
      tenant_id = p_tenant_id,
      start_date = p_start_date,
      end_date = p_end_date,
      monthly_price = p_monthly_price,
      payment_due_day = p_payment_due_day
  WHERE id = p_contract_id AND owner_id = v_owner_id AND status = 'ACTIVE';

  IF v_old_room_id <> p_room_id THEN
    UPDATE public.rooms AS room
    SET status = 'AVAILABLE'
    WHERE room.id = v_old_room_id AND room.owner_id = v_owner_id
      AND room.status = 'OCCUPIED'
      AND NOT EXISTS (
        SELECT 1 FROM public.rental_contracts AS contract
        WHERE contract.room_id = room.id AND contract.owner_id = v_owner_id
          AND contract.status = 'ACTIVE'
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.room_bookings AS booking
        WHERE booking.room_id = room.id AND booking.owner_id = v_owner_id
          AND (
            booking.status = 'CONFIRMED'
            OR (
              booking.status = 'PENDING_PAYMENT'
              AND booking.expires_at > pg_catalog.now()
            )
          )
      );
  END IF;

  IF p_start_date <= public._owner_local_date(v_owner_id) THEN
    UPDATE public.rooms
    SET status = 'OCCUPIED'
    WHERE id = p_room_id AND owner_id = v_owner_id AND status = 'AVAILABLE';
  END IF;

  RETURN p_contract_id;
END;
$$;

CREATE OR REPLACE FUNCTION public._change_contract_status(
  p_owner_id UUID,
  p_contract_id UUID,
  p_effective_date DATE,
  p_reason TEXT,
  p_actor_id UUID,
  p_event_type TEXT,
  p_schedule_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_room_id UUID;
  v_initial_room_id UUID;
  v_tenant_id UUID;
  v_contract_start DATE;
  v_original_end_date DATE;
  v_status TEXT;
  v_today DATE;
  v_event_id UUID;
  v_idempotency_key TEXT;
BEGIN
  IF p_event_type NOT IN ('TERMINATED', 'CANCELLED') THEN
    RAISE EXCEPTION 'Invalid contract event type';
  END IF;
  IF p_effective_date IS NULL OR p_actor_id IS NULL THEN
    RAISE EXCEPTION 'Effective date and actor are required';
  END IF;

  v_idempotency_key :=
    lower(p_event_type) || ':' || p_contract_id::TEXT || ':' || p_effective_date::TEXT;

  SELECT id INTO v_event_id
  FROM public.contract_termination_events
  WHERE owner_id = p_owner_id
    AND idempotency_key = v_idempotency_key;
  IF FOUND THEN
    RETURN v_event_id;
  END IF;

  SELECT room_id INTO v_room_id
  FROM public.rental_contracts
  WHERE id = p_contract_id AND owner_id = p_owner_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Contract not found';
  END IF;
  v_initial_room_id := v_room_id;

  PERFORM 1
  FROM public.rooms
  WHERE id = v_room_id AND owner_id = p_owner_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Contract room not found';
  END IF;

  SELECT tenant_id, start_date, end_date, status, room_id
    INTO v_tenant_id, v_contract_start, v_original_end_date, v_status, v_room_id
  FROM public.rental_contracts
  WHERE id = p_contract_id AND owner_id = p_owner_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Contract not found';
  END IF;

  SELECT id INTO v_event_id
  FROM public.contract_termination_events
  WHERE owner_id = p_owner_id
    AND idempotency_key = v_idempotency_key;
  IF FOUND THEN
    RETURN v_event_id;
  END IF;
  IF v_status <> 'ACTIVE' THEN
    RAISE EXCEPTION 'Active contract not found';
  END IF;
  IF v_room_id <> v_initial_room_id THEN
    RAISE EXCEPTION 'Contract room changed; retry the operation';
  END IF;

  v_today := public._owner_local_date(p_owner_id);

  IF p_event_type = 'TERMINATED' THEN
    IF p_effective_date < v_contract_start OR p_effective_date > v_today THEN
      RAISE EXCEPTION 'Termination date must be between contract start and today';
    END IF;
  ELSE
    IF v_contract_start <= v_today THEN
      RAISE EXCEPTION 'Only contracts that have not started can be cancelled';
    END IF;
  END IF;

  PERFORM 1
  FROM public.tenants
  WHERE id = v_tenant_id AND owner_id = p_owner_id
  FOR UPDATE;

  INSERT INTO public.contract_termination_events (
    owner_id, contract_id, tenant_id, event_type, effective_date,
    original_end_date, reason, idempotency_key, actor_id
  )
  VALUES (
    p_owner_id, p_contract_id, v_tenant_id, p_event_type, p_effective_date,
    v_original_end_date, NULLIF(pg_catalog.btrim(p_reason), ''),
    v_idempotency_key, p_actor_id
  )
  RETURNING id INTO v_event_id;

  UPDATE public.rental_contracts
  SET status = CASE WHEN p_event_type = 'TERMINATED' THEN 'COMPLETED' ELSE 'CANCELLED' END
  WHERE id = p_contract_id AND owner_id = p_owner_id;

  PERFORM public._reconcile_termination_invoices(
    p_owner_id,
    p_contract_id,
    v_event_id,
    p_effective_date,
    p_actor_id,
    p_event_type = 'CANCELLED'
  );

  IF p_schedule_id IS NOT NULL THEN
    UPDATE public.contract_termination_schedules
    SET status = 'EXECUTED',
        termination_event_id = v_event_id,
        last_attempt_at = pg_catalog.now(),
        last_error_code = NULL,
        updated_at = pg_catalog.now()
    WHERE id = p_schedule_id
      AND owner_id = p_owner_id
      AND status = 'SCHEDULED';
  ELSE
    WITH cancelled_schedules AS (
      UPDATE public.contract_termination_schedules
      SET status = 'CANCELLED', updated_at = pg_catalog.now()
      WHERE contract_id = p_contract_id
        AND owner_id = p_owner_id
        AND status = 'SCHEDULED'
      RETURNING id, effective_date, reason
    )
    INSERT INTO public.contract_termination_schedule_events (
      owner_id, schedule_id, event_type, previous_effective_date,
      reason, idempotency_key, actor_id
    )
    SELECT
      p_owner_id, schedule.id, 'CANCELLED', schedule.effective_date,
      'Cancelled because contract ended',
      'direct-contract-event:' || v_event_id::TEXT || ':' || schedule.id::TEXT,
      p_actor_id
    FROM cancelled_schedules AS schedule
    ON CONFLICT (owner_id, idempotency_key) DO NOTHING;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.rental_contracts
    WHERE room_id = v_room_id AND owner_id = p_owner_id AND status = 'ACTIVE'
  ) AND NOT EXISTS (
    SELECT 1 FROM public.room_bookings
    WHERE room_id = v_room_id AND owner_id = p_owner_id
      AND (
        status = 'CONFIRMED'
        OR (status = 'PENDING_PAYMENT' AND expires_at > pg_catalog.now())
      )
  ) THEN
    UPDATE public.rooms
    SET status = 'AVAILABLE'
    WHERE id = v_room_id AND owner_id = p_owner_id AND status = 'OCCUPIED';
  END IF;

  RETURN v_event_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.terminate_rental_contract(
  p_contract_id UUID,
  p_effective_date DATE,
  p_reason TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_id UUID := auth.uid();
BEGIN
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  RETURN public._change_contract_status(
    v_owner_id, p_contract_id, p_effective_date, p_reason,
    v_owner_id, 'TERMINATED', NULL
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_rental_contract(
  p_contract_id UUID,
  p_reason TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_id UUID := auth.uid();
BEGIN
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  RETURN public._change_contract_status(
    v_owner_id, p_contract_id, public._owner_local_date(v_owner_id),
    p_reason, v_owner_id, 'CANCELLED', NULL
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.schedule_rental_contract_termination(
  p_contract_id UUID,
  p_effective_date DATE,
  p_reason TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_id UUID := auth.uid();
  v_room_id UUID;
  v_initial_room_id UUID;
  v_contract_start DATE;
  v_status TEXT;
  v_today DATE;
  v_schedule_id UUID;
  v_previous_date DATE;
BEGIN
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  IF p_effective_date IS NULL THEN
    RAISE EXCEPTION 'Scheduled termination date is required';
  END IF;

  SELECT room_id INTO v_room_id
  FROM public.rental_contracts
  WHERE id = p_contract_id AND owner_id = v_owner_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Contract not found';
  END IF;
  v_initial_room_id := v_room_id;

  PERFORM 1
  FROM public.rooms
  WHERE id = v_room_id AND owner_id = v_owner_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Contract room not found';
  END IF;

  SELECT start_date, status, room_id
    INTO v_contract_start, v_status, v_room_id
  FROM public.rental_contracts
  WHERE id = p_contract_id AND owner_id = v_owner_id
  FOR UPDATE;
  IF NOT FOUND OR v_status <> 'ACTIVE' THEN
    RAISE EXCEPTION 'Active contract not found';
  END IF;
  IF v_room_id <> v_initial_room_id THEN
    RAISE EXCEPTION 'Contract room changed; retry scheduling';
  END IF;

  v_today := public._owner_local_date(v_owner_id);
  IF p_effective_date <= v_today OR p_effective_date < v_contract_start THEN
    RAISE EXCEPTION 'Scheduled date must be in the future and not before contract start';
  END IF;

  SELECT id, effective_date
    INTO v_schedule_id, v_previous_date
  FROM public.contract_termination_schedules
  WHERE contract_id = p_contract_id
    AND owner_id = v_owner_id
    AND status = 'SCHEDULED'
  FOR UPDATE;

  IF FOUND THEN
    IF v_previous_date = p_effective_date THEN
      RETURN v_schedule_id;
    END IF;

    UPDATE public.contract_termination_schedules
    SET effective_date = p_effective_date,
        reason = NULLIF(pg_catalog.btrim(p_reason), ''),
        next_attempt_at = pg_catalog.now(),
        last_error_code = NULL,
        updated_at = pg_catalog.now()
    WHERE id = v_schedule_id AND owner_id = v_owner_id;

    INSERT INTO public.contract_termination_schedule_events (
      owner_id, schedule_id, event_type, previous_effective_date,
      effective_date, reason, idempotency_key, actor_id
    )
    VALUES (
      v_owner_id, v_schedule_id, 'RESCHEDULED', v_previous_date,
      p_effective_date, NULLIF(pg_catalog.btrim(p_reason), ''),
      'reschedule:' || v_schedule_id::TEXT || ':' || pg_catalog.gen_random_uuid()::TEXT,
      v_owner_id
    )
    ON CONFLICT (owner_id, idempotency_key) DO NOTHING;

    RETURN v_schedule_id;
  END IF;

  INSERT INTO public.contract_termination_schedules (
    owner_id, contract_id, effective_date, reason, idempotency_key, created_by
  )
  VALUES (
    v_owner_id, p_contract_id, p_effective_date,
    NULLIF(pg_catalog.btrim(p_reason), ''),
    'schedule:' || p_contract_id::TEXT || ':' || pg_catalog.gen_random_uuid()::TEXT,
    v_owner_id
  )
  RETURNING id INTO v_schedule_id;

  INSERT INTO public.contract_termination_schedule_events (
    owner_id, schedule_id, event_type, effective_date,
    reason, idempotency_key, actor_id
  )
  VALUES (
    v_owner_id, v_schedule_id, 'SCHEDULED', p_effective_date,
    NULLIF(pg_catalog.btrim(p_reason), ''),
    'schedule-event:' || v_schedule_id::TEXT || ':created',
    v_owner_id
  );

  RETURN v_schedule_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_scheduled_contract_termination(
  p_schedule_id UUID,
  p_reason TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_id UUID := auth.uid();
  v_contract_id UUID;
  v_room_id UUID;
  v_effective_date DATE;
  v_status TEXT;
BEGIN
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT contract_id, effective_date, status
    INTO v_contract_id, v_effective_date, v_status
  FROM public.contract_termination_schedules
  WHERE id = p_schedule_id AND owner_id = v_owner_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Scheduled termination not found';
  END IF;
  IF v_status = 'CANCELLED' THEN
    RETURN p_schedule_id;
  END IF;
  IF v_status <> 'SCHEDULED' THEN
    RAISE EXCEPTION 'Scheduled termination can no longer be cancelled';
  END IF;

  SELECT room_id INTO v_room_id
  FROM public.rental_contracts
  WHERE id = v_contract_id AND owner_id = v_owner_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Contract not found';
  END IF;

  PERFORM 1
  FROM public.rooms
  WHERE id = v_room_id AND owner_id = v_owner_id
  FOR UPDATE;

  SELECT effective_date, status
    INTO v_effective_date, v_status
  FROM public.contract_termination_schedules
  WHERE id = p_schedule_id AND owner_id = v_owner_id
  FOR UPDATE;
  IF NOT FOUND OR v_status <> 'SCHEDULED' THEN
    IF v_status = 'CANCELLED' THEN
      RETURN p_schedule_id;
    END IF;
    RAISE EXCEPTION 'Scheduled termination can no longer be cancelled';
  END IF;

  UPDATE public.contract_termination_schedules
  SET status = 'CANCELLED',
      reason = COALESCE(NULLIF(pg_catalog.btrim(p_reason), ''), reason),
      updated_at = pg_catalog.now()
  WHERE id = p_schedule_id
    AND owner_id = v_owner_id
    AND status = 'SCHEDULED';

  INSERT INTO public.contract_termination_schedule_events (
    owner_id, schedule_id, event_type, previous_effective_date,
    reason, idempotency_key, actor_id
  )
  VALUES (
    v_owner_id, p_schedule_id, 'CANCELLED', v_effective_date,
    NULLIF(pg_catalog.btrim(p_reason), ''),
    'cancel-schedule:' || p_schedule_id::TEXT,
    v_owner_id
  )
  ON CONFLICT (owner_id, idempotency_key) DO NOTHING;

  RETURN p_schedule_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.run_due_contract_terminations()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_candidate RECORD;
  v_schedule RECORD;
  v_room_id UUID;
  v_today DATE;
  v_event_id UUID;
  v_processed INTEGER := 0;
  v_executed INTEGER := 0;
  v_failed INTEGER := 0;
  v_error_code TEXT;
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'Service role required';
  END IF;

  FOR v_candidate IN
    SELECT schedule.id, schedule.owner_id, schedule.contract_id
    FROM public.contract_termination_schedules AS schedule
    WHERE schedule.status = 'SCHEDULED'
      AND schedule.next_attempt_at <= pg_catalog.now()
    ORDER BY schedule.effective_date, schedule.id
  LOOP
    SELECT contract.room_id INTO v_room_id
    FROM public.rental_contracts AS contract
    WHERE contract.id = v_candidate.contract_id
      AND contract.owner_id = v_candidate.owner_id;
    IF NOT FOUND THEN
      CONTINUE;
    END IF;

    PERFORM 1
    FROM public.rooms
    WHERE id = v_room_id AND owner_id = v_candidate.owner_id
    FOR UPDATE SKIP LOCKED;
    IF NOT FOUND THEN
      CONTINUE;
    END IF;

    SELECT schedule.*
      INTO v_schedule
    FROM public.contract_termination_schedules AS schedule
    WHERE schedule.id = v_candidate.id
      AND schedule.owner_id = v_candidate.owner_id
      AND schedule.status = 'SCHEDULED'
      AND schedule.next_attempt_at <= pg_catalog.now()
    FOR UPDATE SKIP LOCKED;
    IF NOT FOUND THEN
      CONTINUE;
    END IF;

    SELECT (pg_catalog.now() AT TIME ZONE COALESCE(settings.timezone, 'Asia/Jakarta'))::DATE
      INTO v_today
    FROM (SELECT 1) AS one
    LEFT JOIN public.owner_settings AS settings
      ON settings.owner_id = v_schedule.owner_id;
    IF v_schedule.effective_date > v_today THEN
      CONTINUE;
    END IF;

    v_processed := v_processed + 1;
    BEGIN
      v_event_id := public._change_contract_status(
        v_schedule.owner_id,
        v_schedule.contract_id,
        v_schedule.effective_date,
        v_schedule.reason,
        v_schedule.created_by,
        'TERMINATED',
        v_schedule.id
      );
      UPDATE public.contract_termination_schedules
      SET status = 'EXECUTED',
          termination_event_id = v_event_id,
          last_attempt_at = pg_catalog.now(),
          last_error_code = NULL,
          updated_at = pg_catalog.now()
      WHERE id = v_schedule.id AND owner_id = v_schedule.owner_id;

      INSERT INTO public.contract_termination_schedule_events (
        owner_id, schedule_id, event_type, effective_date,
        reason, idempotency_key, actor_id
      )
      VALUES (
        v_schedule.owner_id, v_schedule.id, 'EXECUTED',
        v_schedule.effective_date, v_schedule.reason,
        'executed:' || v_schedule.id::TEXT,
        v_schedule.created_by
      )
      ON CONFLICT (owner_id, idempotency_key) DO NOTHING;
      v_executed := v_executed + 1;
    EXCEPTION WHEN OTHERS THEN
      GET STACKED DIAGNOSTICS v_error_code = RETURNED_SQLSTATE;
      UPDATE public.contract_termination_schedules
      SET attempt_count = attempt_count + 1,
          last_attempt_at = pg_catalog.now(),
          next_attempt_at = pg_catalog.now()
            + pg_catalog.make_interval(secs => LEAST(3600, 60 * (attempt_count + 1))),
          last_error_code = v_error_code,
          updated_at = pg_catalog.now()
      WHERE id = v_schedule.id AND owner_id = v_schedule.owner_id;

      INSERT INTO public.contract_termination_schedule_events (
        owner_id, schedule_id, event_type, effective_date,
        error_code, idempotency_key, actor_id
      )
      SELECT
        v_schedule.owner_id, v_schedule.id, 'FAILED',
        v_schedule.effective_date, v_error_code,
        'failed:' || v_schedule.id::TEXT || ':' || (v_schedule.attempt_count + 1)::TEXT,
        v_schedule.created_by
      ON CONFLICT (owner_id, idempotency_key) DO NOTHING;
      v_failed := v_failed + 1;
    END;
  END LOOP;

  RETURN pg_catalog.jsonb_build_object(
    'processed', v_processed,
    'executed', v_executed,
    'failed', v_failed
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.generate_rental_invoices(p_billing_period DATE)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_id UUID := auth.uid();
  v_contract RECORD;
  v_end_date DATE;
  v_period_end DATE;
  v_billable_start DATE;
  v_amount NUMERIC;
  v_due_date DATE;
  v_invoice_id UUID;
  v_created_count INTEGER := 0;
  v_skipped INTEGER := 0;
  v_row_count INTEGER;
BEGIN
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  IF p_billing_period IS NULL OR EXTRACT(DAY FROM p_billing_period) <> 1 THEN
    RAISE EXCEPTION 'Billing period must be the first day of a month';
  END IF;

  v_period_end := (p_billing_period + INTERVAL '1 month - 1 day')::DATE;

  FOR v_contract IN
    SELECT contract.id, contract.start_date, contract.end_date,
      contract.monthly_price, contract.payment_due_day, contract.status
    FROM public.rental_contracts AS contract
    WHERE contract.owner_id = v_owner_id
      AND contract.status IN ('ACTIVE', 'COMPLETED')
      AND contract.start_date <= v_period_end
    ORDER BY contract.id
    FOR UPDATE OF contract
  LOOP
    v_end_date := v_contract.end_date;

    SELECT event.effective_date
      INTO v_end_date
    FROM public.contract_termination_events AS event
    WHERE event.owner_id = v_owner_id
      AND event.contract_id = v_contract.id
      AND event.event_type = 'TERMINATED'
    ORDER BY event.created_at DESC
    LIMIT 1;
    IF NOT FOUND THEN
      v_end_date := v_contract.end_date;
    END IF;

    IF v_contract.status = 'ACTIVE' THEN
      SELECT schedule.effective_date
        INTO v_end_date
      FROM public.contract_termination_schedules AS schedule
      WHERE schedule.owner_id = v_owner_id
        AND schedule.contract_id = v_contract.id
        AND schedule.status = 'SCHEDULED';
      IF NOT FOUND THEN
        v_end_date := v_contract.end_date;
      END IF;
    END IF;
    IF v_contract.status = 'COMPLETED' AND v_end_date IS NULL THEN
      v_end_date := public._owner_local_date(v_owner_id);
    END IF;

    IF p_billing_period > COALESCE(v_end_date, v_period_end) THEN
      v_skipped := v_skipped + 1;
      CONTINUE;
    END IF;

    v_amount := v_contract.monthly_price;
    IF v_end_date IS NOT NULL AND v_end_date < v_period_end THEN
      v_billable_start := GREATEST(v_contract.start_date, p_billing_period);
      IF v_end_date < v_billable_start THEN
        v_skipped := v_skipped + 1;
        CONTINUE;
      END IF;
      v_amount := pg_catalog.round(
        v_contract.monthly_price
        * (v_end_date - v_billable_start + 1)
        / (v_period_end - p_billing_period + 1),
        0
      );
    END IF;

    IF v_amount <= 0 THEN
      v_skipped := v_skipped + 1;
      CONTINUE;
    END IF;

    v_due_date := pg_catalog.make_date(
      EXTRACT(YEAR FROM p_billing_period)::INTEGER,
      EXTRACT(MONTH FROM p_billing_period)::INTEGER,
      LEAST(
        v_contract.payment_due_day,
        EXTRACT(DAY FROM v_period_end)::INTEGER
      )
    );
    v_invoice_id := pg_catalog.gen_random_uuid();

    INSERT INTO public.rental_invoices (
      id, owner_id, contract_id, invoice_number, billing_period,
      due_date, amount, status
    )
    VALUES (
      v_invoice_id,
      v_owner_id,
      v_contract.id,
      'INV-' || TO_CHAR(p_billing_period, 'YYYYMM') || '-'
        || UPPER(LEFT(v_invoice_id::TEXT, 8)),
      p_billing_period,
      v_due_date,
      v_amount,
      'UNPAID'
    )
    ON CONFLICT (contract_id, billing_period) DO NOTHING;

    GET DIAGNOSTICS v_row_count = ROW_COUNT;
    IF v_row_count = 0 THEN
      v_skipped := v_skipped + 1;
    ELSE
      v_created_count := v_created_count + 1;
    END IF;
  END LOOP;

  RETURN pg_catalog.jsonb_build_object(
    'created_count', v_created_count,
    'skipped_count', v_skipped
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.apply_tenant_credit(
  p_invoice_id UUID,
  p_amount NUMERIC,
  p_idempotency_key TEXT,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_id UUID := auth.uid();
  v_tenant_id UUID;
  v_contract_id UUID;
  v_invoice_amount NUMERIC;
  v_invoice_status TEXT;
  v_obligation NUMERIC;
  v_cash NUMERIC;
  v_applied NUMERIC;
  v_balance NUMERIC;
  v_entry_id UUID;
  v_existing RECORD;
BEGIN
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 OR p_idempotency_key IS NULL OR p_idempotency_key = '' THEN
    RAISE EXCEPTION 'Invalid credit application';
  END IF;

  SELECT id, entry_type, amount, invoice_id
    INTO v_existing
  FROM public.tenant_credit_ledger
  WHERE owner_id = v_owner_id AND idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF v_existing.entry_type <> 'APPLY'
       OR v_existing.invoice_id <> p_invoice_id
       OR v_existing.amount <> p_amount THEN
      RAISE EXCEPTION 'Idempotency key was already used';
    END IF;
    RETURN pg_catalog.jsonb_build_object(
      'success', TRUE, 'entry_id', v_existing.id, 'amount', v_existing.amount
    );
  END IF;

  SELECT contract.tenant_id, contract.id
    INTO v_tenant_id, v_contract_id
  FROM public.rental_invoices AS invoice
  JOIN public.rental_contracts AS contract
    ON contract.id = invoice.contract_id
   AND contract.owner_id = invoice.owner_id
  WHERE invoice.id = p_invoice_id
    AND invoice.owner_id = v_owner_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invoice not found';
  END IF;

  PERFORM 1
  FROM public.tenants
  WHERE id = v_tenant_id AND owner_id = v_owner_id
  FOR UPDATE;

  SELECT amount, status INTO v_invoice_amount, v_invoice_status
  FROM public.rental_invoices
  WHERE id = p_invoice_id AND owner_id = v_owner_id
  FOR UPDATE;
  IF NOT FOUND OR v_invoice_status NOT IN ('UNPAID', 'PARTIAL') THEN
    RAISE EXCEPTION 'Invoice cannot receive credit';
  END IF;

  SELECT id, entry_type, amount, invoice_id
    INTO v_existing
  FROM public.tenant_credit_ledger
  WHERE owner_id = v_owner_id AND idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF v_existing.entry_type <> 'APPLY'
       OR v_existing.invoice_id <> p_invoice_id
       OR v_existing.amount <> p_amount THEN
      RAISE EXCEPTION 'Idempotency key was already used';
    END IF;
    RETURN pg_catalog.jsonb_build_object(
      'success', TRUE, 'entry_id', v_existing.id, 'amount', v_existing.amount
    );
  END IF;

  v_balance := public._tenant_credit_balance(v_owner_id, v_tenant_id);
  v_obligation := v_invoice_amount + COALESCE((
    SELECT SUM(adjustment.amount)
    FROM public.rental_invoice_adjustments AS adjustment
    WHERE adjustment.owner_id = v_owner_id
      AND adjustment.invoice_id = p_invoice_id
  ), 0);
  SELECT COALESCE(SUM(payment.amount), 0)
    INTO v_cash
  FROM public.rental_invoice_payments AS payment
  WHERE payment.owner_id = v_owner_id AND payment.invoice_id = p_invoice_id;
  v_applied := public._invoice_credit_applied(v_owner_id, p_invoice_id);

  IF p_amount > v_balance THEN
    RAISE EXCEPTION 'Credit amount exceeds available tenant credit';
  END IF;
  IF p_amount > GREATEST(v_obligation - v_cash - v_applied, 0) THEN
    RAISE EXCEPTION 'Credit amount exceeds invoice balance';
  END IF;

  INSERT INTO public.tenant_credit_ledger (
    owner_id, tenant_id, entry_type, amount, invoice_id, contract_id,
    idempotency_key, actor_id, notes
  )
  VALUES (
    v_owner_id, v_tenant_id, 'APPLY', p_amount, p_invoice_id, v_contract_id,
    p_idempotency_key, v_owner_id, NULLIF(pg_catalog.btrim(p_notes), '')
  )
  RETURNING id INTO v_entry_id;

  IF v_cash + v_applied + p_amount >= v_obligation THEN
    UPDATE public.rental_invoices
    SET status = 'PAID', updated_at = pg_catalog.now()
    WHERE id = p_invoice_id AND owner_id = v_owner_id;
  ELSE
    UPDATE public.rental_invoices
    SET status = 'PARTIAL', updated_at = pg_catalog.now()
    WHERE id = p_invoice_id AND owner_id = v_owner_id;
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE, 'entry_id', v_entry_id, 'amount', p_amount,
    'remaining_credit', v_balance - p_amount
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.refund_tenant_credit(
  p_tenant_id UUID,
  p_amount NUMERIC,
  p_idempotency_key TEXT,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_id UUID := auth.uid();
  v_balance NUMERIC;
  v_entry_id UUID;
  v_existing RECORD;
BEGIN
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 OR p_idempotency_key IS NULL OR p_idempotency_key = '' THEN
    RAISE EXCEPTION 'Invalid credit refund';
  END IF;

  SELECT id, entry_type, amount, tenant_id
    INTO v_existing
  FROM public.tenant_credit_ledger
  WHERE owner_id = v_owner_id AND idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF v_existing.entry_type <> 'REFUND'
       OR v_existing.tenant_id <> p_tenant_id
       OR v_existing.amount <> p_amount THEN
      RAISE EXCEPTION 'Idempotency key was already used';
    END IF;
    RETURN pg_catalog.jsonb_build_object(
      'success', TRUE, 'entry_id', v_existing.id, 'amount', v_existing.amount
    );
  END IF;

  PERFORM 1
  FROM public.tenants
  WHERE id = p_tenant_id AND owner_id = v_owner_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tenant not found';
  END IF;

  SELECT id, entry_type, amount, tenant_id
    INTO v_existing
  FROM public.tenant_credit_ledger
  WHERE owner_id = v_owner_id AND idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF v_existing.entry_type <> 'REFUND'
       OR v_existing.tenant_id <> p_tenant_id
       OR v_existing.amount <> p_amount THEN
      RAISE EXCEPTION 'Idempotency key was already used';
    END IF;
    RETURN pg_catalog.jsonb_build_object(
      'success', TRUE, 'entry_id', v_existing.id, 'amount', v_existing.amount
    );
  END IF;

  v_balance := public._tenant_credit_balance(v_owner_id, p_tenant_id);
  IF p_amount > v_balance THEN
    RAISE EXCEPTION 'Refund amount exceeds available tenant credit';
  END IF;

  INSERT INTO public.tenant_credit_ledger (
    owner_id, tenant_id, entry_type, amount, idempotency_key, actor_id, notes
  )
  VALUES (
    v_owner_id, p_tenant_id, 'REFUND', p_amount, p_idempotency_key,
    v_owner_id, NULLIF(pg_catalog.btrim(p_notes), '')
  )
  RETURNING id INTO v_entry_id;

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE, 'entry_id', v_entry_id, 'amount', p_amount,
    'remaining_credit', v_balance - p_amount
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.create_invoice_payment(
  p_invoice_id UUID,
  p_amount NUMERIC,
  p_payment_date DATE,
  p_payment_method TEXT,
  p_reference_number TEXT DEFAULT NULL,
  p_proof_path TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_id UUID := auth.uid();
  v_invoice_amount NUMERIC;
  v_invoice_status TEXT;
  v_obligation NUMERIC;
  v_paid_amount NUMERIC;
  v_applied_credit NUMERIC;
  v_remaining_amount NUMERIC;
  v_new_status TEXT;
  v_payment_id UUID;
  v_payment_number TEXT;
BEGIN
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be greater than zero';
  END IF;
  IF p_payment_method IS NULL
     OR p_payment_method NOT IN ('CASH', 'TRANSFER', 'QRIS') THEN
    RAISE EXCEPTION 'Invalid payment method';
  END IF;

  SELECT amount, status INTO v_invoice_amount, v_invoice_status
  FROM public.rental_invoices
  WHERE id = p_invoice_id AND owner_id = v_owner_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invoice not found';
  END IF;
  IF v_invoice_status NOT IN ('UNPAID', 'PARTIAL') THEN
    RAISE EXCEPTION 'Invoice cannot receive payments';
  END IF;

  v_obligation := v_invoice_amount + COALESCE((
    SELECT SUM(adjustment.amount)
    FROM public.rental_invoice_adjustments AS adjustment
    WHERE adjustment.owner_id = v_owner_id
      AND adjustment.invoice_id = p_invoice_id
  ), 0);
  SELECT COALESCE(SUM(payment.amount), 0)
    INTO v_paid_amount
  FROM public.rental_invoice_payments AS payment
  WHERE payment.invoice_id = p_invoice_id AND payment.owner_id = v_owner_id;
  v_applied_credit := public._invoice_credit_applied(v_owner_id, p_invoice_id);
  v_remaining_amount := GREATEST(v_obligation - v_paid_amount - v_applied_credit, 0);

  IF p_amount > v_remaining_amount THEN
    RAISE EXCEPTION 'Payment exceeds remaining invoice amount';
  END IF;

  v_payment_id := pg_catalog.gen_random_uuid();
  v_payment_number :=
    'PAY-' || TO_CHAR(COALESCE(p_payment_date, public._owner_local_date(v_owner_id)), 'YYYYMMDD')
    || '-' || UPPER(LEFT(v_payment_id::TEXT, 8));

  INSERT INTO public.rental_invoice_payments (
    id, owner_id, invoice_id, payment_number, amount, payment_date,
    payment_method, reference_number, proof_path, notes
  )
  VALUES (
    v_payment_id, v_owner_id, p_invoice_id, v_payment_number, p_amount,
    COALESCE(p_payment_date, public._owner_local_date(v_owner_id)),
    p_payment_method, p_reference_number, p_proof_path, p_notes
  );

  IF v_paid_amount + p_amount + v_applied_credit >= v_obligation THEN
    v_new_status := 'PAID';
  ELSE
    v_new_status := 'PARTIAL';
  END IF;
  UPDATE public.rental_invoices
  SET status = v_new_status, updated_at = pg_catalog.now()
  WHERE id = p_invoice_id AND owner_id = v_owner_id;

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'payment_id', v_payment_id,
    'payment_number', v_payment_number,
    'invoice_status', v_new_status,
    'paid_amount', v_paid_amount + p_amount,
    'remaining_amount', GREATEST(v_remaining_amount - p_amount, 0)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.generate_rental_invoices(DATE) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.apply_tenant_credit(UUID, NUMERIC, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.refund_tenant_credit(UUID, NUMERIC, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_invoice_payment(UUID, NUMERIC, DATE, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_rental_invoices(DATE) TO authenticated;
GRANT EXECUTE ON FUNCTION public.apply_tenant_credit(UUID, NUMERIC, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.refund_tenant_credit(UUID, NUMERIC, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_invoice_payment(UUID, NUMERIC, DATE, TEXT, TEXT, TEXT, TEXT) TO authenticated;
REVOKE ALL ON FUNCTION public.create_rental_contract(UUID, UUID, DATE, DATE, NUMERIC, INTEGER) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_rental_contract(UUID, UUID, UUID, DATE, DATE, NUMERIC, INTEGER) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public._change_contract_status(UUID, UUID, DATE, TEXT, UUID, TEXT, UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.terminate_rental_contract(UUID, DATE, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cancel_rental_contract(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.schedule_rental_contract_termination(UUID, DATE, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cancel_scheduled_contract_termination(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.run_due_contract_terminations() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_rental_contract(UUID, UUID, DATE, DATE, NUMERIC, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_rental_contract(UUID, UUID, UUID, DATE, DATE, NUMERIC, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.terminate_rental_contract(UUID, DATE, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_rental_contract(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.schedule_rental_contract_termination(UUID, DATE, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_scheduled_contract_termination(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.run_due_contract_terminations() TO service_role;
