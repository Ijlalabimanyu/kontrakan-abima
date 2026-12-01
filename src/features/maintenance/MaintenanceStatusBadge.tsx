import { Badge } from "@/components/ui";
import type { MaintenanceStatus } from "@/services/maintenance/interface";

interface MaintenanceStatusBadgeProps {
  status: MaintenanceStatus;
}

const statusConfig: Record<
  MaintenanceStatus,
  {
    label: string;
    tone: "success" | "brand" | "warning";
  }
> = {
  OPEN: {
    label: "Menunggu",
    tone: "warning",
  },
  IN_PROGRESS: {
    label: "Dalam Proses",
    tone: "brand",
  },
  COMPLETED: {
    label: "Selesai",
    tone: "success",
  },
  CANCELLED: {
    label: "Dibatalkan",
    tone: "warning",
  },
};

export default function MaintenanceStatusBadge({
  status,
}: MaintenanceStatusBadgeProps) {
  const config = statusConfig[status];

  return (
    <Badge tone={config.tone} dot>
      {config.label}
    </Badge>
  );
}
