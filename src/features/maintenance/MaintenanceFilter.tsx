"use client";

import { Search } from "lucide-react";

import { Input, Select } from "@/components/ui";

import type {
  MaintenanceFilterValues,
  MaintenancePropertyOption,
} from "@/services/maintenance/interface";

interface MaintenanceFilterProps {
  filters: MaintenanceFilterValues;
  properties: MaintenancePropertyOption[];
  onChange: (value: MaintenanceFilterValues) => void;
}

export default function MaintenanceFilter({
  filters,
  properties,
  onChange,
}: MaintenanceFilterProps) {
  return (
    <div className="grid w-full min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(280px,2fr)_repeat(4,minmax(140px,1fr))]">
      <Input
        allowClear
        className="w-full min-w-0"
        placeholder="Cari judul, properti, atau kamar"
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
        allowClear
        className="w-full min-w-0"
        placeholder="Semua status"
        value={filters.status ?? undefined}
        onChange={(value) =>
          onChange({
            ...filters,
            status: value ?? null,
          })
        }
        options={[
          { label: "Menunggu", value: "OPEN" },
          { label: "Dalam Proses", value: "IN_PROGRESS" },
          { label: "Selesai", value: "COMPLETED" },
          { label: "Dibatalkan", value: "CANCELLED" },
        ]}
      />

      <Select
        allowClear
        className="w-full min-w-0"
        placeholder="Semua kategori"
        value={filters.category ?? undefined}
        onChange={(value) =>
          onChange({
            ...filters,
            category: value ?? null,
          })
        }
        options={[
          { label: "Elektrikal", value: "ELECTRICAL" },
          { label: "Plumbing", value: "PLUMBING" },
          { label: "AC", value: "AC" },
          { label: "Furniture", value: "FURNITURE" },
          { label: "Bangunan", value: "BUILDING" },
          { label: "Internet", value: "INTERNET" },
          { label: "Lainnya", value: "OTHER" },
        ]}
      />

      <Select
        allowClear
        className="w-full min-w-0"
        placeholder="Semua prioritas"
        value={filters.priority ?? undefined}
        onChange={(value) =>
          onChange({
            ...filters,
            priority: value ?? null,
          })
        }
        options={[
          { label: "Rendah", value: "LOW" },
          { label: "Sedang", value: "MEDIUM" },
          { label: "Tinggi", value: "HIGH" },
          { label: "Urgent", value: "URGENT" },
        ]}
      />

      <Select
        allowClear
        showSearch
        optionFilterProp="label"
        className="w-full min-w-0"
        placeholder="Semua properti"
        value={filters.property_id ?? undefined}
        onChange={(value) =>
          onChange({
            ...filters,
            property_id: value ?? null,
          })
        }
        options={properties.map((property) => ({
          label: property.name,
          value: property.id,
        }))}
      />
    </div>
  );
}
