import { Badge } from "@/components/ui";

type PaymentMethod = "CASH" | "TRANSFER" | "QRIS";

interface ReportPaymentMethodBadgeProps {
  method: PaymentMethod;
}

const methodConfig: Record<
  PaymentMethod,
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

export default function ReportPaymentMethodBadge({
  method,
}: ReportPaymentMethodBadgeProps) {
  const config = methodConfig[method];

  return <Badge tone={config.tone}>{config.label}</Badge>;
}
