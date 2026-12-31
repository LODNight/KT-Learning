'use client';

import React from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';

export function AdminLoadingState({ message }: { message: string }) {
  return (
    <div className="flex min-h-[32vh] flex-col items-center justify-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-8 text-center">
      <Loader2
        className="h-6 w-6 animate-spin text-[var(--accent-blue)]"
        aria-hidden="true"
      />
      <p className="text-sm font-medium text-[var(--text-muted)]">{message}</p>
    </div>
  );
}

export function AdminErrorState({
  title,
  error,
  onRetry,
}: {
  title: string;
  error: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex min-h-[32vh] flex-col items-center justify-center gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-8 text-center">
      <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-rose-soft)] text-[var(--accent-rose)]">
        <AlertCircle className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="space-y-1">
        <h2 className="text-base font-bold text-[var(--text-ink)]">{title}</h2>
        <p className="text-sm text-[var(--text-muted)]">{error}</p>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center rounded-xl bg-[var(--accent-blue)] px-4 py-2 text-sm font-semibold text-white [[data-theme=dark]_&]:text-slate-950 transition hover:brightness-110"
      >
        Thử lại
      </button>
    </div>
  );
}

export function AdminErrorBanner({
  error,
  onRetry,
}: {
  error: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--accent-rose-soft)] p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-sm font-medium text-[var(--accent-rose)]">{error}</p>
      <button
        type="button"
        onClick={onRetry}
        className="self-start rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] transition hover:border-[var(--border-strong)] sm:self-auto"
      >
        Thử lại
      </button>
    </div>
  );
}
