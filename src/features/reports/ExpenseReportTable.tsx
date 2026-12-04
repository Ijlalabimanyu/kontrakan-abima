"use client";

import { useMemo, useState } from "react";
import dayjs from "dayjs";
import type { ColumnsType } from "antd/es/table";
import { Card, EmptyState } from "@/components/ui";
import { DataTable, TablePagination, TableToolbar } from "@/components/tables";
import { CurrencyFormatter } from "@/lib/utils";
import type { ReportExpenseModel } from "@/services/reports/interface";
import ReportExpenseCard from "./components/ReportExpenseCard";
import ReportExpenseCategoryBadge from "./components/ReportExpenseCategoryBadge";
import ReportPaymentMethodBadge from "./components/ReportPaymentMethodBadge";

interface ExpenseReportTableProps {
  data: ReportExpenseModel[];
}

export default function ExpenseReportTable({ data }: ExpenseReportTableProps) {
  const [requestedPage, setRequestedPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const totalPages = Math.max(1, Math.ceil(data.length / pageSize));
  const currentPage = Math.min(requestedPage, totalPages);

  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;

    return data.slice(startIndex, startIndex + pageSize);
  }, [data, currentPage, pageSize]);

  const columns: ColumnsType<ReportExpenseModel> = [
    {
      title: "No.",
      key: "index",
      width: 70,
      align: "center",
      render: (_, __, index) => (currentPage - 1) * pageSize + index + 1,
    },
    {
      title: "No. Pengeluaran",
      dataIndex: "expense_number",
      key: "expense_number",
      width: 190,
      render: (value: string) => (
        <span className="font-medium text-[#173F35]">{value}</span>
      ),
    },
    {
      title: "Tanggal",
      dataIndex: "expense_date",
      key: "expense_date",
      width: 140,
      sorter: (a, b) => a.expense_date.localeCompare(b.expense_date),
      render: (value: string) => dayjs(value).format("DD/MM/YYYY"),
    },
    {
      title: "Kategori",
      dataIndex: "category",
      key: "category",
      width: 160,
      render: (value: ReportExpenseModel["category"]) => (
        <ReportExpenseCategoryBadge category={value} />
      ),
    },
    {
      title: "Deskripsi",
      dataIndex: "description",
      key: "description",
      width: 260,
    },
    {
      title: "Metode",
      dataIndex: "payment_method",
      key: "payment_method",
      width: 130,
      render: (value: ReportExpenseModel["payment_method"]) => (
        <ReportPaymentMethodBadge method={value} />
      ),
    },
    {
      title: "Referensi",
      dataIndex: "reference_number",
      key: "reference_number",
      width: 160,
      render: (value: string | null) => value ?? "-",
    },
    {
      title: "Nominal",
      dataIndex: "amount",
      key: "amount",
      width: 170,
      align: "right",
      sorter: (a, b) => a.amount - b.amount,
      render: (value: number) => (
        <span className="font-semibold text-red-700">
          {CurrencyFormatter.format(value)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <TableToolbar
        title="Detail Pengeluaran"
        description={`${data.length} transaksi pengeluaran pada periode ini.`}
      />

      {/* Desktop */}
      <Card className="hidden md:block">
        <DataTable
          rowKey="id"
          columns={columns}
          dataSource={paginatedData}
          pagination={false}
          scroll={{ x: 1200 }}
          locale={{
            emptyText: "Tidak ada transaksi pengeluaran",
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
              title="Belum ada pengeluaran"
              description="Transaksi pengeluaran pada periode ini akan ditampilkan di sini."
            />
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-5">
              {paginatedData.map((expense) => (
                <ReportExpenseCard key={expense.id} expense={expense} />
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
