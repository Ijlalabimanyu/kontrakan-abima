import { Card, Skeleton } from "@/components/ui";

export default function BookingsLoading() {
  return (
    <main
      className="space-y-6"
      aria-label="Memuat data booking"
      aria-busy="true"
    >
      {/* Statistics */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Card key={index}>
            <div className="space-y-3">
              <Skeleton active title={false} paragraph={{ rows: 1 }} />
              <div className="h-8 w-20 animate-pulse rounded-md bg-neutral-soft" />
            </div>
          </Card>
        ))}
      </div>

      {/* Toolbar */}
      <Card>
        <div className="space-y-4">
          <div className="h-5 w-32 animate-pulse rounded-md bg-neutral-soft" />

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }, (_, index) => (
              <div
                key={index}
                className="h-10 animate-pulse rounded-md bg-neutral-soft"
              />
            ))}
          </div>
        </div>
      </Card>

      {/* Desktop Table */}
      <Card className="hidden md:block">
        <Skeleton active paragraph={{ rows: 6 }} />
      </Card>

      {/* Mobile Cards */}
      <div className="space-y-5 md:hidden">
        {Array.from({ length: 3 }, (_, index) => (
          <Card key={index}>
            <Skeleton active paragraph={{ rows: 4 }} />
          </Card>
        ))}
      </div>
    </main>
  );
}
