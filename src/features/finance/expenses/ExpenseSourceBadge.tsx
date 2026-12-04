import { Badge } from "@/components/ui";
import type { FinanceExpenseModel } from "@/services/finance/interface";

type ExpenseSource = FinanceExpenseModel["source"];

interface ExpenseSourceBadgeProps {
  source: ExpenseSource;
}

const sourceConfig: Record<
  ExpenseSource,
  {
    label: string;
    tone: "success" | "warning";
  }
> = {
  OPERATIONAL: {
    label: "Operasional",
    tone: "success",
  },
  BOOKING_REFUND: {
    label: "Refund",
    tone: "warning",
  },
  CREDIT_REFUND: {
    label: "Refund kredit",
    tone: "warning",
  },
};

export default function ExpenseSourceBadge({
  source,
}: ExpenseSourceBadgeProps) {
  const config = sourceConfig[source];

  return <Badge tone={config.tone}>{config.label}</Badge>;
}
