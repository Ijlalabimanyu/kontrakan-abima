"use client";

import { useMemo, useTransition } from "react";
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
import type {
  BookingListModel,
  BookingRoomOption,
} from "@/services/booking/interface";

interface BookingFormValues {
  room_id: string;
  tenant_name: string;
  tenant_phone: string;
  tenant_email: string;
  move_in_date: dayjs.Dayjs;
  booking_amount: number;
  expires_at: dayjs.Dayjs;
  notes: string;
}

interface BookingFormProps {
  open: boolean;
  booking: BookingListModel | null;
  rooms: BookingRoomOption[];
  ownerToday: string;
  onClose: () => void;
  onSuccess: () => void;
  onSubmit: (
    formData: FormData,
  ) => Promise<{ success: boolean; message: string }>;
}

interface BookingFormContentProps {
  booking: BookingListModel | null;
  rooms: BookingRoomOption[];
  ownerToday: string;
  onClose: () => void;
  onSuccess: () => void;
  onSubmit: BookingFormProps["onSubmit"];
}

const BookingFormContent = ({
  booking,
  rooms,
  ownerToday,
  onClose,
  onSuccess,
  onSubmit,
}: BookingFormContentProps) => {
  const [form] = Form.useForm<BookingFormValues>();
  const [isPending, startTransition] = useTransition();
  const [messageApi, contextHolder] = message.useMessage();

  const isEditing = Boolean(booking);

  const availableRooms = useMemo(() => {
    return rooms.filter((room) => {
      const isCurrentBookingRoom = booking?.room_id === room.id;

      return (
        room.status === "AVAILABLE" &&
        !room.has_active_contract &&
        (!room.is_reserved || isCurrentBookingRoom)
      );
    });
  }, [rooms, booking?.room_id]);

  const initialValues: Partial<BookingFormValues> = {
    room_id: booking?.room_id,
    tenant_name: booking?.prospective_tenant_name ?? "",
    tenant_phone: booking?.prospective_tenant_phone ?? "",
    tenant_email: booking?.prospective_tenant_email ?? "",
    move_in_date: booking
      ? dayjs(booking.planned_move_in_date)
      : dayjs(ownerToday),
    booking_amount: booking?.booking_amount,
    expires_at: booking?.expires_at
      ? dayjs(booking.expires_at)
      : dayjs().add(48, "hour"),
    notes: booking?.notes ?? "",
  };

  const handleSubmit = (values: BookingFormValues) => {
    const formData = new FormData();

    if (booking) {
      formData.append("booking_id", booking.id);
    }

    formData.append("room_id", values.room_id);
    formData.append("tenant_name", values.tenant_name.trim());
    formData.append("tenant_phone", values.tenant_phone.trim());
    formData.append("tenant_email", values.tenant_email?.trim() ?? "");
    formData.append("move_in_date", values.move_in_date.format("YYYY-MM-DD"));
    formData.append("booking_amount", String(values.booking_amount));
    formData.append("expires_at", values.expires_at.toISOString());
    formData.append("notes", values.notes?.trim() ?? "");

    startTransition(async () => {
      try {
        const result = await onSubmit(formData);

        if (!result.success) {
          messageApi.error(result.message || "Gagal menyimpan booking.");
          return;
        }

        messageApi.success(
          result.message ||
            (isEditing
              ? "Booking berhasil diperbarui."
              : "Booking berhasil dibuat."),
        );

        form.resetFields();
        onSuccess();
      } catch (error) {
        messageApi.error(
          error instanceof Error
            ? error.message
            : "Terjadi kesalahan saat menyimpan booking.",
        );
      }
    });
  };

  return (
    <>
      {contextHolder}

      <Form<BookingFormValues>
        form={form}
        layout="vertical"
        initialValues={initialValues}
        onFinish={handleSubmit}
        requiredMark="optional"
        disabled={isPending}
      >
        <Form.Item
          name="room_id"
          label="Pilih Kamar"
          rules={[
            {
              required: true,
              message: "Kamar wajib dipilih",
            },
          ]}
        >
          <Select
            placeholder="Pilih kamar tersedia"
            showSearch
            optionFilterProp="label"
            options={availableRooms.map((room) => ({
              value: room.id,
              label: `${room.property_name} - ${room.room_number}`,
            }))}
            notFoundContent="Tidak ada kamar tersedia"
          />
        </Form.Item>

        {availableRooms.length === 0 && (
          <div className="mb-5 rounded-lg border border-warning/20 bg-warning-soft p-3">
            <p className="text-sm font-semibold text-warning">
              Tidak Ada Kamar Tersedia
            </p>
            <p className="mt-1 text-xs leading-5 text-muted">
              Saat ini tidak ada kamar yang tersedia untuk booking. Periksa
              status kamar atau booking aktif.
            </p>
          </div>
        )}

        <div className="mb-3">
          <h3 className="text-sm font-semibold text-foreground">
            Informasi Calon Penyewa
          </h3>
          <p className="mt-1 text-xs text-muted">
            Masukkan informasi calon penyewa yang akan memesan kamar.
          </p>
        </div>

        <Form.Item
          name="tenant_name"
          label="Nama Calon Penyewa"
          rules={[
            {
              required: true,
              whitespace: true,
              message: "Nama calon penyewa wajib diisi.",
            },
            {
              min: 2,
              message: "Nama minimal 2 karakter.",
            },
            {
              max: 150,
              message: "Maksimal 150 karakter.",
            },
          ]}
        >
          <Input placeholder="Masukkan nama calon penyewa" maxLength={150} />
        </Form.Item>

        <Form.Item
          name="tenant_phone"
          label="Nomor Telepon"
          rules={[
            {
              required: true,
              whitespace: true,
              message: "Nomor telepon wajib diisi.",
            },
            {
              min: 8,
              message: "Nomor telepon minimal 8 karakter.",
            },
            {
              max: 30,
              message: "Maksimal 30 karakter.",
            },
          ]}
        >
          <Input placeholder="Contoh: 081234567890" maxLength={30} />
        </Form.Item>

        <Form.Item
          name="tenant_email"
          label="Email"
          rules={[
            {
              type: "email",
              message: "Format email tidak valid.",
            },
            {
              max: 150,
              message: "Maksimal 150 karakter.",
            },
          ]}
        >
          <Input placeholder="Masukkan email (opsional)" maxLength={150} />
        </Form.Item>

        <div className="mb-3 mt-2">
          <h3 className="text-sm font-semibold text-foreground">
            Informasi Booking
          </h3>
          <p className="mt-1 text-xs text-muted">
            Tentukan tanggal masuk, nominal booking, dan batas pembayaran.
          </p>
        </div>

        <Form.Item
          name="move_in_date"
          label="Rencana Tanggal Masuk"
          rules={[
            {
              required: true,
              message: "Tanggal masuk wajib diisi.",
            },
          ]}
        >
          <DatePicker
            className="w-full!"
            format="DD/MM/YYYY"
            placeholder="Pilih tanggal masuk"
            disabledDate={(date) => date.isBefore(dayjs(ownerToday), "day")}
          />
        </Form.Item>

        <Form.Item
          name="booking_amount"
          label="Nominal Booking"
          rules={[
            {
              required: true,
              message: "Nominal booking wajib diisi.",
            },
            {
              type: "number",
              min: 1,
              message: "Nominal booking harus lebih dari 0.",
            },
          ]}
        >
          <NumberInput
            min={1}
            precision={2}
            placeholder="Masukkan nominal booking"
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
          name="expires_at"
          label="Batas Waktu Pembayaran"
          rules={[
            {
              required: true,
              message: "Batas waktu pembayaran wajib diisi.",
            },
            {
              validator(_, value) {
                if (!value) return Promise.resolve();

                const now = dayjs();
                const maxExpiry = now.add(7, "day");

                if (!value.isAfter(now)) {
                  return Promise.reject(
                    new Error("Batas waktu harus lebih dari waktu sekarang."),
                  );
                }

                if (value.isAfter(maxExpiry)) {
                  return Promise.reject(
                    new Error("Batas waktu maksimal 7 hari."),
                  );
                }

                return Promise.resolve();
              },
            },
          ]}
        >
          <DatePicker
            showTime
            className="w-full!"
            format="DD/MM/YYYY HH:mm"
            placeholder="Pilih batas waktu pembayaran"
            disabledDate={(date) => date.isBefore(dayjs(ownerToday), "day")}
          />
        </Form.Item>

        <Form.Item
          name="notes"
          label="Catatan"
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
            placeholder="Tambahkan catatan booking (opsional)"
          />
        </Form.Item>

        <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
          <Button
            variant="outline"
            className="sm:w-auto!"
            disabled={isPending}
            onClick={onClose}
          >
            Batal
          </Button>

          <Button
            variant="primary"
            htmlType="submit"
            loading={isPending}
            className="sm:w-auto!"
          >
            {isEditing ? "Simpan Perubahan" : "Buat Booking"}
          </Button>
        </div>
      </Form>
    </>
  );
};

export default function BookingForm({
  open,
  booking,
  rooms,
  ownerToday,
  onClose,
  onSuccess,
  onSubmit,
}: BookingFormProps) {
  const isEditing = Boolean(booking);
  const canEdit = !booking || booking.status === "PENDING_PAYMENT";

  return (
    <Modal
      open={open}
      title={
        <div className="space-y-1">
          <h2 className="text-base font-bold text-foreground">
            {isEditing ? "Edit Booking" : "Tambah Booking"}
          </h2>
          <p className="text-xs font-normal text-muted">
            {isEditing
              ? "Perbarui informasi booking yang masih menunggu pembayaran."
              : "Lengkapi informasi untuk membuat booking kamar baru."}
          </p>
        </div>
      }
      footer={null}
      destroyOnHidden
      onCancel={onClose}
    >
      {open && canEdit && (
        <BookingFormContent
          key={booking?.id ?? "new-booking"}
          booking={booking}
          rooms={rooms}
          ownerToday={ownerToday}
          onClose={onClose}
          onSuccess={onSuccess}
          onSubmit={onSubmit}
        />
      )}

      {open && !canEdit && (
        <div className="space-y-4">
          <div className="rounded-lg border border-warning/20 bg-warning-soft p-3">
            <p className="text-sm font-semibold text-warning">
              Booking Tidak Dapat Diedit
            </p>
            <p className="mt-1 text-xs leading-5 text-muted">
              Hanya booking dengan status Menunggu Pembayaran yang dapat
              diperbarui.
            </p>
          </div>

          <div className="flex justify-end">
            <Button variant="outline" onClick={onClose}>
              Tutup
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
