export default function ReportsLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Header */}
      <div className="space-y-2">
        <div className="h-7 w-48 rounded-lg bg-[#E6E3D9]" />
        <div className="h-4 w-72 max-w-full rounded-lg bg-[#E6E3D9]" />
      </div>

      {/* Filter */}
      <div className="rounded-2xl border border-[#E6E3D9] bg-white p-5">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="h-10 w-full rounded-lg bg-[#F0EEE8] sm:w-40" />
          <div className="h-10 w-full rounded-lg bg-[#F0EEE8] sm:w-48" />
          <div className="h-10 w-full rounded-lg bg-[#F0EEE8] sm:w-36" />
          <div className="h-10 w-full rounded-lg bg-[#DDE8DF] sm:ml-auto sm:w-36" />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-6 border-b border-[#E6E3D9] pb-3">
        <div className="h-5 w-20 rounded bg-[#DDE8DF]" />
        <div className="h-5 w-24 rounded bg-[#F0EEE8]" />
        <div className="h-5 w-28 rounded bg-[#F0EEE8]" />
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 5 }).map((_, index) => (
          <div
            key={index}
            className="rounded-2xl border border-[#E6E3D9] bg-white p-5"
          >
            <div className="flex justify-between">
              <div className="space-y-3">
                <div className="h-4 w-28 rounded bg-[#F0EEE8]" />
                <div className="h-7 w-36 rounded bg-[#E6E3D9]" />
              </div>
              <div className="size-10 rounded-xl bg-[#DDE8DF]" />
            </div>
          </div>
        ))}
      </div>

      {/* Chart */}
      <div className="rounded-2xl border border-[#E6E3D9] bg-white p-5">
        <div className="mb-6 space-y-2">
          <div className="h-5 w-56 rounded bg-[#E6E3D9]" />
          <div className="h-4 w-72 max-w-full rounded bg-[#F0EEE8]" />
        </div>

        <div className="flex h-48 items-end gap-3">
          {Array.from({ length: 12 }).map((_, index) => (
            <div
              key={index}
              className="flex flex-1 items-end justify-center gap-1"
            >
              <div
                className="w-1/2 rounded-t bg-[#DDE8DF]"
                style={{
                  height: `${30 + ((index * 17) % 60)}%`,
                }}
              />
              <div
                className="w-1/2 rounded-t bg-[#F0EEE8]"
                style={{
                  height: `${20 + ((index * 13) % 45)}%`,
                }}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Breakdown */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {Array.from({ length: 2 }).map((_, index) => (
          <div
            key={index}
            className="space-y-5 rounded-2xl border border-[#E6E3D9] bg-white p-5"
          >
            <div className="h-5 w-52 rounded bg-[#E6E3D9]" />

            {Array.from({ length: 3 }).map((__, itemIndex) => (
              <div key={itemIndex} className="space-y-2">
                <div className="flex justify-between">
                  <div className="h-4 w-24 rounded bg-[#F0EEE8]" />
                  <div className="h-4 w-32 rounded bg-[#F0EEE8]" />
                </div>
                <div className="h-2 rounded-full bg-[#F0EEE8]" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
