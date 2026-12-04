export type TenantCreditEntryType = "ISSUE" | "APPLY" | "REFUND" | "REVERSAL";
export type CreditRefundType = "CASH_REFUND" | "CREDIT_ADJUSTMENT";

export interface TenantCreditEntry {
  id: string;
  owner_id: string;
  tenant_id: string;
  tenant_name: string;
  entry_type: TenantCreditEntryType;
  amount: number;
  invoice_id: string | null;
  reverses_entry_id: string | null;
  notes: string | null;
  refund_type: CreditRefundType | null;
  refund_date: string | null;
  refund_payment_method: "CASH" | "TRANSFER" | "QRIS" | null;
  refund_reference_number: string | null;
  created_at: string;
}

export interface InvoiceAdjustmentEntry {
  id: string;
  owner_id: string;
  invoice_id: string;
  contract_id: string;
  adjustment_type: "PRORATION" | "CANCELLATION";
  amount: number;
  reason: string;
  created_at: string;
}
