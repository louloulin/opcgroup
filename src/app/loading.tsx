export default function GlobalLoading() {
  return (
    <div className="container mx-auto px-4 py-16 max-w-6xl animate-pulse">
      <div className="space-y-3 mb-8">
        <div className="h-10 w-64 rounded-lg bg-muted/60" />
        <div className="h-4 w-96 max-w-full rounded bg-muted/40" />
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="rounded-xl border bg-card p-6 space-y-3">
            <div className="h-4 w-20 rounded bg-muted/60" />
            <div className="h-6 w-3/4 rounded bg-muted/60" />
            <div className="h-4 w-full rounded bg-muted/40" />
            <div className="h-4 w-2/3 rounded bg-muted/40" />
          </div>
        ))}
      </div>
    </div>
  );
}
