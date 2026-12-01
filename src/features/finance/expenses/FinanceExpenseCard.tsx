"use client";

import dayjs from "dayjs";
import { Card } from "@/components/ui";
import { CurrencyFormatter } from "@/lib/utils";
import type { FinanceExpenseModel } from "@/services/finance/interface";
import ExpenseCategoryBadge from "./ExpenseCategoryBadge";
import ExpenseSourceBadge from "./ExpenseSourceBadge";
import ExpensePaymentMethodBadge from "./ExpensePaymentMethodBadge";

interface FinanceExpenseCardProps {
  expense: FinanceExpenseModel;
}

export default function FinanceExpenseCard({
  expense,
}: FinanceExpenseCardProps) {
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

          <ExpenseSourceBadge source={expense.source} />
        </div>

        <div>
          <h4 className="font-medium text-[#202C26]">{expense.description}</h4>

          <div className="mt-2">
            <ExpenseCategoryBadge category={expense.category} />
          </div>

          {expense.reference_number && (
            <p className="mt-2 text-xs text-[#68756D]">
              Referensi: {expense.reference_number}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-[#E6E3D9] pt-3">
          <div className="min-w-0">
            <p className="text-xs text-[#68756D]">Nominal pengeluaran</p>

            <p className="mt-1 font-semibold text-red-700">
              {CurrencyFormatter.format(expense.amount)}
            </p>
          </div>

          <ExpensePaymentMethodBadge method={expense.payment_method} />
        </div>
      </div>
    </Card>
  );
}
