export type BookingStatus =
  "PENDING_PAYMENT" | "CONFIRMED" | "CONVERTED" | "CANCELLED" | "EXPIRED";

export type BookingPaymentMethod = "CASH" | "TRANSFER" | "QRIS";

export type BookingListModel = Omit<BookingModel, "payments" | "refunds">;

export type BookingCancellationOutcome =
  "NOT_APPLICABLE" | "FORFEITED" | "REFUNDED" | "PARTIALLY_REFUNDED";

export interface BookingPaymentModel {
  id: string;
  booking_id: string;
  payment_number: string;
  amount: number;
  payment_date: string;
  payment_method: BookingPaymentMethod;
  reference_number: string | null;
  proof_path: string | null;
  notes: string | null;
  created_at: string;
}

export interface BookingRefundModel {
  id: string;
  booking_id: string;
  refund_number: string;
  amount: number;
  refund_date: string;
  payment_method: BookingPaymentMethod;
  reference_number: string | null;
  proof_path: string | null;
  notes: string | null;
  created_at: string;
}

export interface BookingModel {
  id: string;
  owner_id: string;
  room_id: string;
  booking_number: string;
  prospective_tenant_name: string;
  prospective_tenant_phone: string;
  prospective_tenant_email: string | null;
  booking_date: string;
  planned_move_in_date: string;
  rental_amount: number;
  booking_amount: number;
  status: BookingStatus;
  expires_at: string | null;
  notes: string | null;
  tenant_id: string | null;
  contract_id: string | null;
  cancellation_outcome: BookingCancellationOutcome | null;
  cancellation_reason: string | null;
  cancelled_at: string | null;
  forfeited_amount: number;
  converted_at: string | null;
  created_at: string;
  updated_at: string;
  room_number: string;
  property_name: string;
  paid_amount: number;
  remaining_booking_amount: number;
  payments: BookingPaymentModel[];
  refunds: BookingRefundModel[];
}

export interface BookingRoomOption {
  id: string;
  room_number: string;
  property_name: string;
  monthly_price: number;
  status: "AVAILABLE" | "OCCUPIED" | "MAINTENANCE";
  is_reserved: boolean;
  has_active_contract: boolean;
}

export interface BookingRpcResult {
  success: boolean;
  message?: string;
  booking_id?: string;
  booking_number?: string;
  payment_id?: string;
  payment_number?: string;
  tenant_id?: string;
  contract_id?: string;
  invoice_id?: string;
  invoice_number?: string;
  status?: BookingStatus;
  paid_amount?: number;
  remaining_booking_amount?: number;
  remaining_invoice_amount?: number;
  booking_payment_credited?: number;
  invoice_amount?: number;
  invoice_status?: string;
  refund_amount?: number;
  forfeited_amount?: number;
  refund_id?: string;
  expires_at?: string;
}
