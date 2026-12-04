"use client";

import dayjs from "dayjs";

import { Card } from "@/components/ui";
import { CurrencyFormatter } from "@/lib/utils";
import type { ReportExpenseModel } from "@/services/reports/interface";
import ReportExpenseCategoryBadge from "./ReportExpenseCategoryBadge";
import ReportPaymentMethodBadge from "./ReportPaymentMethodBadge";

interface ReportExpenseCardProps {
  expense: ReportExpenseModel;
}

export default function ReportExpenseCard({ expense }: ReportExpenseCardProps) {
  return (
    <Card className="h-full">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="break-all font-semibold text-[#173F35]">
              {expense.expense_number}
            </h3>
            <p className="mt-1 text-sm text-[#68756D]">
              {dayjs(expense.expense_date).format("DD MMMM YYYY")}
            </p>
          </div>

          <ReportExpenseCategoryBadge category={expense.category} />
        </div>

        <div>
          <h4 className="font-medium text-[#202C26]">{expense.description}</h4>
          {expense.reference_number && (
            <p className="mt-1 text-sm text-[#68756D]">
              Referensi: {expense.reference_number}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-[#E6E3D9] pt-3">
          <div>
            <p className="text-xs text-[#68756D]">Nominal pengeluaran</p>
            <p className="mt-1 font-semibold text-red-700">
              {CurrencyFormatter.format(expense.amount)}
            </p>
          </div>

          <ReportPaymentMethodBadge method={expense.payment_method} />
        </div>
      </div>
    </Card>
  );
}
