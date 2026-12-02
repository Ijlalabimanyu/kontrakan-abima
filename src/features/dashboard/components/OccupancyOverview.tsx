import { Card } from "@/components/ui";
import type {
  DashboardAnalytics,
  PropertyOccupancy,
} from "@/services/dashboard/interface";

interface OccupancyOverviewProps {
  dashboard: DashboardAnalytics;
}

const occupancyCategories = [
  {
    key: "occupied_rooms",
    label: "Occupied",
    color: "#2D7B57",
    dotClass: "bg-success",
  },
  {
    key: "reserved_rooms",
    label: "Reserved",
    color: "#B79A68",
    dotClass: "bg-[#B79A68]",
  },
  {
    key: "maintenance_rooms",
    label: "Maintenance",
    color: "#B77A2B",
    dotClass: "bg-warning",
  },
  {
    key: "available_rooms",
    label: "Available",
    color: "#DDE8DF",
    dotClass: "bg-[#DDE8DF]",
  },
] as const;

type OccupancyCategoryKey = (typeof occupancyCategories)[number]["key"];

function getPercentage(value: number, total: number): number {
  if (!total) return 0;

  return (value / total) * 100;
}

function OccupancyBar({
  occupied,
  reserved,
  maintenance,
  available,
  total,
}: {
  occupied: number;
  reserved: number;
  maintenance: number;
  available: number;
  total: number;
}) {
  const values: Record<OccupancyCategoryKey, number> = {
    occupied_rooms: occupied,
    reserved_rooms: reserved,
    maintenance_rooms: maintenance,
    available_rooms: available,
  };

  return (
    <div
      className="flex h-3 w-full overflow-hidden rounded-full bg-surface-subtle"
      role="img"
      aria-label={`Occupied ${occupied}, Reserved ${reserved}, Maintenance ${maintenance}, Available ${available}`}
    >
      {occupancyCategories.map((category) => {
        const percentage = getPercentage(values[category.key], total);

        return (
          <div
            key={category.key}
            className="h-full transition-all duration-300"
            style={{
              width: `${percentage}%`,
              backgroundColor: category.color,
            }}
          />
        );
      })}
    </div>
  );
}

function OccupancyLegend({
  values,
}: {
  values: Record<OccupancyCategoryKey, number>;
}) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
      {occupancyCategories.map((category) => (
        <div key={category.key} className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${category.dotClass}`}
            />

            <span className="truncate text-xs text-muted">
              {category.label}
            </span>
          </div>

          <p className="mt-1.5 text-lg font-semibold tabular-nums text-foreground">
            {values[category.key]}
          </p>
        </div>
      ))}
    </div>
  );
}

function PropertyOccupancyItem({ property }: { property: PropertyOccupancy }) {
  const values: Record<OccupancyCategoryKey, number> = {
    occupied_rooms: property.occupied_rooms,
    reserved_rooms: property.reserved_rooms,
    maintenance_rooms: property.maintenance_rooms,
    available_rooms: property.available_rooms,
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">
            {property.property_name}
          </p>

          <p className="mt-1 text-xs text-muted">
            {property.total_rooms} kamar
          </p>
        </div>

        <div className="shrink-0 text-right">
          <p className="text-sm font-semibold tabular-nums text-foreground">
            {property.occupancy_rate}%
          </p>

          <p className="text-xs text-muted">Terisi</p>
        </div>
      </div>

      <OccupancyBar
        occupied={property.occupied_rooms}
        reserved={property.reserved_rooms}
        maintenance={property.maintenance_rooms}
        available={property.available_rooms}
        total={property.total_rooms}
      />

      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {occupancyCategories.map((category) => (
          <span key={category.key} className="text-xs text-muted">
            {category.label}:{" "}
            <span className="font-medium tabular-nums text-foreground">
              {values[category.key]}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

export default function OccupancyOverview({
  dashboard,
}: OccupancyOverviewProps) {
  const { kpi, property_occupancy } = dashboard;

  const values: Record<OccupancyCategoryKey, number> = {
    occupied_rooms: kpi.occupied_rooms,
    reserved_rooms: kpi.reserved_rooms,
    maintenance_rooms: kpi.maintenance_rooms,
    available_rooms: kpi.available_rooms,
  };

  return (
    <Card className="h-full">
      <div className="space-y-5">
        {/* Header */}
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Occupancy Overview
          </h2>

          <p className="mt-1 text-sm text-muted">
            Distribusi status kamar pada seluruh properti.
          </p>
        </div>

        {/* Overall occupancy */}
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-muted">Tingkat hunian</p>

            <p className="mt-1 text-3xl font-bold tracking-tight text-foreground tabular-nums">
              {kpi.occupancy_rate}%
            </p>
          </div>

          <p className="text-right text-xs text-muted">
            <span className="font-semibold text-foreground">
              {kpi.occupied_rooms}
            </span>{" "}
            dari {kpi.total_rooms} kamar
          </p>
        </div>

        {/* Overall distribution */}
        <OccupancyBar
          occupied={kpi.occupied_rooms}
          reserved={kpi.reserved_rooms}
          maintenance={kpi.maintenance_rooms}
          available={kpi.available_rooms}
          total={kpi.total_rooms}
        />

        {/* Legend */}
        <OccupancyLegend values={values} />

        {/* Property breakdown */}
        <div className="border-t border-border pt-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-foreground">
              Okupansi per Properti
            </h3>

            <span className="text-xs text-muted">
              {property_occupancy.length} properti
            </span>
          </div>

          {property_occupancy.length === 0 ? (
            <div className="rounded-lg bg-background px-4 py-6 text-center">
              <p className="text-sm font-medium text-foreground">
                Belum ada data properti
              </p>

              <p className="mt-1 text-xs text-muted">
                Tambahkan properti dan kamar untuk melihat distribusi okupansi.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {property_occupancy.map((property) => (
                <PropertyOccupancyItem
                  key={property.property_id}
                  property={property}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
