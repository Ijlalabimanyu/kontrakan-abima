"use client";

import { useMemo, useState } from "react";
import dayjs from "dayjs";
import type { ColumnsType } from "antd/es/table";
import { Card, EmptyState } from "@/components/ui";
import { DataTable, TablePagination, TableToolbar } from "@/components/tables";
import type {
  ReceivableFilterValues,
  ReceivableModel,
} from "@/services/finance/interface";
import { CurrencyFormatter } from "@/lib/utils";
import ReceivableFilter from "./ReceivableFilter";
import ReceivableCard from "./ReceivableCard";
import ReceivableStatusBadge from "./ReceivableStatusBadge";
import ReceivableAgingBadge from "./ReceivableAgingBadge";

interface ReceivableTableProps {
  data: ReceivableModel[];
}

const initialFilters: ReceivableFilterValues = {
  search: "",
  billing_period: null,
  status: null,
  aging: null,
};

export default function ReceivableTable({ data }: ReceivableTableProps) {
  const [filters, setFilters] =
    useState<ReceivableFilterValues>(initialFilters);

  const [requestedPage, setRequestedPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const filteredData = useMemo(() => {
    const keyword = filters.search.trim().toLowerCase();

    return data.filter((item) => {
      const matchesSearch =
        !keyword ||
        [
          item.invoice_number,
          item.tenant_name,
          item.room_number,
          item.property_name ?? "",
        ].some((value) => value.toLowerCase().includes(keyword));

      const matchesPeriod =
        !filters.billing_period ||
        item.billing_period.slice(0, 7) === filters.billing_period;

      const matchesStatus =
        !filters.status || item.receivable_status === filters.status;

      const matchesAging = !filters.aging || item.aging === filters.aging;

      return matchesSearch && matchesPeriod && matchesStatus && matchesAging;
    });
  }, [data, filters]);

  const totalPages = Math.max(1, Math.ceil(filteredData.length / pageSize));

  const currentPage = Math.min(requestedPage, totalPages);

  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;

    return filteredData.slice(startIndex, startIndex + pageSize);
  }, [filteredData, currentPage, pageSize]);

  const handleFilterChange = (value: ReceivableFilterValues) => {
    setFilters(value);
    setRequestedPage(1);
  };

  const columns: ColumnsType<ReceivableModel> = [
    {
      title: "No.",
      key: "index",
      width: 70,
      align: "center",
      render: (_, __, index) => (currentPage - 1) * pageSize + index + 1,
    },
    {
      title: "No. Invoice",
      dataIndex: "invoice_number",
      key: "invoice_number",
      width: 170,
      render: (value: string) => (
        <span className="font-medium text-[#173F35]">{value}</span>
      ),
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
      title: "Periode",
      dataIndex: "billing_period",
      key: "billing_period",
      width: 140,
      render: (value: string) =>
        dayjs(`${value.slice(0, 7)}-01`).format("MMMM YYYY"),
    },
    {
      title: "Jatuh Tempo",
      dataIndex: "due_date",
      key: "due_date",
      width: 140,
      sorter: (a, b) => a.due_date.localeCompare(b.due_date),
      render: (value: string) => dayjs(value).format("DD/MM/YYYY"),
    },
    {
      title: "Total Tagihan",
      dataIndex: "amount",
      key: "amount",
      align: "right",
      width: 150,
      render: (value: number) => CurrencyFormatter.format(value),
    },
    {
      title: "Kas Diterima",
      dataIndex: "paid_amount",
      key: "paid_amount",
      align: "right",
      width: 150,
      render: (value: number) => CurrencyFormatter.format(value),
    },
    {
      title: "Kredit Diterapkan",
      dataIndex: "credit_applied_amount",
      key: "credit_applied_amount",
      align: "right",
      width: 160,
      render: (value: number) => CurrencyFormatter.format(value),
    },
    {
      title: "Sisa Piutang",
      dataIndex: "remaining_amount",
      key: "remaining_amount",
      align: "right",
      width: 160,
      sorter: (a, b) => a.remaining_amount - b.remaining_amount,
      render: (value: number) => (
        <span className="font-semibold text-[#173F35]">
          {CurrencyFormatter.format(value)}
        </span>
      ),
    },
    {
      title: "Status",
      dataIndex: "receivable_status",
      key: "receivable_status",
      width: 180,
      render: (_, record) => (
        <ReceivableStatusBadge
          status={record.receivable_status}
          daysOverdue={record.days_overdue}
        />
      ),
    },
    {
      title: "Aging",
      dataIndex: "aging",
      key: "aging",
      width: 170,
      render: (value: ReceivableModel["aging"]) => (
        <ReceivableAgingBadge aging={value} />
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <TableToolbar
        title="Daftar Piutang"
        description={`${filteredData.length} dari ${data.length} invoice yang masih memiliki sisa tagihan.`}
        filters={
          <div className="w-full min-w-0 sm:w-fit">
            <ReceivableFilter filters={filters} onChange={handleFilterChange} />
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
          scroll={{ x: 1850 }}
          locale={{
            emptyText: "Tidak ada data piutang",
          }}
        />

        {filteredData.length > 0 && (
          <TablePagination
            current={currentPage}
            pageSize={pageSize}
            total={filteredData.length}
            onChange={(page, nextPageSize) => {
              setRequestedPage(page);
              setPageSize(nextPageSize);
            }}
          />
        )}
      </Card>

      {/* Mobile */}
      <div className="space-y-5 md:hidden">
        {filteredData.length === 0 ? (
          <Card>
            <EmptyState
              title="Belum ada piutang"
              description="Invoice yang masih memiliki sisa tagihan akan ditampilkan di sini."
            />
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-5">
              {paginatedData.map((item) => (
                <ReceivableCard key={item.id} receivable={item} />
              ))}
            </div>

            <div className="pt-1">
              <TablePagination
                current={currentPage}
                pageSize={pageSize}
                total={filteredData.length}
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
