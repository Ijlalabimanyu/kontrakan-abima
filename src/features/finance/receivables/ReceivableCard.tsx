"use client";

import dayjs from "dayjs";

import { Card } from "@/components/ui";
import { CurrencyFormatter } from "@/lib/utils";
import type { ReceivableModel } from "@/services/finance/interface";

import ReceivableStatusBadge from "./ReceivableStatusBadge";
import ReceivableAgingBadge from "./ReceivableAgingBadge";

interface ReceivableCardProps {
  receivable: ReceivableModel;
}

export default function ReceivableCard({ receivable }: ReceivableCardProps) {
  return (
    <Card className="h-full">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="break-all font-semibold text-[#173F35]">
              {receivable.invoice_number}
            </h3>

            <p className="mt-1 text-sm text-[#68756D]">
              {dayjs(`${receivable.billing_period.slice(0, 7)}-01`).format(
                "MMMM YYYY",
              )}
            </p>
          </div>

          <ReceivableAgingBadge aging={receivable.aging} />
        </div>

        <div>
          <h4 className="font-semibold text-[#202C26]">
            {receivable.tenant_name}
          </h4>

          <p className="mt-1 text-sm text-[#68756D]">
            {receivable.property_name ?? "-"} · Kamar {receivable.room_number}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-xs text-[#68756D]">Jatuh tempo</p>
            <p className="mt-1 text-sm font-medium text-[#202C26]">
              {dayjs(receivable.due_date).format("DD MMM YYYY")}
            </p>
          </div>

          <div>
            <p className="text-xs text-[#68756D]">Status</p>
            <div className="mt-1">
              <ReceivableStatusBadge
                status={receivable.receivable_status}
                daysOverdue={receivable.days_overdue}
              />
            </div>
          </div>
        </div>

        <div className="space-y-2 border-t border-[#E6E3D9] pt-3 text-sm">
          <div className="flex justify-between gap-3">
            <span className="text-[#68756D]">Total tagihan</span>
            <span className="font-medium text-[#202C26]">
              {CurrencyFormatter.format(receivable.amount)}
            </span>
          </div>

          <div className="flex justify-between gap-3">
            <span className="text-[#68756D]">Kas diterima</span>
            <span className="text-[#202C26]">
              {CurrencyFormatter.format(receivable.paid_amount)}
            </span>
          </div>

          <div className="flex justify-between gap-3">
            <span className="text-[#68756D]">Kredit diterapkan</span>
            <span className="text-[#202C26]">
              {CurrencyFormatter.format(receivable.credit_applied_amount)}
            </span>
          </div>

          <div className="flex justify-between gap-3 border-t border-dashed border-[#E6E3D9] pt-2">
            <span className="font-medium text-[#202C26]">Sisa piutang</span>
            <span className="font-semibold text-[#173F35]">
              {CurrencyFormatter.format(receivable.remaining_amount)}
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
}
