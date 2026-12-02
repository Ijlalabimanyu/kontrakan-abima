import { createClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all-rows";
import type {
  BookingListModel,
  BookingModel,
  BookingPaymentModel,
  BookingRefundModel,
  BookingRoomOption,
} from "./interface";

async function getAuthenticatedContext() {
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new Error("Unauthorized");
  }

  return { supabase, user };
}

type BookingPaymentSummary = Pick<
  BookingPaymentModel,
  "id" | "booking_id" | "amount"
>;

const CHUNK_SIZE = 200;

async function fetchBookingPayments(
  bookingIds: string[],
  ownerId: string,
): Promise<BookingPaymentSummary[]> {
  const { supabase } = await getAuthenticatedContext();
  const results: BookingPaymentSummary[] = [];

  for (let index = 0; index < bookingIds.length; index += CHUNK_SIZE) {
    const chunkIds = bookingIds.slice(index, index + CHUNK_SIZE);

    const payments = await fetchAllRows((from, to) =>
      supabase
        .from("room_booking_payments")
        .select("id, booking_id, amount")
        .eq("owner_id", ownerId)
        .in("booking_id", chunkIds)
        .order("id", { ascending: true })
        .range(from, to),
    );

    results.push(...payments);
  }

  return results;
}

async function fetchBookingPaymentDetails(
  bookingIds: string[],
  ownerId: string,
): Promise<BookingPaymentModel[]> {
  const { supabase } = await getAuthenticatedContext();
  const results: BookingPaymentModel[] = [];

  for (let index = 0; index < bookingIds.length; index += CHUNK_SIZE) {
    const chunkIds = bookingIds.slice(index, index + CHUNK_SIZE);

    const payments = await fetchAllRows((from, to) =>
      supabase
        .from("room_booking_payments")
        .select("*")
        .eq("owner_id", ownerId)
        .in("booking_id", chunkIds)
        .order("payment_date", { ascending: false })
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to),
    );

    results.push(...payments);
  }

  return results;
}

async function fetchBookingRefunds(
  bookingIds: string[],
  ownerId: string,
): Promise<BookingRefundModel[]> {
  const { supabase } = await getAuthenticatedContext();
  const results: BookingRefundModel[] = [];

  for (let index = 0; index < bookingIds.length; index += CHUNK_SIZE) {
    const chunkIds = bookingIds.slice(index, index + CHUNK_SIZE);

    const refunds = await fetchAllRows((from, to) =>
      supabase
        .from("room_booking_refunds")
        .select("*")
        .eq("owner_id", ownerId)
        .in("booking_id", chunkIds)
        .order("refund_date", { ascending: false })
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to),
    );

    results.push(...refunds);
  }

  return results;
}

async function fetchBookingRoomsByIds(roomIds: string[], ownerId: string) {
  const { supabase } = await getAuthenticatedContext();
  const results: {
    id: string;
    room_number: string;
    property_id: string;
  }[] = [];

  for (let index = 0; index < roomIds.length; index += CHUNK_SIZE) {
    const chunkIds = roomIds.slice(index, index + CHUNK_SIZE);

    const rooms = await fetchAllRows((from, to) =>
      supabase
        .from("rooms")
        .select("id, room_number, property_id")
        .eq("owner_id", ownerId)
        .in("id", chunkIds)
        .order("id", { ascending: true })
        .range(from, to),
    );

    results.push(...rooms);
  }

  return results;
}

async function fetchBookingPropertiesByIds(
  propertyIds: string[],
  ownerId: string,
) {
  const { supabase } = await getAuthenticatedContext();
  const results: { id: string; name: string }[] = [];

  for (let index = 0; index < propertyIds.length; index += CHUNK_SIZE) {
    const chunkIds = propertyIds.slice(index, index + CHUNK_SIZE);

    const properties = await fetchAllRows((from, to) =>
      supabase
        .from("properties")
        .select("id, name")
        .eq("owner_id", ownerId)
        .in("id", chunkIds)
        .order("id", { ascending: true })
        .range(from, to),
    );

    results.push(...properties);
  }

  return results;
}

export async function getBookingList(): Promise<BookingListModel[]> {
  const { supabase, user } = await getAuthenticatedContext();

  const bookings = await fetchAllRows((from, to) =>
    supabase
      .from("room_bookings")
      .select("*")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to),
  );

  if (!bookings.length) return [];

  const roomIds = [...new Set(bookings.map((booking) => booking.room_id))];
  const bookingIds = bookings.map((booking) => booking.id);

  const [rooms, payments] = await Promise.all([
    fetchBookingRoomsByIds(roomIds, user.id),
    fetchBookingPayments(bookingIds, user.id),
  ]);

  const propertyIds = [...new Set(rooms.map((room) => room.property_id))];

  const properties = propertyIds.length
    ? await fetchBookingPropertiesByIds(propertyIds, user.id)
    : [];

  const roomMap = new Map(rooms.map((room) => [room.id, room]));

  const propertyMap = new Map(
    properties.map((property) => [property.id, property.name]),
  );

  const paidAmountMap = new Map<string, number>();

  for (const payment of payments) {
    const current = paidAmountMap.get(payment.booking_id) ?? 0;

    paidAmountMap.set(payment.booking_id, current + Number(payment.amount));
  }

  return bookings.map((booking) => {
    const room = roomMap.get(booking.room_id);
    const bookingAmount = Number(booking.booking_amount);
    const paidAmount = paidAmountMap.get(booking.id) ?? 0;

    return {
      ...booking,
      rental_amount: Number(booking.rental_amount),
      booking_amount: bookingAmount,
      forfeited_amount: Number(booking.forfeited_amount),
      room_number: room?.room_number ?? "-",
      property_name: room ? (propertyMap.get(room.property_id) ?? "-") : "-",
      paid_amount: paidAmount,
      remaining_booking_amount: Math.max(bookingAmount - paidAmount, 0),
    };
  }) as BookingListModel[];
}

export async function getBookings(): Promise<BookingModel[]> {
  const bookings = await getBookingList();

  if (!bookings.length) return [];

  const bookingIds = bookings.map((booking) => booking.id);
  const ownerId = bookings[0].owner_id;
  const [payments, refunds] = await Promise.all([
    fetchBookingPaymentDetails(bookingIds, ownerId),
    fetchBookingRefunds(bookingIds, ownerId),
  ]);

  const paymentsByBooking = new Map<string, BookingPaymentModel[]>();
  const refundsByBooking = new Map<string, BookingRefundModel[]>();

  payments.forEach((payment) => {
    const bookingPayments = paymentsByBooking.get(payment.booking_id) ?? [];
    bookingPayments.push(payment);
    paymentsByBooking.set(payment.booking_id, bookingPayments);
  });

  refunds.forEach((refund) => {
    const bookingRefunds = refundsByBooking.get(refund.booking_id) ?? [];
    bookingRefunds.push(refund);
    refundsByBooking.set(refund.booking_id, bookingRefunds);
  });

  return bookings.map((booking) => ({
    ...booking,
    payments: paymentsByBooking.get(booking.id) ?? [],
    refunds: refundsByBooking.get(booking.id) ?? [],
  }));
}

export async function getBookingDetail(
  bookingId: string,
): Promise<BookingModel | null> {
  if (!bookingId) return null;

  const { supabase, user } = await getAuthenticatedContext();

  // 1. Ambil satu booking berdasarkan ID dan owner.
  const { data: booking, error: bookingError } = await supabase
    .from("room_bookings")
    .select("*")
    .eq("id", bookingId)
    .eq("owner_id", user.id)
    .maybeSingle();

  if (bookingError) {
    throw new Error(bookingError.message);
  }

  if (!booking) return null;

  // 2. Ambil relasi booking secara paralel.
  const [roomResult, payments, refunds] = await Promise.all([
    supabase
      .from("rooms")
      .select("id, room_number, property_id")
      .eq("id", booking.room_id)
      .eq("owner_id", user.id)
      .maybeSingle(),

    fetchAllRows((from, to) =>
      supabase
        .from("room_booking_payments")
        .select("*")
        .eq("owner_id", user.id)
        .eq("booking_id", bookingId)
        .order("payment_date", { ascending: false })
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to),
    ),

    fetchAllRows((from, to) =>
      supabase
        .from("room_booking_refunds")
        .select("*")
        .eq("owner_id", user.id)
        .eq("booking_id", bookingId)
        .order("refund_date", { ascending: false })
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to),
    ),
  ]);

  if (roomResult.error) {
    throw new Error(roomResult.error.message);
  }

  const room = roomResult.data;

  // 3. Ambil property jika room ditemukan.
  let propertyName = "-";

  if (room) {
    const { data: property, error: propertyError } = await supabase
      .from("properties")
      .select("id, name")
      .eq("id", room.property_id)
      .eq("owner_id", user.id)
      .maybeSingle();

    if (propertyError) {
      throw new Error(propertyError.message);
    }

    propertyName = property?.name ?? "-";
  }

  // 4. Hitung total pembayaran.
  const paidAmount = payments.reduce(
    (total, payment) => total + Number(payment.amount),
    0,
  );

  const bookingAmount = Number(booking.booking_amount);

  // 5. Return dengan struktur BookingModel yang sama.
  return {
    ...booking,

    rental_amount: Number(booking.rental_amount),
    booking_amount: bookingAmount,
    forfeited_amount: Number(booking.forfeited_amount),

    room_number: room?.room_number ?? "-",
    property_name: propertyName,

    paid_amount: paidAmount,
    remaining_booking_amount: Math.max(bookingAmount - paidAmount, 0),

    payments,
    refunds,
  } as BookingModel;
}

export async function getBookingRooms(): Promise<BookingRoomOption[]> {
  const { supabase, user } = await getAuthenticatedContext();

  const [rooms, properties, contracts, bookings] = await Promise.all([
    // Rooms
    fetchAllRows((from, to) =>
      supabase
        .from("rooms")
        .select("id, room_number, property_id, monthly_price, status")
        .eq("owner_id", user.id)
        .order("id", { ascending: true })
        .range(from, to),
    ),

    // Properties
    fetchAllRows((from, to) =>
      supabase
        .from("properties")
        .select("id, name")
        .eq("owner_id", user.id)
        .order("id", { ascending: true })
        .range(from, to),
    ),

    // Active contracts
    fetchAllRows((from, to) =>
      supabase
        .from("rental_contracts")
        .select("id, room_id")
        .eq("owner_id", user.id)
        .eq("status", "ACTIVE")
        .order("room_id", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to),
    ),

    // Pending and confirmed bookings
    fetchAllRows((from, to) =>
      supabase
        .from("room_bookings")
        .select("id, room_id, status, expires_at")
        .eq("owner_id", user.id)
        .in("status", ["PENDING_PAYMENT", "CONFIRMED"])
        .order("room_id", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to),
    ),
  ]);

  const propertyMap = new Map(
    properties.map((property) => [property.id, property.name]),
  );

  // Kamar yang memiliki kontrak aktif.
  const activeContractRoomIds = new Set(
    contracts.map((contract) => contract.room_id),
  );

  // Gunakan satu timestamp agar pengecekan konsisten.
  const now = Date.now();

  // Kamar yang memiliki booking aktif dan belum kedaluwarsa.
  const activeBookingRoomIds = new Set(
    bookings
      .filter(
        (booking) =>
          booking.status === "CONFIRMED" ||
          !booking.expires_at ||
          new Date(booking.expires_at).getTime() > now,
      )
      .map((booking) => booking.room_id),
  );

  return rooms.map((room) => ({
    id: room.id,
    room_number: room.room_number,
    property_name: propertyMap.get(room.property_id) ?? "-",
    monthly_price: Number(room.monthly_price),
    status: room.status as BookingRoomOption["status"],
    is_reserved: activeBookingRoomIds.has(room.id),
    has_active_contract: activeContractRoomIds.has(room.id),
  }));
}

export async function getBookingProofUrl(proofPath: string): Promise<string> {
  const { supabase, user } = await getAuthenticatedContext();

  if (!proofPath || !proofPath.startsWith(`${user.id}/`)) {
    throw new Error("Akses bukti pembayaran tidak diizinkan");
  }

  const { data, error } = await supabase.storage
    .from("booking-proofs")
    .createSignedUrl(proofPath, 60 * 5);

  if (error) throw new Error(error.message);

  return data.signedUrl;
}
