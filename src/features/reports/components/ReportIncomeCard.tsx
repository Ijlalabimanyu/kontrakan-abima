"use client";

import dayjs from "dayjs";

import { Card } from "@/components/ui";
import { CurrencyFormatter } from "@/lib/utils";
import type { ReportPaymentModel } from "@/services/reports/interface";
import ReportPaymentMethodBadge from "./ReportPaymentMethodBadge";

interface ReportIncomeCardProps {
  payment: ReportPaymentModel;
}

export default function ReportIncomeCard({ payment }: ReportIncomeCardProps) {
  return (
    <Card className="h-full">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="break-all font-semibold text-[#173F35]">
              {payment.payment_number}
            </h3>
            <p className="mt-1 text-sm text-[#68756D]">
              {dayjs(payment.payment_date).format("DD MMMM YYYY")}
            </p>
          </div>

          <ReportPaymentMethodBadge method={payment.payment_method} />
        </div>

        <div>
          <h4 className="font-medium text-[#202C26]">{payment.tenant_name}</h4>
          <p className="mt-1 text-sm text-[#68756D]">
            {payment.source === "INVOICE" ? "Invoice" : "Booking"}{" "}
            {payment.invoice_number ?? payment.booking_number ?? "-"} · Kamar{" "}
            {payment.room_number}
          </p>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-[#E6E3D9] pt-3">
          <span className="text-xs text-[#68756D]">Nominal pemasukan</span>
          <span className="font-semibold text-[#173F35]">
            {CurrencyFormatter.format(payment.amount)}
          </span>
        </div>
      </div>
    </Card>
  );
}
