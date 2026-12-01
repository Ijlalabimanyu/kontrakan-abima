import { Badge } from "@/components/ui";
import type { MaintenancePriority } from "@/services/maintenance/interface";

interface MaintenancePriorityBadgeProps {
  priority: MaintenancePriority;
}

const priorityConfig: Record<
  MaintenancePriority,
  {
    label: string;
    tone: "success" | "brand" | "warning";
  }
> = {
  LOW: {
    label: "Rendah",
    tone: "success",
  },
  MEDIUM: {
    label: "Sedang",
    tone: "brand",
  },
  HIGH: {
    label: "Tinggi",
    tone: "warning",
  },
  URGENT: {
    label: "Urgent",
    tone: "warning",
  },
};

export default function MaintenancePriorityBadge({
  priority,
}: MaintenancePriorityBadgeProps) {
  const config = priorityConfig[priority];

  return <Badge tone={config.tone}>{config.label}</Badge>;
}
