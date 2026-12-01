import { Suspense } from "react";
import { connection } from "next/server";
import FinancePage from "@/features/finance/FinancePage";
import FinanceLoading from "@/features/finance/FinanceLoading";
import { getFinancePageData } from "@/services/finance/service";

async function FinanceContent() {
  await connection();

  const data = await getFinancePageData();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">
          Manajemen Keuangan
        </h1>

        <p className="mt-1 text-sm text-muted">
          Pantau pemasukan, pengeluaran, keuntungan bersih, dan piutang
          kontrakan.
        </p>
      </div>

      <FinancePage data={data} />
    </div>
  );
}

export default function FinanceRoute() {
  return (
    <Suspense fallback={<FinanceLoading />}>
      <FinanceContent />
    </Suspense>
  );
}
