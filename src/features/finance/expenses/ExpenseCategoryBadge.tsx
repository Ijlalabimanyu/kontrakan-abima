import { Badge } from "@/components/ui";

import type { ExpenseCategory } from "@/services/expenses/interface";

type FinanceExpenseCategory =
  | ExpenseCategory
  | "BOOKING_REFUND"
  | "CREDIT_REFUND";

interface ExpenseCategoryBadgeProps {
  category: FinanceExpenseCategory;
}

const categoryConfig: Record<
  FinanceExpenseCategory,
  {
    label: string;
    tone: "success" | "brand" | "warning";
  }
> = {
  ELECTRICITY: {
    label: "Listrik",
    tone: "brand",
  },
  WATER: {
    label: "Air",
    tone: "brand",
  },
  INTERNET: {
    label: "Internet / WiFi",
    tone: "brand",
  },
  MAINTENANCE: {
    label: "Maintenance",
    tone: "warning",
  },
  CLEANING: {
    label: "Kebersihan",
    tone: "success",
  },
  SUPPLIES: {
    label: "Perlengkapan",
    tone: "success",
  },
  TAX: {
    label: "Pajak",
    tone: "warning",
  },
  OTHER: {
    label: "Lainnya",
    tone: "brand",
  },
  BOOKING_REFUND: {
    label: "Refund Booking",
    tone: "warning",
  },
  CREDIT_REFUND: {
    label: "Refund Kredit Tunai",
    tone: "warning",
  },
};

export default function ExpenseCategoryBadge({
  category,
}: ExpenseCategoryBadgeProps) {
  const config = categoryConfig[category];

  return <Badge tone={config.tone}>{config.label}</Badge>;
}
