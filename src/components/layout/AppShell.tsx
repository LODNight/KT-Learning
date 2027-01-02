'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Navbar } from '@/components/layout/Navbar';
import { isFirebaseConfigured } from '@/lib/firebase/env';
import { useProgressStore } from '@/store/useProgressStore';
import { useThemeStore } from '@/store/useThemeStore';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '';
  const isFocusWorkspace =
    pathname === '/learn' ||
    /^\/(learn|play)\/[^/]+\/[^/]+/.test(pathname) ||
    /^\/challenges\/[^/]+$/.test(pathname);
  const hydrateTheme = useThemeStore((state) => state.hydrateTheme);
  const hydrateFromLocal = useProgressStore((state) => state.hydrateFromLocal);
  const syncOnLogin = useProgressStore((state) => state.syncOnLogin);
  const clearUser = useProgressStore((state) => state.clearUser);

  useEffect(() => {
    hydrateTheme();
    hydrateFromLocal();

    if (!isFirebaseConfigured) {
      clearUser();
      return;
    }

    let active = true;
    let unsubscribe = () => {};

    void import('@/lib/firebase/auth').then(({ subscribeAuthState }) => {
      if (!active) return;
      unsubscribe = subscribeAuthState((fbUser) => {
        if (fbUser) {
          void syncOnLogin(fbUser);
        } else {
          clearUser();
        }
      });
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [clearUser, hydrateFromLocal, hydrateTheme, syncOnLogin]);

  if (isFocusWorkspace) {
    return (
      <div className="flex h-dvh flex-col overflow-hidden bg-[var(--bg-surface)] text-[var(--text-ink)]">
        {children}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-surface)] text-[var(--text-ink)]">
      <Navbar />
      <div className="flex-1">{children}</div>
      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 py-6 text-xs text-[var(--text-muted)]">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-3 px-4 sm:flex-row sm:px-8">
          <p>
            <strong className="text-[var(--text-ink)]">KT-Learning</strong> — Phòng thí nghiệm Python 2.5D trực quan cho người mới bắt đầu.
          </p>
          <div className="flex items-center gap-4 font-medium">
            <Link href="/learn" className="hover:text-[var(--text-ink)]">
              Lộ trình học
            </Link>
            <Link href="/play" className="hover:text-[var(--text-ink)]">
              Giải đố Robot
            </Link>
            <Link href="/leaderboard" className="hover:text-[var(--text-ink)]">
              Bảng xếp hạng
            </Link>
            <Link href="/profile" className="hover:text-[var(--text-ink)]">
              Hồ sơ
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
