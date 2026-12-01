"use client";

import { useMemo, useState } from "react";
import dayjs from "dayjs";
import type { ColumnsType } from "antd/es/table";
import { Card, EmptyState } from "@/components/ui";
import { DataTable, TablePagination, TableToolbar } from "@/components/tables";
import type { FinanceIncomeModel } from "@/services/finance/interface";
import type { PaymentMethod } from "@/services/payments/interface";
import { CurrencyFormatter } from "@/lib/utils";
import PaymentHistoryCard from "./PaymentHistoryCard";
import PaymentMethodBadge from "./PaymentMethodBadge";
import IncomeSourceBadge from "./IncomeSourceBadge";

interface PaymentHistoryTableProps {
  data: FinanceIncomeModel[];
}

export default function PaymentHistoryTable({
  data,
}: PaymentHistoryTableProps) {
  const [requestedPage, setRequestedPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const totalPages = Math.max(1, Math.ceil(data.length / pageSize));

  const currentPage = Math.min(requestedPage, totalPages);

  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;

    return data.slice(startIndex, startIndex + pageSize);
  }, [data, currentPage, pageSize]);

  const columns: ColumnsType<FinanceIncomeModel> = [
    {
      title: "No.",
      key: "index",
      width: 70,
      align: "center",
      render: (_, __, index) => (currentPage - 1) * pageSize + index + 1,
    },
    {
      title: "No. Transaksi",
      dataIndex: "payment_number",
      key: "payment_number",
      width: 190,
      render: (value: string) => (
        <span className="font-medium text-[#173F35]">{value}</span>
      ),
    },
    {
      title: "Sumber",
      dataIndex: "source",
      key: "source",
      width: 120,
      render: (_, record) => <IncomeSourceBadge source={record.source} />,
    },
    {
      title: "Tanggal",
      dataIndex: "payment_date",
      key: "payment_date",
      width: 140,
      sorter: (a, b) => a.payment_date.localeCompare(b.payment_date),
      render: (value: string) => dayjs(value).format("DD/MM/YYYY"),
    },
    {
      title: "Referensi",
      key: "reference",
      width: 180,
      render: (_, record) =>
        record.invoice_number ?? record.booking_number ?? "-",
    },
    {
      title: "Penyewa",
      dataIndex: "tenant_name",
      key: "tenant_name",
      width: 180,
    },
    {
      title: "Properti",
      dataIndex: "property_name",
      key: "property_name",
      width: 160,
      render: (value: string | null) => value ?? "-",
    },
    {
      title: "Kamar",
      dataIndex: "room_number",
      key: "room_number",
      width: 100,
    },
    {
      title: "Metode",
      dataIndex: "payment_method",
      key: "payment_method",
      width: 120,
      render: (value: PaymentMethod) => <PaymentMethodBadge method={value} />,
    },
    {
      title: "Nominal",
      dataIndex: "amount",
      key: "amount",
      width: 170,
      align: "right",
      sorter: (a, b) => a.amount - b.amount,
      render: (value: number) => (
        <span className="font-semibold text-[#173F35]">
          {CurrencyFormatter.format(value)}
        </span>
      ),
    },
  ];

  return (
    <div className="min-w-0 space-y-4">
      <TableToolbar
        title="Riwayat Pemasukan"
        description={`${data.length} transaksi pembayaran dari invoice dan booking.`}
      />

      {/* Desktop */}
      <Card className="hidden md:block">
        <DataTable
          rowKey="id"
          columns={columns}
          dataSource={paginatedData}
          pagination={false}
          scroll={{ x: 1500 }}
          locale={{
            emptyText: "Belum ada transaksi pemasukan",
          }}
        />

        {data.length > 0 && (
          <TablePagination
            current={currentPage}
            pageSize={pageSize}
            total={data.length}
            onChange={(page, nextPageSize) => {
              setRequestedPage(page);
              setPageSize(nextPageSize);
            }}
          />
        )}
      </Card>

      {/* Mobile */}
      <div className="space-y-5 md:hidden">
        {data.length === 0 ? (
          <Card>
            <EmptyState
              title="Belum ada pemasukan"
              description="Transaksi pembayaran dari invoice dan booking akan ditampilkan di sini."
            />
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-5">
              {paginatedData.map((payment) => (
                <PaymentHistoryCard
                  key={`${payment.source}-${payment.id}`}
                  payment={payment}
                />
              ))}
            </div>

            <div className="pt-1">
              <TablePagination
                current={currentPage}
                pageSize={pageSize}
                total={data.length}
                onChange={(page, nextPageSize) => {
                  setRequestedPage(page);
                  setPageSize(nextPageSize);
                }}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
