"use client";

import {
  CalendarDays,
  DoorOpen,
  Eye,
  Hash,
  Wallet,
  XCircle,
} from "lucide-react";
import { Button, Card } from "@/components/ui";
import { CurrencyFormatter, FormatDate } from "@/lib/utils";
import type { BookingListModel } from "@/services/booking/interface";
import BookingStatusBadge from "./BookingStatusBadge";
import { EditOutlined, SwapOutlined, WalletOutlined } from "@ant-design/icons";

interface BookingCardProps {
  booking: BookingListModel;
  onView: (booking: BookingListModel) => void;
  onEdit: (booking: BookingListModel) => void;
  onRecordPayment: (booking: BookingListModel) => void;
  onCancelBooking: (booking: BookingListModel) => void;
  onConvertBooking: (booking: BookingListModel) => void;
}

export default function BookingCard({
  booking,
  onView,
  onEdit,
  onRecordPayment,
  onCancelBooking,
  onConvertBooking,
}: BookingCardProps) {
  const canEdit = booking.status === "PENDING_PAYMENT";

  const canRecordPayment =
    booking.status === "PENDING_PAYMENT" &&
    booking.remaining_booking_amount > 0;

  const canCancel =
    booking.status === "PENDING_PAYMENT" || booking.status === "CONFIRMED";

  const canConvert = booking.status === "CONFIRMED";
  return (
    <Card className="h-full">
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-primary">
              <DoorOpen size={20} />
            </div>

            <div className="min-w-0">
              <h3 className="truncate text-base font-bold text-foreground">
                {booking.prospective_tenant_name}
              </h3>

              <p className="mt-1 flex items-center gap-1 text-xs text-muted">
                <Hash size={13} />
                <span className="truncate">{booking.booking_number}</span>
              </p>
            </div>
          </div>

          <BookingStatusBadge status={booking.status} />
        </div>

        {/* Room Information */}
        <div className="space-y-2 rounded-lg bg-surface-secondary p-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-muted">Properti</span>
            <span className="truncate text-sm font-medium text-foreground">
              {booking.property_name}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-muted">Kamar</span>
            <span className="text-sm font-semibold text-foreground">
              {booking.room_number}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-1 text-xs text-muted">
              <CalendarDays size={13} />
              Tanggal masuk
            </span>
            <span className="text-sm font-medium text-foreground">
              {FormatDate(booking.planned_move_in_date)}
            </span>
          </div>
        </div>

        {/* Booking Amount */}
        <div>
          <div className="flex items-center gap-2 text-xs text-muted">
            <Wallet size={14} />
            Nominal Booking
          </div>

          <p className="mt-1 text-lg font-bold text-brand-primary">
            {CurrencyFormatter.format(booking.booking_amount)}
          </p>

          <div className="mt-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted">Sudah dibayar</span>
              <span className="font-semibold text-success">
                {CurrencyFormatter.format(booking.paid_amount)}
              </span>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-muted">Sisa pembayaran</span>
              <span className="font-semibold text-foreground">
                {CurrencyFormatter.format(booking.remaining_booking_amount)}
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
          <Button
            variant="outline"
            size="small"
            icon={<Eye size={14} />}
            onClick={() => onView(booking)}
          >
            Detail
          </Button>

          {canEdit && (
            <Button
              variant="outline"
              size="small"
              icon={<EditOutlined />}
              onClick={() => onEdit(booking)}
            >
              Edit
            </Button>
          )}

          {canRecordPayment && (
            <Button
              variant="outline"
              size="small"
              icon={<WalletOutlined />}
              onClick={() => onRecordPayment(booking)}
            >
              Pembayaran
            </Button>
          )}

          {canCancel && (
            <Button
              variant="danger"
              size="small"
              onClick={() => onCancelBooking(booking)}
            >
              <XCircle size={15} />
              Batalkan
            </Button>
          )}

          {canConvert && (
            <Button
              variant="primary"
              size="small"
              icon={<SwapOutlined size={15} />}
              onClick={() => onConvertBooking(booking)}
            >
              Konversi
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
