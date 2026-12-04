import type { PaymentModel } from "@/services/payments/interface";
import type { ExpenseModel } from "@/services/expenses/interface";
import type {
  BookingModel,
  BookingPaymentModel,
} from "@/services/booking/interface";

import type { FinanceExpenseModel, FinanceIncomeModel } from "./interface";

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
  const isCreditRefund = Boolean(expense.source_credit_ledger_id);

  return {
    id: expense.id,
    source: isCreditRefund ? "CREDIT_REFUND" : "OPERATIONAL",
    expense_number: expense.expense_number,
    expense_date: expense.expense_date,
    amount: Number(expense.amount),
    payment_method: expense.payment_method,
    reference_number: expense.reference_number,
    notes: expense.notes,
    created_at: expense.created_at,
    category: isCreditRefund ? "CREDIT_REFUND" : expense.category,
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

/**
 * Menggabungkan pendapatan invoice dan booking.
 *
 * Pembayaran booking yang sudah dikreditkan ke invoice
 * dikecualikan berdasarkan source_booking_payment_id.
 */
export function getFinanceIncomes(
  invoicePayments: PaymentModel[],
  bookings: BookingModel[],
): FinanceIncomeModel[] {
  const creditedBookingPaymentIds = new Set(
    invoicePayments
      .map((payment) => payment.source_booking_payment_id)
      .filter((id): id is string => Boolean(id)),
  );

  const invoiceIncomes = invoicePayments.map(mapInvoicePayment);

  const uncreditedBookingIncomes = bookings.flatMap((booking) =>
    booking.payments
      .filter((payment) => !creditedBookingPaymentIds.has(payment.id))
      .map((payment) => mapBookingPayment(payment, booking)),
  );

  return [...invoiceIncomes, ...uncreditedBookingIncomes].sort(
    (a, b) =>
      b.payment_date.localeCompare(a.payment_date) ||
      b.created_at.localeCompare(a.created_at) ||
      b.id.localeCompare(a.id),
  );
}

/**
 * Menggabungkan pengeluaran tersimpan dan refund booking.
 */
export function getFinanceExpenses(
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
      b.created_at.localeCompare(a.created_at) ||
      b.id.localeCompare(a.id),
  );
}
