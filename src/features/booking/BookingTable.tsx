"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ColumnsType } from "antd/es/table";
import { Badge, Button, Card, EmptyState, Tooltip } from "@/components/ui";
import { DataTable, TablePagination, TableToolbar } from "@/components/tables";
import { CurrencyFormatter } from "@/lib/utils";
import type { BookingListModel } from "@/services/booking/interface";
import BookingCard from "./BookingCard";
import BookingFilter, { type BookingFilterValues } from "./BookingFilter";
import BookingStatusBadge from "./BookingStatusBadge";
import BookingForm from "./BookingForm";
import BookingDetailModal from "./BookingDetailModal";
import type { BookingRoomOption } from "@/services/booking/interface";
import {
  cancelBooking,
  convertBooking,
  createBooking,
  recordBookingPayment,
  updateBooking,
} from "@/services/booking/actions";
import type { BookingActionState } from "@/services/booking/actions";
import {
  EyeOutlined,
  PlusOutlined,
  EditOutlined,
  WalletOutlined,
  CloseCircleOutlined,
  SwapOutlined,
} from "@ant-design/icons";
import BookingPaymentModal from "./BookingPaymentModal";
import BookingCancelModal from "./BookingCancelModal";
import BookingConvertModal from "./BookingConvertModal";

interface BookingTableProps {
  bookings: BookingListModel[];
  rooms: BookingRoomOption[];
  ownerToday: string;
}

const initialFilters: BookingFilterValues = {
  search: "",
  property_name: null,
  status: null,
};

const initialBookingActionState: BookingActionState = {
  success: false,
  message: "",
};

function formatDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);

  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

export default function BookingTable({
  bookings,
  rooms,
  ownerToday,
}: BookingTableProps) {
  const router = useRouter();

  const [filters, setFilters] = useState(initialFilters);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedBooking, setSelectedBooking] =
    useState<BookingListModel | null>(null);
  const [formSession, setFormSession] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [convertOpen, setConvertOpen] = useState(false);

  // Filtering
  const filteredBookings = useMemo(() => {
    const search = filters.search.trim().toLocaleLowerCase("id-ID");

    return bookings.filter((booking) => {
      const matchesSearch =
        booking.booking_number.toLocaleLowerCase("id-ID").includes(search) ||
        booking.prospective_tenant_name
          .toLocaleLowerCase("id-ID")
          .includes(search) ||
        booking.prospective_tenant_phone.includes(search) ||
        booking.room_number.toLocaleLowerCase("id-ID").includes(search);

      const matchesProperty =
        !filters.property_name ||
        booking.property_name === filters.property_name;

      const matchesStatus =
        !filters.status || booking.status === filters.status;

      return matchesSearch && matchesProperty && matchesStatus;
    });
  }, [bookings, filters]);

  const handleFilterChange = (nextFilters: BookingFilterValues) => {
    setFilters(nextFilters);
    setCurrentPage(1);
  };

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filteredBookings.length / pageSize));

  const effectiveCurrentPage = Math.min(currentPage, totalPages);

  const paginatedBookings = useMemo(() => {
    const startIndex = (effectiveCurrentPage - 1) * pageSize;

    return filteredBookings.slice(startIndex, startIndex + pageSize);
  }, [filteredBookings, effectiveCurrentPage, pageSize]);

  // Statistics
  const bookingStats = useMemo(
    () => [
      {
        label: "Total Booking",
        value: bookings.length,
        tone: "neutral" as const,
      },
      {
        label: "Menunggu Pembayaran",
        value: bookings.filter(
          (booking) => booking.status === "PENDING_PAYMENT",
        ).length,
        tone: "warning" as const,
      },
      {
        label: "Terkonfirmasi",
        value: bookings.filter((booking) => booking.status === "CONFIRMED")
          .length,
        tone: "success" as const,
      },
      {
        label: "Menjadi Kontrak",
        value: bookings.filter((booking) => booking.status === "CONVERTED")
          .length,
        tone: "brand" as const,
      },
    ],
    [bookings],
  );

  const handleAdd = () => {
    setSelectedBooking(null);
    setFormSession((session) => session + 1);
    setFormOpen(true);
  };

  const handleEdit = (booking: BookingListModel) => {
    if (booking.status !== "PENDING_PAYMENT") return;

    setDetailOpen(false);
    setSelectedBooking(booking);
    setFormSession((session) => session + 1);
    setFormOpen(true);
  };

  const handleView = (booking: BookingListModel) => {
    setSelectedBooking(booking);
    setDetailOpen(true);
  };

  const handleCloseForm = () => {
    setFormOpen(false);
    setSelectedBooking(null);
  };

  const handleCloseDetail = () => {
    setDetailOpen(false);
    setSelectedBooking(null);
  };

  const handleSuccess = () => {
    handleCloseForm();
    router.refresh();
  };

  const handleBookingSubmit = async (formData: FormData) => {
    const result = selectedBooking
      ? await updateBooking(initialBookingActionState, formData)
      : await createBooking(initialBookingActionState, formData);

    return {
      success: result.success,
      message: result.message,
    };
  };

  const handleRecordPayment = (booking: BookingListModel) => {
    setSelectedBooking(booking);
    setPaymentOpen(true);
  };

  const handleCancelBooking = (booking: BookingListModel) => {
    setSelectedBooking(booking);
    setCancelOpen(true);
  };

  const handleClosePayment = () => {
    setPaymentOpen(false);
    setSelectedBooking(null);
  };

  const handleCloseCancel = () => {
    setCancelOpen(false);
    setSelectedBooking(null);
  };

  const handleBookingActionSuccess = () => {
    setPaymentOpen(false);
    setCancelOpen(false);
    setSelectedBooking(null);
    router.refresh();
  };

  const handlePaymentSubmit = async (formData: FormData) => {
    const result = await recordBookingPayment(
      initialBookingActionState,
      formData,
    );

    return {
      success: result.success,
      message: result.message,
    };
  };

  const handleCancelSubmit = async (formData: FormData) => {
    const result = await cancelBooking(initialBookingActionState, formData);

    return {
      success: result.success,
      message: result.message,
    };
  };

  const handleConvertBooking = (booking: BookingListModel) => {
    if (booking.status !== "CONFIRMED") return;

    setSelectedBooking(booking);
    setConvertOpen(true);
  };

  const handleCloseConvert = () => {
    setConvertOpen(false);
    setSelectedBooking(null);
  };

  const handleConvertSubmit = async (formData: FormData) => {
    const result = await convertBooking(initialBookingActionState, formData);

    return {
      success: result.success,
      message: result.message,
    };
  };

  const renderBookingActions = (booking: BookingListModel) => {
    const canEdit = booking.status === "PENDING_PAYMENT";

    const canRecordPayment =
      booking.status === "PENDING_PAYMENT" &&
      booking.remaining_booking_amount > 0;

    const canCancel =
      booking.status === "PENDING_PAYMENT" || booking.status === "CONFIRMED";

    const canConvert = booking.status === "CONFIRMED";

    return (
      <div className="flex flex-wrap items-center justify-center gap-1">
        <Tooltip title="Detail">
          <Button
            variant="ghost"
            size="small"
            icon={<EyeOutlined />}
            aria-label="Lihat detail"
            onClick={() => handleView(booking)}
          />
        </Tooltip>

        {canEdit && (
          <Tooltip title="Edit">
            <Button
              variant="ghost"
              size="small"
              icon={<EditOutlined />}
              aria-label="Edit booking"
              onClick={() => handleEdit(booking)}
            />
          </Tooltip>
        )}

        {canRecordPayment && (
          <Tooltip title="Pembayaran">
            <Button
              variant="ghost"
              size="small"
              icon={<WalletOutlined />}
              aria-label="Catat pembayaran"
              onClick={() => handleRecordPayment(booking)}
            />
          </Tooltip>
        )}

        {canConvert && (
          <Tooltip title="Konversi">
            <Button
              variant="ghost"
              size="small"
              icon={<SwapOutlined />}
              aria-label="Konversi ke kontrak"
              onClick={() => handleConvertBooking(booking)}
            />
          </Tooltip>
        )}

        {canCancel && (
          <Tooltip title="Batalkan">
            <Button
              variant="ghost"
              size="small"
              icon={<CloseCircleOutlined />}
              className="text-danger! hover:bg-danger-soft!"
              aria-label="Batalkan booking"
              onClick={() => handleCancelBooking(booking)}
            />
          </Tooltip>
        )}
      </div>
    );
  };

  // Desktop columns
  const columns: ColumnsType<BookingListModel> = [
    {
      title: "No.",
      key: "index",
      width: 65,
      align: "center",
      render: (_, __, index) =>
        (effectiveCurrentPage - 1) * pageSize + index + 1,
    },
    {
      title: "Booking",
      dataIndex: "booking_number",
      key: "booking_number",
      width: 150,
      render: (value: string) => (
        <span className="font-semibold text-foreground">{value}</span>
      ),
    },
    {
      title: "Calon Penyewa",
      dataIndex: "prospective_tenant_name",
      key: "prospective_tenant_name",
      width: 190,
      render: (value: string, record) => (
        <div>
          <p className="font-medium text-foreground">{value}</p>
          <p className="mt-1 text-xs text-muted">
            {record.prospective_tenant_phone}
          </p>
        </div>
      ),
    },
    {
      title: "Kamar",
      key: "room",
      width: 170,
      render: (_, record) => (
        <div>
          <p className="font-medium text-foreground">{record.room_number}</p>
          <p className="mt-1 text-xs text-muted">{record.property_name}</p>
        </div>
      ),
    },
    {
      title: "Tanggal Masuk",
      dataIndex: "planned_move_in_date",
      key: "planned_move_in_date",
      width: 145,
      render: (value: string) => (
        <span className="text-sm text-foreground">{formatDate(value)}</span>
      ),
    },
    {
      title: "Nominal Booking",
      dataIndex: "booking_amount",
      key: "booking_amount",
      width: 165,
      render: (value: number) => (
        <span className="font-semibold text-foreground">
          {CurrencyFormatter.format(value)}
        </span>
      ),
    },
    {
      title: "Pembayaran",
      key: "payment",
      width: 175,
      render: (_, record) => (
        <div>
          <p className="font-medium text-success">
            {CurrencyFormatter.format(record.paid_amount)}
          </p>
          {record.remaining_booking_amount > 0 && (
            <p className="mt-1 text-xs text-muted">
              Sisa {CurrencyFormatter.format(record.remaining_booking_amount)}
            </p>
          )}
        </div>
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 175,
      render: (status: BookingListModel["status"]) => (
        <BookingStatusBadge status={status} />
      ),
    },
    {
      title: "Aksi",
      key: "action",
      fixed: "right",
      width: 190,
      align: "center",
      render: (_, record) => renderBookingActions(record),
    },
  ];

  const emptyTitle =
    bookings.length === 0 ? "Belum ada booking" : "Booking tidak ditemukan";

  const emptyDescription =
    bookings.length === 0
      ? "Buat booking pertama untuk mulai mengelola pemesanan kamar."
      : "Coba ubah pencarian atau filter booking.";

  const paginationProps = {
    current: effectiveCurrentPage,
    pageSize,
    total: filteredBookings.length,
    onChange: (page: number, nextPageSize: number) => {
      setCurrentPage(page);
      setPageSize(nextPageSize);
    },
  };

  return (
    <div className="space-y-4">
      {/* Statistics */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {bookingStats.map((stat) => (
          <Card key={stat.label}>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted sm:text-sm">
                {stat.label}
              </p>

              <Badge tone={stat.tone}>{stat.value}</Badge>
            </div>

            <p className="mt-3 text-2xl font-bold text-foreground">
              {stat.value}
            </p>
          </Card>
        ))}
      </div>

      {/* Toolbar */}
      <TableToolbar
        title="Daftar Booking"
        description={`${filteredBookings.length} dari ${bookings.length} booking ditampilkan.`}
        filters={
          <BookingFilter
            bookings={bookings}
            filters={filters}
            onChange={handleFilterChange}
          />
        }
        actions={
          <Button
            variant="primary"
            icon={<PlusOutlined />}
            onClick={handleAdd}
            block
            className="sm:w-auto!"
          >
            Tambah Booking
          </Button>
        }
      />

      {/* Desktop DataTable */}
      <Card className="hidden md:block">
        <DataTable<BookingListModel>
          rowKey="id"
          columns={columns}
          dataSource={paginatedBookings}
          pagination={false}
          scroll={{ x: 1250 }}
          emptyTitle={emptyTitle}
          emptyDescription={emptyDescription}
          emptyAction={
            bookings.length === 0 ? (
              <Button onClick={handleAdd}>Tambah Booking Pertama</Button>
            ) : undefined
          }
        />

        {filteredBookings.length > 0 && (
          <TablePagination {...paginationProps} />
        )}
      </Card>

      {/* Mobile Booking Cards */}
      <div className="space-y-5 md:hidden">
        {filteredBookings.length === 0 ? (
          <Card>
            <EmptyState
              title={emptyTitle}
              description={emptyDescription}
              action={
                bookings.length === 0 ? (
                  <Button onClick={handleAdd}>Tambah Booking Pertama</Button>
                ) : undefined
              }
            />
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-5">
            {paginatedBookings.map((booking) => (
              <BookingCard
                key={booking.id}
                booking={booking}
                onView={handleView}
                onEdit={handleEdit}
                onRecordPayment={handleRecordPayment}
                onCancelBooking={handleCancelBooking}
                onConvertBooking={handleConvertBooking}
              />
            ))}
          </div>
        )}

        {filteredBookings.length > 0 && (
          <div className="pt-1">
            <TablePagination {...paginationProps} />
          </div>
        )}
      </div>

      <BookingForm
        key={`${formSession}-${selectedBooking?.id ?? "new-booking"}`}
        open={formOpen}
        booking={selectedBooking}
        rooms={rooms}
        ownerToday={ownerToday}
        onClose={handleCloseForm}
        onSuccess={handleSuccess}
        onSubmit={handleBookingSubmit}
      />

      <BookingDetailModal
        key={detailOpen ? selectedBooking?.id ?? "opening-detail" : "closed"}
        open={detailOpen}
        booking={selectedBooking}
        onClose={handleCloseDetail}
      />

      <BookingPaymentModal
        open={paymentOpen}
        booking={selectedBooking}
        ownerToday={ownerToday}
        onClose={handleClosePayment}
        onSuccess={handleBookingActionSuccess}
        onSubmit={handlePaymentSubmit}
      />

      <BookingCancelModal
        open={cancelOpen}
        booking={selectedBooking}
        ownerToday={ownerToday}
        onClose={handleCloseCancel}
        onSuccess={handleBookingActionSuccess}
        onSubmit={handleCancelSubmit}
      />

      <BookingConvertModal
        open={convertOpen}
        booking={selectedBooking}
        onClose={handleCloseConvert}
        onSuccess={() => {
          setConvertOpen(false);
          setSelectedBooking(null);
          router.refresh();
        }}
        onSubmit={handleConvertSubmit}
      />
    </div>
  );
}
