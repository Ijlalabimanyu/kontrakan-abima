"use client";

import dayjs from "dayjs";
import {
  CalendarDays,
  CheckCircle2,
  Pencil,
  Play,
  XCircle,
} from "lucide-react";
import { Popconfirm } from "antd";

import { Button, Card } from "@/components/ui";
import { FormatDate } from "@/lib/utils";

import type { MaintenanceModel } from "@/services/maintenance/interface";

import MaintenanceStatusBadge from "./MaintenanceStatusBadge";
import MaintenancePriorityBadge from "./MaintenancePriorityBadge";

interface MaintenanceCardProps {
  maintenance: MaintenanceModel;
  onEdit: (maintenance: MaintenanceModel) => void;
  onStart: (maintenance: MaintenanceModel) => void;
  onCancel: (maintenance: MaintenanceModel) => void;
  onComplete: (maintenance: MaintenanceModel) => void;
  isPending: boolean;
}

const categoryLabels: Record<MaintenanceModel["category"], string> = {
  ELECTRICAL: "Elektrikal",
  PLUMBING: "Plumbing",
  AC: "AC",
  FURNITURE: "Furniture",
  BUILDING: "Bangunan",
  INTERNET: "Internet",
  OTHER: "Lainnya",
};

export default function MaintenanceCard({
  maintenance,
  onEdit,
  onStart,
  onCancel,
  onComplete,
  isPending,
}: MaintenanceCardProps) {
  const canEdit =
    maintenance.status === "OPEN" || maintenance.status === "IN_PROGRESS";

  return (
    <Card className="h-full">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-semibold text-[#202C26]">
              {maintenance.title}
            </h3>

            <p className="mt-1 text-sm text-[#68756D]">
              {maintenance.property_name}
              {maintenance.room_number
                ? ` · Kamar ${maintenance.room_number}`
                : ""}
            </p>
          </div>

          <MaintenanceStatusBadge status={maintenance.status} />
        </div>

        <p className="line-clamp-2 text-sm leading-6 text-[#68756D]">
          {maintenance.description}
        </p>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-xs text-[#68756D]">Kategori</p>
            <p className="mt-1 text-sm font-medium text-[#202C26]">
              {categoryLabels[maintenance.category]}
            </p>
          </div>

          <div>
            <p className="text-xs text-[#68756D]">Prioritas</p>
            <div className="mt-1">
              <MaintenancePriorityBadge priority={maintenance.priority} />
            </div>
          </div>

          <div>
            <p className="text-xs text-[#68756D]">Tanggal laporan</p>
            <p className="mt-1 text-sm font-medium text-[#202C26]">
              {FormatDate(maintenance.reported_at)}
            </p>
          </div>

          <div>
            <p className="text-xs text-[#68756D]">Jadwal pengerjaan</p>
            <p className="mt-1 flex items-center gap-1 text-sm font-medium text-[#202C26]">
              <CalendarDays size={14} className="text-[#68756D]" />
              {maintenance.scheduled_date
                ? dayjs(maintenance.scheduled_date).format("DD MMM YYYY")
                : "Belum dijadwalkan"}
            </p>
          </div>
        </div>

        {maintenance.cost_amount > 0 && (
          <div className="rounded-xl bg-[#F6F4EE] p-3">
            <p className="text-xs text-[#68756D]">Biaya maintenance</p>
            <p className="mt-1 font-semibold text-[#173F35]">
              {new Intl.NumberFormat("id-ID", {
                style: "currency",
                currency: "IDR",
                maximumFractionDigits: 0,
              }).format(maintenance.cost_amount)}
            </p>
          </div>
        )}

        {canEdit && (
          <div className="flex flex-wrap gap-2 border-t border-[#E6E3D9] pt-3">
            <Button
              variant="outline"
              onClick={() => onEdit(maintenance)}
              disabled={isPending}
            >
              <Pencil size={15} />
              Edit
            </Button>

            {maintenance.status === "OPEN" && (
              <>
                <Button
                  variant="primary"
                  onClick={() => onStart(maintenance)}
                  disabled={isPending}
                >
                  <Play size={15} />
                  Mulai
                </Button>

                <Popconfirm
                  title="Batalkan maintenance"
                  description="Apakah kamu yakin ingin membatalkan laporan ini?"
                  okText="Ya, batalkan"
                  cancelText="Batal"
                  okButtonProps={{ danger: true }}
                  onConfirm={() => onCancel(maintenance)}
                >
                  <Button variant="danger" disabled={isPending}>
                    <XCircle size={15} />
                    Batalkan
                  </Button>
                </Popconfirm>
              </>
            )}

            {maintenance.status === "IN_PROGRESS" && (
              <Button
                variant="primary"
                onClick={() => onComplete(maintenance)}
                disabled={isPending}
              >
                <CheckCircle2 size={15} />
                Selesaikan
              </Button>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
