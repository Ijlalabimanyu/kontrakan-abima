import { getPayableInvoices, getPayments } from "@/services/payments/service";
import type { PaymentInvoiceOption } from "@/services/payments/interface";
import { getExpenses } from "@/services/expenses/service";
import { getBookings } from "@/services/booking/service";
import { getFinanceExpenses, getFinanceIncomes } from "./aggregation";
import { getTenantCreditLedger } from "@/services/credits/service";
import type {
  FinanceCreditEntry,
  FinanceCreditBalance,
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
    tenantCredits,
    timezone,
  ] = await Promise.all([
    getPayableInvoices(),
    getPayments(),
    getExpenses(),
    getBookings(),
    getTenantCreditLedger(),
    getOwnerTimezone(),
  ]);

  const today = getDateInTimezone(new Date(), timezone);
  const currentMonth = getMonthKey(today);
  const credits: FinanceCreditEntry[] = tenantCredits.map((entry) => ({
    ...entry,
    transaction_date:
      entry.entry_type === "REFUND" &&
      entry.refund_type === "CASH_REFUND" &&
      entry.refund_date
        ? entry.refund_date
        : getDateInTimezone(new Date(entry.created_at), timezone),
  }));
  const creditEntryTypes = new Map(
    credits.map((entry) => [entry.id, entry.entry_type]),
  );
  const creditEffect = (entry: FinanceCreditEntry): number => {
    if (entry.entry_type === "ISSUE") return entry.amount;
    if (entry.entry_type === "APPLY" || entry.entry_type === "REFUND") {
      return -entry.amount;
    }

    const reversedType = entry.reverses_entry_id
      ? creditEntryTypes.get(entry.reverses_entry_id)
      : undefined;
    if (!reversedType) {
      throw new Error("Credit reversal references an unknown ledger entry");
    }

    return reversedType === "ISSUE" ? -entry.amount : entry.amount;
  };
  const creditBalanceMap = new Map<string, FinanceCreditBalance>();
  credits.forEach((entry) => {
    const balance = creditBalanceMap.get(entry.tenant_id) ?? {
      tenant_id: entry.tenant_id,
      tenant_name: entry.tenant_name,
      balance: 0,
    };
    balance.balance += creditEffect(entry);
    creditBalanceMap.set(entry.tenant_id, balance);
  });
  const creditEntriesThisMonth = credits.filter((entry) =>
    entry.transaction_date.startsWith(currentMonth),
  );
  const sumCreditEntries = (
    entries: FinanceCreditEntry[],
    type: FinanceCreditEntry["entry_type"],
    reversedType?: FinanceCreditEntry["entry_type"],
  ) =>
    entries.reduce((sum, entry) => {
      if (entry.entry_type === type) return sum + entry.amount;
      if (
        entry.entry_type === "REVERSAL" &&
        entry.reverses_entry_id &&
        creditEntryTypes.get(entry.reverses_entry_id) === reversedType
      ) {
        return sum - entry.amount;
      }
      return sum;
    }, 0);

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
    total_credit_balance: credits.reduce(
      (total, entry) => total + creditEffect(entry),
      0,
    ),
    credit_issued_this_month: sumCreditEntries(
      creditEntriesThisMonth,
      "ISSUE",
      "ISSUE",
    ),
    credit_applied_this_month: sumCreditEntries(
      creditEntriesThisMonth,
      "APPLY",
      "APPLY",
    ),
    credit_refunded_this_month: sumCreditEntries(
      creditEntriesThisMonth,
      "REFUND",
      "REFUND",
    ),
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
    credits,
    credit_balances: [...creditBalanceMap.values()].filter(
      (balance) => balance.balance > 0,
    ),
    current_period: currentMonth,
  };
}
