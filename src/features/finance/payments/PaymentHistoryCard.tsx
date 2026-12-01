"use client";

import dayjs from "dayjs";

import { Card } from "@/components/ui";
import { CurrencyFormatter } from "@/lib/utils";
import type { FinanceIncomeModel } from "@/services/finance/interface";
import PaymentMethodBadge from "./PaymentMethodBadge";
import IncomeSourceBadge from "./IncomeSourceBadge";

interface PaymentHistoryCardProps {
  payment: FinanceIncomeModel;
}

export default function PaymentHistoryCard({
  payment,
}: PaymentHistoryCardProps) {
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

          <IncomeSourceBadge source={payment.source} />
        </div>

        <div>
          <h4 className="font-semibold text-[#202C26]">
            {payment.tenant_name}
          </h4>

          <p className="mt-1 text-sm text-[#68756D]">
            {payment.property_name ?? "-"} · Kamar {payment.room_number}
          </p>

          <p className="mt-1 text-xs text-[#68756D]">
            {payment.invoice_number
              ? `Invoice ${payment.invoice_number}`
              : `Booking ${payment.booking_number ?? "-"}`}
          </p>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-[#E6E3D9] pt-3">
          <div className="min-w-0">
            <p className="text-xs text-[#68756D]">Nominal pembayaran</p>

            <p className="mt-1 font-semibold text-[#173F35]">
              {CurrencyFormatter.format(payment.amount)}
            </p>
          </div>

          <PaymentMethodBadge method={payment.payment_method} />
        </div>
      </div>
    </Card>
  );
}
