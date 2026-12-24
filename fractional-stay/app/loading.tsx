export default function RootLoading() {
  return (
    <div className="min-h-[60dvh] flex items-center justify-center p-8">
      <div className="flex items-center gap-2.5 text-xs font-semibold text-fs-muted">
        <div className="w-4 h-4 rounded-full border-2 border-fs-primary border-t-transparent animate-spin" />
        <span>Loading FractionalStay…</span>
      </div>
    </div>
  );
}
