"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { roomSchema } from "@/services/rooms/schema";

export interface RoomActionState {
  success: boolean;
  message: string;
}

const initialState: RoomActionState = {
  success: false,
  message: "",
};

async function getAuthenticatedUser() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { supabase, user: null };
  }

  return { supabase, user };
}

async function validatePropertyOwnership(
  supabase: Awaited<ReturnType<typeof createClient>>,
  propertyId: string,
  ownerId: string,
) {
  const { data, error } = await supabase
    .from("properties")
    .select("id")
    .eq("id", propertyId)
    .eq("owner_id", ownerId)
    .maybeSingle();

  return !error && !!data;
}

function validateRoomData(formData: FormData) {
  return roomSchema.safeParse({
    property_id: formData.get("property_id"),
    room_number: formData.get("room_number"),
    monthly_price: formData.get("monthly_price"),
    status: formData.get("status"),
    description: formData.get("description") ?? "",
  });
}

export async function createRoom(
  _prevState: RoomActionState,
  formData: FormData,
): Promise<RoomActionState> {
  const { supabase, user } = await getAuthenticatedUser();

  if (!user) {
    return { ...initialState, message: "Unauthorized" };
  }

  const parsed = validateRoomData(formData);

  if (!parsed.success) {
    return {
      ...initialState,
      message: parsed.error.issues[0]?.message ?? "Data tidak valid",
    };
  }

  const isOwner = await validatePropertyOwnership(
    supabase,
    parsed.data.property_id,
    user.id,
  );

  if (!isOwner) {
    return {
      ...initialState,
      message: "Properti tidak ditemukan",
    };
  }

  const { error } = await supabase.from("rooms").insert({
    property_id: parsed.data.property_id,
    owner_id: user.id,
    room_number: parsed.data.room_number,
    monthly_price: Number(parsed.data.monthly_price),
    status: parsed.data.status,
    description: parsed.data.description || null,
  });

  if (error) {
    if (error.code === "23505") {
      return {
        ...initialState,
        message: "Nomor kamar sudah digunakan pada properti ini",
      };
    }

    return {
      ...initialState,
      message: error.message,
    };
  }

  revalidatePath("/rooms");
  revalidatePath("/dashboard");

  return {
    success: true,
    message: "Kamar berhasil ditambahkan",
  };
}

export async function updateRoom(
  _prevState: RoomActionState,
  formData: FormData,
): Promise<RoomActionState> {
  const { supabase, user } = await getAuthenticatedUser();

  if (!user) {
    return { ...initialState, message: "Unauthorized" };
  }

  const roomId = String(formData.get("id") ?? "");
  const parsed = validateRoomData(formData);

  if (!roomId || !parsed.success) {
    return {
      ...initialState,
      message: parsed.success
        ? "ID kamar tidak valid"
        : (parsed.error.issues[0]?.message ?? "Data tidak valid"),
    };
  }

  const isOwner = await validatePropertyOwnership(
    supabase,
    parsed.data.property_id,
    user.id,
  );

  if (!isOwner) {
    return {
      ...initialState,
      message: "Properti tidak ditemukan",
    };
  }

  const { error } = await supabase.rpc("update_room_details", {
    p_room_id: roomId,
    p_property_id: parsed.data.property_id,
    p_room_number: parsed.data.room_number,
    p_monthly_price: Number(parsed.data.monthly_price),
    p_status: parsed.data.status,
    p_description: parsed.data.description || null,
  });

  if (error) {
    if (error.code === "23505") {
      return {
        ...initialState,
        message: "Nomor kamar sudah digunakan pada properti ini",
      };
    }

    return { ...initialState, message: error.message };
  }

  revalidatePath("/rooms");
  revalidatePath("/contracts");
  revalidatePath("/bookings");
  revalidatePath("/dashboard");

  return {
    success: true,
    message: "Kamar berhasil diperbarui",
  };
}

export async function deleteRoom(roomId: string): Promise<RoomActionState> {
  const { supabase, user } = await getAuthenticatedUser();

  if (!user) {
    return { ...initialState, message: "Unauthorized" };
  }

  if (!roomId) {
    return {
      ...initialState,
      message: "ID kamar tidak valid",
    };
  }

  const { error } = await supabase
    .from("rooms")
    .delete()
    .eq("id", roomId)
    .eq("owner_id", user.id);

  if (error) {
    return {
      ...initialState,
      message: "Kamar tidak dapat dihapus karena masih memiliki relasi data.",
    };
  }

  revalidatePath("/rooms");
  revalidatePath("/dashboard");

  return {
    success: true,
    message: "Kamar berhasil dihapus",
  };
}
