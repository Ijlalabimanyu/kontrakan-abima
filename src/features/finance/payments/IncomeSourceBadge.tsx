import { Badge } from "@/components/ui";
import type { FinanceIncomeSource } from "@/services/finance/interface";

interface IncomeSourceBadgeProps {
  source: FinanceIncomeSource;
}

const sourceConfig: Record<
  FinanceIncomeSource,
  {
    label: string;
    tone: "success" | "brand";
  }
> = {
  INVOICE: {
    label: "Invoice",
    tone: "brand",
  },
  BOOKING: {
    label: "Booking",
    tone: "success",
  },
};

export default function IncomeSourceBadge({ source }: IncomeSourceBadgeProps) {
  const config = sourceConfig[source];

  return <Badge tone={config.tone}>{config.label}</Badge>;
}
