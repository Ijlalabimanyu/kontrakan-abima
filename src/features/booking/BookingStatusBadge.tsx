"use client";

import { Badge } from "@/components/ui";
import type { BookingStatus } from "@/services/booking/interface";

interface BookingStatusBadgeProps {
  status: BookingStatus;
}

const statusConfig: Record<
  BookingStatus,
  {
    label: string;
    tone: "warning" | "success" | "brand" | "neutral";
  }
> = {
  PENDING_PAYMENT: {
    label: "Menunggu Pembayaran",
    tone: "warning",
  },
  CONFIRMED: {
    label: "Terkonfirmasi",
    tone: "success",
  },
  CONVERTED: {
    label: "Menjadi Kontrak",
    tone: "brand",
  },
  CANCELLED: {
    label: "Dibatalkan",
    tone: "neutral",
  },
  EXPIRED: {
    label: "Kedaluwarsa",
    tone: "neutral",
  },
};

export default function BookingStatusBadge({
  status,
}: BookingStatusBadgeProps) {
  const config = statusConfig[status];

  return (
    <Badge tone={config.tone} dot>
      {config.label}
    </Badge>
  );
}
