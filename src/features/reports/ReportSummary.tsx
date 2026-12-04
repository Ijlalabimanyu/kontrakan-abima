import {
  ArrowDownRight,
  ArrowUpRight,
  FileText,
  Receipt,
  TrendingUp,
} from "lucide-react";
import { Card } from "@/components/ui";
import { CurrencyFormatter } from "@/lib/utils";
import type { ReportSummary as ReportSummaryModel } from "@/services/reports/interface";

interface ReportSummaryProps {
  summary: ReportSummaryModel;
}

export default function ReportSummary({ summary }: ReportSummaryProps) {
  const cards = [
    {
      title: "Total Pemasukan",
      value: CurrencyFormatter.format(summary.total_income),
      icon: ArrowUpRight,
      iconClass: "bg-[#DDE8DF] text-[#173F35]",
    },
    {
      title: "Total Pengeluaran",
      value: CurrencyFormatter.format(summary.total_expenses),
      icon: ArrowDownRight,
      iconClass: "bg-red-50 text-red-700",
    },
    {
      title: "Keuntungan Bersih",
      value: CurrencyFormatter.format(summary.net_profit),
      icon: TrendingUp,
      iconClass:
        summary.net_profit >= 0
          ? "bg-[#DDE8DF] text-[#173F35]"
          : "bg-red-50 text-red-700",
      valueClass: summary.net_profit >= 0 ? "text-[#173F35]" : "text-red-700",
    },
    {
      title: "Total Transaksi",
      value: summary.total_transactions.toLocaleString("id-ID"),
      icon: FileText,
      iconClass: "bg-blue-50 text-blue-700",
    },
    {
      title: "Transaksi Pengeluaran",
      value: summary.total_expense_transactions.toLocaleString("id-ID"),
      icon: Receipt,
      iconClass: "bg-amber-50 text-amber-700",
    },
    {
      title: "Kredit Diterapkan",
      value: CurrencyFormatter.format(summary.credit_applied),
      icon: FileText,
      iconClass: "bg-violet-50 text-violet-700",
    },
    {
      title: "Penyesuaian Invoice",
      value: CurrencyFormatter.format(summary.invoice_adjustments),
      icon: Receipt,
      iconClass: "bg-blue-50 text-blue-700",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {cards.map((item) => {
        const Icon = item.icon;

        return (
          <Card key={item.title} className="h-full">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm text-[#68756D]">{item.title}</p>

                <p
                  className={`mt-3 wrap-break-word text-xl font-semibold ${
                    item.valueClass ?? "text-[#202C26]"
                  }`}
                >
                  {item.value}
                </p>
              </div>

              <div
                className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${item.iconClass}`}
              >
                <Icon size={20} />
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
