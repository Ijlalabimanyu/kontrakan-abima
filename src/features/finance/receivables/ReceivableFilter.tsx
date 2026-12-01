"use client";

import { useMemo } from "react";
import dayjs from "dayjs";
import { Input, Select } from "@/components/ui";
import { Search } from "lucide-react";
import type {
  ReceivableAging,
  ReceivableFilterValues,
  ReceivableModel,
  ReceivableStatus,
} from "@/services/finance/interface";

interface ReceivableFilterProps {
  filters: ReceivableFilterValues;
  onChange: (filters: ReceivableFilterValues) => void;
  data?: ReceivableModel[];
}

export default function ReceivableFilter({
  filters,
  onChange,
  data = [],
}: ReceivableFilterProps) {
  const periodOptions = useMemo(() => {
    const periods = [
      ...new Set(data.map((item) => item.billing_period.slice(0, 7))),
    ];

    return periods
      .sort((a, b) => b.localeCompare(a))
      .map((period) => ({
        label: dayjs(`${period}-01`).format("MMMM YYYY"),
        value: period,
      }));
  }, [data]);

  const handleChange = (value: Partial<ReceivableFilterValues>) => {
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
        placeholder="Cari invoice atau penyewa..."
        value={filters.search}
        onChange={(event) => handleChange({ search: event.target.value })}
      />

      <Select
        allowClear
        placeholder="Semua periode"
        value={filters.billing_period}
        options={periodOptions}
        onChange={(value) => handleChange({ billing_period: value ?? null })}
      />

      <Select
        allowClear
        placeholder="Semua status"
        value={filters.status}
        options={[
          { label: "Belum Jatuh Tempo", value: "NOT_DUE" },
          { label: "Terlambat", value: "OVERDUE" },
        ]}
        onChange={(value) =>
          handleChange({
            status: (value as ReceivableStatus | undefined) ?? null,
          })
        }
      />

      <Select
        allowClear
        placeholder="Semua aging"
        value={filters.aging}
        options={[
          { label: "Belum Jatuh Tempo", value: "NOT_DUE" },
          { label: "1–30 Hari", value: "1_30" },
          { label: "31–60 Hari", value: "31_60" },
          { label: "Lebih dari 60 Hari", value: "OVER_60" },
        ]}
        onChange={(value) =>
          handleChange({
            aging: (value as ReceivableAging | undefined) ?? null,
          })
        }
      />
    </div>
  );
}
