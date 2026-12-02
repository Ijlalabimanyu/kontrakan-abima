import { getPayableInvoices, getPayments } from "@/services/payments/service";
import type { PaymentInvoiceOption } from "@/services/payments/interface";
import { getExpenses } from "@/services/expenses/service";
import { getBookings } from "@/services/booking/service";
import { getFinanceExpenses, getFinanceIncomes } from "./aggregation";
import type {
  FinancePageData,
  FinanceSummaryModel,
  ReceivableAging,
  ReceivableModel,
} from "./interface";
import {
  getDateInTimezone,
  getDaysOverdue,
  getMonthKey,
  getOwnerTimezone,
} from "@/lib/supabase/timezone";

const getAging = (days: number): ReceivableAging => {
  if (days === 0) return "NOT_DUE";
  if (days <= 30) return "1_30";
  if (days <= 60) return "31_60";

  return "OVER_60";
};

export async function getFinancePageData(): Promise<FinancePageData> {
  const [
    payableInvoices,
    invoicePayments,
    operationalExpenses,
    bookings,
    timezone,
  ] = await Promise.all([
    getPayableInvoices(),
    getPayments(),
    getExpenses(),
    getBookings(),
    getOwnerTimezone(),
  ]);

  const today = getDateInTimezone(new Date(), timezone);
  const currentMonth = getMonthKey(today);

  const receivables: ReceivableModel[] = payableInvoices.map(
    (invoice: PaymentInvoiceOption) => {
      const daysOverdue = getDaysOverdue(invoice.due_date, today);

      return {
        ...invoice,
        receivable_status: daysOverdue > 0 ? "OVERDUE" : "NOT_DUE",
        aging: getAging(daysOverdue),
        days_overdue: daysOverdue,
      };
    },
  );

  // Shared transaction aggregation:
  // Finance and Dashboard must use the same calculation rules.
  const payments = getFinanceIncomes(invoicePayments, bookings);
  const expenses = getFinanceExpenses(operationalExpenses, bookings);

  const paymentsThisMonth = payments.filter((payment) =>
    payment.payment_date.startsWith(currentMonth),
  );

  const expensesThisMonth = expenses.filter((expense) =>
    expense.expense_date.startsWith(currentMonth),
  );

  const summary: FinanceSummaryModel = {
    total_receivables: 0,
    total_not_due: 0,
    total_overdue: 0,
    aging_1_30: 0,
    aging_31_60: 0,
    aging_over_60: 0,
    total_invoices: receivables.length,
    overdue_invoices: 0,
    total_income_this_month: paymentsThisMonth.reduce(
      (total, payment) => total + payment.amount,
      0,
    ),
    total_expenses_this_month: expensesThisMonth.reduce(
      (total, expense) => total + expense.amount,
      0,
    ),
    net_profit_this_month: 0,
    total_payments_this_month: paymentsThisMonth.length,
  };

  receivables.forEach((item) => {
    summary.total_receivables += item.remaining_amount;

    if (item.receivable_status === "NOT_DUE") {
      summary.total_not_due += item.remaining_amount;
      return;
    }

    summary.total_overdue += item.remaining_amount;
    summary.overdue_invoices += 1;

    if (item.aging === "1_30") {
      summary.aging_1_30 += item.remaining_amount;
    } else if (item.aging === "31_60") {
      summary.aging_31_60 += item.remaining_amount;
    } else if (item.aging === "OVER_60") {
      summary.aging_over_60 += item.remaining_amount;
    }
  });

  summary.net_profit_this_month =
    summary.total_income_this_month - summary.total_expenses_this_month;

  return {
    summary,
    receivables,
    payments,
    expenses,
    current_period: currentMonth,
  };
}
