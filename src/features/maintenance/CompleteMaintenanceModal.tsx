"use client";

import { useTransition } from "react";
import { Form, message, Input as AntInput } from "antd";
import dayjs from "dayjs";
import {
  Button,
  DatePicker,
  Modal,
  NumberInput,
  Select,
} from "@/components/ui";
import type {
  CompleteMaintenanceValues,
  MaintenanceModel,
} from "@/services/maintenance/interface";
import { completeMaintenance } from "@/services/maintenance/actions";

interface CompleteMaintenanceModalProps {
  open: boolean;
  maintenance: MaintenanceModel | null;
  ownerToday: string;
  onClose: () => void;
  onSuccess: () => void;
}

interface CompleteMaintenanceInput {
  completion_notes: string;
  cost_amount: number;
  cost_description: string;
  expense_date: dayjs.Dayjs | null;
  payment_method: CompleteMaintenanceValues["payment_method"];
  reference_number: string;
}

interface CompleteMaintenanceContentProps {
  maintenance: MaintenanceModel;
  ownerToday: string;
  onClose: () => void;
  onSuccess: () => void;
}

const CompleteMaintenanceContent = ({
  maintenance,
  ownerToday,
  onClose,
  onSuccess,
}: CompleteMaintenanceContentProps) => {
  const [form] = Form.useForm<CompleteMaintenanceInput>();
  const [isPending, startTransition] = useTransition();
  const [messageApi, contextHolder] = message.useMessage();

  const costAmount = Form.useWatch("cost_amount", form) ?? 0;

  const handleSubmit = (values: CompleteMaintenanceInput) => {
    const payload: CompleteMaintenanceValues = {
      completion_notes: values.completion_notes || "",
      cost_amount: Number(values.cost_amount ?? 0),
      cost_description: values.cost_description || "",
      expense_date: values.expense_date
        ? values.expense_date.format("YYYY-MM-DD")
        : null,
      payment_method: values.payment_method || null,
      reference_number: values.reference_number || "",
    };

    startTransition(async () => {
      try {
        const result = await completeMaintenance(maintenance.id, payload);

        if (!result.success) {
          messageApi.error(result.message);
          return;
        }

        messageApi.success(result.message);
        form.resetFields();
        onSuccess();
      } catch {
        messageApi.error("Gagal menyelesaikan maintenance.");
      }
    });
  };

  return (
    <>
      {contextHolder}

      <div className="mb-5 rounded-xl border border-[#E6E3D9] bg-[#F6F4EE] p-4">
        <p className="font-semibold text-[#202C26]">{maintenance.title}</p>

        <p className="mt-1 text-sm text-[#68756D]">
          {maintenance.property_name}
          {maintenance.room_number ? ` · Kamar ${maintenance.room_number}` : ""}
        </p>
      </div>

      <Form<CompleteMaintenanceInput>
        form={form}
        layout="vertical"
        initialValues={{
          completion_notes: "",
          cost_amount: 0,
          cost_description: "",
          expense_date: dayjs(ownerToday),
          payment_method: "CASH",
          reference_number: "",
        }}
        onFinish={handleSubmit}
        requiredMark="optional"
        disabled={isPending}
      >
        <Form.Item name="completion_notes" label="Catatan Penyelesaian">
          <AntInput.TextArea
            rows={3}
            placeholder="Jelaskan pekerjaan yang telah diselesaikan..."
          />
        </Form.Item>

        <Form.Item
          name="cost_amount"
          label="Biaya Maintenance"
          rules={[
            {
              required: true,
              message: "Biaya maintenance wajib diisi.",
            },
            {
              type: "number",
              min: 0,
              message: "Biaya tidak boleh kurang dari 0.",
            },
          ]}
        >
          <NumberInput
            min={0}
            precision={2}
            placeholder="Masukkan biaya maintenance"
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

        {costAmount > 0 && (
          <>
            <Form.Item
              name="cost_description"
              label="Keterangan Biaya"
              rules={[
                {
                  required: true,
                  message: "Keterangan biaya wajib diisi.",
                },
              ]}
            >
              <AntInput placeholder="Contoh: Penggantian kompresor AC" />
            </Form.Item>

            <Form.Item
              name="expense_date"
              label="Tanggal Pengeluaran"
              rules={[
                {
                  required: true,
                  message: "Tanggal pengeluaran wajib dipilih.",
                },
              ]}
            >
              <DatePicker
                className="w-full!"
                format="DD MMM YYYY"
                placeholder="Pilih tanggal pengeluaran"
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
                  { label: "Tunai", value: "CASH" },
                  { label: "Transfer", value: "TRANSFER" },
                  { label: "QRIS", value: "QRIS" },
                ]}
              />
            </Form.Item>

            <Form.Item
              name="reference_number"
              label="Nomor Referensi (Opsional)"
            >
              <AntInput placeholder="Nomor transaksi" />
            </Form.Item>
          </>
        )}

        <div className="mb-5 rounded-xl border border-[#E6E3D9] bg-[#F6F4EE] p-3">
          <p className="text-sm leading-6 text-[#68756D]">
            {costAmount > 0
              ? "Biaya maintenance akan otomatis dicatat sebagai pengeluaran Finance dengan kategori MAINTENANCE."
              : "Tidak ada pengeluaran yang dicatat karena nominal biaya adalah Rp0."}
          </p>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-[#E6E3D9] pt-4 sm:flex-row sm:justify-end">
          <Button
            variant="outline"
            block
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
            block
            className="sm:w-auto!"
          >
            Selesaikan Maintenance
          </Button>
        </div>
      </Form>
    </>
  );
};

export default function CompleteMaintenanceModal({
  open,
  maintenance,
  ownerToday,
  onClose,
  onSuccess,
}: CompleteMaintenanceModalProps) {
  return (
    <Modal
      open={open}
      title={
        <div className="space-y-1">
          <h2 className="text-base font-bold text-foreground">
            Selesaikan Maintenance
          </h2>

          <p className="text-xs font-normal text-muted">
            Lengkapi informasi penyelesaian pekerjaan maintenance.
          </p>
        </div>
      }
      width="min(600px, calc(100vw - 32px))"
      centered
      footer={null}
      destroyOnHidden
      closable
      onCancel={onClose}
      styles={{
        body: {
          maxHeight: "calc(100dvh - 180px)",
          overflowY: "auto",
          paddingTop: 20,
        },
      }}
    >
      {open && maintenance && (
        <CompleteMaintenanceContent
          key={maintenance.id}
          maintenance={maintenance}
          ownerToday={ownerToday}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </Modal>
  );
}
