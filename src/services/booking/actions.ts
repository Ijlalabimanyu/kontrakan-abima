"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  bookingPaymentSchema,
  cancelBookingSchema,
  convertBookingSchema,
  createBookingSchema,
  updateBookingSchema,
} from "./schema";
import { getBookingDetail } from "./service";
import type { BookingModel, BookingRpcResult } from "./interface";

export interface BookingActionState {
  success: boolean;
  message: string;
  data?: BookingRpcResult;
}

const initialState: BookingActionState = {
  success: false,
  message: "",
};

export async function getBookingDetailAction(bookingId: string): Promise<
  | { success: true; data: BookingModel }
  | { success: false; message: string }
> {
  try {
    const data = await getBookingDetail(bookingId);
    if (!data) {
      return { success: false, message: "Booking tidak ditemukan." };
    }

    return { success: true, data };
  } catch (error) {
    console.error("getBookingDetailAction error:", error);
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Gagal memuat detail booking.",
    };
  }
}

type RpcResponse = {
  data: BookingRpcResult | null;
  error: {
    message: string;
    code?: string;
  } | null;
};

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

async function getAuthenticatedUser() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  return { supabase, user };
}

async function callBookingRpc(
  supabase: SupabaseServerClient,
  functionName: string,
  args: Record<string, unknown>,
): Promise<RpcResponse> {
  return supabase.rpc(functionName, args) as unknown as Promise<RpcResponse>;
}

function getFormString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function getProofFile(formData: FormData): File | null {
  const value = formData.get("proof");

  if (typeof File !== "undefined" && value instanceof File && value.size > 0) {
    return value;
  }

  return null;
}

/**
 * Validasi expiry booking.
 * Masa berlaku harus lebih dari sekarang dan maksimal 7 hari.
 */
function validateBookingExpiry(value: string): {
  date: Date | null;
  error: string | null;
} {
  if (!value) {
    return {
      date: null,
      error: "Batas waktu pembayaran wajib diisi.",
    };
  }

  const timestamp = Date.parse(value);

  if (!Number.isFinite(timestamp)) {
    return {
      date: null,
      error: "Batas waktu pembayaran tidak valid.",
    };
  }

  const expiryDate = new Date(timestamp);
  const now = Date.now();
  const maxExpiry = now + 7 * 24 * 60 * 60 * 1000;

  if (timestamp <= now) {
    return {
      date: null,
      error: "Batas waktu booking harus lebih dari waktu sekarang.",
    };
  }

  if (timestamp > maxExpiry) {
    return {
      date: null,
      error: "Batas waktu booking maksimal 7 hari dari sekarang.",
    };
  }

  return {
    date: expiryDate,
    error: null,
  };
}

async function uploadBookingProof(
  supabase: SupabaseServerClient,
  ownerId: string,
  bookingId: string,
  type: "payments" | "refunds",
  file: File,
): Promise<{ path: string | null; error: string | null }> {
  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
  ];

  if (!allowedTypes.includes(file.type)) {
    return {
      path: null,
      error: "Format bukti harus JPG, PNG, WEBP, atau PDF.",
    };
  }

  if (file.size > 5 * 1024 * 1024) {
    return {
      path: null,
      error: "Ukuran bukti maksimal 5 MB.",
    };
  }

  const extensionMap: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "application/pdf": "pdf",
  };

  const fileName = `${randomUUID()}.${extensionMap[file.type]}`;
  const path = `${ownerId}/${bookingId}/${type}/${fileName}`;

  const { error } = await supabase.storage
    .from("booking-proofs")
    .upload(path, file, {
      contentType: file.type,
      upsert: false,
    });

  if (error) {
    return {
      path: null,
      error: error.message,
    };
  }

  return {
    path,
    error: null,
  };
}

function revalidateBookingPages() {
  revalidatePath("/bookings");
  revalidatePath("/rooms");
  revalidatePath("/contracts");
  revalidatePath("/tenants");
  revalidatePath("/invoices");
  revalidatePath("/finance");
  revalidatePath("/reports");
  revalidatePath("/dashboard");
}

function getRpcFailureMessage(
  result: RpcResponse,
  fallback: string,
): string | null {
  if (result.error) {
    return result.error.message;
  }

  if (!result.data?.success) {
    return result.data?.message ?? fallback;
  }

  return null;
}

// =========================================================
// CREATE BOOKING
// =========================================================

export async function createBooking(
  _prevState: BookingActionState,
  formData: FormData,
): Promise<BookingActionState> {
  try {
    const { supabase, user } = await getAuthenticatedUser();

    if (!user) {
      return {
        ...initialState,
        message: "Unauthorized",
      };
    }

    const parsed = createBookingSchema.safeParse({
      room_id: getFormString(formData, "room_id"),
      tenant_name: getFormString(formData, "tenant_name"),
      tenant_phone: getFormString(formData, "tenant_phone"),
      tenant_email: getFormString(formData, "tenant_email"),
      move_in_date: getFormString(formData, "move_in_date"),
      booking_amount: getFormString(formData, "booking_amount"),
      expires_at: getFormString(formData, "expires_at"),
      notes: getFormString(formData, "notes"),
    });

    if (!parsed.success) {
      return {
        ...initialState,
        message: parsed.error.issues[0]?.message ?? "Data tidak valid.",
      };
    }

    const expiry = validateBookingExpiry(parsed.data.expires_at);

    if (expiry.error || !expiry.date) {
      return {
        ...initialState,
        message: expiry.error ?? "Batas waktu pembayaran tidak valid.",
      };
    }

    // Pemeriksaan awal kamar.
    // Validasi final tetap dilakukan oleh RPC dengan row lock.
    const { data: room, error: roomError } = await supabase
      .from("rooms")
      .select("id, status")
      .eq("id", parsed.data.room_id)
      .eq("owner_id", user.id)
      .maybeSingle();

    if (roomError || !room) {
      return {
        ...initialState,
        message: "Kamar tidak ditemukan.",
      };
    }

    if (room.status !== "AVAILABLE") {
      return {
        ...initialState,
        message: "Kamar tidak tersedia untuk booking.",
      };
    }

    const result = await callBookingRpc(supabase, "create_room_booking", {
      p_room_id: parsed.data.room_id,
      p_tenant_name: parsed.data.tenant_name,
      p_tenant_phone: parsed.data.tenant_phone,
      p_move_in_date: parsed.data.move_in_date,
      p_booking_amount: parsed.data.booking_amount,
      p_tenant_email: parsed.data.tenant_email || null,
      p_expires_at: expiry.date.toISOString(),
      p_notes: parsed.data.notes || null,
    });

    const failure = getRpcFailureMessage(result, "Gagal membuat booking.");

    if (failure) {
      return {
        ...initialState,
        message: failure,
        data: result.data ?? undefined,
      };
    }

    revalidateBookingPages();

    return {
      success: true,
      message: "Booking berhasil dibuat.",
      data: result.data ?? undefined,
    };
  } catch (error) {
    return {
      ...initialState,
      message:
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat membuat booking.",
    };
  }
}

// =========================================================
// UPDATE BOOKING
// =========================================================

export async function updateBooking(
  _prevState: BookingActionState,
  formData: FormData,
): Promise<BookingActionState> {
  try {
    const { supabase, user } = await getAuthenticatedUser();

    if (!user) {
      return {
        ...initialState,
        message: "Unauthorized",
      };
    }

    const parsed = updateBookingSchema.safeParse({
      booking_id: getFormString(formData, "booking_id"),
      room_id: getFormString(formData, "room_id"),
      tenant_name: getFormString(formData, "tenant_name"),
      tenant_phone: getFormString(formData, "tenant_phone"),
      tenant_email: getFormString(formData, "tenant_email"),
      move_in_date: getFormString(formData, "move_in_date"),
      booking_amount: getFormString(formData, "booking_amount"),
      expires_at: getFormString(formData, "expires_at"),
      notes: getFormString(formData, "notes"),
    });

    if (!parsed.success) {
      return {
        ...initialState,
        message: parsed.error.issues[0]?.message ?? "Data tidak valid.",
      };
    }

    const expiry = validateBookingExpiry(parsed.data.expires_at);

    if (expiry.error || !expiry.date) {
      return {
        ...initialState,
        message: expiry.error ?? "Batas waktu pembayaran tidak valid.",
      };
    }

    const result = await callBookingRpc(supabase, "update_room_booking", {
      p_booking_id: parsed.data.booking_id,
      p_room_id: parsed.data.room_id,
      p_tenant_name: parsed.data.tenant_name,
      p_tenant_phone: parsed.data.tenant_phone,
      p_move_in_date: parsed.data.move_in_date,
      p_booking_amount: parsed.data.booking_amount,
      p_tenant_email: parsed.data.tenant_email || null,
      p_expires_at: expiry.date.toISOString(),
      p_notes: parsed.data.notes || null,
    });

    const failure = getRpcFailureMessage(result, "Gagal memperbarui booking.");

    if (failure) {
      return {
        ...initialState,
        message: failure,
        data: result.data ?? undefined,
      };
    }

    revalidateBookingPages();

    return {
      success: true,
      message: "Booking berhasil diperbarui.",
      data: result.data ?? undefined,
    };
  } catch (error) {
    return {
      ...initialState,
      message:
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat memperbarui booking.",
    };
  }
}

// =========================================================
// RECORD BOOKING PAYMENT
// =========================================================

export async function recordBookingPayment(
  _prevState: BookingActionState,
  formData: FormData,
): Promise<BookingActionState> {
  try {
    const { supabase, user } = await getAuthenticatedUser();

    if (!user) {
      return {
        ...initialState,
        message: "Unauthorized",
      };
    }

    const parsed = bookingPaymentSchema.safeParse({
      booking_id: getFormString(formData, "booking_id"),
      amount: getFormString(formData, "amount"),
      payment_date: getFormString(formData, "payment_date"),
      payment_method: getFormString(formData, "payment_method"),
      reference_number: getFormString(formData, "reference_number"),
      notes: getFormString(formData, "notes"),
    });

    if (!parsed.success) {
      return {
        ...initialState,
        message: parsed.error.issues[0]?.message ?? "Data tidak valid.",
      };
    }

    let proofPath: string | null = null;
    const proofFile = getProofFile(formData);

    if (proofFile) {
      const upload = await uploadBookingProof(
        supabase,
        user.id,
        parsed.data.booking_id,
        "payments",
        proofFile,
      );

      if (upload.error) {
        return {
          ...initialState,
          message: upload.error,
        };
      }

      proofPath = upload.path;
    }

    const result = await callBookingRpc(
      supabase,
      "record_room_booking_payment",
      {
        p_booking_id: parsed.data.booking_id,
        p_amount: parsed.data.amount,
        p_payment_date: parsed.data.payment_date,
        p_payment_method: parsed.data.payment_method,
        p_reference_number: parsed.data.reference_number || null,
        p_proof_path: proofPath,
        p_notes: parsed.data.notes || null,
      },
    );

    const failure = getRpcFailureMessage(
      result,
      "Gagal mencatat pembayaran booking.",
    );

    if (failure) {
      return {
        ...initialState,
        message: failure,
        data: result.data ?? undefined,
      };
    }

    revalidateBookingPages();

    return {
      success: true,
      message:
        result.data?.status === "CONFIRMED"
          ? "Pembayaran berhasil. Booking telah dikonfirmasi."
          : "Pembayaran booking berhasil dicatat.",
      data: result.data ?? undefined,
    };
  } catch (error) {
    return {
      ...initialState,
      message:
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat mencatat pembayaran.",
    };
  }
}

// =========================================================
// CANCEL BOOKING
// =========================================================

export async function cancelBooking(
  _prevState: BookingActionState,
  formData: FormData,
): Promise<BookingActionState> {
  try {
    const { supabase, user } = await getAuthenticatedUser();

    if (!user) {
      return {
        ...initialState,
        message: "Unauthorized",
      };
    }

    const outcome = getFormString(formData, "outcome");
    const requiresRefundMethod =
      outcome === "REFUNDED" || outcome === "PARTIALLY_REFUNDED";

    const parsed = cancelBookingSchema.safeParse({
      booking_id: getFormString(formData, "booking_id"),
      outcome,
      reason: getFormString(formData, "reason"),
      refund_amount: getFormString(formData, "refund_amount") || 0,
      refund_date: getFormString(formData, "refund_date"),
      payment_method: requiresRefundMethod
        ? getFormString(formData, "payment_method")
        : "TRANSFER",
      reference_number: getFormString(formData, "reference_number"),
      notes: getFormString(formData, "notes"),
    });

    if (!parsed.success) {
      return {
        ...initialState,
        message: parsed.error.issues[0]?.message ?? "Data tidak valid.",
      };
    }

    let proofPath: string | null = null;
    const proofFile = getProofFile(formData);

    if (proofFile && parsed.data.refund_amount > 0) {
      const upload = await uploadBookingProof(
        supabase,
        user.id,
        parsed.data.booking_id,
        "refunds",
        proofFile,
      );

      if (upload.error) {
        return {
          ...initialState,
          message: upload.error,
        };
      }

      proofPath = upload.path;
    }

    const result = await callBookingRpc(supabase, "cancel_room_booking", {
      p_booking_id: parsed.data.booking_id,
      p_outcome: parsed.data.outcome,
      p_reason: parsed.data.reason || null,
      p_refund_amount: parsed.data.refund_amount,
      p_refund_date: parsed.data.refund_date || null,
      p_payment_method: parsed.data.payment_method,
      p_reference_number: parsed.data.reference_number || null,
      p_proof_path: proofPath,
      p_notes: parsed.data.notes || null,
    });

    const failure = getRpcFailureMessage(result, "Gagal membatalkan booking.");

    if (failure) {
      return {
        ...initialState,
        message: failure,
        data: result.data ?? undefined,
      };
    }

    revalidateBookingPages();

    return {
      success: true,
      message: "Booking berhasil dibatalkan.",
      data: result.data ?? undefined,
    };
  } catch (error) {
    return {
      ...initialState,
      message:
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat membatalkan booking.",
    };
  }
}

// =========================================================
// CONVERT BOOKING
// =========================================================

export async function convertBooking(
  _prevState: BookingActionState,
  formData: FormData,
): Promise<BookingActionState> {
  try {
    const { supabase, user } = await getAuthenticatedUser();

    if (!user) {
      return {
        ...initialState,
        message: "Unauthorized",
      };
    }

    const parsed = convertBookingSchema.safeParse({
      booking_id: getFormString(formData, "booking_id"),
      payment_due_day: getFormString(formData, "payment_due_day"),
      end_date: getFormString(formData, "end_date"),
      tenant_identity_number: getFormString(formData, "tenant_identity_number"),
      tenant_address: getFormString(formData, "tenant_address"),
    });

    if (!parsed.success) {
      return {
        ...initialState,
        message: parsed.error.issues[0]?.message ?? "Data tidak valid.",
      };
    }

    const result = await callBookingRpc(supabase, "convert_room_booking", {
      p_booking_id: parsed.data.booking_id,
      p_payment_due_day: parsed.data.payment_due_day,
      p_end_date: parsed.data.end_date || null,
      p_tenant_identity_number: parsed.data.tenant_identity_number || null,
      p_tenant_address: parsed.data.tenant_address || null,
    });

    const failure = getRpcFailureMessage(
      result,
      "Gagal mengonversi booking menjadi kontrak.",
    );

    if (failure) {
      return {
        ...initialState,
        message: failure,
        data: result.data ?? undefined,
      };
    }

    revalidateBookingPages();

    return {
      success: true,
      message: "Booking berhasil dikonversi menjadi kontrak sewa.",
      data: result.data ?? undefined,
    };
  } catch (error) {
    return {
      ...initialState,
      message:
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat mengonversi booking.",
    };
  }
}
