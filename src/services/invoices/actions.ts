"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { generateInvoiceSchema } from "@/services/invoices/schema";
import { getInvoiceById } from "@/services/invoices/service";
import type { InvoiceModel } from "@/services/invoices/interface";

interface GenerateInvoiceResult {
  success: boolean;
  message: string;
  createdCount?: number;
  skippedCount?: number;
}

interface InvoiceGenerationRpcResult {
  created_count: number;
  skipped_count: number;
}

export async function getInvoiceDetailAction(invoiceId: string): Promise<
  | { success: true; data: InvoiceModel }
  | { success: false; message: string }
> {
  try {
    const data = await getInvoiceById(invoiceId);
    if (!data) {
      return { success: false, message: "Invoice tidak ditemukan." };
    }

    return { success: true, data };
  } catch (error) {
    console.error("getInvoiceDetailAction error:", error);
    return {
      success: false,
      message:
        error instanceof Error ? error.message : "Gagal memuat detail invoice.",
    };
  }
}

function isInvoiceGenerationResult(
  value: unknown,
): value is InvoiceGenerationRpcResult {
  if (!value || typeof value !== "object") return false;
  const result = value as Record<string, unknown>;

  return (
    Number.isInteger(result.created_count) &&
    Number.isInteger(result.skipped_count)
  );
}

export async function generateInvoices(
  values: unknown,
): Promise<GenerateInvoiceResult> {
  const validation = generateInvoiceSchema.safeParse(values);

  if (!validation.success) {
    return {
      success: false,
      message: validation.error.issues[0]?.message ?? "Periode tidak valid",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { success: false, message: "Unauthorized" };
  }

  const billingPeriod = `${validation.data.billing_period}-01`;
  const { data, error } = await supabase.rpc("generate_rental_invoices", {
    p_billing_period: billingPeriod,
  });

  if (error) {
    return { success: false, message: error.message };
  }

  if (!isInvoiceGenerationResult(data)) {
    return {
      success: false,
      message: "Respons pembuatan invoice tidak valid",
    };
  }

  revalidatePath("/invoices");
  revalidatePath("/finance");
  revalidatePath("/dashboard");
  revalidatePath("/reports");

  return {
    success: true,
    message: `Berhasil membuat ${data.created_count} invoice.`,
    createdCount: data.created_count,
    skippedCount: data.skipped_count,
  };
}
