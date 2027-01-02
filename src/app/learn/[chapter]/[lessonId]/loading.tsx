export default function LearnLessonLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Đang tải bài học"
      className="flex h-dvh animate-pulse flex-col overflow-hidden bg-[var(--bg-surface)]"
    >
      <div className="h-12 shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]" />
      <div className="grid min-h-0 flex-1 gap-3 p-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-stage)]" />
        <div className="flex flex-col gap-3">
          <div className="h-36 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]" />
          <div className="flex-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]" />
        </div>
      </div>
      <div className="h-14 shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]" />
    </div>
  );
}
