import { Badge } from "@/components/ui";
import type { ReceivableAging } from "@/services/finance/interface";

interface ReceivableAgingBadgeProps {
  aging: ReceivableAging;
}

const agingConfig: Record<
  ReceivableAging,
  {
    label: string;
    tone: "success" | "warning" | "danger" | "brand";
  }
> = {
  NOT_DUE: {
    label: "Belum Jatuh Tempo",
    tone: "success",
  },
  "1_30": {
    label: "1–30 Hari",
    tone: "warning",
  },
  "31_60": {
    label: "31–60 Hari",
    tone: "warning",
  },
  OVER_60: {
    label: "Lebih dari 60 Hari",
    tone: "danger",
  },
};

export default function ReceivableAgingBadge({
  aging,
}: ReceivableAgingBadgeProps) {
  const config = agingConfig[aging];

  return <Badge tone={config.tone}>{config.label}</Badge>;
}
