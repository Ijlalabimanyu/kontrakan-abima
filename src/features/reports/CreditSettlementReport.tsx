"use client";

import type { ColumnsType } from "antd/es/table";
import { Card, EmptyState } from "@/components/ui";
import { DataTable, TableToolbar } from "@/components/tables";
import { CurrencyFormatter } from "@/lib/utils";
import type {
  ReportCreditEntry,
  ReportInvoiceAdjustment,
} from "@/services/reports/interface";

interface CreditSettlementReportProps {
  creditEntries: ReportCreditEntry[];
  invoiceAdjustments: ReportInvoiceAdjustment[];
}

const entryLabels: Record<ReportCreditEntry["entry_type"], string> = {
  ISSUE: "Kredit diterbitkan",
  APPLY: "Kredit diterapkan",
  REFUND: "Pengembalian kredit",
  REVERSAL: "Koreksi ledger",
};

export default function CreditSettlementReport({
  creditEntries,
  invoiceAdjustments,
}: CreditSettlementReportProps) {
  const creditColumns: ColumnsType<ReportCreditEntry> = [
    { title: "Tanggal", dataIndex: "transaction_date", key: "date" },
    { title: "Penyewa", dataIndex: "tenant_name", key: "tenant" },
    {
      title: "Jenis",
      dataIndex: "entry_type",
      key: "type",
      render: (type: ReportCreditEntry["entry_type"], entry) =>
        type === "REFUND"
          ? entry.refund_type === "CASH_REFUND"
            ? "Refund kas"
            : entry.refund_type === "CREDIT_ADJUSTMENT"
              ? "Penyesuaian kredit"
              : entryLabels[type]
          : entryLabels[type],
    },
    {
      title: "Nominal (non-tunai)",
      dataIndex: "amount",
      key: "amount",
      align: "right",
      render: (amount: number) => CurrencyFormatter.format(amount),
    },
    {
      title: "Catatan",
      dataIndex: "notes",
      key: "notes",
      render: (notes: string | null) => notes ?? "-",
    },
  ];

  const adjustmentColumns: ColumnsType<ReportInvoiceAdjustment> = [
    {
      title: "Tanggal",
      dataIndex: "adjustment_date",
      key: "date",
    },
    {
      title: "Jenis",
      dataIndex: "adjustment_type",
      key: "type",
      render: (type: ReportInvoiceAdjustment["adjustment_type"]) =>
        type === "PRORATION" ? "Prorata terminasi" : "Pembatalan invoice",
    },
    {
      title: "Penyesuaian nominal",
      dataIndex: "amount",
      key: "amount",
      align: "right",
      render: (amount: number) => CurrencyFormatter.format(amount),
    },
    { title: "Alasan", dataIndex: "reason", key: "reason" },
  ];

  return (
    <div className="space-y-6">
      <section className="space-y-4">
        <TableToolbar
          title="Ledger Kredit Penyewa"
          description="Kredit dan pengembaliannya tidak dihitung sebagai penerimaan atau pendapatan tunai."
        />
        <Card>
          <DataTable
            rowKey="id"
            columns={creditColumns}
            dataSource={creditEntries}
            pagination={{ pageSize: 10, showSizeChanger: true }}
            scroll={{ x: 900 }}
            locale={{
              emptyText: (
                <EmptyState
                  title="Tidak ada transaksi kredit"
                  description="Transaksi kredit non-tunai pada periode ini akan muncul di sini."
                />
              ),
            }}
          />
        </Card>
      </section>

      <section className="space-y-4">
        <TableToolbar
          title="Penyesuaian Invoice"
          description="Penyesuaian final-period dan pembatalan disimpan terpisah dari nilai pembayaran asli."
        />
        <Card>
          <DataTable
            rowKey="id"
            columns={adjustmentColumns}
            dataSource={invoiceAdjustments}
            pagination={{ pageSize: 10, showSizeChanger: true }}
            scroll={{ x: 800 }}
            locale={{
              emptyText: (
                <EmptyState
                  title="Tidak ada penyesuaian invoice"
                  description="Penyesuaian invoice pada periode ini akan muncul di sini."
                />
              ),
            }}
          />
        </Card>
      </section>
    </div>
  );
}
