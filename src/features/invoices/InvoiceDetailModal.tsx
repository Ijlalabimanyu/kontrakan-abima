"use client";

import { useEffect, useState } from "react";
import { Alert, Descriptions, Spin } from "antd";
import dayjs from "dayjs";
import { Button, Modal } from "@/components/ui";
import { CurrencyFormatter } from "@/lib/utils";
import { getInvoiceDetailAction } from "@/services/invoices/actions";
import type { InvoiceModel } from "@/services/invoices/interface";
import InvoiceStatusBadge from "./InvoiceStatusBadge";

interface InvoiceDetailModalProps {
  open: boolean;
  invoice: InvoiceModel | null;
  onClose: () => void;
}

export default function InvoiceDetailModal({
  open,
  invoice,
  onClose,
}: InvoiceDetailModalProps) {
  const [detail, setDetail] = useState<InvoiceModel | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const invoiceId = invoice?.id;

  useEffect(() => {
    if (!open || !invoiceId) return;

    let cancelled = false;
    let loadingTimeout: ReturnType<typeof setTimeout> | undefined;
    const loadingStartedAt = Date.now();
    setLoading(true);
    setDetail(null);
    setError(null);

    void getInvoiceDetailAction(invoiceId)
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
            : "Gagal memuat detail invoice.",
        );
      })
      .finally(() => {
        if (cancelled) return;

        const remainingLoadingTime = Math.max(
          0,
          300 - (Date.now() - loadingStartedAt),
        );
        loadingTimeout = setTimeout(() => {
          if (!cancelled) setLoading(false);
        }, remainingLoadingTime);
      });

    return () => {
      cancelled = true;
      if (loadingTimeout) clearTimeout(loadingTimeout);
    };
  }, [open, invoiceId, retry]);

  if (!invoice) return null;

  return (
    <Modal
      title="Detail Invoice"
      open={open}
      onCancel={onClose}
      width={600}
      footer={null}
      destroyOnHidden
    >
      {loading ? (
        <div
          className="flex min-h-56 items-center justify-center gap-3"
          role="status"
          aria-live="polite"
        >
          <Spin size="large" />
          <span>Memuat detail invoice...</span>
        </div>
      ) : error ? (
        <div className="space-y-4">
          <Alert
            type="error"
            showIcon
            message="Gagal memuat detail invoice"
            description={error}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Tutup
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setLoading(true);
                setDetail(null);
                setError(null);
                setRetry((value) => value + 1);
              }}
            >
              Coba lagi
            </Button>
          </div>
        </div>
      ) : detail ? (
        <div className="space-y-4">
          <div>
            <p className="text-xs text-[#68756D]">Nomor Invoice</p>
            <p className="mt-1 break-all text-base font-semibold text-[#173F35]">
              {detail.invoice_number}
            </p>
          </div>

          <Descriptions bordered column={1} size="small">
            <Descriptions.Item label="Penyewa">
              {detail.tenant_name}
            </Descriptions.Item>
            <Descriptions.Item label="Nomor Telepon">
              {detail.tenant_phone || "-"}
            </Descriptions.Item>
            <Descriptions.Item label="Properti">
              {detail.property_name}
            </Descriptions.Item>
            <Descriptions.Item label="Kamar">
              {detail.room_number}
            </Descriptions.Item>
            <Descriptions.Item label="Periode Tagihan">
              {dayjs(detail.billing_period).format("MMMM YYYY")}
            </Descriptions.Item>
            <Descriptions.Item label="Jatuh Tempo">
              {dayjs(detail.due_date).format("DD MMMM YYYY")}
            </Descriptions.Item>
            <Descriptions.Item label="Nominal">
              <span className="font-semibold text-[#173F35]">
                {CurrencyFormatter.format(detail.amount)}
              </span>
            </Descriptions.Item>
            <Descriptions.Item label="Status">
              <InvoiceStatusBadge status={detail.display_status} />
            </Descriptions.Item>
            <Descriptions.Item label="Catatan">
              {detail.notes || "-"}
            </Descriptions.Item>
            <Descriptions.Item label="Dibuat">
              {dayjs(detail.created_at).format("DD MMMM YYYY HH:mm")}
            </Descriptions.Item>
          </Descriptions>

          <div className="mt-5 flex justify-end">
            <Button variant="outline" onClick={onClose}>
              Tutup
            </Button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
