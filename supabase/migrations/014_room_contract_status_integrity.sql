-- Keep room status owner-controlled while serializing explicit room updates
-- with contract allocation operations.
-- This override is based on the local 013 definitions. Compare the deployed
-- function bodies and signatures before applying it to any database.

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

  RETURN v_event_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_room_details(
  p_room_id UUID,
  p_property_id UUID,
  p_room_number TEXT,
  p_monthly_price NUMERIC,
  p_status TEXT,
  p_description TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_id UUID := auth.uid();
  v_current_property_id UUID;
  v_current_status TEXT;
  v_has_active_contract BOOLEAN;
  v_has_active_booking BOOLEAN;
BEGIN
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  IF p_room_number IS NULL OR pg_catalog.btrim(p_room_number) = ''
     OR pg_catalog.length(pg_catalog.btrim(p_room_number)) > 50
     OR p_monthly_price IS NULL OR p_monthly_price <= 0
     OR p_status IS NULL
     OR p_status NOT IN ('AVAILABLE', 'OCCUPIED', 'MAINTENANCE') THEN
    RAISE EXCEPTION 'Invalid room details';
  END IF;

  SELECT property_id, status
    INTO v_current_property_id, v_current_status
  FROM public.rooms
  WHERE id = p_room_id AND owner_id = v_owner_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Room not found';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.properties
    WHERE id = p_property_id AND owner_id = v_owner_id
  ) THEN
    RAISE EXCEPTION 'Property not found';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.rental_contracts
    WHERE room_id = p_room_id AND owner_id = v_owner_id AND status = 'ACTIVE'
  ) INTO v_has_active_contract;

  SELECT EXISTS (
    SELECT 1 FROM public.room_bookings
    WHERE room_id = p_room_id AND owner_id = v_owner_id
      AND (
        status = 'CONFIRMED'
        OR (status = 'PENDING_PAYMENT' AND expires_at > pg_catalog.now())
      )
  ) INTO v_has_active_booking;

  IF (v_has_active_contract OR v_has_active_booking)
     AND p_property_id <> v_current_property_id THEN
    RAISE EXCEPTION 'Room cannot be moved while it has an active contract or booking';
  END IF;

  IF p_status = 'AVAILABLE'
     AND p_status IS DISTINCT FROM v_current_status
     AND (v_has_active_contract OR v_has_active_booking) THEN
    RAISE EXCEPTION 'Room cannot be made available while it has an active contract or booking';
  END IF;

  UPDATE public.rooms
  SET property_id = p_property_id,
      room_number = pg_catalog.btrim(p_room_number),
      monthly_price = p_monthly_price,
      status = p_status,
      description = NULLIF(pg_catalog.btrim(p_description), ''),
      updated_at = pg_catalog.now()
  WHERE id = p_room_id AND owner_id = v_owner_id;

  RETURN p_room_id;
END;
$$;

REVOKE UPDATE ON TABLE public.rooms FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.create_rental_contract(UUID, UUID, DATE, DATE, NUMERIC, INTEGER)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_rental_contract(UUID, UUID, UUID, DATE, DATE, NUMERIC, INTEGER)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public._change_contract_status(UUID, UUID, DATE, TEXT, UUID, TEXT, UUID)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.update_room_details(UUID, UUID, TEXT, NUMERIC, TEXT, TEXT)
  FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_rental_contract(UUID, UUID, DATE, DATE, NUMERIC, INTEGER)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_rental_contract(UUID, UUID, UUID, DATE, DATE, NUMERIC, INTEGER)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_room_details(UUID, UUID, TEXT, NUMERIC, TEXT, TEXT)
  TO authenticated;
