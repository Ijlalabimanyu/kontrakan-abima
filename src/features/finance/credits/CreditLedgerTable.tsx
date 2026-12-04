"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Input, InputNumber, message, Modal } from "antd";
import type { Dayjs } from "dayjs";
import type { ColumnsType } from "antd/es/table";
import { Button, Card, DatePicker, EmptyState, Select } from "@/components/ui";
import { DataTable, TableToolbar } from "@/components/tables";
import { CurrencyFormatter } from "@/lib/utils";
import { refundTenantCredit } from "@/services/payments/actions";
import type { CreditRefundType } from "@/services/credits/interface";
import type {
  FinanceCreditBalance,
  FinanceCreditEntry,
} from "@/services/finance/interface";

interface CreditLedgerTableProps {
  data: FinanceCreditEntry[];
  balances: FinanceCreditBalance[];
}

const entryLabels: Record<FinanceCreditEntry["entry_type"], string> = {
  ISSUE: "Kredit diterbitkan",
  APPLY: "Kredit diterapkan",
  REFUND: "Pengembalian kredit",
  REVERSAL: "Koreksi ledger",
};

export default function CreditLedgerTable({
  data,
  balances,
}: CreditLedgerTableProps) {
  const router = useRouter();
  const [messageApi, contextHolder] = message.useMessage();
  const [isPending, startTransition] = useTransition();
  const [refundTenant, setRefundTenant] =
    useState<FinanceCreditBalance | null>(null);
  const [refundAmount, setRefundAmount] = useState<number | null>(null);
  const [refundType, setRefundType] = useState<CreditRefundType | null>(null);
  const [refundDate, setRefundDate] = useState<Dayjs | null>(null);
  const [refundMethod, setRefundMethod] = useState<
    "CASH" | "TRANSFER" | "QRIS" | null
  >(null);
  const [refundReference, setRefundReference] = useState("");
  const [refundNotes, setRefundNotes] = useState("");
  const refundIdempotencyKey = useRef<string | null>(null);

  const handleRefund = () => {
    if (!refundTenant || !refundAmount || refundAmount <= 0 || !refundType) {
      messageApi.error("Pilih jenis pengembalian dan nominal yang valid.");
      return;
    }
    if (refundType === "CASH_REFUND" && (!refundDate || !refundMethod)) {
      messageApi.error("Tanggal dan metode refund kas wajib dipilih.");
      return;
    }

    const idempotencyKey =
      refundIdempotencyKey.current ?? crypto.randomUUID();
    refundIdempotencyKey.current = idempotencyKey;
    startTransition(async () => {
      const result = await refundTenantCredit({
        tenant_id: refundTenant.tenant_id,
        amount: refundAmount,
        refund_type: refundType,
        idempotency_key: idempotencyKey,
        refund_date:
          refundType === "CASH_REFUND"
            ? refundDate?.format("YYYY-MM-DD")
            : null,
        payment_method: refundType === "CASH_REFUND" ? refundMethod : null,
        reference_number:
          refundType === "CASH_REFUND" ? refundReference.trim() : null,
        notes: refundNotes.trim(),
      });
      if (!result.success) {
        messageApi.error(result.message);
        return;
      }

      messageApi.success(result.message);
      setRefundTenant(null);
      setRefundAmount(null);
      setRefundType(null);
      setRefundDate(null);
      setRefundMethod(null);
      setRefundReference("");
      setRefundNotes("");
      refundIdempotencyKey.current = null;
      router.refresh();
    });
  };

  const columns: ColumnsType<FinanceCreditEntry> = [
    {
      title: "Tanggal",
      dataIndex: "transaction_date",
      key: "transaction_date",
      render: (_: string, entry) =>
        entry.refund_type === "CASH_REFUND" && entry.refund_date
          ? entry.refund_date
          : entry.transaction_date,
    },
    {
      title: "Penyewa",
      dataIndex: "tenant_name",
      key: "tenant_name",
    },
    {
      title: "Jenis transaksi kredit",
      dataIndex: "entry_type",
      key: "entry_type",
      render: (type: FinanceCreditEntry["entry_type"], entry) =>
        type === "REFUND"
          ? entry.refund_type === "CASH_REFUND"
            ? "Refund kas"
            : entry.refund_type === "CREDIT_ADJUSTMENT"
              ? "Penyesuaian kredit"
              : entryLabels[type]
          : entryLabels[type],
    },
    {
      title: "Detail refund",
      key: "refund_details",
      render: (_, entry) => {
        if (entry.refund_type !== "CASH_REFUND") return "-";
        const method = entry.refund_payment_method ?? "-";
        return entry.refund_reference_number
          ? `${method} · ${entry.refund_reference_number}`
          : method;
      },
    },
    {
      title: "Nominal",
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

  return (
    <div className="space-y-4">
      {contextHolder}
      <TableToolbar
        title="Ledger Kredit Penyewa"
        description="Saldo kredit tetap terpisah dari penerimaan kas; refund kas dicatat sebagai arus keluar."
      />

      {balances.length > 0 && (
        <section className="rounded-2xl border border-[#E6E3D9] bg-white p-4">
          <h3 className="font-semibold text-[#202C26]">
            Saldo Kredit Tersedia
          </h3>
          <div className="mt-3 divide-y divide-[#E6E3D9]">
            {balances.map((balance) => (
              <div
                key={balance.tenant_id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="font-medium text-[#202C26]">
                    {balance.tenant_name}
                  </p>
                  <p className="text-sm text-[#68756D]">
                    {CurrencyFormatter.format(balance.balance)}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="small"
                  onClick={() => {
                    setRefundTenant(balance);
                    setRefundAmount(balance.balance);
                    setRefundType(null);
                    setRefundDate(null);
                    setRefundMethod(null);
                    setRefundReference("");
                    setRefundNotes("");
                    refundIdempotencyKey.current = null;
                  }}
                >
                  Catat refund
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}

      <Card>
        <DataTable
          rowKey="id"
          columns={columns}
          dataSource={data}
          pagination={{ pageSize: 10, showSizeChanger: true }}
          scroll={{ x: 900 }}
          locale={{
            emptyText: (
              <EmptyState
                title="Belum ada transaksi kredit"
                description="Penerbitan, penerapan, pengembalian, dan koreksi kredit akan dicatat di sini."
              />
            ),
          }}
        />
      </Card>

      <Modal
        title="Catat pengembalian kredit"
        open={refundTenant !== null}
        onCancel={() => {
          if (isPending) return;
          setRefundTenant(null);
          setRefundAmount(null);
          setRefundType(null);
          setRefundDate(null);
          setRefundMethod(null);
          setRefundReference("");
          setRefundNotes("");
          refundIdempotencyKey.current = null;
        }}
        onOk={handleRefund}
        okText="Simpan"
        cancelText="Kembali"
        confirmLoading={isPending}
        okButtonProps={{ danger: true }}
      >
        {refundTenant && (
          <div className="space-y-4 py-2">
            <p>
              Pilih apakah saldo dikembalikan sebagai kas atau dikoreksi
              sebagai kredit non-tunai untuk{" "}
              <strong>{refundTenant.tenant_name}</strong>. Refund kas hanya
              dicatat setelah disetujui dan dibayarkan.
            </p>
            <Select
              className="w-full"
              value={refundType ?? undefined}
              placeholder="Pilih jenis pengembalian"
              options={[
                { label: "Refund kas", value: "CASH_REFUND" },
                {
                  label: "Penyesuaian kredit non-tunai",
                  value: "CREDIT_ADJUSTMENT",
                },
              ]}
              onChange={(value) => {
                setRefundType(value);
                refundIdempotencyKey.current = null;
                setRefundDate(null);
                setRefundMethod(null);
                setRefundReference("");
              }}
            />
            <InputNumber
              className="w-full"
              min={0.01}
              max={refundTenant.balance}
              precision={2}
              value={refundAmount}
              onChange={(value) => {
                setRefundAmount(value);
                refundIdempotencyKey.current = null;
              }}
            />
            {refundType === "CASH_REFUND" && (
              <>
                <DatePicker
                  className="w-full"
                  value={refundDate}
                  onChange={(value) => {
                    setRefundDate(value);
                    refundIdempotencyKey.current = null;
                  }}
                  format="DD MMMM YYYY"
                  placeholder="Tanggal refund kas"
                />
                <Select
                  className="w-full"
                  value={refundMethod ?? undefined}
                  placeholder="Metode refund kas"
                  options={[
                    { label: "Cash", value: "CASH" },
                    { label: "Transfer", value: "TRANSFER" },
                    { label: "QRIS", value: "QRIS" },
                  ]}
                  onChange={(value) => {
                    setRefundMethod(value);
                    refundIdempotencyKey.current = null;
                  }}
                />
                <Input
                  value={refundReference}
                  maxLength={100}
                  placeholder="Nomor referensi (opsional)"
                  onChange={(event) => {
                    setRefundReference(event.target.value);
                    refundIdempotencyKey.current = null;
                  }}
                />
              </>
            )}
            <Input.TextArea
              value={refundNotes}
              maxLength={500}
              rows={3}
              placeholder="Catatan refund (opsional)"
              onChange={(event) => {
                setRefundNotes(event.target.value);
                refundIdempotencyKey.current = null;
              }}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
