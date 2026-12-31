'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BookOpen,
  Gamepad2,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Shield,
  Star,
  Sun,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { AuthModal } from '@/components/auth/AuthModal';
import { computeTotals } from '@/lib/progressUtils';
import { useProgressStore } from '@/store/useProgressStore';
import { useThemeStore } from '@/store/useThemeStore';
import { MAX_MVP_STARS } from '@/types/progress';

const NAV_ITEMS = [
  { href: '/learn', label: 'Học trực quan', icon: BookOpen },
  { href: '/play', label: 'Thử thách Game', icon: Gamepad2 },
  { href: '/leaderboard', label: 'Bảng xếp hạng', icon: Trophy },
] as const;

export function Navbar() {
  const pathname = usePathname() ?? '/';
  const theme = useThemeStore((state) => state.theme);
  const toggleTheme = useThemeStore((state) => state.toggleTheme);

  const user = useProgressStore((state) => state.user);
  const progress = useProgressStore((state) => state.progress);
  const clearUser = useProgressStore((state) => state.clearUser);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const { totalStars } = computeTotals(progress);

  const handleSignOut = async () => {
    try {
      const { signOutUser } = await import('@/lib/firebase/auth');
      await signOutUser();
    } finally {
      clearUser();
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="group inline-flex items-center gap-2.5 rounded-xl px-1.5 py-1 text-base font-extrabold tracking-tight text-[var(--text-ink)] transition hover:opacity-90"
            >
              <svg
                width="28"
                height="28"
                viewBox="0 0 32 32"
                fill="none"
                aria-hidden="true"
                className="shrink-0 transition-transform duration-200 group-hover:-translate-y-0.5"
              >
                <polygon
                  points="16,3 28,10 16,17 4,10"
                  fill="var(--accent-blue)"
                />
                <polygon
                  points="4,10 16,17 16,29 4,22"
                  fill="var(--accent-amber)"
                />
                <polygon
                  points="16,17 28,10 28,22 16,29"
                  fill="var(--accent-emerald)"
                />
              </svg>
              <span>KT-Learning</span>
            </Link>

            <nav aria-label="Điều hướng chính" className="hidden items-center gap-1 md:flex">
              {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
                const isActive =
                  pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={isActive ? 'page' : undefined}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition ${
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
              {user?.isAdmin === true && (
                <Link
                  href="/admin"
                  aria-current={
                    pathname === '/admin' || pathname.startsWith('/admin/')
                      ? 'page'
                      : undefined
                  }
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                    pathname === '/admin' || pathname.startsWith('/admin/')
                      ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                      : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-ink)]'
                  }`}
                >
                  <Shield className="h-4 w-4" aria-hidden="true" />
                  <span>Admin</span>
                </Link>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {totalStars > 0 && (
              <Link
                href="/play"
                title="Tổng số sao đã đạt"
                className="hidden items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--accent-amber-soft)] px-2.5 py-1 text-xs font-bold text-[var(--accent-amber)] sm:inline-flex"
              >
                <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>
                  {totalStars}/{MAX_MVP_STARS}
                </span>
              </Link>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === 'dark'
                  ? 'Chuyển giao diện sáng'
                  : 'Chuyển giao diện tối'
              }
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-ink)]"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[var(--accent-amber)]" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            {user ? (
              <div className="flex items-center gap-1.5">
                <Link
                  href="/profile"
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm font-semibold text-[var(--text-ink)] transition hover:border-[var(--border-strong)]"
                >
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent-emerald-soft)] text-xs font-bold text-[var(--accent-emerald)]">
                    <User className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span className="max-w-28 truncate">{user.displayName}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  aria-label="Đăng xuất"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] transition hover:text-[var(--accent-rose)]"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-blue)] px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition hover:brightness-110"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>Đăng nhập</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Đóng menu' : 'Mở menu'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] md:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Điều hướng di động"
            className="border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3 md:hidden"
          >
            <div className="flex flex-col gap-1">
              {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
                const isActive =
                  pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition ${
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
              <Link
                href="/profile"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-ink)]"
              >
                <User className="h-4 w-4" aria-hidden="true" />
                <span>Hồ sơ học tập</span>
              </Link>
              {user?.isAdmin === true && (
                <Link
                  href="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={
                    pathname === '/admin' || pathname.startsWith('/admin/')
                      ? 'page'
                      : undefined
                  }
                  className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                    pathname === '/admin' || pathname.startsWith('/admin/')
                      ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                      : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-ink)]'
                  }`}
                >
                  <Shield className="h-4 w-4" aria-hidden="true" />
                  <span>Admin</span>
                </Link>
              )}
            </div>
          </nav>
        )}
      </header>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />
    </>
  );
}
