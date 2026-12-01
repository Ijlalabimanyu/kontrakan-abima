import { z } from "zod";

const bookingFields = {
  room_id: z.string().uuid("Kamar wajib dipilih"),
  tenant_name: z.string().trim().min(2).max(150),
  tenant_phone: z.string().trim().min(8).max(30),
  tenant_email: z
    .union([z.string().trim().email("Format email tidak valid"), z.literal("")])
    .optional(),
  move_in_date: z.string().min(1),
  booking_amount: z.coerce.number().positive(),
  expires_at: z.string().min(1),
  notes: z.string().trim().max(500).optional(),
};

export const createBookingSchema = z.object(bookingFields);

export const updateBookingSchema = z.object({
  booking_id: z.string().uuid("Booking tidak valid"),
  ...bookingFields,
});

export const bookingPaymentSchema = z.object({
  booking_id: z.string().uuid("Booking tidak valid"),

  amount: z.coerce
    .number()
    .positive("Nominal pembayaran harus lebih besar dari nol"),

  payment_date: z.string().min(1, "Tanggal pembayaran wajib diisi"),

  payment_method: z.enum(["CASH", "TRANSFER", "QRIS"], {
    message: "Metode pembayaran tidak valid",
  }),

  reference_number: z.string().trim().max(150).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const cancelBookingSchema = z.object({
  booking_id: z.string().uuid("Booking tidak valid"),

  outcome: z.enum(
    ["NOT_APPLICABLE", "FORFEITED", "REFUNDED", "PARTIALLY_REFUNDED"],
    {
      message: "Hasil pembatalan tidak valid",
    },
  ),

  reason: z.string().trim().max(500).optional(),

  refund_amount: z.coerce
    .number()
    .min(0, "Nominal refund tidak boleh negatif")
    .default(0),

  refund_date: z.string().optional(),

  payment_method: z.enum(["CASH", "TRANSFER", "QRIS"]).default("TRANSFER"),

  reference_number: z.string().trim().max(150).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const convertBookingSchema = z.object({
  booking_id: z.string().uuid("Booking tidak valid"),

  payment_due_day: z.coerce
    .number()
    .int()
    .min(1, "Tanggal jatuh tempo minimal 1")
    .max(28, "Tanggal jatuh tempo maksimal 28"),

  end_date: z.string().optional(),

  tenant_identity_number: z.string().trim().max(50).optional(),
  tenant_address: z.string().trim().max(500).optional(),
});
