"use client";

import { useEffect, useState, useTransition } from "react";
import { DatePicker, Form, message } from "antd";
import dayjs from "dayjs";
import {
  Button,
  Input,
  Modal,
  NumberInput,
  Select,
  TextArea,
} from "@/components/ui";
import { CurrencyFormatter } from "@/lib/utils";
import type { BookingListModel } from "@/services/booking/interface";

type CancellationOutcome =
  "NOT_APPLICABLE" | "FORFEITED" | "REFUNDED" | "PARTIALLY_REFUNDED";

interface CancelFormValues {
  outcome: CancellationOutcome;
  reason?: string;
  refund_amount: number;
  refund_date?: dayjs.Dayjs;
  payment_method: "CASH" | "TRANSFER" | "QRIS";
  reference_number?: string;
  notes?: string;
}

interface BookingCancelModalProps {
  open: boolean;
  booking: BookingListModel | null;
  ownerToday: string;
  onClose: () => void;
  onSuccess: () => void;
  onSubmit: (
    formData: FormData,
  ) => Promise<{ success: boolean; message: string }>;
}

export default function BookingCancelModal({
  open,
  booking,
  ownerToday,
  onClose,
  onSuccess,
  onSubmit,
}: BookingCancelModalProps) {
  const [form] = Form.useForm<CancelFormValues>();
  const [isPending, startTransition] = useTransition();
  const [messageApi, contextHolder] = message.useMessage();
  const [proof, setProof] = useState<File | null>(null);

  const paidAmount = Number(booking?.paid_amount ?? 0);
  const hasPayment = paidAmount > 0;

  const outcome = Form.useWatch("outcome", form);

  useEffect(() => {
    if (!open || !booking) return;

    form.setFieldsValue({
      outcome: hasPayment ? "FORFEITED" : "NOT_APPLICABLE",
      refund_amount: 0,
      refund_date: dayjs(ownerToday),
      payment_method: "TRANSFER",
    });
  }, [open, booking, hasPayment, ownerToday, form]);

  if (!booking) return null;

  const isRefund = outcome === "REFUNDED" || outcome === "PARTIALLY_REFUNDED";

  const handleOutcomeChange = (value: CancellationOutcome) => {
    if (value === "REFUNDED") {
      form.setFieldValue("refund_amount", paidAmount);
    } else {
      form.setFieldValue("refund_amount", 0);
    }
  };

  const handleClose = () => {
    form.resetFields();
    setProof(null);
    onClose();
  };

  const handleSubmit = (values: CancelFormValues) => {
    const refundAmount = Number(values.refund_amount ?? 0);

    if (values.outcome === "REFUNDED" && refundAmount !== paidAmount) {
      messageApi.error("Nominal refund harus sama dengan total pembayaran.");
      return;
    }

    if (
      values.outcome === "PARTIALLY_REFUNDED" &&
      (refundAmount <= 0 || refundAmount >= paidAmount)
    ) {
      messageApi.error(
        "Refund sebagian harus lebih dari nol dan kurang dari total pembayaran.",
      );
      return;
    }

    if (
      (values.outcome === "NOT_APPLICABLE" || values.outcome === "FORFEITED") &&
      refundAmount !== 0
    ) {
      messageApi.error("Nominal refund harus nol untuk pilihan ini.");
      return;
    }

    const formData = new FormData();

    formData.append("booking_id", booking.id);
    formData.append("outcome", values.outcome);
    formData.append("reason", values.reason?.trim() ?? "");
    formData.append("refund_amount", String(refundAmount));
    formData.append(
      "refund_date",
      isRefund && values.refund_date
        ? values.refund_date.format("YYYY-MM-DD")
        : "",
    );
    if (isRefund) {
      formData.append("payment_method", values.payment_method);
    }
    formData.append("reference_number", values.reference_number?.trim() ?? "");
    formData.append("notes", values.notes?.trim() ?? "");

    if (isRefund && proof) {
      formData.append("proof", proof);
    }

    startTransition(async () => {
      try {
        const result = await onSubmit(formData);

        if (!result.success) {
          messageApi.error(result.message || "Gagal membatalkan booking.");
          return;
        }

        messageApi.success(result.message || "Booking berhasil dibatalkan.");
        handleClose();
        onSuccess();
      } catch (error) {
        messageApi.error(
          error instanceof Error
            ? error.message
            : "Terjadi kesalahan saat membatalkan booking.",
        );
      }
    });
  };

  return (
    <>
      {contextHolder}

      <Modal
        open={open}
        title={
          <div className="space-y-1">
            <h2 className="text-base font-bold text-foreground">
              Batalkan Booking
            </h2>
            <p className="text-xs font-normal text-muted">
              Periksa pembayaran sebelum membatalkan booking.
            </p>
          </div>
        }
        width="min(560px, calc(100vw - 32px))"
        centered
        footer={null}
        destroyOnHidden
        onCancel={handleClose}
        styles={{
          body: {
            maxHeight: "calc(100dvh - 180px)",
            overflowY: "auto",
            paddingTop: 20,
          },
        }}
      >
        <div className="space-y-5">
          <div className="rounded-xl border border-border bg-surface-secondary p-4">
            <p className="text-xs text-muted">Nomor Booking</p>
            <p className="mt-1 font-semibold text-foreground">
              {booking.booking_number}
            </p>
            <p className="mt-1 text-sm text-muted">
              {booking.prospective_tenant_name}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-3">
              <div>
                <p className="text-xs text-muted">Nominal Booking</p>
                <p className="mt-1 text-sm font-semibold text-foreground">
                  {CurrencyFormatter.format(booking.booking_amount)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted">Sudah Dibayar</p>
                <p className="mt-1 text-sm font-semibold text-success">
                  {CurrencyFormatter.format(paidAmount)}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-danger/20 bg-danger/5 p-3">
            <p className="text-sm font-semibold text-danger">Perhatian</p>
            <p className="mt-1 text-xs leading-5 text-muted">
              Pembatalan booking tidak dapat dibatalkan kembali. Pastikan hasil
              pembayaran dan refund sudah benar sebelum melanjutkan.
            </p>
          </div>

          <Form<CancelFormValues>
            form={form}
            layout="vertical"
            onFinish={handleSubmit}
            disabled={isPending}
            requiredMark="optional"
          >
            <Form.Item
              name="outcome"
              label="Hasil Pembatalan"
              rules={[
                {
                  required: true,
                  message: "Hasil pembatalan wajib dipilih.",
                },
              ]}
            >
              <Select
                placeholder="Pilih hasil pembatalan"
                onChange={handleOutcomeChange}
                options={
                  hasPayment
                    ? [
                        {
                          value: "FORFEITED",
                          label: "Dana Booking Hangus",
                        },
                        {
                          value: "REFUNDED",
                          label: "Refund Penuh",
                        },
                        {
                          value: "PARTIALLY_REFUNDED",
                          label: "Refund Sebagian",
                        },
                      ]
                    : [
                        {
                          value: "NOT_APPLICABLE",
                          label: "Tidak Ada Pembayaran",
                        },
                      ]
                }
              />
            </Form.Item>

            {isRefund && (
              <>
                <Form.Item
                  name="refund_amount"
                  label="Nominal Refund"
                  rules={[
                    {
                      required: true,
                      message: "Nominal refund wajib diisi.",
                    },
                    {
                      type: "number",
                      min: 0,
                    },
                    {
                      validator(_, value) {
                        const amount = Number(value ?? 0);

                        if (outcome === "REFUNDED" && amount !== paidAmount) {
                          return Promise.reject(
                            new Error(
                              "Refund penuh harus sama dengan total pembayaran.",
                            ),
                          );
                        }

                        if (
                          outcome === "PARTIALLY_REFUNDED" &&
                          (amount <= 0 || amount >= paidAmount)
                        ) {
                          return Promise.reject(
                            new Error(
                              "Refund sebagian harus lebih kecil dari total pembayaran.",
                            ),
                          );
                        }

                        return Promise.resolve();
                      },
                    },
                  ]}
                >
                  <NumberInput
                    min={0}
                    max={paidAmount}
                    precision={2}
                    disabled={outcome === "REFUNDED"}
                    placeholder="Masukkan nominal refund"
                    formatter={(value) => {
                      if (value == null) return "";

                      const [integer, decimal] = String(value).split(".");
                      const formattedInteger = integer.replace(
                        /\B(?=(\d{3})+(?!\d))/g,
                        ".",
                      );

                      return `Rp ${formattedInteger}${decimal ? `,${decimal}` : ""}`;
                    }}
                    parser={(value) => {
                      const normalized = (value ?? "")
                        .replace(/[^\d,.]/g, "")
                        .replace(/\./g, "")
                        .replace(",", ".");

                      if (!normalized) return 0;

                      const parsed = Number(normalized);
                      return Number.isFinite(parsed) ? parsed : 0;
                    }}
                  />
                </Form.Item>

                <Form.Item
                  name="refund_date"
                  label="Tanggal Refund"
                  rules={[
                    {
                      required: true,
                      message: "Tanggal refund wajib diisi.",
                    },
                  ]}
                >
                  <DatePicker
                    className="w-full!"
                    format="DD/MM/YYYY"
                    placeholder="Pilih tanggal refund"
                  />
                </Form.Item>

                <Form.Item
                  name="payment_method"
                  label="Metode Refund"
                  rules={[
                    {
                      required: true,
                      message: "Metode refund wajib dipilih.",
                    },
                  ]}
                >
                  <Select
                    options={[
                      { value: "CASH", label: "Tunai" },
                      { value: "TRANSFER", label: "Transfer Bank" },
                      { value: "QRIS", label: "QRIS" },
                    ]}
                  />
                </Form.Item>

                <Form.Item
                  name="reference_number"
                  label="Nomor Referensi Refund"
                >
                  <Input
                    placeholder="Nomor referensi transaksi (opsional)"
                    maxLength={150}
                  />
                </Form.Item>

                <Form.Item label="Bukti Refund">
                  <div className="rounded-lg border border-dashed border-border p-3">
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,.pdf"
                      disabled={isPending}
                      onChange={(event) => {
                        setProof(event.target.files?.[0] ?? null);
                      }}
                      className="block w-full text-sm text-muted file:mr-3 file:rounded-md file:border-0 file:bg-brand-soft file:px-3 file:py-2 file:text-xs file:font-semibold file:text-brand-primary"
                    />

                    <p className="mt-2 text-xs text-muted">
                      JPG, PNG, WEBP, atau PDF. Maksimal 5 MB.
                    </p>

                    {proof && (
                      <p className="mt-2 truncate text-xs font-medium text-foreground">
                        {proof.name}
                      </p>
                    )}
                  </div>
                </Form.Item>
              </>
            )}

            <Form.Item name="reason" label="Alasan Pembatalan">
              <TextArea
                rows={3}
                maxLength={500}
                showCount
                placeholder="Tuliskan alasan pembatalan booking"
              />
            </Form.Item>

            <Form.Item name="notes" label="Catatan Tambahan">
              <TextArea
                rows={2}
                maxLength={500}
                showCount
                placeholder="Catatan tambahan (opsional)"
              />
            </Form.Item>

            <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
              <Button
                variant="outline"
                onClick={handleClose}
                disabled={isPending}
                block
                className="sm:w-auto!"
              >
                Kembali
              </Button>

              <Button
                variant="danger"
                htmlType="submit"
                loading={isPending}
                block
                className="sm:w-auto!"
              >
                Konfirmasi Pembatalan
              </Button>
            </div>
          </Form>
        </div>
      </Modal>
    </>
  );
}
