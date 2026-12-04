"use client";

import { useState } from "react";
import { message } from "antd";
import { Download } from "lucide-react";
import dayjs from "dayjs";
import * as XLSX from "xlsx";
import { Button, DatePicker, Select } from "@/components/ui";
import { getFinancialReportAction } from "@/services/reports/actions";
import IncomeReportTable from "./IncomeReportTable";
import ExpenseReportTable from "./ExpenseReportTable";
import FinancialTrendChart from "./FinancialTrendChart";
import ReportBreakdown from "./ReportBreakdown";
import ReportSummary from "./ReportSummary";
import CreditSettlementReport from "./CreditSettlementReport";

import type {
  FinancialReportData,
  ReportFilterValues,
  ReportPeriodType,
} from "@/services/reports/interface";

interface ReportsPageProps {
  initialData: FinancialReportData;
}

type ReportTab = "summary" | "income" | "expenses" | "credits";

const getInitialDate = (filter: ReportFilterValues) =>
  filter.period_type === "MONTHLY"
    ? dayjs(`${filter.year}-${String(filter.month ?? 1).padStart(2, "0")}-01`)
    : dayjs(`${filter.year}-01-01`);

export default function ReportsPage({ initialData }: ReportsPageProps) {
  const [report, setReport] = useState(initialData);

  const [periodType, setPeriodType] = useState<ReportPeriodType>(
    initialData.filter.period_type,
  );

  const [selectedDate, setSelectedDate] = useState(
    getInitialDate(initialData.filter),
  );

  const [activeTab, setActiveTab] = useState<ReportTab>("summary");
  const [loading, setLoading] = useState(false);

  const handleFilter = async (
    nextType: ReportPeriodType,
    nextDate: dayjs.Dayjs,
  ) => {
    const filter: ReportFilterValues = {
      period_type: nextType,
      year: nextDate.year(),
      ...(nextType === "MONTHLY" && {
        month: nextDate.month() + 1,
      }),
    };

    setLoading(true);

    try {
      const result = await getFinancialReportAction(filter);
      setReport(result);
    } catch (error) {
      console.error("getFinancialReportAction error:", error);

      message.error(
        error instanceof Error
          ? error.message
          : "Gagal mengambil laporan keuangan",
      );
    } finally {
      setLoading(false);
    }
  };

  const handlePeriodTypeChange = (value: ReportPeriodType) => {
    setPeriodType(value);
    void handleFilter(value, selectedDate);
  };

  const handleDateChange = (value: dayjs.Dayjs | null) => {
    if (!value) return;

    setSelectedDate(value);
    void handleFilter(periodType, value);
  };

  const handleExport = () => {
    try {
      const workbook = XLSX.utils.book_new();

      const summaryRows: (string | number)[][] = [
        ["LAPORAN KEUANGAN KONTRAKAN"],
        [
          "Periode",
          report.filter.period_type === "MONTHLY"
            ? dayjs(
                `${report.filter.year}-${String(
                  report.filter.month ?? 1,
                ).padStart(2, "0")}-01`,
              ).format("MMMM YYYY")
            : String(report.filter.year),
        ],
        [],
        ["Keterangan", "Nominal"],
        ["Total Pemasukan", report.summary.total_income],
        ["Total Pengeluaran", report.summary.total_expenses],
        ["Keuntungan Bersih", report.summary.net_profit],
        ["Kredit Diterbitkan (Non-tunai)", report.summary.credit_issued],
        ["Kredit Diterapkan (Non-tunai)", report.summary.credit_applied],
        ["Pengembalian Kredit", report.summary.credit_refunded],
        ["Penyesuaian Invoice", report.summary.invoice_adjustments],
        ["Jumlah Transaksi Pemasukan", report.summary.total_transactions],
        [
          "Jumlah Transaksi Pengeluaran",
          report.summary.total_expense_transactions,
        ],
      ];

      const trendRows: (string | number)[][] = [
        ["Bulan", "Pemasukan", "Pengeluaran", "Keuntungan Bersih"],
        ...report.trends.map((item) => [
          item.label,
          item.income,
          item.expenses,
          item.net_profit,
        ]),
      ];

      const incomeRows: (string | number)[][] = [
        [
          "No. Pembayaran",
          "Tanggal",
          "Jenis",
          "No. Invoice / Booking",
          "Penyewa",
          "Kamar",
          "Metode",
          "Nominal",
        ],
        ...report.payments.map((item) => [
          item.payment_number,
          item.payment_date,
          item.source,
          item.invoice_number ?? item.booking_number ?? "",
          item.tenant_name,
          item.room_number,
          item.payment_method,
          item.amount,
        ]),
      ];

      const expenseRows: (string | number)[][] = [
        [
          "No. Pengeluaran",
          "Tanggal",
          "Kategori",
          "Deskripsi",
          "Metode",
          "Referensi",
          "Nominal",
        ],
        ...report.expenses.map((item) => [
          item.expense_number,
          item.expense_date,
          item.category,
          item.description,
          item.payment_method,
          item.reference_number ?? "",
          item.amount,
        ]),
      ];

      const methodRows: (string | number)[][] = [
        ["Metode Pembayaran", "Total Transaksi", "Total Nominal"],
        ...report.income_methods.map((item) => [
          item.payment_method,
          item.total_transactions,
          item.total_amount,
        ]),
      ];

      const categoryRows: (string | number)[][] = [
        ["Kategori", "Total Transaksi", "Total Nominal"],
        ...report.expense_categories.map((item) => [
          item.category,
          item.total_transactions,
          item.total_amount,
        ]),
      ];

      const creditRows: (string | number)[][] = [
        ["Tanggal", "Penyewa", "Jenis", "Nominal", "Catatan"],
        ...report.credit_entries.map((entry) => [
          entry.transaction_date,
          entry.tenant_name,
          entry.refund_type === "CASH_REFUND"
            ? "Refund kas"
            : entry.refund_type === "CREDIT_ADJUSTMENT"
              ? "Penyesuaian kredit"
              : entry.entry_type,
          entry.amount,
          entry.notes ?? "",
        ]),
      ];

      const adjustmentRows: (string | number)[][] = [
        ["Tanggal", "Jenis", "Penyesuaian", "Alasan"],
        ...report.invoice_adjustments.map((entry) => [
          entry.adjustment_date,
          entry.adjustment_type,
          entry.amount,
          entry.reason,
        ]),
      ];

      const sheets: [string, (string | number)[][]][] = [
        ["Ringkasan", summaryRows],
        ["Tren Bulanan", trendRows],
        ["Pemasukan", incomeRows],
        ["Pengeluaran", expenseRows],
        ["Metode Pembayaran", methodRows],
        ["Kategori Pengeluaran", categoryRows],
        ["Kredit Non-tunai", creditRows],
        ["Penyesuaian Invoice", adjustmentRows],
      ];

      sheets.forEach(([name, rows]) => {
        XLSX.utils.book_append_sheet(
          workbook,
          XLSX.utils.aoa_to_sheet(rows),
          name,
        );
      });

      const period =
        report.filter.period_type === "MONTHLY"
          ? `${report.filter.year}-${String(report.filter.month ?? 1).padStart(
              2,
              "0",
            )}`
          : String(report.filter.year);

      XLSX.writeFile(workbook, `laporan-keuangan-${period}.xlsx`);

      message.success("Laporan Excel berhasil dibuat");
    } catch (error) {
      console.error("handleExport error:", error);
      message.error("Gagal mengekspor laporan");
    }
  };

  const tabs: {
    key: ReportTab;
    label: string;
    count?: number;
  }[] = [
    {
      key: "summary",
      label: "Ringkasan",
    },
    {
      key: "income",
      label: "Pemasukan",
      count: report.payments.length,
    },
    {
      key: "expenses",
      label: "Pengeluaran",
      count: report.expenses.length,
    },
    {
      key: "credits",
      label: "Kredit non-tunai",
      count: report.credit_entries.length + report.invoice_adjustments.length,
    },
  ];

  return (
    <div className="min-w-0 space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold text-[#202C26]">
            Laporan Keuangan
          </h1>

          <p className="mt-1 text-sm text-[#68756D]">
            Pantau ringkasan keuangan, tren pemasukan, dan pengeluaran
            kontrakan.
          </p>
        </div>

        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <div className="grid w-full grid-cols-1 gap-3 sm:flex sm:w-auto">
            <Select
              className="w-full sm:w-32"
              value={periodType}
              onChange={handlePeriodTypeChange}
              options={[
                { label: "Bulanan", value: "MONTHLY" },
                { label: "Tahunan", value: "YEARLY" },
              ]}
            />

            <DatePicker
              className="w-full sm:w-48"
              picker={periodType === "MONTHLY" ? "month" : "year"}
              format={periodType === "MONTHLY" ? "MMMM YYYY" : "YYYY"}
              value={selectedDate}
              onChange={handleDateChange}
              allowClear={false}
              placeholder="Pilih periode"
            />
          </div>

          <Button
            variant="primary"
            block
            className="sm:w-auto!"
            onClick={handleExport}
            disabled={loading}
            icon={<Download size={16} />}
          >
            Export Excel
          </Button>
        </div>
      </div>

      {/* Navigasi Tab */}
      <div
        className="grid grid-cols-2 gap-2 rounded-2xl border border-[#E6E3D9] bg-white p-3 sm:flex sm:gap-1 sm:overflow-visible sm:rounded-xl sm:p-0"
        role="tablist"
        aria-label="Menu laporan keuangan"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;

          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.key)}
              className={`flex min-w-0 items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-medium transition-colors sm:rounded-none sm:border-b-2 sm:px-4 ${
                isActive
                  ? "bg-[#173F35] text-white sm:border-[#173F35] sm:bg-transparent sm:text-[#173F35]"
                  : "bg-[#F6F4EE] text-[#68756D] hover:text-[#202C26] sm:border-transparent sm:bg-transparent"
              }`}
            >
              <span className="truncate">{tab.label}</span>

              {tab.count !== undefined && (
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${
                    isActive
                      ? "bg-white/15 text-white sm:bg-[#DDE8DF] sm:text-[#173F35]"
                      : "bg-white text-[#68756D] sm:bg-slate-100"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Report Content */}
      <div className="min-w-0">
        {loading ? (
          <div className="space-y-5">
            <div className="h-40 animate-pulse rounded-2xl bg-[#E6E3D9]/60" />
            <div className="h-72 animate-pulse rounded-2xl bg-[#E6E3D9]/60" />
          </div>
        ) : (
          <>
            {activeTab === "summary" && (
              <div className="space-y-5">
                <ReportSummary summary={report.summary} />

                <FinancialTrendChart data={report.trends} />

                <ReportBreakdown
                  incomeMethods={report.income_methods}
                  expenseCategories={report.expense_categories}
                />
              </div>
            )}

            {activeTab === "income" && (
              <IncomeReportTable data={report.payments} />
            )}

            {activeTab === "expenses" && (
              <ExpenseReportTable data={report.expenses} />
            )}

            {activeTab === "credits" && (
              <CreditSettlementReport
                creditEntries={report.credit_entries}
                invoiceAdjustments={report.invoice_adjustments}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}
