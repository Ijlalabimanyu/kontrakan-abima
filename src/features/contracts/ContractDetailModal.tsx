"use client";

import { useEffect, useState } from "react";
import { Alert, Descriptions, Spin } from "antd";
import dayjs from "dayjs";
import { Button, Modal } from "@/components/ui";
import { CurrencyFormatter } from "@/lib/utils";
import { getContractDetailAction } from "@/services/contract/actions";
import type { ContractModel } from "@/services/contract/interface";
import ContractStatusBadge from "./ContractStatusBadge";

interface ContractDetailModalProps {
  open: boolean;
  contract: ContractModel | null;
  onClose: () => void;
}

export default function ContractDetailModal({
  open,
  contract,
  onClose,
}: ContractDetailModalProps) {
  const [detail, setDetail] = useState<ContractModel | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const contractId = contract?.id;

  useEffect(() => {
    if (!open || !contractId) return;

    let cancelled = false;
    let loadingTimeout: ReturnType<typeof setTimeout> | undefined;
    const loadingStartedAt = Date.now();
    setLoading(true);
    setDetail(null);
    setError(null);

    void getContractDetailAction(contractId)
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
            : "Gagal memuat detail kontrak.",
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
  }, [open, contractId, retry]);

  return (
    <Modal
      title="Detail Kontrak"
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
          <span>Memuat detail kontrak...</span>
        </div>
      ) : error ? (
        <div className="space-y-4">
          <Alert
            type="error"
            showIcon
            message="Gagal memuat detail kontrak"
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
        <>
          <Descriptions bordered column={1} size="small">
            <Descriptions.Item label="Nama Penyewa">
              {detail.tenant_name}
            </Descriptions.Item>
            <Descriptions.Item label="Nomor Telepon">
              {detail.tenant_phone || "-"}
            </Descriptions.Item>
            <Descriptions.Item label="Properti">
              {detail.property_name}
            </Descriptions.Item>
            <Descriptions.Item label="Nomor Kamar">
              {detail.room_number}
            </Descriptions.Item>
            <Descriptions.Item label="Tanggal Mulai">
              {dayjs(detail.start_date).format("DD MMMM YYYY")}
            </Descriptions.Item>
            <Descriptions.Item label="Tanggal Akhir">
              {detail.end_date
                ? dayjs(detail.end_date).format("DD MMMM YYYY")
                : "Tidak ditentukan"}
            </Descriptions.Item>
            <Descriptions.Item label="Harga Sewa / Bulan">
              {CurrencyFormatter.format(detail.monthly_price)}
            </Descriptions.Item>
            <Descriptions.Item label="Tanggal Jatuh Tempo">
              Setiap tanggal {detail.payment_due_day}
            </Descriptions.Item>
            <Descriptions.Item label="Status">
              <ContractStatusBadge status={detail.status} />
            </Descriptions.Item>
          </Descriptions>

          <div className="mt-5 flex justify-end">
            <Button variant="outline" onClick={onClose}>
              Tutup
            </Button>
          </div>
        </>
      ) : null}
    </Modal>
  );
}
