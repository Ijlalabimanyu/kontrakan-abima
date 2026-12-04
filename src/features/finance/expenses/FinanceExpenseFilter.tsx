"use client";

import dayjs from "dayjs";
import { Search } from "lucide-react";
import { DatePicker, Input, Select } from "@/components/ui";
import type {
  ExpenseCategory,
  ExpensePaymentMethod,
} from "@/services/expenses/interface";

type FinanceExpenseCategory =
  | ExpenseCategory
  | "BOOKING_REFUND"
  | "CREDIT_REFUND";

export interface ExpenseFilters {
  search: string;
  category: FinanceExpenseCategory | null;
  payment_method: ExpensePaymentMethod | null;
  expense_date: string | null;
}

interface FinanceExpenseFilterProps {
  filters: ExpenseFilters;
  onChange: (filters: ExpenseFilters) => void;
}

export const initialFilters: ExpenseFilters = {
  search: "",
  category: null,
  payment_method: null,
  expense_date: null,
};

const categoryLabels: Record<FinanceExpenseCategory, string> = {
  ELECTRICITY: "Listrik",
  WATER: "Air",
  INTERNET: "Internet / WiFi",
  MAINTENANCE: "Maintenance",
  CLEANING: "Kebersihan",
  SUPPLIES: "Perlengkapan",
  TAX: "Pajak",
  OTHER: "Lainnya",
  BOOKING_REFUND: "Refund Booking",
  CREDIT_REFUND: "Refund Kredit Tunai",
};

const paymentMethodLabels: Record<ExpensePaymentMethod, string> = {
  CASH: "Tunai",
  TRANSFER: "Transfer",
  QRIS: "QRIS",
};

const categoryOptions = Object.entries(categoryLabels).map(
  ([value, label]) => ({
    label,
    value,
  }),
);

const paymentMethodOptions = Object.entries(paymentMethodLabels).map(
  ([value, label]) => ({
    label,
    value,
  }),
);

export default function FinanceExpenseFilter({
  filters,
  onChange,
}: FinanceExpenseFilterProps) {
  const handleChange = (value: Partial<ExpenseFilters>) => {
    onChange({
      ...filters,
      ...value,
    });
  };

  return (
    <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Input
        allowClear
        prefix={<Search size={16} />}
        placeholder="Cari transaksi atau deskripsi"
        value={filters.search}
        onChange={(event) => handleChange({ search: event.target.value })}
      />

      <Select
        allowClear
        placeholder="Semua kategori"
        options={categoryOptions}
        value={filters.category}
        onChange={(value) =>
          handleChange({
            category: (value as FinanceExpenseCategory | undefined) ?? null,
          })
        }
      />

      <Select
        allowClear
        placeholder="Semua metode"
        options={paymentMethodOptions}
        value={filters.payment_method}
        onChange={(value) =>
          handleChange({
            payment_method: (value as ExpensePaymentMethod | undefined) ?? null,
          })
        }
      />

      <DatePicker
        allowClear
        className="w-full"
        placeholder="Tanggal pengeluaran"
        value={filters.expense_date ? dayjs(filters.expense_date) : null}
        onChange={(value) =>
          handleChange({
            expense_date: value?.format("YYYY-MM-DD") ?? null,
          })
        }
      />
    </div>
  );
}
