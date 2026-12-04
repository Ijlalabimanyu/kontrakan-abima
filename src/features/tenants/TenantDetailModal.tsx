"use client";

import { useEffect, useState } from "react";
import { Alert, Descriptions, Spin } from "antd";
import dayjs from "dayjs";
import "dayjs/locale/id";
import { Button, Modal } from "@/components/ui";
import { getTenantDetailAction } from "@/services/tenants/actions";
import type { TenantModel } from "@/services/tenants/interfaces";

interface TenantDetailModalProps {
  open: boolean;
  tenant: TenantModel | null;
  onClose: () => void;
}

export default function TenantDetailModal({
  open,
  tenant,
  onClose,
}: TenantDetailModalProps) {
  const [detail, setDetail] = useState<TenantModel | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const tenantId = tenant?.id;

  useEffect(() => {
    if (!open || !tenantId) return;

    let cancelled = false;
    let loadingTimeout: ReturnType<typeof setTimeout> | undefined;
    const loadingStartedAt = Date.now();
    setLoading(true);
    setDetail(null);
    setError(null);

    void getTenantDetailAction(tenantId)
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
            : "Gagal memuat detail penyewa.",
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
  }, [open, tenantId, retry]);

  if (!tenant) return null;

  return (
    <Modal
      open={open}
      title={
        <div className="space-y-1">
          <h2 className="text-base font-bold text-foreground">
            Detail Penyewa
          </h2>
          <p className="text-xs font-normal text-muted">
            Informasi lengkap data penyewa.
          </p>
        </div>
      }
      width="min(600px, calc(100vw - 32px))"
      centered
      footer={null}
      destroyOnHidden
      onCancel={onClose}
    >
      {loading ? (
        <div
          className="flex min-h-56 items-center justify-center gap-3"
          role="status"
          aria-live="polite"
        >
          <Spin size="large" />
          <span>Memuat detail penyewa...</span>
        </div>
      ) : error ? (
        <div className="space-y-4">
          <Alert
            type="error"
            showIcon
            message="Gagal memuat detail penyewa"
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
        <div className="space-y-5">
          <div className="flex items-center gap-3 rounded-lg bg-surface-secondary p-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-soft text-lg text-brand-primary">
              {detail.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="wrap-break-word text-base font-bold text-foreground">
                {detail.name}
              </h3>
              <p className="mt-1 text-xs text-muted">Data penyewa</p>
            </div>
          </div>

          <Descriptions
            bordered
            column={1}
            size="small"
            items={[
              { key: "name", label: "Nama Lengkap", children: detail.name },
              {
                key: "phone",
                label: "Nomor Telepon",
                children: detail.phone || "Belum diisi",
              },
              {
                key: "identity_type",
                label: "Jenis Identitas",
                children: detail.identity_type || "Belum dipilih",
              },
              {
                key: "identity_number",
                label: "Nomor Identitas",
                children: detail.identity_number || "Belum diisi",
              },
              {
                key: "occupant_type",
                label: "Tipe Penghuni",
                children:
                  detail.occupant_type === "COUPLE" ? "Pasutri" : "Single",
              },
              {
                key: "address",
                label: "Alamat",
                children: detail.address || "Belum diisi",
              },
              {
                key: "created",
                label: "Tanggal Terdaftar",
                children: dayjs(detail.created_at).isValid()
                  ? dayjs(detail.created_at)
                      .locale("id")
                      .format("DD MMMM YYYY")
                  : "Tanggal tidak tersedia",
              },
            ]}
          />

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
