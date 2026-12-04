import { createClient } from "@/lib/supabase/server";
import { RoomModel } from "./interfaces";

export async function getRooms(): Promise<RoomModel[]> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Unauthorized");
  }

  const [roomsResult, propertiesResult] = await Promise.all([
    supabase
      .from("rooms")
      .select("*")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false }),

    supabase.from("properties").select("id, name").eq("owner_id", user.id),
  ]);

  if (roomsResult.error) {
    throw new Error(roomsResult.error.message);
  }

  if (propertiesResult.error) {
    throw new Error(propertiesResult.error.message);
  }

  const propertyMap = new Map(
    (propertiesResult.data ?? []).map((property) => [
      property.id,
      property.name,
    ]),
  );

  return (roomsResult.data ?? []).map((room) => ({
    ...room,
    property_name: propertyMap.get(room.property_id) ?? "-",
  })) as RoomModel[];
}
