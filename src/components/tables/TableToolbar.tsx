"use client";

import type { ReactNode } from "react";
import { SearchOutlined } from "@ant-design/icons";
import { Spin } from "antd";
import Input from "@/components/ui/Input";

export interface TableToolbarSearch {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  loading?: boolean;
}

export interface TableToolbarProps {
  title?: ReactNode;
  description?: ReactNode;
  search?: TableToolbarSearch;
  filters?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export default function TableToolbar({
  title,
  description,
  search,
  filters,
  actions,
  className,
}: TableToolbarProps) {
  const searchPlaceholder = search?.placeholder ?? "Cari data...";

  // Menyesuaikan lebar berdasarkan panjang placeholder.
  const searchWidth = `${searchPlaceholder.length + 8}ch`;

  return (
    <div
      className={["flex min-w-0 flex-col gap-4", className]
        .filter(Boolean)
        .join(" ")}
    >
      {/* Header */}
      {(title || description) && (
        <div className="space-y-1">
          {title && (
            <h2 className="text-base font-semibold text-foreground">{title}</h2>
          )}

          {description && <p className="text-sm text-muted">{description}</p>}
        </div>
      )}

      {/* Toolbar Content */}
      <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center">
          {/* Search */}
          {search && (
            <div
              className="w-full min-w-0 sm:flex-none"
              style={{
                width: `min(${searchWidth}, 100%)`,
              }}
            >
              <Input
                value={search.value}
                onChange={(event) => search.onChange(event.target.value)}
                placeholder={searchPlaceholder}
                prefix={<SearchOutlined className="text-muted" />}
                suffix={search.loading ? <Spin size="small" /> : undefined}
                allowClear
                className="w-full!"
              />
            </div>
          )}

          {/* Filters */}
          {filters && (
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              {filters}
            </div>
          )}
        </div>

        {/* Actions */}
        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-2 lg:justify-end">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}
