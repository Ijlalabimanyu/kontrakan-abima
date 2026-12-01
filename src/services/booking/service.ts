import { createClient } from "@/lib/supabase/server";

import {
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

export async function getBookings(): Promise<BookingModel[]> {
  const { supabase, user } = await getAuthenticatedContext();

  const [
    bookingsResult,
    roomsResult,
    propertiesResult,
    paymentsResult,
    refundsResult,
  ] = await Promise.all([
    supabase
      .from("room_bookings")
      .select("*")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false }),

    supabase
      .from("rooms")
      .select("id, room_number, property_id")
      .eq("owner_id", user.id),

    supabase.from("properties").select("id, name").eq("owner_id", user.id),

    supabase
      .from("room_booking_payments")
      .select("*")
      .eq("owner_id", user.id)
      .order("payment_date", { ascending: false }),

    supabase
      .from("room_booking_refunds")
      .select("*")
      .eq("owner_id", user.id)
      .order("refund_date", { ascending: false }),
  ]);

  if (bookingsResult.error) throw new Error(bookingsResult.error.message);
  if (roomsResult.error) throw new Error(roomsResult.error.message);
  if (propertiesResult.error) throw new Error(propertiesResult.error.message);
  if (paymentsResult.error) throw new Error(paymentsResult.error.message);
  if (refundsResult.error) throw new Error(refundsResult.error.message);

  const rooms = roomsResult.data ?? [];
  const properties = propertiesResult.data ?? [];

  const bookings = bookingsResult.data ?? [];

  const payments = (paymentsResult.data ?? []) as BookingPaymentModel[];
  const refunds = (refundsResult.data ?? []) as BookingRefundModel[];

  const roomMap = new Map(rooms.map((room) => [room.id, room]));

  const propertyMap = new Map(
    properties.map((property) => [property.id, property.name]),
  );

  const paymentsMap = new Map<string, BookingPaymentModel[]>();
  const refundsMap = new Map<string, BookingRefundModel[]>();

  for (const payment of payments) {
    const current = paymentsMap.get(payment.booking_id) ?? [];
    current.push(payment);
    paymentsMap.set(payment.booking_id, current);
  }

  for (const refund of refunds) {
    const current = refundsMap.get(refund.booking_id) ?? [];
    current.push(refund);
    refundsMap.set(refund.booking_id, current);
  }

  return bookings.map((booking) => {
    const room = roomMap.get(booking.room_id);

    const bookingPayments = paymentsMap.get(booking.id) ?? [];
    const bookingRefunds = refundsMap.get(booking.id) ?? [];

    const paidAmount = bookingPayments.reduce(
      (total, payment) => total + Number(payment.amount),
      0,
    );

    return {
      ...booking,

      rental_amount: Number(booking.rental_amount),
      booking_amount: Number(booking.booking_amount),
      forfeited_amount: Number(booking.forfeited_amount),

      room_number: room?.room_number ?? "-",
      property_name: room ? (propertyMap.get(room.property_id) ?? "-") : "-",

      paid_amount: paidAmount,
      remaining_booking_amount: Math.max(
        Number(booking.booking_amount) - paidAmount,
        0,
      ),

      payments: bookingPayments,
      refunds: bookingRefunds,
    };
  }) as BookingModel[];
}

export async function getBookingDetail(
  bookingId: string,
): Promise<BookingModel | null> {
  if (!bookingId) return null;

  const bookings = await getBookings();

  return bookings.find((booking) => booking.id === bookingId) ?? null;
}

export async function getBookingRooms(): Promise<BookingRoomOption[]> {
  const { supabase, user } = await getAuthenticatedContext();

  const [roomsResult, propertiesResult, contractsResult, bookingsResult] =
    await Promise.all([
      supabase
        .from("rooms")
        .select("id, room_number, property_id, monthly_price, status")
        .eq("owner_id", user.id),

      supabase.from("properties").select("id, name").eq("owner_id", user.id),

      supabase
        .from("rental_contracts")
        .select("room_id")
        .eq("owner_id", user.id)
        .eq("status", "ACTIVE"),

      supabase
        .from("room_bookings")
        .select("room_id, status, expires_at")
        .eq("owner_id", user.id)
        .in("status", ["PENDING_PAYMENT", "CONFIRMED"]),
    ]);

  if (roomsResult.error) throw new Error(roomsResult.error.message);
  if (propertiesResult.error) throw new Error(propertiesResult.error.message);
  if (contractsResult.error) throw new Error(contractsResult.error.message);
  if (bookingsResult.error) throw new Error(bookingsResult.error.message);

  const propertyMap = new Map(
    (propertiesResult.data ?? []).map((property) => [
      property.id,
      property.name,
    ]),
  );

  // Kamar yang memiliki kontrak aktif.
  const activeContractRoomIds = new Set(
    (contractsResult.data ?? []).map((contract) => contract.room_id),
  );

  // Kamar yang memiliki booking aktif dan belum kedaluwarsa.
  const activeBookingRoomIds = new Set(
    (bookingsResult.data ?? [])
      .filter(
        (booking) =>
          booking.status === "CONFIRMED" ||
          !booking.expires_at ||
          new Date(booking.expires_at).getTime() > Date.now(),
      )
      .map((booking) => booking.room_id),
  );

  return (roomsResult.data ?? []).map((room) => ({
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
