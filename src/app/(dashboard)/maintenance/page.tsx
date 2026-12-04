import { Suspense } from "react";
import { connection } from "next/server";
import MaintenanceTable from "@/features/maintenance/MaintenanceTable";
import MaintenanceLoading from "@/features/maintenance/MaintenanceLoading";
import { getOwnerToday } from "@/lib/supabase/timezone";
import {
  getMaintenancePropertyOptions,
  getMaintenanceRoomOptions,
  getMaintenances,
} from "@/services/maintenance/service";

async function MaintenanceContent() {
  await connection();

  const [maintenances, properties, rooms, ownerToday] = await Promise.all([
    getMaintenances(),
    getMaintenancePropertyOptions(),
    getMaintenanceRoomOptions(),
    getOwnerToday(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Maintenance</h1>

        <p className="mt-1 text-sm text-muted">
          Kelola laporan dan pekerjaan perawatan properti.
        </p>
      </div>

      <MaintenanceTable
        data={maintenances}
        properties={properties}
        rooms={rooms}
        ownerToday={ownerToday}
      />
    </div>
  );
}

export default function MaintenancePage() {
  return (
    <Suspense fallback={<MaintenanceLoading />}>
      <MaintenanceContent />
    </Suspense>
  );
}
