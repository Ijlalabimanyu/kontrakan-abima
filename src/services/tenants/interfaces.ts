export type TenantIdentityType = "KTP" | "KK" | "SIM";

export type TenantOccupantType = "SINGLE" | "COUPLE";

export interface TenantModel {
  id: string;
  owner_id: string;
  name: string;
  phone: string | null;
  identity_type: TenantIdentityType | null;
  identity_number: string | null;
  occupant_type: TenantOccupantType;
  address: string | null;
  created_at: string;
}

export interface TenantFormValues {
  name: string;
  phone: string;
  identity_type: TenantIdentityType | undefined;
  identity_number: string;
  occupant_type: TenantOccupantType;
  address: string;
}

export interface TenantFilterValues {
  search: string;
}
