import type { CreditRefundType } from "@/services/credits/interface";

export type ReportPeriodType = "MONTHLY" | "YEARLY";

export interface ReportFilterValues {
  period_type: ReportPeriodType;
  year: number;
  month?: number;
}

export interface ReportSummary {
  total_income: number;
  total_expenses: number;
  net_profit: number;
  total_transactions: number;
  total_expense_transactions: number;
  credit_issued: number;
  credit_applied: number;
  credit_refunded: number;
  invoice_adjustments: number;
}

export interface ReportCreditEntry {
  id: string;
  transaction_date: string;
  tenant_name: string;
  entry_type: "ISSUE" | "APPLY" | "REFUND" | "REVERSAL";
  refund_type: CreditRefundType | null;
  amount: number;
  notes: string | null;
}

export interface ReportInvoiceAdjustment {
  id: string;
  adjustment_date: string;
  adjustment_type: "PRORATION" | "CANCELLATION";
  amount: number;
  reason: string;
}

export interface MonthlyFinancialTrend {
  period: string;
  label: string;
  income: number;
  expenses: number;
  net_profit: number;
}

export interface IncomeMethodSummary {
  payment_method: "CASH" | "TRANSFER" | "QRIS";
  total_amount: number;
  total_transactions: number;
}

export interface ExpenseCategorySummary {
  category:
    | "ELECTRICITY"
    | "WATER"
    | "INTERNET"
    | "MAINTENANCE"
    | "CLEANING"
    | "SUPPLIES"
    | "TAX"
    | "OTHER"
    | "BOOKING_REFUND"
    | "CREDIT_REFUND";
  total_amount: number;
  total_transactions: number;
}

export interface ReportPaymentModel {
  id: string;
  source: "INVOICE" | "BOOKING";
  payment_number: string;
  invoice_number: string | null;
  booking_number: string | null;
  payment_date: string;
  payment_method: "CASH" | "TRANSFER" | "QRIS";
  amount: number;
  tenant_name: string;
  room_number: string;
}

export interface ReportExpenseModel {
  id: string;
  expense_number: string;
  expense_date: string;
  category: ExpenseCategorySummary["category"];
  description: string;
  payment_method: "CASH" | "TRANSFER" | "QRIS";
  reference_number: string | null;
  amount: number;
}

export interface FinancialReportData {
  filter: ReportFilterValues;
  summary: ReportSummary;
  trends: MonthlyFinancialTrend[];
  income_methods: IncomeMethodSummary[];
  expense_categories: ExpenseCategorySummary[];
  payments: ReportPaymentModel[];
  expenses: ReportExpenseModel[];
  credit_entries: ReportCreditEntry[];
  invoice_adjustments: ReportInvoiceAdjustment[];
}

