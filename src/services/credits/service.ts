import { createClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all-rows";
import type {
  InvoiceAdjustmentEntry,
  TenantCreditEntry,
  TenantCreditEntryType,
} from "@/services/credits/interface";

interface CreditLedgerRow {
  id: string;
  owner_id: string;
  tenant_id: string;
  entry_type: TenantCreditEntryType;
  amount: number | string;
  invoice_id: string | null;
  reverses_entry_id: string | null;
  notes: string | null;
  refund_type: TenantCreditEntry["refund_type"];
  refund_date: string | null;
  refund_payment_method: TenantCreditEntry["refund_payment_method"];
  refund_reference_number: string | null;
  created_at: string;
}

export async function getTenantCreditLedger(): Promise<TenantCreditEntry[]> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Unauthorized");
  }

  const rows = await fetchAllRows<CreditLedgerRow>((from, to) =>
    supabase
      .from("tenant_credit_ledger")
      .select(
        "id, owner_id, tenant_id, entry_type, amount, invoice_id, reverses_entry_id, notes, refund_type, refund_date, refund_payment_method, refund_reference_number, created_at",
      )
      .eq("owner_id", user.id)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .range(from, to),
  );

  const tenantIds = [...new Set(rows.map((entry) => entry.tenant_id))];
  const tenants = tenantIds.length
    ? await fetchAllRows<{ id: string; name: string }>((from, to) =>
        supabase
          .from("tenants")
          .select("id, name")
          .eq("owner_id", user.id)
          .in("id", tenantIds)
          .order("id", { ascending: true })
          .range(from, to),
      )
    : [];
  const tenantNames = new Map(tenants.map((tenant) => [tenant.id, tenant.name]));

  return rows.map((entry) => ({
    ...entry,
    amount: Number(entry.amount),
    tenant_name: tenantNames.get(entry.tenant_id) ?? "-",
  }));
}

export async function getInvoiceAdjustments(): Promise<InvoiceAdjustmentEntry[]> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Unauthorized");
  }

  const rows = await fetchAllRows<{
    id: string;
    owner_id: string;
    invoice_id: string;
    contract_id: string;
    adjustment_type: "PRORATION" | "CANCELLATION";
    amount: number | string;
    reason: string;
    created_at: string;
  }>((from, to) =>
    supabase
      .from("rental_invoice_adjustments")
      .select(
        "id, owner_id, invoice_id, contract_id, adjustment_type, amount, reason, created_at",
      )
      .eq("owner_id", user.id)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .range(from, to),
  );

  return rows.map((entry) => ({
    ...entry,
    amount: Number(entry.amount),
  }));
}

export async function getTenantCreditBalances(): Promise<Map<string, number>> {
  const entries = await getTenantCreditLedger();
  const entryTypes = new Map(
    entries.map((entry) => [entry.id, entry.entry_type]),
  );
  const balances = new Map<string, number>();

  entries.forEach((entry) => {
    let effect = 0;
    if (entry.entry_type === "ISSUE") effect = entry.amount;
    if (entry.entry_type === "APPLY" || entry.entry_type === "REFUND") {
      effect = -entry.amount;
    }
    if (entry.entry_type === "REVERSAL") {
      const reversedType = entry.reverses_entry_id
        ? entryTypes.get(entry.reverses_entry_id)
        : undefined;
      if (!reversedType) {
        throw new Error("Credit reversal references an unknown ledger entry");
      }
      effect = reversedType === "ISSUE" ? -entry.amount : entry.amount;
    }

    balances.set(
      entry.tenant_id,
      (balances.get(entry.tenant_id) ?? 0) + effect,
    );
  });

  return balances;
}
