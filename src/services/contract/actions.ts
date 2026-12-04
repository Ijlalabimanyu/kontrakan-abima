"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  getDateInTimezone,
  getOwnerTimezone,
} from "@/lib/supabase/timezone";
import { contractSchema } from "@/services/contract/schema";
import { getContractById } from "@/services/contract/service";
import type { ContractModel } from "@/services/contract/interface";

export interface ContractActionState {
  success: boolean;
  message: string;
}

const initialState: ContractActionState = {
  success: false,
  message: "",
};

export async function getContractDetailAction(contractId: string): Promise<
  | { success: true; data: ContractModel }
  | { success: false; message: string }
> {
  try {
    const data = await getContractById(contractId);
    if (!data) {
      return { success: false, message: "Kontrak tidak ditemukan." };
    }

    return { success: true, data };
  } catch (error) {
    console.error("getContractDetailAction error:", error);
    return {
      success: false,
      message:
        error instanceof Error ? error.message : "Gagal memuat detail kontrak.",
    };
  }
}

async function getAuthenticatedUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return { supabase, user };
}

function validateContractData(formData: FormData) {
  return contractSchema.safeParse({
    room_id: formData.get("room_id"),
    tenant_id: formData.get("tenant_id"),
    start_date: formData.get("start_date"),
    end_date: formData.get("end_date") ?? "",
    monthly_price: formData.get("monthly_price"),
    payment_due_day: formData.get("payment_due_day"),
  });
}

function revalidateContractPages() {
  revalidatePath("/contracts");
  revalidatePath("/rooms");
  revalidatePath("/tenants");
  revalidatePath("/invoices");
  revalidatePath("/finance");
  revalidatePath("/dashboard");
  revalidatePath("/reports");
}

function getRpcErrorMessage(error: { message: string } | null) {
  return error?.message ?? null;
}

export async function createContract(
  _prevState: ContractActionState,
  formData: FormData,
): Promise<ContractActionState> {
  const { supabase, user } = await getAuthenticatedUser();

  if (!user) {
    return { ...initialState, message: "Unauthorized" };
  }

  const parsed = validateContractData(formData);
  if (!parsed.success) {
    return {
      ...initialState,
      message: parsed.error.issues[0]?.message ?? "Data tidak valid",
    };
  }

  const { error } = await supabase.rpc("create_rental_contract", {
    p_room_id: parsed.data.room_id,
    p_tenant_id: parsed.data.tenant_id,
    p_start_date: parsed.data.start_date,
    p_end_date: parsed.data.end_date || null,
    p_monthly_price: Number(parsed.data.monthly_price),
    p_payment_due_day: Number(parsed.data.payment_due_day),
  });

  const failure = getRpcErrorMessage(error);
  if (failure) {
    return { ...initialState, message: failure };
  }

  revalidateContractPages();
  return { success: true, message: "Kontrak sewa berhasil dibuat" };
}

export async function updateContract(
  _prevState: ContractActionState,
  formData: FormData,
): Promise<ContractActionState> {
  const { supabase, user } = await getAuthenticatedUser();

  if (!user) {
    return { ...initialState, message: "Unauthorized" };
  }

  const contractId = String(formData.get("id") ?? "");
  const parsed = validateContractData(formData);
  if (!contractId || !parsed.success) {
    return {
      ...initialState,
      message: parsed.success
        ? "ID kontrak tidak valid"
        : (parsed.error.issues[0]?.message ?? "Data tidak valid"),
    };
  }

  const { error } = await supabase.rpc("update_rental_contract", {
    p_contract_id: contractId,
    p_room_id: parsed.data.room_id,
    p_tenant_id: parsed.data.tenant_id,
    p_start_date: parsed.data.start_date,
    p_end_date: parsed.data.end_date || null,
    p_monthly_price: Number(parsed.data.monthly_price),
    p_payment_due_day: Number(parsed.data.payment_due_day),
  });

  const failure = getRpcErrorMessage(error);
  if (failure) {
    return { ...initialState, message: failure };
  }

  revalidateContractPages();
  return { success: true, message: "Kontrak berhasil diperbarui" };
}

export async function terminateContract(
  contractId: string,
  effectiveDate: string,
  reason = "",
): Promise<ContractActionState> {
  const { supabase, user } = await getAuthenticatedUser();

  if (!user) {
    return { ...initialState, message: "Unauthorized" };
  }

  if (!contractId || !/^\d{4}-\d{2}-\d{2}$/.test(effectiveDate)) {
    return { ...initialState, message: "ID atau tanggal terminasi tidak valid" };
  }

  const { error } = await supabase.rpc("terminate_rental_contract", {
    p_contract_id: contractId,
    p_effective_date: effectiveDate,
    p_reason: reason || null,
  });

  const failure = getRpcErrorMessage(error);
  if (failure) {
    return { ...initialState, message: failure };
  }

  revalidateContractPages();
  return { success: true, message: "Kontrak berhasil diakhiri" };
}

export async function completeContract(
  contractId: string,
  effectiveDate?: string,
  reason = "",
): Promise<ContractActionState> {
  const timezone = await getOwnerTimezone();
  const date =
    effectiveDate ?? getDateInTimezone(new Date(), timezone);

  return terminateContract(contractId, date, reason);
}

export async function cancelContract(
  contractId: string,
): Promise<ContractActionState> {
  const { supabase, user } = await getAuthenticatedUser();

  if (!user) {
    return { ...initialState, message: "Unauthorized" };
  }
  if (!contractId) {
    return { ...initialState, message: "ID kontrak tidak valid" };
  }

  const { error } = await supabase.rpc("cancel_rental_contract", {
    p_contract_id: contractId,
    p_reason: null,
  });

  const failure = getRpcErrorMessage(error);
  if (failure) {
    return { ...initialState, message: failure };
  }

  revalidateContractPages();
  return { success: true, message: "Kontrak berhasil dibatalkan" };
}
