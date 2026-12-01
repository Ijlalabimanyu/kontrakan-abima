export default function FinanceLoading() {
  return (
    <div className="min-w-0 animate-pulse space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <div className="h-7 w-36 rounded-lg bg-slate-200" />
          <div className="h-4 w-80 max-w-full rounded-lg bg-slate-100" />
        </div>

        <div className="h-10 w-full rounded-lg bg-slate-200 sm:w-56" />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:flex sm:gap-5">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-11 rounded-xl bg-slate-200 sm:w-24" />
        ))}
      </div>

      <div className="space-y-5">
        <div className="space-y-2">
          <div className="h-5 w-40 rounded-lg bg-slate-200" />
          <div className="h-4 w-72 max-w-full rounded-lg bg-slate-100" />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="h-32 rounded-2xl border border-[#E6E3D9] bg-white"
            />
          ))}
        </div>

        <div className="h-56 rounded-2xl border border-[#E6E3D9] bg-white" />
      </div>
    </div>
  );
}
