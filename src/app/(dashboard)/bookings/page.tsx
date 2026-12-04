import { Suspense } from "react";
import { connection } from "next/server";
import { getBookingRooms, getBookingList } from "@/services/booking/service";
import BookingTable from "@/features/booking/BookingTable";
import BookingsLoading from "@/features/booking/BookingLoading";
import { getOwnerToday } from "@/lib/supabase/timezone";

async function BookingsContent() {
  await connection();

  const [bookings, rooms, ownerToday] = await Promise.all([
    getBookingList(),
    getBookingRooms(),
    getOwnerToday(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[#202C26]">
          Manajemen Booking
        </h1>

        <p className="mt-1 text-sm text-[#68756D]">
          Kelola pemesanan kamar, pembayaran booking, dan konfirmasi calon
          penyewa.
        </p>
      </div>

      <BookingTable bookings={bookings} rooms={rooms} ownerToday={ownerToday} />
    </div>
  );
}

export default function BookingsPage() {
  return (
    <Suspense fallback={<BookingsLoading />}>
      <BookingsContent />
    </Suspense>
  );
}
