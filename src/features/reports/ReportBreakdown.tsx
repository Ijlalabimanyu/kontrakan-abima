import { Card, EmptyState } from "@/components/ui";
import { CurrencyFormatter } from "@/lib/utils";
import type {
  ExpenseCategorySummary,
  IncomeMethodSummary,
} from "@/services/reports/interface";

interface ReportBreakdownProps {
  incomeMethods: IncomeMethodSummary[];
  expenseCategories: ExpenseCategorySummary[];
}

const methodLabels: Record<string, string> = {
  CASH: "Tunai",
  TRANSFER: "Transfer",
  QRIS: "QRIS",
};

const categoryLabels: Record<string, string> = {
  ELECTRICITY: "Listrik",
  WATER: "Air",
  INTERNET: "Internet / WiFi",
  MAINTENANCE: "Maintenance",
  CLEANING: "Kebersihan",
  SUPPLIES: "Perlengkapan",
  TAX: "Pajak",
  OTHER: "Lainnya",
};

export default function ReportBreakdown({
  incomeMethods,
  expenseCategories,
}: ReportBreakdownProps) {
  const totalIncome = incomeMethods.reduce(
    (sum, item) => sum + item.total_amount,
    0,
  );

  const totalExpenses = expenseCategories.reduce(
    (sum, item) => sum + item.total_amount,
    0,
  );

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2 pt-5">
      {/* Income breakdown */}
      <Card className="h-full">
        <div className="space-y-5">
          <div>
            <h3 className="font-semibold text-[#202C26]">
              Pemasukan Berdasarkan Metode
            </h3>
            <p className="mt-1 text-sm text-[#68756D]">
              Distribusi pemasukan berdasarkan metode pembayaran.
            </p>
          </div>

          {incomeMethods.length === 0 ? (
            <EmptyState
              title="Belum ada pemasukan"
              description="Data metode pembayaran akan ditampilkan di sini."
            />
          ) : (
            <div className="space-y-5">
              {incomeMethods.map((item) => {
                const percentage =
                  totalIncome > 0 ? (item.total_amount / totalIncome) * 100 : 0;

                return (
                  <div key={item.payment_method}>
                    <div className="mb-2 flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-[#202C26]">
                          {methodLabels[item.payment_method] ??
                            item.payment_method}
                        </p>
                        <p className="mt-1 text-xs text-[#68756D]">
                          {item.total_transactions} transaksi
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="text-sm font-semibold text-[#173F35]">
                          {CurrencyFormatter.format(item.total_amount)}
                        </p>
                        <p className="mt-1 text-xs text-[#68756D]">
                          {percentage.toFixed(1)}%
                        </p>
                      </div>
                    </div>

                    <div className="h-2 overflow-hidden rounded-full bg-[#E6E3D9]">
                      <div
                        className="h-full rounded-full bg-[#173F35] transition-all"
                        style={{
                          width: `${percentage}%`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Card>

      {/* Expense breakdown */}
      <Card className="h-full">
        <div className="space-y-5">
          <div>
            <h3 className="font-semibold text-[#202C26]">
              Pengeluaran Berdasarkan Kategori
            </h3>
            <p className="mt-1 text-sm text-[#68756D]">
              Distribusi pengeluaran berdasarkan kategori biaya.
            </p>
          </div>

          {expenseCategories.length === 0 ? (
            <EmptyState
              title="Belum ada pengeluaran"
              description="Data kategori pengeluaran akan ditampilkan di sini."
            />
          ) : (
            <div className="space-y-5">
              {expenseCategories.map((item) => {
                const percentage =
                  totalExpenses > 0
                    ? (item.total_amount / totalExpenses) * 100
                    : 0;

                return (
                  <div key={item.category}>
                    <div className="mb-2 flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-[#202C26]">
                          {categoryLabels[item.category] ?? item.category}
                        </p>
                        <p className="mt-1 text-xs text-[#68756D]">
                          {item.total_transactions} transaksi
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="text-sm font-semibold text-red-700">
                          {CurrencyFormatter.format(item.total_amount)}
                        </p>
                        <p className="mt-1 text-xs text-[#68756D]">
                          {percentage.toFixed(1)}%
                        </p>
                      </div>
                    </div>

                    <div className="h-2 overflow-hidden rounded-full bg-[#E6E3D9]">
                      <div
                        className="h-full rounded-full bg-[#B79A68] transition-all"
                        style={{
                          width: `${percentage}%`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
