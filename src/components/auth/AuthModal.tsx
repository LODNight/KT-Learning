'use client';

import React, { useEffect, useId, useState } from 'react';
import { CloudOff, LogIn, Mail, Sparkles, UserPlus, X } from 'lucide-react';
import {
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '@/lib/firebase/auth';
import { isFirebaseConfigured } from '@/lib/firebase/config';
import { useProgressStore } from '@/store/useProgressStore';

export interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type AuthTab = 'signin' | 'signup';

function mapAuthErrorVi(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  if (message.includes('auth/invalid-credential') || message.includes('auth/wrong-password')) {
    return 'Email hoặc mật khẩu chưa chính xác. Vui lòng thử lại.';
  }
  if (message.includes('auth/user-not-found')) {
    return 'Chưa tìm thấy tài khoản với email này.';
  }
  if (message.includes('auth/email-already-in-use')) {
    return 'Email này đã được đăng ký trước đó.';
  }
  if (message.includes('auth/weak-password')) {
    return 'Mật khẩu cần ít nhất 6 ký tự.';
  }
  if (message.includes('auth/popup-closed-by-user')) {
    return 'Bạn đã đóng cửa sổ đăng nhập Google.';
  }
  return 'Không thể đăng nhập lúc này. Vui lòng thử lại sau.';
}

export function AuthModal({ isOpen, onClose }: AuthModalProps) {
  const titleId = useId();
  const nameInputId = useId();
  const emailInputId = useId();
  const passwordInputId = useId();

  const syncOnLogin = useProgressStore((state) => state.syncOnLogin);

  const [tab, setTab] = useState<AuthTab>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setErrorMessage(null);
      setPassword('');
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const handleGoogleSignIn = async () => {
    if (!isFirebaseConfigured || submitting) return;
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const profile = await signInWithGoogle();
      await syncOnLogin(profile);
      onClose();
    } catch (err) {
      setErrorMessage(mapAuthErrorVi(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isFirebaseConfigured || submitting) return;

    setErrorMessage(null);
    setSubmitting(true);
    try {
      const profile =
        tab === 'signup'
          ? await signUpWithEmail(email.trim(), password, displayName.trim())
          : await signInWithEmail(email.trim(), password);
      await syncOnLogin(profile);
      onClose();
    } catch (err) {
      setErrorMessage(mapAuthErrorVi(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 text-[var(--text-ink)] shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng hộp thoại đăng nhập"
          className="absolute top-4 right-4 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)] transition hover:text-[var(--text-ink)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="mb-5 pr-8">
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-blue-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-blue)]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Đồng bộ tiến độ &amp; Bảng xếp hạng</span>
          </div>
          <h2 id={titleId} className="text-xl font-bold tracking-tight">
            {tab === 'signin' ? 'Đăng nhập KT-Learning' : 'Tạo tài khoản mới'}
          </h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Lưu sao đạt được, code giải bài và thi đua cùng bạn bè trên mọi thiết bị.
          </p>
        </div>

        {!isFirebaseConfigured && (
          <div
            role="status"
            className="mb-4 flex items-start gap-2.5 rounded-xl border border-[var(--accent-amber)]/35 bg-[var(--accent-amber-soft)] p-3 text-xs leading-relaxed text-[var(--text-ink)]"
          >
            <CloudOff className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-amber)]" aria-hidden="true" />
            <span>
              <strong>Chế độ ngoại tuyến:</strong> Firebase chưa được cấu hình. Tiến độ học và sao của bạn vẫn được tự động lưu an toàn trên trình duyệt này!
            </span>
          </div>
        )}

        <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1">
          <button
            type="button"
            onClick={() => {
              setTab('signin');
              setErrorMessage(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition ${
              tab === 'signin'
                ? 'bg-[var(--bg-elevated)] text-[var(--text-ink)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            <span>Đăng nhập</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('signup');
              setErrorMessage(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition ${
              tab === 'signup'
                ? 'bg-[var(--bg-elevated)] text-[var(--text-ink)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>Đăng ký</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={!isFirebaseConfigured || submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text-ink)] transition hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-55"
        >
          <span
            aria-hidden="true"
            className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent-blue-soft)] text-xs font-bold text-[var(--accent-blue)]"
          >
            G
          </span>
          <span>Tiếp tục với Google</span>
        </button>

        <div className="my-4 flex items-center gap-3 text-xs text-[var(--text-subtle)]">
          <div className="h-px flex-1 bg-[var(--border-subtle)]" />
          <span>hoặc bằng Email</span>
          <div className="h-px flex-1 bg-[var(--border-subtle)]" />
        </div>

        <form onSubmit={handleEmailSubmit} className="space-y-3">
          {tab === 'signup' && (
            <div>
              <label
                htmlFor={nameInputId}
                className="mb-1 block text-xs font-semibold text-[var(--text-muted)]"
              >
                Tên hiển thị
              </label>
              <input
                id={nameInputId}
                type="text"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                placeholder="Ví dụ: Minh Khôi"
                required
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-ink)] outline-none transition focus:border-[var(--accent-blue)]"
              />
            </div>
          )}

          <div>
            <label
              htmlFor={emailInputId}
              className="mb-1 block text-xs font-semibold text-[var(--text-muted)]"
            >
              Email
            </label>
            <input
              id={emailInputId}
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="ban@example.com"
              required
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-ink)] outline-none transition focus:border-[var(--accent-blue)]"
            />
          </div>

          <div>
            <label
              htmlFor={passwordInputId}
              className="mb-1 block text-xs font-semibold text-[var(--text-muted)]"
            >
              Mật khẩu
            </label>
            <input
              id={passwordInputId}
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Ít nhất 6 ký tự"
              minLength={6}
              required
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-ink)] outline-none transition focus:border-[var(--accent-blue)]"
            />
          </div>

          {errorMessage && (
            <p
              role="alert"
              className="rounded-xl border border-[var(--accent-rose)]/30 bg-[var(--accent-rose-soft)] px-3 py-2 text-xs font-medium text-[var(--accent-rose)]"
            >
              {errorMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={!isFirebaseConfigured || submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-blue)] px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-55"
          >
            <Mail className="h-4 w-4" aria-hidden="true" />
            <span>
              {submitting
                ? 'Đang xử lý...'
                : tab === 'signin'
                  ? 'Đăng nhập bằng Email'
                  : 'Đăng ký tài khoản'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
