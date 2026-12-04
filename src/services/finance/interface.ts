export type ReceivableStatus = "NOT_DUE" | "OVERDUE";
export type ReceivableAging = "NOT_DUE" | "1_30" | "31_60" | "OVER_60";
import type { PaymentMethod } from "@/services/payments/interface";
import type {
  ExpenseCategory,
  ExpensePaymentMethod,
} from "@/services/expenses/interface";
import type { TenantCreditEntry } from "@/services/credits/interface";
export type FinanceIncomeSource = "INVOICE" | "BOOKING";
export type FinanceExpenseSource =
  | "OPERATIONAL"
  | "BOOKING_REFUND"
  | "CREDIT_REFUND";

export interface FinanceIncomeModel {
  id: string;
  source: FinanceIncomeSource;
  payment_number: string;
  payment_date: string;
  amount: number;
  payment_method: PaymentMethod;
  reference_number: string | null;
  notes: string | null;
  created_at: string;
  invoice_number: string | null;
  booking_number: string | null;
  tenant_name: string;
  room_number: string;
  property_name: string;
}

export interface FinanceExpenseModel {
  id: string;
  source: FinanceExpenseSource;
  expense_number: string;
  expense_date: string;
  amount: number;
  payment_method: ExpensePaymentMethod;
  reference_number: string | null;
  notes: string | null;
  created_at: string;
  category: ExpenseCategory | "BOOKING_REFUND" | "CREDIT_REFUND";
  description: string;
}

export interface FinanceSummaryModel {
  total_receivables: number;
  total_not_due: number;
  total_overdue: number;
  aging_1_30: number;
  aging_31_60: number;
  aging_over_60: number;
  total_invoices: number;
  overdue_invoices: number;
  total_income_this_month: number;
  total_expenses_this_month: number;
  net_profit_this_month: number;
  total_payments_this_month: number;
  total_credit_balance: number;
  credit_issued_this_month: number;
  credit_applied_this_month: number;
  credit_refunded_this_month: number;
}

export interface FinanceCreditEntry extends TenantCreditEntry {
  transaction_date: string;
}

export interface FinanceCreditBalance {
  tenant_id: string;
  tenant_name: string;
  balance: number;
}

export interface FinancePageData {
  summary: FinanceSummaryModel;
  receivables: ReceivableModel[];
  payments: FinanceIncomeModel[];
  expenses: FinanceExpenseModel[];
  credits: FinanceCreditEntry[];
  credit_balances: FinanceCreditBalance[];
  current_period: string;
}

export interface ReceivableModel {
  id: string;
  invoice_number: string;
  tenant_name: string;
  tenant_phone?: string;
  room_number: string;
  property_name?: string;
  billing_period: string;
  due_date: string;
  amount: number;
  paid_amount: number;
  credit_applied_amount: number;
  remaining_amount: number;
  status: string;
  receivable_status: ReceivableStatus;
  aging: ReceivableAging;
  days_overdue: number;
}

export interface ReceivableFilterValues {
  search: string;
  billing_period: string | null;
  status: ReceivableStatus | null;
  aging: ReceivableAging | null;
}

export interface FinanceSummaryModel {
  total_receivables: number;
  total_not_due: number;
  total_overdue: number;
  aging_1_30: number;
  aging_31_60: number;
  aging_over_60: number;
  total_invoices: number;
  overdue_invoices: number;
  total_income_this_month: number;
  total_expenses_this_month: number;
  net_profit_this_month: number;
  total_payments_this_month: number;
  total_credit_balance: number;
  credit_issued_this_month: number;
  credit_applied_this_month: number;
  credit_refunded_this_month: number;
}
