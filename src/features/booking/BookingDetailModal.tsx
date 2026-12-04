"use client";

import { useEffect, useState } from "react";
import { Alert, Descriptions, Spin } from "antd";
import dayjs from "dayjs";
import { Button, Modal } from "@/components/ui";
import { CurrencyFormatter } from "@/lib/utils";
import { getBookingDetailAction } from "@/services/booking/actions";
import type {
  BookingListModel,
  BookingModel,
} from "@/services/booking/interface";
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
  const [detail, setDetail] = useState<BookingModel | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const bookingId = booking?.id;

  useEffect(() => {
    if (!open || !bookingId) return;

    let cancelled = false;
    setLoading(true);
    setDetail(null);
    setError(null);

    void getBookingDetailAction(bookingId)
      .then((result) => {
        if (cancelled) return;
        if (!result.success) {
          setError(result.message);
          return;
        }

        setDetail(result.data);
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Gagal memuat detail booking.",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, bookingId, retry]);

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
      {loading ? (
        <div
          className="flex min-h-56 items-center justify-center gap-3"
          role="status"
          aria-live="polite"
        >
          <Spin size="large" />
          <span>Memuat detail booking...</span>
        </div>
      ) : error ? (
        <div className="space-y-4">
          <Alert
            type="error"
            showIcon
            message="Gagal memuat detail booking"
            description={error}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Tutup
            </Button>
            <Button
              variant="primary"
              onClick={() => setRetry((value) => value + 1)}
            >
              Coba lagi
            </Button>
          </div>
        </div>
      ) : detail ? (
        <div className="space-y-5">
          <div>
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs text-muted">Nomor Booking</p>
                <p className="mt-1 text-base font-bold text-foreground">
                  {detail.booking_number}
                </p>
              </div>

              <BookingStatusBadge status={detail.status} />
            </div>

            <Descriptions bordered column={1} size="small">
              <Descriptions.Item label="Nama Calon Penyewa">
                {detail.prospective_tenant_name}
              </Descriptions.Item>
              <Descriptions.Item label="Nomor Telepon">
                {detail.prospective_tenant_phone || "-"}
              </Descriptions.Item>
              <Descriptions.Item label="Email">
                {detail.prospective_tenant_email || "-"}
              </Descriptions.Item>
              <Descriptions.Item label="Properti">
                {detail.property_name}
              </Descriptions.Item>
              <Descriptions.Item label="Nomor Kamar">
                {detail.room_number}
              </Descriptions.Item>
              <Descriptions.Item label="Rencana Tanggal Masuk">
                {formatDate(detail.planned_move_in_date)}
              </Descriptions.Item>
              <Descriptions.Item label="Batas Pembayaran">
                {formatDateTime(detail.expires_at)}
              </Descriptions.Item>
              <Descriptions.Item label="Tanggal Booking">
                {formatDateTime(detail.created_at)}
              </Descriptions.Item>
              <Descriptions.Item label="Catatan">
                {detail.notes || "-"}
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
                  {CurrencyFormatter.format(detail.booking_amount)}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="Sudah Dibayar">
                <span className="font-semibold text-success">
                  {CurrencyFormatter.format(detail.paid_amount)}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="Sisa Pembayaran">
                <span className="font-semibold text-foreground">
                  {CurrencyFormatter.format(detail.remaining_booking_amount)}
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
      ) : null}
    </Modal>
  );
}
