"use client";

import { Search } from "lucide-react";
import { Input, Select } from "@/components/ui";
import type {
  BookingListModel,
  BookingStatus,
} from "@/services/booking/interface";

export interface BookingFilterValues {
  search: string;
  property_name: string | null;
  status: BookingStatus | null;
}

interface BookingFilterProps {
  bookings: BookingListModel[];
  filters: BookingFilterValues;
  onChange: (filters: BookingFilterValues) => void;
}

const statusOptions = [
  { label: "Menunggu Pembayaran", value: "PENDING_PAYMENT" },
  { label: "Terkonfirmasi", value: "CONFIRMED" },
  { label: "Menjadi Kontrak", value: "CONVERTED" },
  { label: "Dibatalkan", value: "CANCELLED" },
  { label: "Kedaluwarsa", value: "EXPIRED" },
];

export default function BookingFilter({
  bookings,
  filters,
  onChange,
}: BookingFilterProps) {
  const properties = Array.from(
    new Set(bookings.map((booking) => booking.property_name)),
  ).map((name) => ({
    label: name,
    value: name,
  }));

  return (
    <div className="grid w-full grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
      <Input
        className="w-full min-w-0"
        allowClear
        placeholder="Cari nomor booking atau penyewa"
        prefix={<Search size={16} className="text-muted" />}
        value={filters.search}
        onChange={(event) =>
          onChange({
            ...filters,
            search: event.target.value,
          })
        }
      />

      <Select
        className="w-full min-w-0"
        allowClear
        placeholder="Semua properti"
        value={filters.property_name ?? undefined}
        options={properties}
        showSearch
        optionFilterProp="label"
        onChange={(value) =>
          onChange({
            ...filters,
            property_name: value ?? null,
          })
        }
      />

      <Select
        className="w-full min-w-0"
        allowClear
        placeholder="Semua status"
        value={filters.status ?? undefined}
        options={statusOptions}
        onChange={(value) =>
          onChange({
            ...filters,
            status: (value ?? null) as BookingStatus | null,
          })
        }
      />
    </div>
  );
}
