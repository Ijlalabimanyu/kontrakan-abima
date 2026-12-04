import { Suspense } from "react";
import { connection } from "next/server";
import InvoiceTable from "@/features/invoices/InvoiceTable";
import { getInvoices } from "@/services/invoices/service";
import InvoicesLoading from "@/features/invoices/InvoiceLoading";
import { getOwnerToday } from "@/lib/supabase/timezone";

async function InvoicesContent() {
  await connection();

  const [invoices, ownerToday] = await Promise.all([
    getInvoices(),
    getOwnerToday(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">
          Manajemen Invoice
        </h1>

        <p className="mt-1 text-sm text-muted">
          Kelola tagihan sewa, pantau status pembayaran, dan riwayat invoice
          kontrakan.
        </p>
      </div>

      <InvoiceTable invoices={invoices} ownerToday={ownerToday} />
    </div>
  );
}

export default function InvoicesPage() {
  return (
    <Suspense fallback={<InvoicesLoading />}>
      <InvoicesContent />
    </Suspense>
  );
}
