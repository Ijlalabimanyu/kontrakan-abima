export default function MaintenanceLoading() {
  return (
    <div className="min-w-0 space-y-6 animate-pulse">
      {/* Header */}
      <div className="space-y-2">
        <div className="h-7 w-40 rounded-lg bg-[#E6E3D9]" />
        <div className="h-4 w-72 max-w-full rounded-md bg-[#E6E3D9]" />
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="rounded-2xl border border-[#E6E3D9] bg-white p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-3">
                <div className="h-4 w-28 max-w-full rounded bg-[#E6E3D9]" />
                <div className="h-7 w-12 rounded bg-[#E6E3D9]" />
              </div>
              <div className="size-10 shrink-0 rounded-xl bg-[#E6E3D9]" />
            </div>
          </div>
        ))}
      </div>

      {/* Maintenance Table */}
      <div className="overflow-hidden rounded-2xl border border-[#E6E3D9] bg-white">
        {/* Toolbar */}
        <div className="space-y-4 border-b border-[#E6E3D9] p-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="space-y-2">
              <div className="h-5 w-40 rounded bg-[#E6E3D9]" />
              <div className="h-3 w-56 max-w-full rounded bg-[#E6E3D9]" />
            </div>
            <div className="h-10 w-full rounded-xl bg-[#E6E3D9] sm:w-36" />
          </div>

          {/* Filters */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <div
                key={index}
                className="h-10 min-w-0 rounded-xl bg-[#E6E3D9]"
              />
            ))}
          </div>
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block">
          <div className="grid grid-cols-6 gap-4 border-b border-[#E6E3D9] bg-[#F6F4EE] px-4 py-3">
            {["w-24", "w-28", "w-20", "w-24", "w-20", "w-16"].map(
              (width, index) => (
                <div
                  key={index}
                  className={`h-3 rounded bg-[#E6E3D9] ${width}`}
                />
              ),
            )}
          </div>

          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="grid grid-cols-6 items-center gap-4 border-b border-[#E6E3D9] px-4 py-5 last:border-b-0"
            >
              <div className="space-y-2">
                <div className="h-4 w-28 rounded bg-[#E6E3D9]" />
                <div className="h-3 w-20 rounded bg-[#E6E3D9]" />
              </div>
              <div className="h-4 w-24 rounded bg-[#E6E3D9]" />
              <div className="h-6 w-20 rounded-full bg-[#E6E3D9]" />
              <div className="h-6 w-20 rounded-full bg-[#E6E3D9]" />
              <div className="h-4 w-24 rounded bg-[#E6E3D9]" />
              <div className="flex justify-end gap-2">
                <div className="size-8 rounded-lg bg-[#E6E3D9]" />
                <div className="size-8 rounded-lg bg-[#E6E3D9]" />
              </div>
            </div>
          ))}
        </div>

        {/* Mobile Cards */}
        <div className="space-y-3 p-4 md:hidden">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="space-y-3 rounded-xl border border-[#E6E3D9] p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-36 max-w-full rounded bg-[#E6E3D9]" />
                  <div className="h-3 w-24 rounded bg-[#E6E3D9]" />
                </div>
                <div className="h-6 w-20 rounded-full bg-[#E6E3D9]" />
              </div>
              <div className="flex gap-2">
                <div className="h-6 w-20 rounded-full bg-[#E6E3D9]" />
                <div className="h-6 w-20 rounded-full bg-[#E6E3D9]" />
              </div>
              <div className="h-3 w-32 rounded bg-[#E6E3D9]" />
              <div className="flex justify-end gap-2">
                <div className="h-9 w-20 rounded-lg bg-[#E6E3D9]" />
                <div className="h-9 w-20 rounded-lg bg-[#E6E3D9]" />
              </div>
            </div>
          ))}
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-[#E6E3D9] px-4 py-4">
          <div className="h-3 w-28 rounded bg-[#E6E3D9]" />
          <div className="h-8 w-28 rounded-lg bg-[#E6E3D9]" />
        </div>
      </div>
    </div>
  );
}
