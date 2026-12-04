import { createClient } from "@/lib/supabase/server";
import {
  ContractModel,
  ContractRoomOption,
  ContractTenantOption,
} from "./interface";

export async function getContracts(): Promise<ContractModel[]> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Unauthorized");

  const [
    contractsResult,
    roomsResult,
    tenantsResult,
    propertiesResult,
  ] =
    await Promise.all([
      supabase
        .from("rental_contracts")
        .select("*")
        .eq("owner_id", user.id)
        .order("created_at", { ascending: false }),

      supabase
        .from("rooms")
        .select("id, room_number, property_id")
        .eq("owner_id", user.id),

      supabase
        .from("tenants")
        .select("id, name, phone")
        .eq("owner_id", user.id),

      supabase.from("properties").select("id, name").eq("owner_id", user.id),
    ]);

  if (contractsResult.error) throw new Error(contractsResult.error.message);
  if (roomsResult.error) throw new Error(roomsResult.error.message);
  if (tenantsResult.error) throw new Error(tenantsResult.error.message);
  if (propertiesResult.error) throw new Error(propertiesResult.error.message);

  const roomMap = new Map(roomsResult.data.map((item) => [item.id, item]));

  const tenantMap = new Map(tenantsResult.data.map((item) => [item.id, item]));

  const propertyMap = new Map(
    propertiesResult.data.map((item) => [item.id, item.name]),
  );
  return contractsResult.data.map((contract) => {
    const room = roomMap.get(contract.room_id);
    const tenant = tenantMap.get(contract.tenant_id);

    return {
      ...contract,
      room_number: room?.room_number ?? "-",
      tenant_name: tenant?.name ?? "-",
      tenant_phone: tenant?.phone ?? null,
      property_name: room ? (propertyMap.get(room.property_id) ?? "-") : "-",
    };
  }) as ContractModel[];
}

export async function getContractById(
  contractId: string,
): Promise<ContractModel | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) throw new Error("Unauthorized");

  const { data: contract, error: contractError } = await supabase
    .from("rental_contracts")
    .select("*")
    .eq("id", contractId)
    .eq("owner_id", user.id)
    .maybeSingle();

  if (contractError) throw new Error(contractError.message);
  if (!contract) return null;

  const [roomResult, tenantResult] = await Promise.all([
    supabase
      .from("rooms")
      .select("id, room_number, property_id")
      .eq("id", contract.room_id)
      .eq("owner_id", user.id)
      .maybeSingle(),
    supabase
      .from("tenants")
      .select("id, name, phone")
      .eq("id", contract.tenant_id)
      .eq("owner_id", user.id)
      .maybeSingle(),
  ]);

  if (roomResult.error) throw new Error(roomResult.error.message);
  if (tenantResult.error) throw new Error(tenantResult.error.message);

  const room = roomResult.data;
  const tenant = tenantResult.data;
  let propertyName = "-";

  if (room) {
    const { data: property, error: propertyError } = await supabase
      .from("properties")
      .select("id, name")
      .eq("id", room.property_id)
      .eq("owner_id", user.id)
      .maybeSingle();

    if (propertyError) throw new Error(propertyError.message);
    propertyName = property?.name ?? "-";
  }

  return {
    ...contract,
    room_number: room?.room_number ?? "-",
    tenant_name: tenant?.name ?? "-",
    tenant_phone: tenant?.phone ?? null,
    property_name: propertyName,
  } as ContractModel;
}

export async function getContractRooms(): Promise<ContractRoomOption[]> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Unauthorized");

  const [
    roomsResult,
    propertiesResult,
    contractsResult,
    bookingsResult,
  ] = await Promise.all([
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

  const activeRoomIds = new Set(
    contractsResult.data.map((contract) => contract.room_id),
  );
  const bookedRoomIds = new Set(
    bookingsResult.data
      .filter(
        (booking) =>
          booking.status === "CONFIRMED" ||
          booking.expires_at > new Date().toISOString(),
      )
      .map((booking) => booking.room_id),
  );

  const propertyMap = new Map(
    propertiesResult.data.map((property) => [property.id, property.name]),
  );

  return roomsResult.data.map((room) => ({
    id: room.id,
    room_number: room.room_number,
    property_name: propertyMap.get(room.property_id) ?? "-",
    monthly_price: Number(room.monthly_price),
    status: room.status as ContractRoomOption["status"],
    hasActiveContract: activeRoomIds.has(room.id) || bookedRoomIds.has(room.id),
  })) as ContractRoomOption[];
}

export async function getContractTenants(): Promise<ContractTenantOption[]> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Unauthorized");

  const [tenantsResult, contractsResult] = await Promise.all([
    supabase
      .from("tenants")
      .select("id, name, phone")
      .eq("owner_id", user.id)
      .order("name"),

    supabase
      .from("rental_contracts")
      .select("tenant_id")
      .eq("owner_id", user.id)
      .eq("status", "ACTIVE"),
  ]);

  if (tenantsResult.error) throw new Error(tenantsResult.error.message);
  if (contractsResult.error) throw new Error(contractsResult.error.message);

  const assignedTenantIds = new Set(
    contractsResult.data.map((contract) => contract.tenant_id),
  );

  return tenantsResult.data.filter(
    (tenant) => !assignedTenantIds.has(tenant.id),
  );
}

export async function getRoomContractHistory(roomId: string) {
  const contracts = await getContracts();

  return contracts
    .filter((contract) => contract.room_id === roomId)
    .sort((a, b) => b.start_date.localeCompare(a.start_date));
}

export async function getTenantContractHistory(tenantId: string) {
  const contracts = await getContracts();

  return contracts
    .filter((contract) => contract.tenant_id === tenantId)
    .sort((a, b) => b.start_date.localeCompare(a.start_date));
}
