"use client";

import { Descriptions } from "antd";
import dayjs from "dayjs";
import { Button, Modal } from "@/components/ui";
import { CurrencyFormatter } from "@/lib/utils";
import type { BookingListModel } from "@/services/booking/interface";
import BookingStatusBadge from "./BookingStatusBadge";

interface BookingDetailModalProps {
  open: boolean;
  booking: BookingListModel | null;
  onClose: () => void;
}

function formatDate(value: string | null | undefined) {
  if (!value) return "-";

  return dayjs(value).format("DD MMMM YYYY");
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "-";

  return dayjs(value).format("DD MMMM YYYY, HH:mm");
}

export default function BookingDetailModal({
  open,
  booking,
  onClose,
}: BookingDetailModalProps) {
  if (!booking) {
    return (
      <Modal
        title="Detail Booking"
        open={open}
        onCancel={onClose}
        footer={null}
      />
    );
  }

  return (
    <Modal
      title={
        <div className="space-y-1">
          <h2 className="text-base font-bold text-foreground">
            Detail Booking
          </h2>
          <p className="text-xs font-normal text-muted">
            Informasi lengkap pemesanan kamar.
          </p>
        </div>
      }
      open={open}
      onCancel={onClose}
      width="min(650px, calc(100vw - 32px))"
      centered
      footer={null}
      destroyOnHidden
      styles={{
        body: {
          maxHeight: "calc(100dvh - 180px)",
          overflowY: "auto",
          paddingTop: 20,
        },
      }}
    >
      <div className="space-y-5">
        <div>
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-muted">Nomor Booking</p>
              <p className="mt-1 text-base font-bold text-foreground">
                {booking.booking_number}
              </p>
            </div>

            <BookingStatusBadge status={booking.status} />
          </div>

          <Descriptions bordered column={1} size="small">
            <Descriptions.Item label="Nama Calon Penyewa">
              {booking.prospective_tenant_name}
            </Descriptions.Item>
            <Descriptions.Item label="Nomor Telepon">
              {booking.prospective_tenant_phone || "-"}
            </Descriptions.Item>
            <Descriptions.Item label="Email">
              {booking.prospective_tenant_email || "-"}
            </Descriptions.Item>
            <Descriptions.Item label="Properti">
              {booking.property_name}
            </Descriptions.Item>
            <Descriptions.Item label="Nomor Kamar">
              {booking.room_number}
            </Descriptions.Item>
            <Descriptions.Item label="Rencana Tanggal Masuk">
              {formatDate(booking.planned_move_in_date)}
            </Descriptions.Item>
            <Descriptions.Item label="Batas Pembayaran">
              {formatDateTime(booking.expires_at)}
            </Descriptions.Item>
            <Descriptions.Item label="Tanggal Booking">
              {formatDateTime(booking.created_at)}
            </Descriptions.Item>
            <Descriptions.Item label="Catatan">
              {booking.notes || "-"}
            </Descriptions.Item>
          </Descriptions>
        </div>

        <div>
          <h3 className="mb-3 text-sm font-semibold text-foreground">
            Ringkasan Pembayaran
          </h3>

          <Descriptions bordered column={1} size="small">
            <Descriptions.Item label="Nominal Booking">
              <span className="font-semibold text-foreground">
                {CurrencyFormatter.format(booking.booking_amount)}
              </span>
            </Descriptions.Item>
            <Descriptions.Item label="Sudah Dibayar">
              <span className="font-semibold text-success">
                {CurrencyFormatter.format(booking.paid_amount)}
              </span>
            </Descriptions.Item>
            <Descriptions.Item label="Sisa Pembayaran">
              <span className="font-semibold text-foreground">
                {CurrencyFormatter.format(booking.remaining_booking_amount)}
              </span>
            </Descriptions.Item>
          </Descriptions>
        </div>

        <div className="flex justify-end border-t border-border pt-4">
          <Button variant="outline" onClick={onClose}>
            Tutup
          </Button>
        </div>
      </div>
    </Modal>
  );
}
