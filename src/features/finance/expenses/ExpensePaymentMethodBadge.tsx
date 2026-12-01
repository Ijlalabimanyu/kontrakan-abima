import { Badge } from "@/components/ui";
import type { ExpensePaymentMethod } from "@/services/expenses/interface";

interface ExpensePaymentMethodBadgeProps {
  method: ExpensePaymentMethod;
}

const methodConfig: Record<
  ExpensePaymentMethod,
  {
    label: string;
    tone: "success" | "brand" | "warning";
  }
> = {
  CASH: {
    label: "Tunai",
    tone: "success",
  },
  TRANSFER: {
    label: "Transfer",
    tone: "brand",
  },
  QRIS: {
    label: "QRIS",
    tone: "warning",
  },
};

export default function ExpensePaymentMethodBadge({
  method,
}: ExpensePaymentMethodBadgeProps) {
  const config = methodConfig[method];

  return <Badge tone={config.tone}>{config.label}</Badge>;
}
