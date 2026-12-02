"use client";

import { useTransition } from "react";
import { DatePicker, Form, message } from "antd";
import dayjs from "dayjs";
import { Button, Input, Modal, NumberInput, TextArea } from "@/components/ui";
import { CurrencyFormatter } from "@/lib/utils";
import type { BookingListModel } from "@/services/booking/interface";

interface ConvertFormValues {
  payment_due_day: number;
  end_date?: dayjs.Dayjs | null;
  tenant_identity_number?: string;
  tenant_address?: string;
}

interface BookingConvertModalProps {
  open: boolean;
  booking: BookingListModel | null;
  onClose: () => void;
  onSuccess: () => void;
  onSubmit: (
    formData: FormData,
  ) => Promise<{ success: boolean; message: string }>;
}

export default function BookingConvertModal({
  open,
  booking,
  onClose,
  onSuccess,
  onSubmit,
}: BookingConvertModalProps) {
  const [form] = Form.useForm<ConvertFormValues>();
  const [isPending, startTransition] = useTransition();
  const [messageApi, contextHolder] = message.useMessage();

  if (!booking) return null;

  const handleClose = () => {
    form.resetFields();
    onClose();
  };

  const handleSubmit = (values: ConvertFormValues) => {
    const formData = new FormData();

    formData.append("booking_id", booking.id);
    formData.append("payment_due_day", String(values.payment_due_day));
    formData.append(
      "end_date",
      values.end_date ? values.end_date.format("YYYY-MM-DD") : "",
    );
    formData.append(
      "tenant_identity_number",
      values.tenant_identity_number?.trim() ?? "",
    );
    formData.append("tenant_address", values.tenant_address?.trim() ?? "");

    startTransition(async () => {
      try {
        const result = await onSubmit(formData);

        if (!result.success) {
          messageApi.error(result.message || "Gagal mengonversi booking.");
          return;
        }

        messageApi.success(
          result.message || "Booking berhasil dikonversi menjadi kontrak.",
        );

        handleClose();
        onSuccess();
      } catch (error) {
        messageApi.error(
          error instanceof Error
            ? error.message
            : "Terjadi kesalahan saat mengonversi booking.",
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
              Konversi Booking ke Kontrak
            </h2>
            <p className="text-xs font-normal text-muted">
              Lengkapi informasi untuk membuat kontrak penyewaan.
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
          {/* Booking Information */}
          <div className="rounded-xl border border-border bg-surface-secondary p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-muted">Nomor Booking</p>
                <p className="mt-1 font-semibold text-foreground">
                  {booking.booking_number}
                </p>
                <p className="mt-1 text-sm text-muted">
                  {booking.prospective_tenant_name}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {booking.property_name} · {booking.room_number}
                </p>
              </div>

              <div className="text-right">
                <p className="text-xs text-muted">Sudah Dibayar</p>
                <p className="mt-1 text-base font-bold text-success">
                  {CurrencyFormatter.format(booking.paid_amount)}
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
                <p className="text-xs text-muted">Rencana Masuk</p>
                <p className="mt-1 text-sm font-semibold text-foreground">
                  {dayjs(booking.planned_move_in_date).format("DD MMM YYYY")}
                </p>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Informasi Kontrak
            </h3>
            <p className="mt-1 text-xs text-muted">
              Tentukan pengaturan pembayaran dan periode kontrak.
            </p>
          </div>

          <Form<ConvertFormValues>
            form={form}
            layout="vertical"
            initialValues={{
              payment_due_day: 5,
            }}
            onFinish={handleSubmit}
            disabled={isPending}
            requiredMark="optional"
          >
            <Form.Item
              name="payment_due_day"
              label="Tanggal Jatuh Tempo Bulanan"
              rules={[
                {
                  required: true,
                  message: "Tanggal jatuh tempo wajib diisi.",
                },
                {
                  type: "number",
                  min: 1,
                  max: 28,
                  message: "Tanggal jatuh tempo harus antara 1–28.",
                },
              ]}
            >
              <NumberInput
                min={1}
                max={28}
                precision={0}
                placeholder="Contoh: 5"
              />
            </Form.Item>

            <Form.Item
              name="end_date"
              label="Tanggal Akhir Kontrak"
              rules={[
                {
                  validator(_, value) {
                    if (!value) return Promise.resolve();

                    const moveInDate = dayjs(booking.planned_move_in_date);

                    if (!value.isAfter(moveInDate, "day")) {
                      return Promise.reject(
                        new Error("Tanggal akhir harus setelah tanggal masuk."),
                      );
                    }

                    return Promise.resolve();
                  },
                },
              ]}
            >
              <DatePicker
                className="w-full!"
                format="DD/MM/YYYY"
                placeholder="Pilih tanggal akhir (opsional)"
                disabledDate={(date) =>
                  !date.isAfter(dayjs(booking.planned_move_in_date), "day")
                }
              />
            </Form.Item>

            <div className="mb-3 mt-5">
              <h3 className="text-sm font-semibold text-foreground">
                Identitas Penyewa
              </h3>
              <p className="mt-1 text-xs text-muted">
                Informasi berikut dapat dilengkapi sekarang atau nanti.
              </p>
            </div>

            <Form.Item
              name="tenant_identity_number"
              label="Nomor Identitas"
              rules={[
                {
                  max: 50,
                  message: "Maksimal 50 karakter.",
                },
              ]}
            >
              <Input
                placeholder="Masukkan nomor KTP (opsional)"
                maxLength={50}
              />
            </Form.Item>

            <Form.Item
              name="tenant_address"
              label="Alamat Penyewa"
              rules={[
                {
                  max: 500,
                  message: "Maksimal 500 karakter.",
                },
              ]}
            >
              <TextArea
                rows={3}
                maxLength={500}
                showCount
                placeholder="Masukkan alamat penyewa (opsional)"
              />
            </Form.Item>

            <div className="rounded-lg border border-warning/20 bg-warning-soft p-3">
              <p className="text-sm font-semibold text-warning">
                Konfirmasi Konversi
              </p>
              <p className="mt-1 text-xs leading-5 text-muted">
                Setelah dikonversi, otomatis akan membuat data penyewa, kontrak
                sewa, dan invoice pertama. Pembayaran booking akan dialokasikan
                ke invoice pertama sesuai proses konversi yang sudah diterapkan.
              </p>
            </div>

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
                Konfirmasi Konversi
              </Button>
            </div>
          </Form>
        </div>
      </Modal>
    </>
  );
}
