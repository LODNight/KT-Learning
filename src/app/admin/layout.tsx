'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowLeft,
  BarChart3,
  BookOpenCheck,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Users,
} from 'lucide-react';
import {
  AdminDataProvider,
  useAdminData,
} from '@/components/admin/AdminDataProvider';
import { useProgressStore } from '@/store/useProgressStore';

const ADMIN_TABS = [
  { href: '/admin', label: 'Tổng quan', icon: BarChart3, exact: true },
  {
    href: '/admin/levels',
    label: 'Màn chơi & Bài học',
    icon: BookOpenCheck,
    exact: false,
  },
  { href: '/admin/users', label: 'Người học', icon: Users, exact: false },
] as const;

function formatUpdatedAt(timestamp: number): string {
  return new Date(timestamp).toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '/admin';
  const { dataset, isLoading, refresh } = useAdminData();

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-4 py-6 sm:px-8">
      <div className="flex flex-col gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-[var(--text-ink)] sm:text-2xl">
              Quản trị KT-Learning
            </h1>
            {dataset?.fetchedAt ? (
              <p className="mt-1 text-xs font-medium text-[var(--text-muted)]">
                Cập nhật lúc: {formatUpdatedAt(dataset.fetchedAt)}
              </p>
            ) : (
              <p className="mt-1 text-xs font-medium text-[var(--text-muted)]">
                {isLoading ? 'Đang tải dữ liệu...' : 'Chưa có dữ liệu'}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => void refresh()}
            disabled={isLoading}
            className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-semibold text-[var(--text-ink)] transition hover:border-[var(--border-strong)] disabled:cursor-not-allowed disabled:opacity-60 sm:self-auto"
          >
            <RefreshCw
              className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Làm mới dữ liệu</span>
          </button>
        </div>

        <nav
          aria-label="Điều hướng quản trị"
          className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border-subtle)] pt-4"
        >
          {ADMIN_TABS.map(({ href, label, icon: Icon, exact }) => {
            const isActive = exact
              ? pathname === href
              : pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                  isActive
                    ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                    : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-ink)]'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div>{children}</div>
    </div>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = useProgressStore((state) => state.user);
  const isAuthLoading = useProgressStore((state) => state.isAuthLoading);

  if (isAuthLoading) {
    return (
      <div className="mx-auto flex min-h-[50vh] w-full max-w-md flex-col items-center justify-center px-4 py-12 text-center">
        <div className="flex w-full flex-col items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-8">
          <Loader2
            className="h-6 w-6 animate-spin text-[var(--accent-blue)]"
            aria-hidden="true"
          />
          <p className="text-sm font-medium text-[var(--text-muted)]">
            Đang kiểm tra quyền truy cập...
          </p>
        </div>
      </div>
    );
  }

  if (!user?.isAdmin) {
    return (
      <div className="mx-auto flex min-h-[50vh] w-full max-w-md flex-col items-center justify-center px-4 py-12 text-center">
        <div className="flex w-full flex-col items-center gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-8">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-rose-soft)] text-[var(--accent-rose)]">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="space-y-1.5">
            <h1 className="text-lg font-extrabold text-[var(--text-ink)]">
              Bạn không có quyền truy cập trang quản trị
            </h1>
            <p className="text-sm text-[var(--text-muted)]">
              Khu vực này chỉ dành cho tài khoản quản trị viên của KT-Learning.
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-blue)] px-4 py-2 text-sm font-semibold text-white [[data-theme=dark]_&]:text-slate-950 transition hover:brightness-110"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Quay về trang chủ</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <AdminDataProvider>
      <AdminShell>{children}</AdminShell>
    </AdminDataProvider>
  );
}
