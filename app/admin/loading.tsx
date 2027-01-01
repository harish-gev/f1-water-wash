export default function AdminLoading() {
  return (
    <div className="min-h-screen bg-smoke" aria-busy="true" aria-label="Loading dashboard">
      <div className="h-[71px] border-t-[3px] border-t-f1 bg-ink" />
      <div className="border-b border-white/10 bg-carbon-grid">
        <div className="wrap py-8">
          <div className="skeleton-dark h-4 w-36" />
          <div className="skeleton-dark mt-5 h-12 w-full max-w-lg" />
          <div className="skeleton-dark mt-4 h-4 w-72 max-w-full" />
          <div className="mt-8 flex gap-2">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="skeleton-dark h-11 w-28" />
            ))}
          </div>
        </div>
      </div>
      <div className="wrap py-7">
        <div className="skeleton h-20 border border-line bg-white" />
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {[0, 1, 2, 3, 4].map((item) => (
            <div key={item} className="skeleton h-20 border border-line bg-white" />
          ))}
        </div>
        <div className="mt-5 space-y-4">
          {[0, 1, 2].map((item) => (
            <div key={item} className="skeleton h-56 border border-line bg-white" />
          ))}
        </div>
      </div>
    </div>
  );
}
