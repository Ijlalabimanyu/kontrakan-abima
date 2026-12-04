import { createClient } from "@/lib/supabase/server";
import { getPayments } from "@/services/payments/service";
import { getExpenses } from "@/services/expenses/service";
import { getBookings } from "@/services/booking/service";
import {
  getFinanceExpenses,
  getFinanceIncomes,
} from "@/services/finance/aggregation";
import type {
  DashboardAnalytics,
  DashboardActivity,
  DashboardFinancialTrend,
  DashboardMaintenance,
  DashboardReceivable,
  PropertyOccupancy,
  ReceivableAgingBucket,
} from "./interface";
import { toAmount } from "@/features/dashboard/dashboard.utils";
import {
  getDateInTimezone,
  getDaysOverdue,
  getMonthKey,
  getOwnerTimezone,
} from "@/lib/supabase/timezone";
import { fetchAllRows } from "@/lib/supabase/fetch-all-rows";
import { getInvoiceSettlementBalances } from "@/services/payments/service";
import { getTenantCreditLedger } from "@/services/credits/service";

function getLastSixMonths(currentDate: string): DashboardFinancialTrend[] {
  const [year, month] = currentDate.slice(0, 7).split("-").map(Number);

  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1 - (5 - index), 1));

    const monthKey = [
      date.getUTCFullYear(),
      String(date.getUTCMonth() + 1).padStart(2, "0"),
    ].join("-");

    return {
      month: monthKey,
      label: new Intl.DateTimeFormat("id-ID", {
        month: "short",
        year: "2-digit",
        timeZone: "UTC",
      }).format(date),
      income: 0,
      expenses: 0,
      net_profit: 0,
    };
  });
}

function getAgingBucket(daysOverdue: number): ReceivableAgingBucket {
  if (daysOverdue === 0) return "NOT_DUE";
  if (daysOverdue <= 7) return "1_7_DAYS";
  if (daysOverdue <= 30) return "8_30_DAYS";
  if (daysOverdue <= 60) return "31_60_DAYS";

  return "OVER_60_DAYS";
}

export async function getDashboardAnalytics(): Promise<DashboardAnalytics> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Sesi pengguna tidak valid");
  }

  // -------------------------------------------------------
  // 0. Owner timezone
  // -------------------------------------------------------

  const timezone = await getOwnerTimezone(user.id);
  const today = getDateInTimezone(new Date(), timezone);
  const currentMonth = getMonthKey(today);

  // -------------------------------------------------------
  // 1. Fetch dashboard data
  // -------------------------------------------------------

  const [
    properties,
    rooms,
    contracts,
    invoices,
    maintenanceRows,
    invoicePayments,
    operationalExpenses,
    bookings,
    tenantCredits,
  ] = await Promise.all([
    // Properties
    fetchAllRows((from, to) =>
      supabase
        .from("properties")
        .select("id, name")
        .eq("owner_id", user.id)
        .range(from, to),
    ),

    // Rooms
    fetchAllRows((from, to) =>
      supabase
        .from("rooms")
        .select("id, property_id, room_number, status")
        .eq("owner_id", user.id)
        .range(from, to),
    ),

    // Active contracts
    fetchAllRows((from, to) =>
      supabase
        .from("rental_contracts")
        .select("id, room_id, tenant_id, start_date, end_date, status")
        .eq("owner_id", user.id)
        .eq("status", "ACTIVE")
        .range(from, to),
    ),

    // Unpaid and partially paid invoices
    fetchAllRows((from, to) =>
      supabase
        .from("rental_invoices")
        .select("id, invoice_number, amount, due_date, status")
        .eq("owner_id", user.id)
        .in("status", ["UNPAID", "PARTIAL"])
        .range(from, to),
    ),

    // Maintenance
    fetchAllRows((from, to) =>
      supabase
        .from("maintenance_requests")
        .select(
          "id, property_id, room_id, title, category, priority, status, reported_at",
        )
        .eq("owner_id", user.id)
        .in("status", ["OPEN", "IN_PROGRESS"])
        .order("reported_at", { ascending: false })
        .range(from, to),
    ),

    getPayments(),
    getExpenses(),
    getBookings(),
    getTenantCreditLedger(),
  ]);
  const invoiceBalances = await getInvoiceSettlementBalances(
    supabase,
    user.id,
    invoices.map((invoice) => ({ id: invoice.id, amount: invoice.amount })),
  );

  // -------------------------------------------------------
  // 2. Shared financial aggregation
  // -------------------------------------------------------

  // Aturan income dan expenses sama persis dengan Finance.
  const financeIncomes = getFinanceIncomes(invoicePayments, bookings);
  const financeExpenses = getFinanceExpenses(operationalExpenses, bookings);

  // -------------------------------------------------------
  // 3. Occupancy
  // -------------------------------------------------------

  const roomStatusById = new Map(rooms.map((room) => [room.id, room.status]));
  const occupiedRoomIds = new Set(
    rooms
      .filter((room) => room.status === "OCCUPIED")
      .map((room) => room.id),
  );
  const reservedRoomIds = new Set<string>();
  // Kontrak ACTIVE dihitung sekali per penyewa, terlepas dari tanggal sewanya.
  const activeTenantIds = new Set(
    contracts.map((contract) => contract.tenant_id),
  );

  contracts.forEach((contract) => {
    const hasNotEnded = !contract.end_date || contract.end_date >= today;

    if (
      hasNotEnded &&
      contract.start_date > today &&
      roomStatusById.get(contract.room_id) === "AVAILABLE"
    ) {
      reservedRoomIds.add(contract.room_id);
    }
  });

  const maintenanceRoomIds = new Set(
    rooms
      .filter((room) => room.status === "MAINTENANCE")
      .map((room) => room.id),
  );

  const availableRoomIds = new Set(
    rooms
      .filter(
        (room) =>
          room.status === "AVAILABLE" && !reservedRoomIds.has(room.id),
      )
      .map((room) => room.id),
  );

  const occupiedRooms = rooms.filter((room) => occupiedRoomIds.has(room.id));

  const reservedRooms = rooms.filter((room) => reservedRoomIds.has(room.id));

  const maintenanceRooms = rooms.filter((room) =>
    maintenanceRoomIds.has(room.id),
  );

  const availableRooms = rooms.filter((room) => availableRoomIds.has(room.id));

  const occupancyRate = rooms.length
    ? Number(((occupiedRooms.length / rooms.length) * 100).toFixed(1))
    : 0;

  const propertyMap = new Map(
    properties.map((property) => [property.id, property.name]),
  );

  const roomsByProperty = new Map<string, typeof rooms>();

  rooms.forEach((room) => {
    const list = roomsByProperty.get(room.property_id) ?? [];

    list.push(room);
    roomsByProperty.set(room.property_id, list);
  });

  const propertyOccupancy: PropertyOccupancy[] = properties.map((property) => {
    const propertyRooms = roomsByProperty.get(property.id) ?? [];

    const occupied = propertyRooms.filter((room) =>
      occupiedRoomIds.has(room.id),
    ).length;

    const reserved = propertyRooms.filter((room) =>
      reservedRoomIds.has(room.id),
    ).length;

    const maintenance = propertyRooms.filter((room) =>
      maintenanceRoomIds.has(room.id),
    ).length;

    const available = propertyRooms.filter((room) =>
      availableRoomIds.has(room.id),
    ).length;

    return {
      property_id: property.id,
      property_name: property.name,
      total_rooms: propertyRooms.length,
      occupied_rooms: occupied,
      reserved_rooms: reserved,
      available_rooms: available,
      maintenance_rooms: maintenance,
      occupancy_rate: propertyRooms.length
        ? Number(((occupied / propertyRooms.length) * 100).toFixed(1))
        : 0,
    };
  });

  // -------------------------------------------------------
  // 4. Financial analytics
  // -------------------------------------------------------

  const incomesThisMonth = financeIncomes.filter(
    (payment) => getMonthKey(payment.payment_date) === currentMonth,
  );

  const expensesThisMonth = financeExpenses.filter(
    (expense) => getMonthKey(expense.expense_date) === currentMonth,
  );

  const monthlyIncome = incomesThisMonth.reduce(
    (total, payment) => total + toAmount(payment.amount),
    0,
  );

  const monthlyExpenses = expensesThisMonth.reduce(
    (total, expense) => total + toAmount(expense.amount),
    0,
  );

  const trends = getLastSixMonths(today);
  const trendMap = new Map(trends.map((trend) => [trend.month, trend]));

  financeIncomes.forEach((payment) => {
    const trend = trendMap.get(getMonthKey(payment.payment_date));

    if (trend) {
      trend.income += toAmount(payment.amount);
    }
  });

  financeExpenses.forEach((expense) => {
    const trend = trendMap.get(getMonthKey(expense.expense_date));

    if (trend) {
      trend.expenses += toAmount(expense.amount);
    }
  });

  trends.forEach((trend) => {
    trend.net_profit = trend.income - trend.expenses;
  });

  // -------------------------------------------------------
  // 5. Receivables
  // -------------------------------------------------------

  const receivables: DashboardReceivable[] = invoices
    .map((invoice) => {
      const balance = invoiceBalances.get(invoice.id);
      const paidAmount = balance?.cashPaid ?? 0;
      const creditApplied = balance?.creditApplied ?? 0;
      const remaining = balance?.remaining ?? 0;

      const daysOverdue = getDaysOverdue(invoice.due_date, today);

      return {
        id: invoice.id,
        invoice_number: invoice.invoice_number,
        amount: balance?.obligation ?? toAmount(invoice.amount),
        paid_amount: paidAmount,
        credit_applied_amount: creditApplied,
        remaining_amount: remaining,
        due_date: invoice.due_date,
        status: daysOverdue > 0 ? "OVERDUE" : invoice.status,
        days_overdue: daysOverdue,
        aging_bucket: getAgingBucket(daysOverdue),
      };
    })
    .filter((invoice) => invoice.remaining_amount > 0)
    .sort((a, b) => {
      // Invoice terlambat lebih dahulu.
      if (a.days_overdue !== b.days_overdue) {
        return b.days_overdue - a.days_overdue;
      }

      // Jika sama, piutang terbesar lebih dahulu.
      return b.remaining_amount - a.remaining_amount;
    });

  const outstandingReceivables = receivables.reduce(
    (total, invoice) => total + invoice.remaining_amount,
    0,
  );

  const overdueInvoices = receivables.filter(
    (invoice) => invoice.status === "OVERDUE",
  ).length;
  const creditEntryTypes = new Map(
    tenantCredits.map((entry) => [entry.id, entry.entry_type]),
  );
  const creditAppliedThisMonth = tenantCredits.reduce((total, entry) => {
    const entryDate = getDateInTimezone(new Date(entry.created_at), timezone);
    if (getMonthKey(entryDate) !== currentMonth) return total;
    if (entry.entry_type === "APPLY") return total + Number(entry.amount);
    if (
      entry.entry_type === "REVERSAL" &&
      entry.reverses_entry_id &&
      creditEntryTypes.get(entry.reverses_entry_id) === "APPLY"
    ) {
      return total - Number(entry.amount);
    }
    return total;
  }, 0);

  // -------------------------------------------------------
  // 6. Maintenance
  // -------------------------------------------------------

  const roomMap = new Map(rooms.map((room) => [room.id, room.room_number]));

  const maintenance: DashboardMaintenance[] = maintenanceRows.map((item) => ({
    id: item.id,
    title: item.title,
    category: item.category,
    priority: item.priority,
    status: item.status,
    reported_at: item.reported_at,
    property_name: item.property_id
      ? (propertyMap.get(item.property_id) ?? "-")
      : "-",
    room_number: item.room_id ? (roomMap.get(item.room_id) ?? null) : null,
  }));

  // -------------------------------------------------------
  // 7. Recent activities
  // -------------------------------------------------------

  const paymentActivities: DashboardActivity[] = financeIncomes.map(
    (payment) => {
      const isBooking = payment.source === "BOOKING";

      const reference = isBooking
        ? payment.booking_number
        : (payment.invoice_number ?? payment.payment_number);

      const tenantDescription =
        payment.tenant_name && payment.tenant_name !== "-"
          ? ` - ${payment.tenant_name}`
          : "";

      return {
        id: `${isBooking ? "BOOK" : "PAY"}-${payment.id}`,
        type: isBooking ? "BOOKING" : "PAYMENT",
        title: isBooking
          ? "Pembayaran booking diterima"
          : "Pembayaran invoice diterima",
        description: `${reference}${tenantDescription}`,
        amount: toAmount(payment.amount),
        date: payment.payment_date,
      };
    },
  );

  const expenseActivities: DashboardActivity[] = financeExpenses.map(
    (expense) => {
      const isBookingRefund = expense.source === "BOOKING_REFUND";

      return {
        id: `${isBookingRefund ? "REF" : "EXP"}-${expense.id}`,
        type: isBookingRefund ? "REFUND" : "EXPENSE",
        title: isBookingRefund
          ? "Refund booking dicatat"
          : "Pengeluaran operasional dicatat",
        description: expense.description || expense.expense_number,
        amount: toAmount(expense.amount),
        date: expense.expense_date,
      };
    },
  );

  const maintenanceActivities: DashboardActivity[] = maintenanceRows.map(
    (item) => ({
      id: `MNT-${item.id}`,
      type: "MAINTENANCE",
      title: "Laporan maintenance baru",
      description: item.title,
      amount: null,
      date: item.reported_at,
    }),
  );

  const activities: DashboardActivity[] = [
    ...paymentActivities,
    ...expenseActivities,
    ...maintenanceActivities,
  ]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 8);

  // -------------------------------------------------------
  // 8. Final response
  // -------------------------------------------------------

  return {
    generated_at: new Date().toISOString(),
    timezone,
    kpi: {
      total_properties: properties.length,
      total_rooms: rooms.length,
      occupied_rooms: occupiedRooms.length,
      reserved_rooms: reservedRooms.length,
      available_rooms: availableRooms.length,
      maintenance_rooms: maintenanceRooms.length,
      occupancy_rate: occupancyRate,
      active_tenants: activeTenantIds.size,
      income_this_month: monthlyIncome,
      credit_applied_this_month: creditAppliedThisMonth,
      expenses_this_month: monthlyExpenses,
      net_profit_this_month: monthlyIncome - monthlyExpenses,
      outstanding_receivables: outstandingReceivables,
      overdue_invoices: overdueInvoices,
    },
    property_occupancy: propertyOccupancy,
    financial_trends: trends,
    receivables: receivables.slice(0, 5),
    maintenance: maintenance.slice(0, 5),
    activities,
  };
}
