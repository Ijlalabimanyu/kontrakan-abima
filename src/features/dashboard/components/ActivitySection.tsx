"use client";

import type { ReactNode } from "react";
import {
  WalletOutlined,
  DollarOutlined,
  ToolOutlined,
  CalendarOutlined,
  UndoOutlined,
} from "@ant-design/icons";
import { Badge, Card, EmptyState } from "@/components/ui";
import type {
  DashboardActivity,
  DashboardActivityType,
} from "@/services/dashboard/interface";
import {
  formatDashboardDateTime,
  formatDashboardCompactCurrency,
} from "../dashboard.utils";

interface ActivitySectionProps {
  activities: DashboardActivity[];
  timezone: string;
}

interface ActivityConfig {
  label: string;
  tone: "success" | "warning" | "info" | "danger";
  icon: ReactNode;
  iconClassName: string;
  amountClassName: string;
}

const activityConfig: Record<DashboardActivityType, ActivityConfig> = {
  PAYMENT: {
    label: "Pembayaran",
    tone: "success",
    icon: <WalletOutlined />,
    iconClassName: "bg-success-soft text-success",
    amountClassName: "text-success",
  },
  BOOKING: {
    label: "Booking",
    tone: "info",
    icon: <CalendarOutlined />,
    iconClassName: "bg-brand-soft text-brand-primary",
    amountClassName: "text-success",
  },
  EXPENSE: {
    label: "Pengeluaran",
    tone: "warning",
    icon: <DollarOutlined />,
    iconClassName: "bg-warning-soft text-warning",
    amountClassName: "text-foreground",
  },
  REFUND: {
    label: "Refund",
    tone: "danger",
    icon: <UndoOutlined />,
    iconClassName: "bg-danger-soft text-danger",
    amountClassName: "text-danger",
  },
  MAINTENANCE: {
    label: "Maintenance",
    tone: "info",
    icon: <ToolOutlined />,
    iconClassName: "bg-brand-soft text-brand-primary",
    amountClassName: "text-foreground",
  },
};

export default function ActivitySection({
  activities,
  timezone,
}: ActivitySectionProps) {
  const visibleActivities = activities.slice(0, 6);

  return (
    <Card
      className="h-full"
      title={
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Aktivitas Terbaru
          </h2>

          <p className="mt-1 text-xs font-normal text-muted">
            Riwayat transaksi dan aktivitas operasional.
          </p>
        </div>
      }
    >
      {visibleActivities.length === 0 ? (
        <EmptyState
          size="small"
          title="Belum ada aktivitas"
          description="Aktivitas terbaru akan ditampilkan di sini."
        />
      ) : (
        <div className="space-y-5">
          {visibleActivities.map((activity, index) => {
            const config = activityConfig[activity.type];

            return (
              <div key={activity.id} className="flex gap-3">
                {/* Activity Icon */}
                <div className="relative flex shrink-0 flex-col items-center">
                  <div
                    className={[
                      "flex h-10 w-10 items-center justify-center",
                      "rounded-full",
                      config.iconClassName,
                    ].join(" ")}
                  >
                    {config.icon}
                  </div>

                  {index < visibleActivities.length - 1 && (
                    <div className="mt-2 min-h-5 w-px flex-1 bg-border" />
                  )}
                </div>

                {/* Activity Information */}
                <div className="min-w-0 flex-1 space-y-2 pb-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-foreground">
                      {activity.title}
                    </p>

                    <Badge tone={config.tone}>{config.label}</Badge>
                  </div>

                  {activity.description && (
                    <p className="wrap-break-word text-xs leading-5 text-muted">
                      {activity.description}
                    </p>
                  )}

                  <p className="text-xs text-muted">
                    {formatDashboardDateTime(activity.date, timezone)}
                  </p>
                </div>

                {/* Transaction Amount */}
                {activity.amount !== null && (
                  <div className="shrink-0 text-right">
                    <p
                      className={[
                        "text-sm font-semibold",
                        config.amountClassName,
                      ].join(" ")}
                    >
                      {formatDashboardCompactCurrency(activity.amount)}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
