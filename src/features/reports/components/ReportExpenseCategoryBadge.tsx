import { Badge } from "@/components/ui";

interface ReportExpenseCategoryBadgeProps {
  category: string;
}

const categoryConfig: Record<
  string,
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
};

export default function ReportExpenseCategoryBadge({
  category,
}: ReportExpenseCategoryBadgeProps) {
  const config = categoryConfig[category];

  return (
    <Badge tone={config?.tone ?? "brand"}>{config?.label ?? category}</Badge>
  );
}
