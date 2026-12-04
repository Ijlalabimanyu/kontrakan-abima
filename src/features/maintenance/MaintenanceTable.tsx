"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { message, Popconfirm, Space } from "antd";
import { Plus, Pencil, Play, CheckCircle2, XCircle } from "lucide-react";
import type { ColumnsType } from "antd/es/table";
import { Button, Card, EmptyState, Tooltip } from "@/components/ui";
import { DataTable, TablePagination, TableToolbar } from "@/components/tables";
import { CurrencyFormatter, FormatDate } from "@/lib/utils";
import type {
  MaintenanceFilterValues,
  MaintenanceModel,
  MaintenancePropertyOption,
  MaintenanceRoomOption,
  MaintenanceStatus,
} from "@/services/maintenance/interface";
import { updateMaintenanceStatus } from "@/services/maintenance/actions";
import MaintenanceFilter from "./MaintenanceFilter";
import MaintenanceCard from "./MaintenanceCard";
import MaintenanceForm from "./MaintenanceForm";
import CompleteMaintenanceModal from "./CompleteMaintenanceModal";
import MaintenanceStatusBadge from "./MaintenanceStatusBadge";
import MaintenancePriorityBadge from "./MaintenancePriorityBadge";

interface MaintenanceTableProps {
  data: MaintenanceModel[];
  properties: MaintenancePropertyOption[];
  rooms: MaintenanceRoomOption[];
  ownerToday: string;
}

const initialFilters: MaintenanceFilterValues = {
  search: "",
  status: null,
  category: null,
  priority: null,
  property_id: null,
};

const categoryLabels: Record<MaintenanceModel["category"], string> = {
  ELECTRICAL: "Elektrikal",
  PLUMBING: "Plumbing",
  AC: "AC",
  FURNITURE: "Furniture",
  BUILDING: "Bangunan",
  INTERNET: "Internet",
  OTHER: "Lainnya",
};

export default function MaintenanceTable({
  data,
  properties,
  rooms,
  ownerToday,
}: MaintenanceTableProps) {
  const router = useRouter();
  const [messageApi, contextHolder] = message.useMessage();
  const [isPending, startTransition] = useTransition();

  const [filters, setFilters] = useState(initialFilters);

  const [selectedMaintenance, setSelectedMaintenance] =
    useState<MaintenanceModel | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);

  const [requestedPage, setRequestedPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const filteredData = useMemo(() => {
    const keyword = filters.search.trim().toLowerCase();

    return data.filter((item) => {
      const matchesSearch =
        !keyword ||
        item.title.toLowerCase().includes(keyword) ||
        item.description.toLowerCase().includes(keyword) ||
        item.property_name.toLowerCase().includes(keyword) ||
        (item.room_number ?? "").toLowerCase().includes(keyword);

      const matchesStatus = !filters.status || item.status === filters.status;

      const matchesCategory =
        !filters.category || item.category === filters.category;

      const matchesPriority =
        !filters.priority || item.priority === filters.priority;

      const matchesProperty =
        !filters.property_id || item.property_id === filters.property_id;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesCategory &&
        matchesPriority &&
        matchesProperty
      );
    });
  }, [data, filters]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filteredData.length / pageSize));

  const currentPage = Math.min(requestedPage, totalPages);

  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;

    return filteredData.slice(startIndex, startIndex + pageSize);
  }, [filteredData, currentPage, pageSize]);

  const handleFilterChange = (value: MaintenanceFilterValues) => {
    setFilters(value);
    setRequestedPage(1);
  };

  const handleAdd = () => {
    setSelectedMaintenance(null);
    setFormOpen(true);
  };

  const handleEdit = (maintenance: MaintenanceModel) => {
    setSelectedMaintenance(maintenance);
    setFormOpen(true);
  };

  const handleComplete = (maintenance: MaintenanceModel) => {
    setSelectedMaintenance(maintenance);
    setCompleteOpen(true);
  };

  const refresh = () => {
    router.refresh();
  };

  const handleFormSuccess = () => {
    setFormOpen(false);
    setSelectedMaintenance(null);
    refresh();
  };

  const handleCompleteSuccess = () => {
    setCompleteOpen(false);
    setSelectedMaintenance(null);
    refresh();
  };

  const handleStatusChange = (
    maintenance: MaintenanceModel,
    status: "IN_PROGRESS" | "CANCELLED",
  ) => {
    startTransition(async () => {
      try {
        const result = await updateMaintenanceStatus(maintenance.id, status);

        if (!result.success) {
          messageApi.error(result.message);
          return;
        }

        messageApi.success(result.message);
        refresh();
      } catch {
        messageApi.error("Gagal memperbarui status maintenance.");
      }
    });
  };

  const columns: ColumnsType<MaintenanceModel> = [
    {
      title: "No.",
      key: "index",
      width: 65,
      align: "center",
      render: (_, __, index) => (currentPage - 1) * pageSize + index + 1,
    },
    {
      title: "Laporan",
      key: "report",
      width: 280,
      render: (_, record) => (
        <div className="min-w-0">
          <p className="font-medium text-[#202C26]">{record.title}</p>

          <p className="mt-1 text-xs text-[#68756D]">
            {record.property_name}
            {record.room_number ? ` · Kamar ${record.room_number}` : ""}
          </p>

          <p className="mt-1 max-w-xs truncate text-xs text-[#68756D]">
            {record.description}
          </p>
        </div>
      ),
    },
    {
      title: "Kategori",
      dataIndex: "category",
      key: "category",
      render: (value: MaintenanceModel["category"]) => (
        <span className="text-sm text-[#202C26]">{categoryLabels[value]}</span>
      ),
    },
    {
      title: "Prioritas",
      dataIndex: "priority",
      key: "priority",
      render: (value: MaintenanceModel["priority"]) => (
        <MaintenancePriorityBadge priority={value} />
      ),
    },
    {
      title: "Tanggal Laporan",
      dataIndex: "reported_at",
      key: "reported_at",
      render: (value: string) => FormatDate(value),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (value: MaintenanceStatus) => (
        <MaintenanceStatusBadge status={value} />
      ),
    },
    {
      title: "Biaya",
      dataIndex: "cost_amount",
      key: "cost_amount",
      align: "right",
      render: (value: number) => CurrencyFormatter.format(value ?? 0),
    },
    {
      title: "Aksi",
      key: "action",
      fixed: "right",
      width: 150,
      render: (_, record) => (
        <Space>
          {record.status === "OPEN" && (
            <>
              <Tooltip title="Edit">
                <Button
                  size="small"
                  variant="ghost"
                  onClick={() => handleEdit(record)}
                >
                  <Pencil size={16} />
                </Button>
              </Tooltip>

              <Tooltip title="Mulai">
                <Button
                  size="small"
                  variant="ghost"
                  disabled={isPending}
                  onClick={() => handleStatusChange(record, "IN_PROGRESS")}
                >
                  <Play size={16} />
                </Button>
              </Tooltip>

              <Popconfirm
                title="Batalkan maintenance"
                description="Apakah kamu yakin ingin membatalkan laporan ini?"
                okText="Ya, batalkan"
                cancelText="Batal"
                okButtonProps={{ danger: true }}
                onConfirm={() => handleStatusChange(record, "CANCELLED")}
              >
                <Tooltip title="Batalkan">
                  <Button
                    size="small"
                    variant="ghost"
                    disabled={isPending}
                    className="text-danger! hover:bg-danger-soft!"
                  >
                    <XCircle size={16} />
                  </Button>
                </Tooltip>
              </Popconfirm>
            </>
          )}

          {record.status === "IN_PROGRESS" && (
            <>
              <Tooltip title="Edit">
                <Button
                  size="small"
                  variant="ghost"
                  onClick={() => handleEdit(record)}
                >
                  <Pencil size={16} />
                </Button>
              </Tooltip>

              <Tooltip title="Selesaikan">
                <Button
                  size="small"
                  variant="ghost"
                  onClick={() => handleComplete(record)}
                >
                  <CheckCircle2 size={16} />
                </Button>
              </Tooltip>
            </>
          )}
        </Space>
      ),
    },
  ];

  return (
    <>
      {contextHolder}

      <div className="space-y-4">
        {/* Toolbar */}
        <TableToolbar
          title="Daftar Maintenance"
          description={`${filteredData.length} dari ${data.length} laporan ditampilkan.`}
          filters={
            <div className="w-full min-w-0">
              <MaintenanceFilter
                filters={filters}
                properties={properties}
                onChange={handleFilterChange}
              />
            </div>
          }
          actions={
            <Button
              variant="primary"
              onClick={handleAdd}
              disabled={properties.length === 0}
              block
              className="sm:w-auto!"
              icon={<Plus size={16} />}
            >
              Buat Maintenance
            </Button>
          }
        />

        {/* Desktop Table */}
        <Card className="hidden md:block">
          <DataTable
            rowKey="id"
            columns={columns}
            dataSource={paginatedData}
            pagination={false}
            scroll={{ x: 1100 }}
            loading={isPending}
            locale={{
              emptyText: "Belum ada data maintenance",
            }}
          />

          {filteredData.length > 0 && (
            <TablePagination
              current={currentPage}
              pageSize={pageSize}
              total={filteredData.length}
              onChange={(page, nextPageSize) => {
                setRequestedPage(page);
                setPageSize(nextPageSize);
              }}
            />
          )}
        </Card>

        {/* Mobile Cards */}
        <div className="space-y-5 md:hidden">
          {filteredData.length === 0 ? (
            <Card>
              <EmptyState
                title="Belum ada data maintenance"
                description="Buat laporan maintenance untuk mulai mencatat pekerjaan perawatan properti."
              />
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-5">
              {paginatedData.map((maintenance) => (
                <MaintenanceCard
                  key={maintenance.id}
                  maintenance={maintenance}
                  onEdit={handleEdit}
                  onStart={(item) => handleStatusChange(item, "IN_PROGRESS")}
                  onCancel={(item) => handleStatusChange(item, "CANCELLED")}
                  onComplete={handleComplete}
                  isPending={isPending}
                />
              ))}
            </div>
          )}

          {filteredData.length > 0 && (
            <div className="pt-1">
              <TablePagination
                current={currentPage}
                pageSize={pageSize}
                total={filteredData.length}
                onChange={(page, nextPageSize) => {
                  setRequestedPage(page);
                  setPageSize(nextPageSize);
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Create / Edit */}
      <MaintenanceForm
        open={formOpen}
        maintenance={selectedMaintenance}
        properties={properties}
        rooms={rooms}
        onClose={() => {
          setFormOpen(false);
          setSelectedMaintenance(null);
        }}
        onSuccess={handleFormSuccess}
      />

      {/* Complete */}
      <CompleteMaintenanceModal
        open={completeOpen}
        maintenance={selectedMaintenance}
        ownerToday={ownerToday}
        onClose={() => {
          setCompleteOpen(false);
          setSelectedMaintenance(null);
        }}
        onSuccess={handleCompleteSuccess}
      />
    </>
  );
}
