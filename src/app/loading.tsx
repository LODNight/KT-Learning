export default function RootLoading() {
  return (
    <main
      aria-busy="true"
      aria-label="Đang tải trang"
      className="mx-auto w-full max-w-[1440px] animate-pulse space-y-6 px-4 py-8 sm:px-8"
    >
      <div className="h-32 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]" />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <div className="h-44 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]" />
        <div className="h-44 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]" />
        <div className="h-44 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]" />
      </div>
    </main>
  );
}
