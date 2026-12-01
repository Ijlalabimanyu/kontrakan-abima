import { Card, EmptyState } from "@/components/ui";
import { CompactCurrencyFormatter } from "@/lib/utils";
import type { MonthlyFinancialTrend } from "@/services/reports/interface";

interface FinancialTrendChartProps {
  data: MonthlyFinancialTrend[];
}

export default function FinancialTrendChart({
  data,
}: FinancialTrendChartProps) {
  const maxValue = Math.max(
    1,
    ...data.flatMap((item) => [item.income, item.expenses]),
  );

  const totalIncome = data.reduce((sum, item) => sum + item.income, 0);
  const totalExpenses = data.reduce((sum, item) => sum + item.expenses, 0);
  const totalProfit = data.reduce((sum, item) => sum + item.net_profit, 0);

  return (
    <Card>
      <div className="space-y-5">
        <div>
          <h3 className="font-semibold text-[#202C26]">
            Tren Pemasukan dan Pengeluaran
          </h3>
          <p className="mt-1 text-sm text-[#68756D]">
            Perbandingan pemasukan dan pengeluaran berdasarkan bulan.
          </p>
        </div>

        {data.length === 0 ? (
          <EmptyState
            title="Belum ada data laporan"
            description="Tren keuangan akan muncul setelah terdapat transaksi."
          />
        ) : (
          <>
            <div className="flex flex-wrap gap-5 text-sm">
              <div className="flex items-center gap-2">
                <span className="size-3 rounded-sm bg-[#173F35]" />
                <span className="text-[#68756D]">Pemasukan</span>
              </div>

              <div className="flex items-center gap-2">
                <span className="size-3 rounded-sm bg-red-400" />
                <span className="text-[#68756D]">Pengeluaran</span>
              </div>
            </div>

            <div className="grid grid-cols-6 gap-2 sm:gap-3 md:grid-cols-12">
              {data.map((item) => {
                const incomeHeight =
                  item.income > 0
                    ? Math.max(3, (item.income / maxValue) * 100)
                    : 0;

                const expenseHeight =
                  item.expenses > 0
                    ? Math.max(3, (item.expenses / maxValue) * 100)
                    : 0;

                return (
                  <div
                    key={item.period}
                    className="flex min-w-0 flex-col items-center gap-2"
                  >
                    <div className="flex h-40 w-full items-end justify-center gap-1 border-b border-[#E6E3D9] px-0.5 sm:h-48 sm:px-1">
                      <div
                        className="w-1/2 rounded-t bg-[#173F35] transition-all"
                        style={{ height: `${incomeHeight}%` }}
                        title={`Pemasukan: ${CompactCurrencyFormatter.format(item.income)}`}
                      />

                      <div
                        className="w-1/2 rounded-t bg-red-400 transition-all"
                        style={{ height: `${expenseHeight}%` }}
                        title={`Pengeluaran: ${CompactCurrencyFormatter.format(item.expenses)}`}
                      />
                    </div>

                    <span className="truncate text-[11px] text-[#68756D] sm:text-xs">
                      {item.label.slice(0, 3)}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-[#E6E3D9] pt-4 sm:grid-cols-3">
              <div>
                <p className="text-xs text-[#68756D]">Total pemasukan</p>
                <p className="mt-1 font-semibold text-[#173F35]">
                  {CompactCurrencyFormatter.format(totalIncome)}
                </p>
              </div>

              <div>
                <p className="text-xs text-[#68756D]">Total pengeluaran</p>
                <p className="mt-1 font-semibold text-red-700">
                  {CompactCurrencyFormatter.format(totalExpenses)}
                </p>
              </div>

              <div>
                <p className="text-xs text-[#68756D]">Keuntungan bersih</p>
                <p
                  className={`mt-1 font-semibold ${
                    totalProfit >= 0 ? "text-[#173F35]" : "text-red-700"
                  }`}
                >
                  {CompactCurrencyFormatter.format(totalProfit)}
                </p>
              </div>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}
