"use client";

import { useMemo, useState } from "react";
import dayjs from "dayjs";
import type { ColumnsType } from "antd/es/table";
import { Card, EmptyState } from "@/components/ui";
import { DataTable, TablePagination, TableToolbar } from "@/components/tables";
import type { ExpensePaymentMethod } from "@/services/expenses/interface";
import type { FinanceExpenseModel } from "@/services/finance/interface";
import { CurrencyFormatter } from "@/lib/utils";
import FinanceExpenseFilter, {
  ExpenseFilters,
  initialFilters,
} from "./FinanceExpenseFilter";
import FinanceExpenseCard from "./FinanceExpenseCard";
import ExpenseCategoryBadge from "./ExpenseCategoryBadge";
import ExpenseSourceBadge from "./ExpenseSourceBadge";
import ExpensePaymentMethodBadge from "./ExpensePaymentMethodBadge";

interface FinanceExpenseTableProps {
  data: FinanceExpenseModel[];
}

export default function FinanceExpenseTable({
  data,
}: FinanceExpenseTableProps) {
  const [filters, setFilters] = useState<ExpenseFilters>(initialFilters);

  const [requestedPage, setRequestedPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const filteredExpenses = useMemo(() => {
    const keyword = filters.search.trim().toLowerCase();

    return data.filter((expense) => {
      const matchesSearch =
        !keyword ||
        [
          expense.expense_number,
          expense.description,
          expense.reference_number ?? "",
        ].some((value) => value.toLowerCase().includes(keyword));

      const matchesCategory =
        !filters.category || expense.category === filters.category;

      const matchesMethod =
        !filters.payment_method ||
        expense.payment_method === filters.payment_method;

      const matchesDate =
        !filters.expense_date || expense.expense_date === filters.expense_date;

      return matchesSearch && matchesCategory && matchesMethod && matchesDate;
    });
  }, [data, filters]);

  const totalPages = Math.max(1, Math.ceil(filteredExpenses.length / pageSize));

  const currentPage = Math.min(requestedPage, totalPages);

  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;

    return filteredExpenses.slice(startIndex, startIndex + pageSize);
  }, [filteredExpenses, currentPage, pageSize]);

  const handleFilterChange = (value: ExpenseFilters) => {
    setFilters(value);
    setRequestedPage(1);
  };

  const columns: ColumnsType<FinanceExpenseModel> = [
    {
      title: "No.",
      key: "index",
      width: 70,
      align: "center",
      render: (_, __, index) => (currentPage - 1) * pageSize + index + 1,
    },
    {
      title: "No. Transaksi",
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
      title: "Sumber",
      dataIndex: "source",
      key: "source",
      width: 140,
      render: (_, record) => <ExpenseSourceBadge source={record.source} />,
    },
    {
      title: "Kategori",
      dataIndex: "category",
      key: "category",
      width: 160,
      render: (_, record) => (
        <ExpenseCategoryBadge category={record.category} />
      ),
    },
    {
      title: "Deskripsi",
      dataIndex: "description",
      key: "description",
      width: 280,
    },
    {
      title: "Metode",
      dataIndex: "payment_method",
      key: "payment_method",
      width: 130,
      render: (value: ExpensePaymentMethod) => (
        <ExpensePaymentMethodBadge method={value} />
      ),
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
    <div className="min-w-0 space-y-4">
      <TableToolbar
        title="Riwayat Pengeluaran"
        description={`${filteredExpenses.length} dari ${data.length} transaksi pengeluaran, termasuk refund booking.`}
        filters={
          <div className="w-full min-w-0 sm:w-fit">
            <FinanceExpenseFilter
              filters={filters}
              onChange={handleFilterChange}
            />
          </div>
        }
      />

      {/* Desktop */}
      <Card className="hidden md:block">
        <DataTable
          rowKey="id"
          columns={columns}
          dataSource={paginatedData}
          pagination={false}
          scroll={{ x: 1400 }}
          locale={{
            emptyText: "Belum ada transaksi pengeluaran",
          }}
        />

        {filteredExpenses.length > 0 && (
          <TablePagination
            current={currentPage}
            pageSize={pageSize}
            total={filteredExpenses.length}
            onChange={(page, nextPageSize) => {
              setRequestedPage(page);
              setPageSize(nextPageSize);
            }}
          />
        )}
      </Card>

      {/* Mobile */}
      <div className="space-y-5 md:hidden">
        {filteredExpenses.length === 0 ? (
          <Card>
            <EmptyState
              title="Belum ada pengeluaran"
              description="Transaksi operasional dan refund booking akan ditampilkan di sini."
            />
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-5">
              {paginatedData.map((expense) => (
                <FinanceExpenseCard
                  key={`${expense.source}-${expense.id}`}
                  expense={expense}
                />
              ))}
            </div>

            <div className="pt-1">
              <TablePagination
                current={currentPage}
                pageSize={pageSize}
                total={filteredExpenses.length}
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
