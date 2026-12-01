"use client";

import { useTransition } from "react";
import { Form, message } from "antd";
import dayjs from "dayjs";
import {
  Button,
  DatePicker,
  Input,
  Modal,
  Select,
  TextArea,
} from "@/components/ui";
import type {
  MaintenanceFormValues,
  MaintenanceModel,
  MaintenancePropertyOption,
  MaintenanceRoomOption,
} from "@/services/maintenance/interface";
import {
  createMaintenance,
  updateMaintenance,
} from "@/services/maintenance/actions";

interface MaintenanceFormProps {
  open: boolean;
  maintenance: MaintenanceModel | null;
  properties: MaintenancePropertyOption[];
  rooms: MaintenanceRoomOption[];
  onClose: () => void;
  onSuccess: () => void;
}

interface MaintenanceFormInput {
  property_id: string;
  room_id: string;
  title: string;
  description: string;
  category: MaintenanceFormValues["category"];
  priority: MaintenanceFormValues["priority"];
  scheduled_date: dayjs.Dayjs | null;
}

interface MaintenanceFormContentProps {
  maintenance: MaintenanceModel | null;
  properties: MaintenancePropertyOption[];
  rooms: MaintenanceRoomOption[];
  onClose: () => void;
  onSuccess: () => void;
}

const MaintenanceFormContent = ({
  maintenance,
  properties,
  rooms,
  onClose,
  onSuccess,
}: MaintenanceFormContentProps) => {
  const [form] = Form.useForm<MaintenanceFormInput>();
  const [isPending, startTransition] = useTransition();
  const [messageApi, contextHolder] = message.useMessage();

  const propertyId = Form.useWatch("property_id", form);

  const availableRooms = rooms.filter(
    (room) => room.property_id === propertyId,
  );

  const initialValues: Partial<MaintenanceFormInput> = {
    property_id: maintenance?.property_id ?? undefined,
    room_id: maintenance?.room_id ?? "",
    title: maintenance?.title ?? "",
    description: maintenance?.description ?? "",
    category: maintenance?.category ?? "OTHER",
    priority: maintenance?.priority ?? "MEDIUM",
    scheduled_date: maintenance?.scheduled_date
      ? dayjs(maintenance.scheduled_date)
      : null,
  };

  const handleSubmit = (values: MaintenanceFormInput) => {
    const payload: MaintenanceFormValues = {
      property_id: values.property_id,
      room_id: values.room_id || "",
      title: values.title.trim(),
      description: values.description.trim(),
      category: values.category,
      priority: values.priority,
      scheduled_date: values.scheduled_date
        ? values.scheduled_date.format("YYYY-MM-DD")
        : null,
    };

    startTransition(async () => {
      try {
        const result = maintenance
          ? await updateMaintenance(maintenance.id, payload)
          : await createMaintenance(payload);

        if (!result.success) {
          messageApi.error(result.message);
          return;
        }

        messageApi.success(result.message);
        form.resetFields();
        onSuccess();
      } catch {
        messageApi.error("Terjadi kesalahan saat menyimpan maintenance.");
      }
    });
  };

  return (
    <>
      {contextHolder}

      <Form<MaintenanceFormInput>
        form={form}
        layout="vertical"
        initialValues={initialValues}
        onFinish={handleSubmit}
        requiredMark="optional"
        disabled={isPending}
      >
        <Form.Item
          name="property_id"
          label="Properti"
          rules={[
            {
              required: true,
              message: "Properti wajib dipilih.",
            },
          ]}
        >
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="Pilih properti"
            options={properties.map((property) => ({
              label: property.name,
              value: property.id,
            }))}
            onChange={() => form.setFieldValue("room_id", "")}
          />
        </Form.Item>

        <Form.Item name="room_id" label="Kamar (opsional)">
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            disabled={!propertyId}
            placeholder={
              propertyId ? "Pilih kamar" : "Pilih properti terlebih dahulu"
            }
            options={availableRooms.map((room) => ({
              label: `Kamar ${room.room_number}`,
              value: room.id,
            }))}
          />
        </Form.Item>

        <Form.Item
          name="title"
          label="Judul Maintenance"
          rules={[
            {
              required: true,
              message: "Judul wajib diisi.",
            },
            {
              min: 3,
              message: "Minimal 3 karakter.",
            },
            {
              max: 150,
              message: "Maksimal 150 karakter.",
            },
          ]}
        >
          <Input placeholder="Contoh: AC kamar 02 tidak dingin" />
        </Form.Item>

        <Form.Item
          name="description"
          label="Deskripsi"
          rules={[
            {
              required: true,
              message: "Deskripsi wajib diisi.",
            },
            {
              min: 5,
              message: "Minimal 5 karakter.",
            },
          ]}
        >
          <TextArea
            rows={4}
            placeholder="Jelaskan kerusakan atau pekerjaan yang perlu dilakukan..."
          />
        </Form.Item>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Form.Item
            name="category"
            label="Kategori"
            rules={[
              {
                required: true,
                message: "Kategori wajib dipilih.",
              },
            ]}
          >
            <Select
              placeholder="Pilih kategori"
              options={[
                { label: "Elektrikal", value: "ELECTRICAL" },
                { label: "Plumbing", value: "PLUMBING" },
                { label: "AC", value: "AC" },
                { label: "Furniture", value: "FURNITURE" },
                { label: "Bangunan", value: "BUILDING" },
                { label: "Internet", value: "INTERNET" },
                { label: "Lainnya", value: "OTHER" },
              ]}
            />
          </Form.Item>

          <Form.Item
            name="priority"
            label="Prioritas"
            rules={[
              {
                required: true,
                message: "Prioritas wajib dipilih.",
              },
            ]}
          >
            <Select
              placeholder="Pilih prioritas"
              options={[
                { label: "Rendah", value: "LOW" },
                { label: "Sedang", value: "MEDIUM" },
                { label: "Tinggi", value: "HIGH" },
                { label: "Urgent", value: "URGENT" },
              ]}
            />
          </Form.Item>
        </div>

        <Form.Item name="scheduled_date" label="Tanggal Rencana Pengerjaan">
          <DatePicker
            className="w-full!"
            format="DD MMM YYYY"
            placeholder="Pilih tanggal pengerjaan"
            allowClear
          />
        </Form.Item>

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
            {maintenance ? "Simpan Perubahan" : "Buat Laporan"}
          </Button>
        </div>
      </Form>
    </>
  );
};

export default function MaintenanceForm({
  open,
  maintenance,
  properties,
  rooms,
  onClose,
  onSuccess,
}: MaintenanceFormProps) {
  const isEditing = Boolean(maintenance);

  return (
    <Modal
      open={open}
      title={
        <div className="space-y-1">
          <h2 className="text-base font-bold text-foreground">
            {isEditing ? "Edit Maintenance" : "Buat Laporan Maintenance"}
          </h2>

          <p className="text-xs font-normal text-muted">
            {isEditing
              ? "Perbarui informasi laporan maintenance."
              : "Lengkapi informasi untuk membuat laporan maintenance baru."}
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
      {open && (
        <MaintenanceFormContent
          key={maintenance?.id ?? "new-maintenance"}
          maintenance={maintenance}
          properties={properties}
          rooms={rooms}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </Modal>
  );
}
