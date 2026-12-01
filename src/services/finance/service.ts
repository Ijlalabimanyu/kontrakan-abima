import { getPayableInvoices, getPayments } from "@/services/payments/service";
import { getExpenses } from "@/services/expenses/service";
import { getBookings } from "@/services/booking/service";
import type { PaymentModel } from "@/services/payments/interface";
import type { ExpenseModel } from "@/services/expenses/interface";
import type {
  BookingModel,
  BookingPaymentModel,
} from "@/services/booking/interface";

import type {
  FinanceExpenseModel,
  FinanceIncomeModel,
  FinancePageData,
  FinanceSummaryModel,
  ReceivableAging,
  ReceivableModel,
} from "./interface";

const getJakartaDate = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

const getDaysOverdue = (dueDate: string, today: string) => {
  const due = Date.parse(`${dueDate}T00:00:00Z`);
  const current = Date.parse(`${today}T00:00:00Z`);

  return Math.max(0, Math.floor((current - due) / 86400000));
};

const getAging = (days: number): ReceivableAging => {
  if (days === 0) return "NOT_DUE";
  if (days <= 30) return "1_30";
  if (days <= 60) return "31_60";

  return "OVER_60";
};

function mapInvoicePayment(payment: PaymentModel): FinanceIncomeModel {
  return {
    id: payment.id,
    source: "INVOICE",
    payment_number: payment.payment_number,
    payment_date: payment.payment_date,
    amount: Number(payment.amount),
    payment_method: payment.payment_method,
    reference_number: payment.reference_number,
    notes: payment.notes,
    created_at: payment.created_at,
    invoice_number: payment.invoice_number,
    booking_number: null,
    tenant_name: payment.tenant_name,
    room_number: payment.room_number,
    property_name: payment.property_name,
  };
}

function mapBookingPayment(
  payment: BookingPaymentModel,
  booking: BookingModel,
): FinanceIncomeModel {
  return {
    id: payment.id,
    source: "BOOKING",
    payment_number: payment.payment_number,
    payment_date: payment.payment_date,
    amount: Number(payment.amount),
    payment_method: payment.payment_method,
    reference_number: payment.reference_number,
    notes: payment.notes,
    created_at: payment.created_at,
    invoice_number: null,
    booking_number: booking.booking_number,
    tenant_name: booking.prospective_tenant_name,
    room_number: booking.room_number,
    property_name: booking.property_name,
  };
}

function mapOperationalExpense(expense: ExpenseModel): FinanceExpenseModel {
  return {
    id: expense.id,
    source: "OPERATIONAL",
    expense_number: expense.expense_number,
    expense_date: expense.expense_date,
    amount: Number(expense.amount),
    payment_method: expense.payment_method,
    reference_number: expense.reference_number,
    notes: expense.notes,
    created_at: expense.created_at,
    category: expense.category,
    description: expense.description,
  };
}

function mapBookingRefund(
  refund: BookingModel["refunds"][number],
  booking: BookingModel,
): FinanceExpenseModel {
  return {
    id: refund.id,
    source: "BOOKING_REFUND",
    expense_number: refund.refund_number,
    expense_date: refund.refund_date,
    amount: Number(refund.amount),
    payment_method: refund.payment_method,
    reference_number: refund.reference_number,
    notes: refund.notes,
    created_at: refund.created_at,
    category: "BOOKING_REFUND",
    description: `Refund booking ${booking.booking_number} - ${booking.prospective_tenant_name}`,
  };
}

function getFinanceIncomes(
  invoicePayments: PaymentModel[],
  bookings: BookingModel[],
): FinanceIncomeModel[] {
  // ID pembayaran booking yang sudah dipindahkan
  // ke rental_invoice_payments saat konversi.
  const creditedBookingPaymentIds = new Set(
    invoicePayments
      .map((payment) => payment.source_booking_payment_id)
      .filter((id): id is string => Boolean(id)),
  );

  const invoiceIncomes = invoicePayments.map(mapInvoicePayment);

  const unconvertedBookingIncomes = bookings.flatMap((booking) =>
    booking.payments
      .filter((payment) => !creditedBookingPaymentIds.has(payment.id))
      .map((payment) => mapBookingPayment(payment, booking)),
  );

  return [...invoiceIncomes, ...unconvertedBookingIncomes].sort(
    (a, b) =>
      b.payment_date.localeCompare(a.payment_date) ||
      b.created_at.localeCompare(a.created_at),
  );
}

function getFinanceExpenses(
  operationalExpenses: ExpenseModel[],
  bookings: BookingModel[],
): FinanceExpenseModel[] {
  const expenses = operationalExpenses.map(mapOperationalExpense);

  const bookingRefunds = bookings.flatMap((booking) =>
    booking.refunds.map((refund) => mapBookingRefund(refund, booking)),
  );

  return [...expenses, ...bookingRefunds].sort(
    (a, b) =>
      b.expense_date.localeCompare(a.expense_date) ||
      b.created_at.localeCompare(a.created_at),
  );
}

export async function getFinancePageData(): Promise<FinancePageData> {
  const [payableInvoices, invoicePayments, operationalExpenses, bookings] =
    await Promise.all([
      getPayableInvoices(),
      getPayments(),
      getExpenses(),
      getBookings(),
    ]);

  const today = getJakartaDate();
  const currentMonth = today.slice(0, 7);

  const receivables: ReceivableModel[] = payableInvoices.map((invoice) => {
    const daysOverdue = getDaysOverdue(invoice.due_date, today);

    return {
      ...invoice,
      receivable_status: daysOverdue > 0 ? "OVERDUE" : "NOT_DUE",
      aging: getAging(daysOverdue),
      days_overdue: daysOverdue,
    };
  });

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
