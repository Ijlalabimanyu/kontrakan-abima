
-- =========================================================
-- ROOM BOOKING MODULE
-- =========================================================

CREATE TABLE public.room_bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id),

  room_id UUID NOT NULL,

  booking_number TEXT NOT NULL,

  prospective_name VARCHAR(150) NOT NULL,
  prospective_phone VARCHAR(30) NOT NULL,
  prospective_email VARCHAR(255),

  booking_date DATE NOT NULL DEFAULT CURRENT_DATE,
  planned_move_in_date DATE NOT NULL,

  rental_amount NUMERIC(14,2) NOT NULL,
  booking_amount NUMERIC(14,2) NOT NULL,

  status VARCHAR(30) NOT NULL DEFAULT 'PENDING_PAYMENT',

  expires_at TIMESTAMPTZ NOT NULL,

  notes TEXT,

  tenant_id UUID,
  contract_id UUID,

  cancellation_outcome VARCHAR(30),
  cancellation_reason TEXT,
  cancelled_at TIMESTAMPTZ,

  forfeited_amount NUMERIC(14,2) NOT NULL DEFAULT 0,

  converted_at TIMESTAMPTZ,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT room_bookings_owner_number_unique
    UNIQUE (owner_id, booking_number),

  CONSTRAINT room_bookings_id_owner_unique
    UNIQUE (id, owner_id),

  CONSTRAINT room_bookings_room_owner_fk
    FOREIGN KEY (room_id, owner_id)
    REFERENCES public.rooms(id, owner_id),

  CONSTRAINT room_bookings_tenant_owner_fk
    FOREIGN KEY (tenant_id, owner_id)
    REFERENCES public.tenants(id, owner_id),

  CONSTRAINT room_bookings_contract_owner_fk
    FOREIGN KEY (contract_id, owner_id)
    REFERENCES public.rental_contracts(id, owner_id),

  CONSTRAINT room_bookings_rental_amount_check
    CHECK (rental_amount > 0),

  CONSTRAINT room_bookings_booking_amount_check
    CHECK (
      booking_amount > 0
      AND booking_amount <= rental_amount
    ),

  CONSTRAINT room_bookings_forfeited_amount_check
    CHECK (forfeited_amount >= 0),

  CONSTRAINT room_bookings_status_check
    CHECK (
      status IN (
        'PENDING_PAYMENT',
        'CONFIRMED',
        'CONVERTED',
        'CANCELLED',
        'EXPIRED'
      )
    ),

  CONSTRAINT room_bookings_cancellation_check
    CHECK (
      cancellation_outcome IS NULL
      OR cancellation_outcome IN (
        'NOT_APPLICABLE',
        'FORFEITED',
        'REFUNDED',
        'PARTIALLY_REFUNDED'
      )
    )
);

-- One active booking per room.
CREATE UNIQUE INDEX room_bookings_one_active_per_room
ON public.room_bookings(room_id)
WHERE status IN ('PENDING_PAYMENT', 'CONFIRMED');

CREATE INDEX room_bookings_owner_status_idx
ON public.room_bookings(owner_id, status);

CREATE INDEX room_bookings_room_idx
ON public.room_bookings(room_id);

CREATE INDEX room_bookings_move_in_idx
ON public.room_bookings(owner_id, planned_move_in_date);


-- =========================================================
-- BOOKING PAYMENTS
-- =========================================================

CREATE TABLE public.room_booking_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  owner_id UUID NOT NULL REFERENCES auth.users(id),
  booking_id UUID NOT NULL,

  payment_number TEXT NOT NULL,

  amount NUMERIC(14,2) NOT NULL,
  payment_date DATE NOT NULL DEFAULT CURRENT_DATE,

  payment_method VARCHAR(20) NOT NULL,

  reference_number TEXT,
  proof_path TEXT,
  notes TEXT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT room_booking_payments_id_owner_unique
    UNIQUE (id, owner_id),

  CONSTRAINT room_booking_payments_number_unique
    UNIQUE (owner_id, payment_number),

  CONSTRAINT room_booking_payments_booking_owner_fk
    FOREIGN KEY (booking_id, owner_id)
    REFERENCES public.room_bookings(id, owner_id),

  CONSTRAINT room_booking_payments_amount_check
    CHECK (amount > 0),

  CONSTRAINT room_booking_payments_method_check
    CHECK (payment_method IN ('CASH', 'TRANSFER', 'QRIS'))
);

CREATE INDEX room_booking_payments_booking_idx
ON public.room_booking_payments(booking_id, owner_id);


-- =========================================================
-- BOOKING REFUNDS
-- =========================================================

CREATE TABLE public.room_booking_refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  owner_id UUID NOT NULL REFERENCES auth.users(id),
  booking_id UUID NOT NULL,

  refund_number TEXT NOT NULL,

  amount NUMERIC(14,2) NOT NULL,
  refund_date DATE NOT NULL DEFAULT CURRENT_DATE,

  payment_method VARCHAR(20) NOT NULL,

  reference_number TEXT,
  proof_path TEXT,
  notes TEXT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT room_booking_refunds_id_owner_unique
    UNIQUE (id, owner_id),

  CONSTRAINT room_booking_refunds_number_unique
    UNIQUE (owner_id, refund_number),

  CONSTRAINT room_booking_refunds_booking_owner_fk
    FOREIGN KEY (booking_id, owner_id)
    REFERENCES public.room_bookings(id, owner_id),

  CONSTRAINT room_booking_refunds_amount_check
    CHECK (amount > 0),

  CONSTRAINT room_booking_refunds_method_check
    CHECK (payment_method IN ('CASH', 'TRANSFER', 'QRIS'))
);


-- =========================================================
-- TRACE BOOKING CONVERSION INTO RENTAL INVOICE
-- =========================================================

ALTER TABLE public.rental_invoices
ADD COLUMN source_booking_id UUID;

ALTER TABLE public.rental_invoices
ADD CONSTRAINT rental_invoices_source_booking_owner_fk
FOREIGN KEY (source_booking_id, owner_id)
REFERENCES public.room_bookings(id, owner_id);

CREATE UNIQUE INDEX rental_invoices_source_booking_unique
ON public.rental_invoices(source_booking_id)
WHERE source_booking_id IS NOT NULL;


ALTER TABLE public.rental_invoice_payments
ADD COLUMN source_booking_payment_id UUID;

ALTER TABLE public.rental_invoice_payments
ADD CONSTRAINT invoice_payments_source_booking_payment_fk
FOREIGN KEY (source_booking_payment_id, owner_id)
REFERENCES public.room_booking_payments(id, owner_id);

CREATE UNIQUE INDEX invoice_payments_source_booking_payment_unique
ON public.rental_invoice_payments(source_booking_payment_id)
WHERE source_booking_payment_id IS NOT NULL;


-- =========================================================
-- RLS
-- =========================================================

ALTER TABLE public.room_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_booking_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_booking_refunds ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners can view own bookings"
ON public.room_bookings
FOR SELECT TO authenticated
USING (owner_id = (SELECT auth.uid()));

CREATE POLICY "Owners can view own booking payments"
ON public.room_booking_payments
FOR SELECT TO authenticated
USING (owner_id = (SELECT auth.uid()));

CREATE POLICY "Owners can view own booking refunds"
ON public.room_booking_refunds
FOR SELECT TO authenticated
USING (owner_id = (SELECT auth.uid()));


-- New Supabase Data API exposure requires explicit grants.
-- Writes are handled through controlled RPC functions.
GRANT SELECT ON
  public.room_bookings,
  public.room_booking_payments,
  public.room_booking_refunds
TO authenticated;
