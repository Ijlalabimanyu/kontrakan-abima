-- Additive financial integrity and scheduled-termination retirement.
-- Apply only after confirming the deployed 013 baseline and reviewing 014.

ALTER TABLE public.rental_invoice_payments
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS rental_invoice_payments_owner_idempotency_uidx
  ON public.rental_invoice_payments(owner_id, idempotency_key);

ALTER TABLE public.tenant_credit_ledger
  ADD COLUMN IF NOT EXISTS refund_type TEXT,
  ADD COLUMN IF NOT EXISTS refund_date DATE,
  ADD COLUMN IF NOT EXISTS refund_payment_method TEXT,
  ADD COLUMN IF NOT EXISTS refund_reference_number TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint
    WHERE conname = 'tenant_credit_ledger_refund_metadata_check'
      AND conrelid = 'public.tenant_credit_ledger'::pg_catalog.regclass
  ) THEN
    ALTER TABLE public.tenant_credit_ledger
      ADD CONSTRAINT tenant_credit_ledger_refund_metadata_check CHECK (
        (
          refund_type IS NULL
          AND refund_date IS NULL
          AND refund_payment_method IS NULL
          AND refund_reference_number IS NULL
        )
        OR (
          entry_type = 'REFUND'
          AND refund_type = 'CREDIT_ADJUSTMENT'
          AND refund_date IS NULL
          AND refund_payment_method IS NULL
          AND refund_reference_number IS NULL
        )
        OR (
          entry_type = 'REFUND'
          AND refund_type = 'CASH_REFUND'
          AND refund_date IS NOT NULL
          AND refund_payment_method IS NOT NULL
          AND refund_payment_method IN ('CASH', 'TRANSFER', 'QRIS')
        )
      );
  END IF;
END;
$$;

ALTER TABLE public.expenses
  ADD COLUMN IF NOT EXISTS source_credit_ledger_id UUID;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint
    WHERE conname = 'expenses_credit_refund_ledger_owner_fk'
      AND conrelid = 'public.expenses'::pg_catalog.regclass
  ) THEN
    ALTER TABLE public.expenses
      ADD CONSTRAINT expenses_credit_refund_ledger_owner_fk
      FOREIGN KEY (source_credit_ledger_id, owner_id)
      REFERENCES public.tenant_credit_ledger(id, owner_id);
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS expenses_credit_refund_ledger_uidx
  ON public.expenses(source_credit_ledger_id)
  WHERE source_credit_ledger_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public._guard_credit_refund_expense()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_ledger_entry RECORD;
  v_allowed_entry TEXT;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.source_credit_ledger_id IS NOT NULL THEN
      RAISE EXCEPTION 'Credit refund expenses are immutable';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.source_credit_ledger_id IS NOT NULL THEN
    RAISE EXCEPTION 'Credit refund expenses are immutable';
  END IF;

  IF NEW.source_credit_ledger_id IS NOT NULL THEN
    v_allowed_entry := pg_catalog.current_setting(
      'app.credit_refund_entry_id',
      TRUE
    );
    IF v_allowed_entry IS DISTINCT FROM NEW.source_credit_ledger_id::TEXT
       OR auth.uid() IS DISTINCT FROM NEW.owner_id THEN
      RAISE EXCEPTION 'Credit refund expenses can only be recorded by the refund RPC';
    END IF;

    SELECT entry_type, amount, refund_type, refund_date,
      refund_payment_method, refund_reference_number, notes
      INTO v_ledger_entry
    FROM public.tenant_credit_ledger
    WHERE id = NEW.source_credit_ledger_id
      AND owner_id = NEW.owner_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Credit refund ledger entry not found';
    END IF;
    IF v_ledger_entry.entry_type IS DISTINCT FROM 'REFUND'
       OR v_ledger_entry.refund_type IS DISTINCT FROM 'CASH_REFUND'
       OR v_ledger_entry.amount <> NEW.amount
       OR v_ledger_entry.refund_date <> NEW.expense_date
       OR v_ledger_entry.refund_payment_method <> NEW.payment_method
       OR v_ledger_entry.refund_reference_number IS DISTINCT FROM NEW.reference_number
       OR v_ledger_entry.notes IS DISTINCT FROM NEW.notes THEN
      RAISE EXCEPTION 'Credit refund expense does not match its ledger entry';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS expenses_credit_refund_immutable
  ON public.expenses;
CREATE TRIGGER expenses_credit_refund_immutable
  BEFORE INSERT OR UPDATE OR DELETE ON public.expenses
  FOR EACH ROW
  EXECUTE FUNCTION public._guard_credit_refund_expense();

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
  v_existing RECORD;
  v_notes TEXT := NULLIF(pg_catalog.btrim(p_notes), '');
BEGIN
  IF p_owner_id IS NULL OR p_actor_id IS NULL
     OR p_idempotency_key IS NULL OR p_idempotency_key = ''
     OR p_amount IS NULL OR p_amount <= 0
     OR p_amount <> pg_catalog.round(p_amount, 2) THEN
    RAISE EXCEPTION 'Invalid credit reversal';
  END IF;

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

  SELECT id, entry_type, amount, reverses_entry_id, notes, actor_id
    INTO v_existing
  FROM public.tenant_credit_ledger
  WHERE owner_id = p_owner_id
    AND idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF v_existing.entry_type <> 'REVERSAL'
       OR v_existing.reverses_entry_id <> p_entry_id
       OR v_existing.amount <> p_amount
       OR v_existing.notes IS DISTINCT FROM v_notes
       OR v_existing.actor_id <> p_actor_id THEN
      RAISE EXCEPTION 'Idempotency key was already used';
    END IF;
    RETURN v_existing.id;
  END IF;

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

  IF p_amount > v_entry_amount - v_reversed THEN
    RAISE EXCEPTION 'Invalid credit reversal amount';
  END IF;

  INSERT INTO public.tenant_credit_ledger (
    owner_id, tenant_id, entry_type, amount, reverses_entry_id,
    idempotency_key, actor_id, notes
  )
  VALUES (
    p_owner_id, v_tenant_id, 'REVERSAL', p_amount, p_entry_id,
    p_idempotency_key, p_actor_id, v_notes
  )
  ON CONFLICT (owner_id, idempotency_key) DO NOTHING
  RETURNING id INTO v_id;

  IF v_id IS NULL THEN
    SELECT id, entry_type, amount, reverses_entry_id, notes, actor_id
      INTO v_existing
    FROM public.tenant_credit_ledger
    WHERE owner_id = p_owner_id
      AND idempotency_key = p_idempotency_key;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Credit reversal idempotency entry not found';
    END IF;
    IF v_existing.entry_type <> 'REVERSAL'
       OR v_existing.reverses_entry_id <> p_entry_id
       OR v_existing.amount <> p_amount
       OR v_existing.notes IS DISTINCT FROM v_notes
       OR v_existing.actor_id <> p_actor_id THEN
      RAISE EXCEPTION 'Idempotency key was already used';
    END IF;
    RETURN v_existing.id;
  END IF;

  RETURN v_id;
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
  v_billable_end DATE;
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

    IF v_contract.status = 'COMPLETED'
       AND (
         v_end_date IS NULL
         OR v_end_date > public._owner_local_date(v_owner_id)
       ) THEN
      v_skipped := v_skipped + 1;
      CONTINUE;
    END IF;

    v_billable_start := GREATEST(v_contract.start_date, p_billing_period);
    v_billable_end := LEAST(COALESCE(v_end_date, v_period_end), v_period_end);
    IF v_billable_end < v_billable_start THEN
      v_skipped := v_skipped + 1;
      CONTINUE;
    END IF;

    v_amount := pg_catalog.round(
      v_contract.monthly_price
      * (v_billable_end - v_billable_start + 1)
      / (v_period_end - p_billing_period + 1),
      0
    );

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
      'INV-' || pg_catalog.to_char(p_billing_period, 'YYYYMM') || '-'
        || pg_catalog.upper(pg_catalog.left(v_invoice_id::TEXT, 8)),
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

CREATE OR REPLACE FUNCTION public.process_tenant_credit_refund(
  p_tenant_id UUID,
  p_amount NUMERIC,
  p_refund_type TEXT,
  p_idempotency_key TEXT,
  p_refund_date DATE DEFAULT NULL,
  p_payment_method TEXT DEFAULT NULL,
  p_reference_number TEXT DEFAULT NULL,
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
  v_reference_number TEXT := NULLIF(pg_catalog.btrim(p_reference_number), '');
  v_notes TEXT := NULLIF(pg_catalog.btrim(p_notes), '');
  v_expense_number TEXT;
BEGIN
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0
     OR p_amount <> pg_catalog.round(p_amount, 2)
     OR p_idempotency_key IS NULL OR p_idempotency_key = ''
     OR p_refund_type IS NULL
     OR p_refund_type NOT IN ('CASH_REFUND', 'CREDIT_ADJUSTMENT') THEN
    RAISE EXCEPTION 'Invalid credit refund';
  END IF;
  IF p_refund_type = 'CASH_REFUND' THEN
    IF p_refund_date IS NULL
       OR p_payment_method IS NULL
       OR p_payment_method NOT IN ('CASH', 'TRANSFER', 'QRIS')
       OR pg_catalog.length(COALESCE(v_reference_number, '')) > 100 THEN
      RAISE EXCEPTION 'Cash refund date and payment method are required';
    END IF;
  ELSIF p_refund_date IS NOT NULL
     OR p_payment_method IS NOT NULL
     OR v_reference_number IS NOT NULL THEN
    RAISE EXCEPTION 'Credit adjustment cannot contain cash refund metadata';
  END IF;
  IF pg_catalog.length(COALESCE(v_notes, '')) > 500 THEN
    RAISE EXCEPTION 'Refund notes are too long';
  END IF;

  PERFORM 1
  FROM public.tenants
  WHERE id = p_tenant_id AND owner_id = v_owner_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tenant not found';
  END IF;

  SELECT id, entry_type, amount, tenant_id, refund_type, refund_date,
    refund_payment_method, refund_reference_number, notes
    INTO v_existing
  FROM public.tenant_credit_ledger
  WHERE owner_id = v_owner_id
    AND idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF v_existing.entry_type <> 'REFUND'
       OR v_existing.tenant_id <> p_tenant_id
       OR v_existing.amount <> p_amount
       OR v_existing.refund_type IS DISTINCT FROM p_refund_type
       OR v_existing.refund_date IS DISTINCT FROM p_refund_date
       OR v_existing.refund_payment_method IS DISTINCT FROM p_payment_method
       OR v_existing.refund_reference_number IS DISTINCT FROM v_reference_number
       OR v_existing.notes IS DISTINCT FROM v_notes THEN
      RAISE EXCEPTION 'Idempotency key was already used';
    END IF;
    v_balance := public._tenant_credit_balance(v_owner_id, p_tenant_id);
    RETURN pg_catalog.jsonb_build_object(
      'success', TRUE, 'entry_id', v_existing.id, 'amount', v_existing.amount,
      'refund_type', v_existing.refund_type, 'remaining_credit', v_balance
    );
  END IF;

  v_balance := public._tenant_credit_balance(v_owner_id, p_tenant_id);
  IF p_amount > v_balance THEN
    RAISE EXCEPTION 'Refund amount exceeds available tenant credit';
  END IF;

  INSERT INTO public.tenant_credit_ledger (
    owner_id, tenant_id, entry_type, amount, idempotency_key, actor_id, notes,
    refund_type, refund_date, refund_payment_method, refund_reference_number
  )
  VALUES (
    v_owner_id, p_tenant_id, 'REFUND', p_amount, p_idempotency_key,
    v_owner_id, v_notes, p_refund_type,
    CASE WHEN p_refund_type = 'CASH_REFUND' THEN p_refund_date ELSE NULL END,
    CASE WHEN p_refund_type = 'CASH_REFUND' THEN p_payment_method ELSE NULL END,
    CASE WHEN p_refund_type = 'CASH_REFUND' THEN v_reference_number ELSE NULL END
  )
  ON CONFLICT (owner_id, idempotency_key) DO NOTHING
  RETURNING id INTO v_entry_id;

  IF v_entry_id IS NOT NULL AND p_refund_type = 'CASH_REFUND' THEN
    v_expense_number := 'EXP-RFND-' || v_entry_id::TEXT;
    PERFORM pg_catalog.set_config(
      'app.credit_refund_entry_id',
      v_entry_id::TEXT,
      TRUE
    );
    INSERT INTO public.expenses (
      owner_id, expense_number, category, description, amount, expense_date,
      payment_method, reference_number, notes, source_credit_ledger_id
    )
    VALUES (
      v_owner_id, v_expense_number, 'OTHER',
      'Refund tunai saldo kredit penyewa', p_amount, p_refund_date,
      p_payment_method, v_reference_number, v_notes, v_entry_id
    );
    PERFORM pg_catalog.set_config('app.credit_refund_entry_id', '', TRUE);
  END IF;

  IF v_entry_id IS NULL THEN
    SELECT id, entry_type, amount, tenant_id, refund_type, refund_date,
      refund_payment_method, refund_reference_number, notes
      INTO v_existing
    FROM public.tenant_credit_ledger
    WHERE owner_id = v_owner_id
      AND idempotency_key = p_idempotency_key;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Credit refund idempotency entry not found';
    END IF;
    IF v_existing.entry_type <> 'REFUND'
       OR v_existing.tenant_id <> p_tenant_id
       OR v_existing.amount <> p_amount
       OR v_existing.refund_type IS DISTINCT FROM p_refund_type
       OR v_existing.refund_date IS DISTINCT FROM p_refund_date
       OR v_existing.refund_payment_method IS DISTINCT FROM p_payment_method
       OR v_existing.refund_reference_number IS DISTINCT FROM v_reference_number
       OR v_existing.notes IS DISTINCT FROM v_notes THEN
      RAISE EXCEPTION 'Idempotency key was already used';
    END IF;
  END IF;

  v_balance := public._tenant_credit_balance(v_owner_id, p_tenant_id);
  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE, 'entry_id', COALESCE(v_entry_id, v_existing.id),
    'amount', p_amount, 'refund_type', p_refund_type,
    'remaining_credit', v_balance
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.create_invoice_payment(
  p_invoice_id UUID,
  p_amount NUMERIC,
  p_payment_date DATE,
  p_payment_method TEXT,
  p_idempotency_key TEXT,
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
  v_tenant_id UUID;
  v_invoice_amount NUMERIC;
  v_invoice_status TEXT;
  v_obligation NUMERIC;
  v_paid_amount NUMERIC;
  v_applied_credit NUMERIC;
  v_remaining_amount NUMERIC;
  v_new_status TEXT;
  v_payment_id UUID;
  v_payment_number TEXT;
  v_payment_date DATE;
  v_reference_number TEXT := NULLIF(pg_catalog.btrim(p_reference_number), '');
  v_notes TEXT := NULLIF(pg_catalog.btrim(p_notes), '');
  v_existing RECORD;
  v_prefix TEXT;
BEGIN
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0
     OR p_amount <> pg_catalog.round(p_amount, 2) THEN
    RAISE EXCEPTION 'Payment amount must be greater than zero with at most two decimals';
  END IF;
  IF p_payment_method IS NULL
     OR p_payment_method NOT IN ('CASH', 'TRANSFER', 'QRIS') THEN
    RAISE EXCEPTION 'Invalid payment method';
  END IF;
  IF p_idempotency_key IS NULL OR p_idempotency_key = '' THEN
    RAISE EXCEPTION 'Payment idempotency key is required';
  END IF;

  v_payment_date := COALESCE(p_payment_date, public._owner_local_date(v_owner_id));
  v_prefix := v_owner_id::TEXT || '/' || p_invoice_id::TEXT || '/';
  IF p_proof_path IS NOT NULL
     AND pg_catalog.left(p_proof_path, pg_catalog.length(v_prefix)) <> v_prefix THEN
    RAISE EXCEPTION 'Invalid payment proof path';
  END IF;

  SELECT contract.tenant_id
    INTO v_tenant_id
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
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tenant not found';
  END IF;

  SELECT amount, status
    INTO v_invoice_amount, v_invoice_status
  FROM public.rental_invoices
  WHERE id = p_invoice_id
    AND owner_id = v_owner_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invoice not found';
  END IF;

  SELECT id, invoice_id, amount, payment_date, payment_method,
    reference_number, proof_path, notes, payment_number
    INTO v_existing
  FROM public.rental_invoice_payments
  WHERE owner_id = v_owner_id
    AND idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF v_existing.invoice_id <> p_invoice_id
       OR v_existing.amount <> p_amount
       OR v_existing.payment_date <> v_payment_date
       OR v_existing.payment_method <> p_payment_method
       OR v_existing.reference_number IS DISTINCT FROM v_reference_number
       OR v_existing.proof_path IS DISTINCT FROM p_proof_path
       OR v_existing.notes IS DISTINCT FROM v_notes THEN
      RAISE EXCEPTION 'Payment idempotency key was already used';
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
    WHERE payment.owner_id = v_owner_id
      AND payment.invoice_id = p_invoice_id;
    v_applied_credit := public._invoice_credit_applied(v_owner_id, p_invoice_id);
    v_remaining_amount := GREATEST(
      v_obligation - v_paid_amount - v_applied_credit, 0
    );
    v_new_status := CASE
      WHEN v_invoice_status = 'CANCELLED' THEN 'CANCELLED'
      WHEN v_remaining_amount = 0 THEN 'PAID'
      ELSE 'PARTIAL'
    END;

    RETURN pg_catalog.jsonb_build_object(
      'success', TRUE,
      'payment_id', v_existing.id,
      'payment_number', v_existing.payment_number,
      'invoice_status', v_new_status,
      'paid_amount', v_paid_amount,
      'remaining_amount', v_remaining_amount
    );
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
  WHERE payment.owner_id = v_owner_id
    AND payment.invoice_id = p_invoice_id;
  v_applied_credit := public._invoice_credit_applied(v_owner_id, p_invoice_id);
  v_remaining_amount := GREATEST(
    v_obligation - v_paid_amount - v_applied_credit, 0
  );
  IF p_amount > v_remaining_amount THEN
    RAISE EXCEPTION 'Payment exceeds remaining invoice amount';
  END IF;

  v_payment_id := pg_catalog.gen_random_uuid();
  v_payment_number :=
    'PAY-' || pg_catalog.to_char(v_payment_date, 'YYYYMMDD')
    || '-' || pg_catalog.upper(pg_catalog.left(v_payment_id::TEXT, 8));

  INSERT INTO public.rental_invoice_payments (
    id, owner_id, invoice_id, payment_number, amount, payment_date,
    payment_method, reference_number, proof_path, notes, idempotency_key
  )
  VALUES (
    v_payment_id, v_owner_id, p_invoice_id, v_payment_number, p_amount,
    v_payment_date, p_payment_method, v_reference_number, p_proof_path,
    v_notes, p_idempotency_key
  )
  ON CONFLICT (owner_id, idempotency_key) DO NOTHING
  RETURNING id INTO v_payment_id;

  IF v_payment_id IS NULL THEN
    SELECT id, invoice_id, amount, payment_date, payment_method,
      reference_number, proof_path, notes, payment_number
      INTO v_existing
    FROM public.rental_invoice_payments
    WHERE owner_id = v_owner_id
      AND idempotency_key = p_idempotency_key;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Payment idempotency entry not found';
    END IF;
    IF v_existing.invoice_id <> p_invoice_id
       OR v_existing.amount <> p_amount
       OR v_existing.payment_date <> v_payment_date
       OR v_existing.payment_method <> p_payment_method
       OR v_existing.reference_number IS DISTINCT FROM v_reference_number
       OR v_existing.proof_path IS DISTINCT FROM p_proof_path
       OR v_existing.notes IS DISTINCT FROM v_notes THEN
      RAISE EXCEPTION 'Payment idempotency key was already used';
    END IF;

    SELECT COALESCE(SUM(payment.amount), 0)
      INTO v_paid_amount
    FROM public.rental_invoice_payments AS payment
    WHERE payment.owner_id = v_owner_id
      AND payment.invoice_id = p_invoice_id;
    v_applied_credit := public._invoice_credit_applied(v_owner_id, p_invoice_id);
    v_remaining_amount := GREATEST(
      v_obligation - v_paid_amount - v_applied_credit, 0
    );
    v_new_status := CASE
      WHEN v_invoice_status = 'CANCELLED' THEN 'CANCELLED'
      WHEN v_remaining_amount = 0 THEN 'PAID'
      ELSE 'PARTIAL'
    END;
    RETURN pg_catalog.jsonb_build_object(
      'success', TRUE,
      'payment_id', v_existing.id,
      'payment_number', v_existing.payment_number,
      'invoice_status', v_new_status,
      'paid_amount', v_paid_amount,
      'remaining_amount', v_remaining_amount
    );
  END IF;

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

REVOKE ALL ON FUNCTION public.create_invoice_payment(UUID, NUMERIC, DATE, TEXT, TEXT, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.refund_tenant_credit(UUID, NUMERIC, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.process_tenant_credit_refund(
  UUID, NUMERIC, TEXT, TEXT, DATE, TEXT, TEXT, TEXT
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.process_tenant_credit_refund(
  UUID, NUMERIC, TEXT, TEXT, DATE, TEXT, TEXT, TEXT
) TO authenticated;
REVOKE ALL ON FUNCTION public.create_invoice_payment(
  UUID, NUMERIC, DATE, TEXT, TEXT, TEXT, TEXT, TEXT
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_invoice_payment(
  UUID, NUMERIC, DATE, TEXT, TEXT, TEXT, TEXT, TEXT
) TO authenticated;

REVOKE ALL ON FUNCTION public.schedule_rental_contract_termination(UUID, DATE, TEXT)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cancel_scheduled_contract_termination(UUID, TEXT)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.run_due_contract_terminations()
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public._guard_credit_refund_expense()
  FROM PUBLIC, anon, authenticated;
