import { getExpenses } from "@/services/expenses/service";
import { getPayments } from "@/services/payments/service";
import { getBookings } from "@/services/booking/service";
import { getFinanceExpenses, getFinanceIncomes } from "@/services/finance/aggregation";
import {
  getInvoiceAdjustments,
  getTenantCreditLedger,
} from "@/services/credits/service";
import {
  getDateInTimezone,
  getOwnerTimezone,
} from "@/lib/supabase/timezone";

import type {
  ExpenseCategorySummary,
  FinancialReportData,
  IncomeMethodSummary,
  MonthlyFinancialTrend,
  ReportExpenseModel,
  ReportFilterValues,
  ReportPaymentModel,
} from "./interface";

const MONTH_LABELS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const getPeriodRange = (filter: ReportFilterValues) => {
  const startMonth = filter.period_type === "MONTHLY" ? filter.month! : 1;
  const endMonth = filter.period_type === "MONTHLY" ? filter.month! : 12;

  return {
    start: `${filter.year}-${String(startMonth).padStart(2, "0")}-01`,
    end: `${filter.year}-${String(endMonth).padStart(2, "0")}-${new Date(
      filter.year,
      endMonth,
      0,
    ).getDate()}`,
  };
};

const isWithinRange = (date: string, start: string, end: string) =>
  date >= start && date <= end;

export async function getFinancialReport(
  filter: ReportFilterValues,
): Promise<FinancialReportData> {
  const [
    allPayments,
    allExpenses,
    bookings,
    allCredits,
    allAdjustments,
    timezone,
  ] = await Promise.all([
    getPayments(),
    getExpenses(),
    getBookings(),
    getTenantCreditLedger(),
    getInvoiceAdjustments(),
    getOwnerTimezone(),
  ]);
  const incomes = getFinanceIncomes(allPayments, bookings);
  const expenses = getFinanceExpenses(allExpenses, bookings);
  const { start, end } = getPeriodRange(filter);

  const paymentsInPeriod = incomes.filter((payment) =>
    isWithinRange(payment.payment_date, start, end),
  );
  const expensesInPeriod = expenses.filter((expense) =>
    isWithinRange(expense.expense_date, start, end),
  );
  const creditsInPeriod = allCredits
    .map((entry) => ({
      ...entry,
      transaction_date:
        entry.entry_type === "REFUND" &&
        entry.refund_type === "CASH_REFUND" &&
        entry.refund_date
          ? entry.refund_date
          : getDateInTimezone(new Date(entry.created_at), timezone),
    }))
    .filter((entry) => isWithinRange(entry.transaction_date, start, end));
  const adjustmentsInPeriod = allAdjustments
    .map((entry) => ({
      ...entry,
      adjustment_date: getDateInTimezone(
        new Date(entry.created_at),
        timezone,
      ),
    }))
    .filter((entry) => isWithinRange(entry.adjustment_date, start, end));
  const creditEntryTypes = new Map(
    allCredits.map((entry) => [entry.id, entry.entry_type]),
  );
  const sumCreditEntries = (type: "ISSUE" | "APPLY" | "REFUND") =>
    creditsInPeriod.reduce((total, entry) => {
      if (entry.entry_type === type) return total + Number(entry.amount);
      if (
        entry.entry_type === "REVERSAL" &&
        entry.reverses_entry_id &&
        creditEntryTypes.get(entry.reverses_entry_id) === type
      ) {
        return total - Number(entry.amount);
      }
      return total;
    }, 0);

  const totalIncome = paymentsInPeriod.reduce(
    (total, payment) => total + payment.amount,
    0,
  );
  const totalExpenses = expensesInPeriod.reduce(
    (total, expense) => total + expense.amount,
    0,
  );

  const incomeMethodMap = new Map<string, IncomeMethodSummary>();
  paymentsInPeriod.forEach((payment) => {
    const current = incomeMethodMap.get(payment.payment_method) ?? {
      payment_method: payment.payment_method,
      total_amount: 0,
      total_transactions: 0,
    };

    current.total_amount += payment.amount;
    current.total_transactions += 1;
    incomeMethodMap.set(payment.payment_method, current);
  });

  const expenseCategoryMap = new Map<string, ExpenseCategorySummary>();
  expensesInPeriod.forEach((expense) => {
    const current = expenseCategoryMap.get(expense.category) ?? {
      category: expense.category,
      total_amount: 0,
      total_transactions: 0,
    };

    current.total_amount += expense.amount;
    current.total_transactions += 1;
    expenseCategoryMap.set(expense.category, current);
  });

  const trends: MonthlyFinancialTrend[] = Array.from(
    { length: 12 },
    (_, index) => {
      const month = index + 1;
      const period = `${filter.year}-${String(month).padStart(2, "0")}`;
      const monthlyIncome = incomes
        .filter((payment) => payment.payment_date.startsWith(period))
        .reduce((total, payment) => total + payment.amount, 0);
      const monthlyExpenses = expenses
        .filter((expense) => expense.expense_date.startsWith(period))
        .reduce((total, expense) => total + expense.amount, 0);

      return {
        period,
        label: MONTH_LABELS[index],
        income: monthlyIncome,
        expenses: monthlyExpenses,
        net_profit: monthlyIncome - monthlyExpenses,
      };
    },
  );

  const payments: ReportPaymentModel[] = paymentsInPeriod.map((payment) => ({
    id: payment.id,
    source: payment.source,
    payment_number: payment.payment_number,
    invoice_number: payment.invoice_number,
    booking_number: payment.booking_number,
    payment_date: payment.payment_date,
    payment_method: payment.payment_method,
    amount: Number(payment.amount),
    tenant_name: payment.tenant_name,
    room_number: payment.room_number,
  }));

  const reportExpenses: ReportExpenseModel[] = expensesInPeriod.map((expense) => ({
    id: expense.id,
    expense_number: expense.expense_number,
    expense_date: expense.expense_date,
    category: expense.category,
    description: expense.description,
    payment_method: expense.payment_method,
    reference_number: expense.reference_number,
    amount: Number(expense.amount),
  }));

  const creditEntries = creditsInPeriod.map((entry) => ({
    id: entry.id,
    transaction_date: entry.transaction_date,
    tenant_name: entry.tenant_name,
    entry_type: entry.entry_type,
    refund_type: entry.refund_type,
    amount: Number(entry.amount),
    notes: entry.notes,
  }));
  const invoiceAdjustments = adjustmentsInPeriod.map((entry) => ({
    id: entry.id,
    adjustment_date: entry.adjustment_date,
    adjustment_type: entry.adjustment_type,
    amount: Number(entry.amount),
    reason: entry.reason,
  }));

  return {
    filter,
    summary: {
      total_income: totalIncome,
      total_expenses: totalExpenses,
      net_profit: totalIncome - totalExpenses,
      total_transactions: paymentsInPeriod.length,
      total_expense_transactions: expensesInPeriod.length,
      credit_issued: sumCreditEntries("ISSUE"),
      credit_applied: sumCreditEntries("APPLY"),
      credit_refunded: sumCreditEntries("REFUND"),
      invoice_adjustments: adjustmentsInPeriod.reduce(
        (total, adjustment) => total + Number(adjustment.amount),
        0,
      ),
    },
    trends,
    income_methods: Array.from(incomeMethodMap.values()),
    expense_categories: Array.from(expenseCategoryMap.values()).sort(
      (a, b) => b.total_amount - a.total_amount,
    ),
    payments,
    expenses: reportExpenses,
    credit_entries: creditEntries,
    invoice_adjustments: invoiceAdjustments,
  };
}
