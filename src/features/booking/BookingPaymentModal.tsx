"use client";

import { useState, useTransition } from "react";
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

interface PaymentFormValues {
  amount: number;
  payment_date: dayjs.Dayjs;
  payment_method: "CASH" | "TRANSFER" | "QRIS";
  reference_number?: string;
  notes?: string;
}

interface BookingPaymentModalProps {
  open: boolean;
  booking: BookingListModel | null;
  ownerToday: string;
  onClose: () => void;
  onSuccess: () => void;
  onSubmit: (
    formData: FormData,
  ) => Promise<{ success: boolean; message: string }>;
}

export default function BookingPaymentModal({
  open,
  booking,
  ownerToday,
  onClose,
  onSuccess,
  onSubmit,
}: BookingPaymentModalProps) {
  const [form] = Form.useForm<PaymentFormValues>();
  const [isPending, startTransition] = useTransition();
  const [messageApi, contextHolder] = message.useMessage();
  const [proof, setProof] = useState<File | null>(null);

  if (!booking) return null;

  const handleClose = () => {
    form.resetFields();
    setProof(null);
    onClose();
  };

  const handleSubmit = (values: PaymentFormValues) => {
    const formData = new FormData();

    formData.append("booking_id", booking.id);
    formData.append("amount", String(values.amount));
    formData.append("payment_date", values.payment_date.format("YYYY-MM-DD"));
    formData.append("payment_method", values.payment_method);
    formData.append("reference_number", values.reference_number?.trim() ?? "");
    formData.append("notes", values.notes?.trim() ?? "");

    if (proof) {
      formData.append("proof", proof);
    }

    startTransition(async () => {
      try {
        const result = await onSubmit(formData);

        if (!result.success) {
          messageApi.error(result.message || "Gagal mencatat pembayaran.");
          return;
        }

        messageApi.success(result.message || "Pembayaran berhasil dicatat.");
        handleClose();
        onSuccess();
      } catch (error) {
        messageApi.error(
          error instanceof Error
            ? error.message
            : "Terjadi kesalahan saat mencatat pembayaran.",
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
              Catat Pembayaran Booking
            </h2>
            <p className="text-xs font-normal text-muted">
              Catat pembayaran dari calon penyewa.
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
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-muted">Nomor Booking</p>
                <p className="mt-1 font-semibold text-foreground">
                  {booking.booking_number}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {booking.prospective_tenant_name}
                </p>
              </div>

              <div className="text-right">
                <p className="text-xs text-muted">Sisa Pembayaran</p>
                <p className="mt-1 text-base font-bold text-brand-primary">
                  {CurrencyFormatter.format(booking.remaining_booking_amount)}
                </p>
              </div>
            </div>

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
                  {CurrencyFormatter.format(booking.paid_amount)}
                </p>
              </div>
            </div>
          </div>

          <Form<PaymentFormValues>
            form={form}
            layout="vertical"
            initialValues={{
              payment_date: dayjs(ownerToday),
              payment_method: "TRANSFER",
            }}
            onFinish={handleSubmit}
            disabled={isPending}
            requiredMark="optional"
          >
            <Form.Item
              name="amount"
              label="Nominal Pembayaran"
              rules={[
                {
                  required: true,
                  message: "Nominal pembayaran wajib diisi.",
                },
                {
                  type: "number",
                  min: 1,
                  message: "Nominal harus lebih besar dari nol.",
                },
                {
                  validator(_, value) {
                    if (value == null) return Promise.resolve();

                    if (value > booking.remaining_booking_amount) {
                      return Promise.reject(
                        new Error("Nominal melebihi sisa pembayaran booking."),
                      );
                    }

                    return Promise.resolve();
                  },
                },
              ]}
            >
              <NumberInput
                min={1}
                max={booking.remaining_booking_amount}
                precision={2}
                placeholder="Masukkan nominal pembayaran"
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
              name="payment_date"
              label="Tanggal Pembayaran"
              rules={[
                {
                  required: true,
                  message: "Tanggal pembayaran wajib diisi.",
                },
              ]}
            >
              <DatePicker
                className="w-full!"
                format="DD/MM/YYYY"
                placeholder="Pilih tanggal pembayaran"
              />
            </Form.Item>

            <Form.Item
              name="payment_method"
              label="Metode Pembayaran"
              rules={[
                {
                  required: true,
                  message: "Metode pembayaran wajib dipilih.",
                },
              ]}
            >
              <Select
                placeholder="Pilih metode pembayaran"
                options={[
                  { value: "CASH", label: "Tunai" },
                  { value: "TRANSFER", label: "Transfer Bank" },
                  { value: "QRIS", label: "QRIS" },
                ]}
              />
            </Form.Item>

            <Form.Item name="reference_number" label="Nomor Referensi">
              <Input
                placeholder="Nomor referensi transaksi (opsional)"
                maxLength={150}
              />
            </Form.Item>

            <Form.Item label="Bukti Pembayaran">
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

            <Form.Item name="notes" label="Catatan">
              <TextArea
                rows={3}
                maxLength={500}
                showCount
                placeholder="Tambahkan catatan pembayaran (opsional)"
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
                Batal
              </Button>

              <Button
                variant="primary"
                htmlType="submit"
                loading={isPending}
                block
                className="sm:w-auto!"
              >
                Simpan Pembayaran
              </Button>
            </div>
          </Form>
        </div>
      </Modal>
    </>
  );
}
