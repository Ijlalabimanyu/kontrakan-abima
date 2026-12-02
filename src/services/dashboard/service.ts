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
  ]);

  // -------------------------------------------------------
  // 2. Shared financial aggregation
  // -------------------------------------------------------

  // Aturan income dan expenses sama persis dengan Finance.
  const financeIncomes = getFinanceIncomes(invoicePayments, bookings);
  const financeExpenses = getFinanceExpenses(operationalExpenses, bookings);

  // -------------------------------------------------------
  // 3. Occupancy
  // -------------------------------------------------------

  const occupiedRoomIds = new Set<string>();
  const reservedRoomIds = new Set<string>();
  const activeTenantIds = new Set<string>();

  contracts.forEach((contract) => {
    // Kontrak yang sudah berakhir tidak dihitung.
    // end_date bersifat inklusif: kamar masih ditempati
    // sampai tanggal akhir kontrak.
    const hasNotEnded = !contract.end_date || contract.end_date >= today;

    if (!hasNotEnded) return;

    if (contract.start_date <= today) {
      // Kontrak yang sudah dimulai.
      occupiedRoomIds.add(contract.room_id);

      // Jika ada data kontrak ganda untuk kamar yang sama,
      // kontrak berjalan memiliki prioritas atas reserved.
      reservedRoomIds.delete(contract.room_id);

      activeTenantIds.add(contract.tenant_id);
      return;
    }

    // Kontrak masa depan.
    // Jangan menimpa kamar yang sudah memiliki kontrak berjalan.
    if (!occupiedRoomIds.has(contract.room_id)) {
      reservedRoomIds.add(contract.room_id);
    }
  });

  // Maintenance hanya dihitung jika tidak memiliki kontrak
  // yang sedang berlaku maupun kontrak masa depan.
  const maintenanceRoomIds = new Set(
    rooms
      .filter(
        (room) =>
          room.status === "MAINTENANCE" &&
          !occupiedRoomIds.has(room.id) &&
          !reservedRoomIds.has(room.id),
      )
      .map((room) => room.id),
  );

  // Sisa kamar yang tidak masuk kategori occupied,
  // reserved, maupun maintenance dikategorikan available.
  // Ini membuat empat kategori saling eksklusif.
  const availableRoomIds = new Set(
    rooms
      .filter(
        (room) =>
          !occupiedRoomIds.has(room.id) &&
          !reservedRoomIds.has(room.id) &&
          !maintenanceRoomIds.has(room.id),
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

  const paidByInvoice = new Map<string, number>();

  invoicePayments.forEach((payment) => {
    const current = paidByInvoice.get(payment.invoice_id) ?? 0;

    paidByInvoice.set(payment.invoice_id, current + toAmount(payment.amount));
  });

  const receivables: DashboardReceivable[] = invoices
    .map((invoice) => {
      const paidAmount = paidByInvoice.get(invoice.id) ?? 0;
      const remaining = Math.max(0, toAmount(invoice.amount) - paidAmount);

      const daysOverdue = getDaysOverdue(invoice.due_date, today);

      return {
        id: invoice.id,
        invoice_number: invoice.invoice_number,
        amount: toAmount(invoice.amount),
        paid_amount: paidAmount,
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
