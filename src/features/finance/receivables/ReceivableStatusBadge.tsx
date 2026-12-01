import { Badge } from "@/components/ui";
import type { ReceivableStatus } from "@/services/finance/interface";

interface ReceivableStatusBadgeProps {
  status: ReceivableStatus;
  daysOverdue: number;
}

export default function ReceivableStatusBadge({
  status,
  daysOverdue,
}: ReceivableStatusBadgeProps) {
  const isOverdue = status === "OVERDUE";

  return (
    <Badge tone={isOverdue ? "warning" : "success"} dot>
      {isOverdue ? `Terlambat ${daysOverdue} hari` : "Belum Jatuh Tempo"}
    </Badge>
  );
}
