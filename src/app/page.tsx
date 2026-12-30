'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Cpu,
  Gamepad2,
  Layers,
  Play,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { CHAPTERS, LESSON_CATALOG as LESSONS, LEVEL_CATALOG as LEVELS } from '@/content/catalog';
import { computeTotals } from '@/lib/progressUtils';
import { useProgressStore } from '@/store/useProgressStore';
import { MAX_MVP_LEVELS, MAX_MVP_STARS } from '@/types/progress';

const FEATURE_HIGHLIGHTS = [
  {
    title: 'Chạy từng dòng & Thấy ngay kết quả',
    description:
      'Mỗi lệnh Python được tách thành từng bước rõ ràng: biến số hóa thành khối năng lượng, vòng lặp chạy trên đường ray và Call Stack hiện ngay trước mắt.',
    icon: Layers,
    accentClass: 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]',
  },
  {
    title: 'Điều khiển Robot qua 17 màn giải đố',
    description:
      'Đi từ điền khuyết nhẹ nhàng, sửa lỗi thực tế tới tự viết thuật toán hoàn chỉnh để dẫn Robot nhặt pha lê, mở cổng logic và chạm ô đích.',
    icon: Cpu,
    accentClass: 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]',
  },
  {
    title: 'Học ngay không cần chờ, lưu tiến độ tự động',
    description:
      'Mọi bài học chạy trực tiếp trong trình duyệt. Tiến độ được lưu tức thì trên máy và có thể đồng bộ lên đám mây để ghi danh trên Bảng xếp hạng.',
    icon: Trophy,
    accentClass: 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]',
  },
] as const;

function MiniIsoLabIllustration() {
  return (
    <div className="relative mx-auto w-full max-w-md rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-stage)] p-5 shadow-lg">
      <div className="mb-3 flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[var(--accent-emerald)]" />
          <span>Xưởng Robot 2.5D</span>
        </span>
        <span className="rounded-md bg-[var(--bg-elevated)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-ink)] shadow-2xs">
          move(2) → pick()
        </span>
      </div>

      <svg
        viewBox="0 0 360 250"
        className="h-auto w-full select-none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="hero-glow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent-blue)" stopOpacity="0.18" />
            <stop offset="100%" stopColor="var(--accent-emerald)" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        <ellipse cx="180" cy="145" rx="145" ry="78" fill="url(#hero-glow)" />

        {/* Back-to-front isometric platform tiles */}
        {/* Tile (0,0) */}
        <polygon points="180,58 228,82 180,106 132,82" fill="var(--iso-top)" stroke="var(--border-subtle)" strokeWidth="1.2" />
        <polygon points="132,82 180,106 180,122 132,98" fill="var(--iso-left)" />
        <polygon points="180,106 228,82 228,98 180,122" fill="var(--iso-right)" />

        {/* Tile (1,0) */}
        <polygon points="228,82 276,106 228,130 180,106" fill="var(--iso-top)" stroke="var(--border-subtle)" strokeWidth="1.2" />
        <polygon points="180,106 228,130 228,146 180,122" fill="var(--iso-left)" />
        <polygon points="228,130 276,106 276,122 228,146" fill="var(--iso-right)" />

        {/* Tile (0,1) */}
        <polygon points="132,82 180,106 132,130 84,106" fill="var(--iso-top)" stroke="var(--border-subtle)" strokeWidth="1.2" />
        <polygon points="84,106 132,130 132,146 84,122" fill="var(--iso-left)" />
        <polygon points="132,130 180,106 180,122 132,146" fill="var(--iso-right)" />

        {/* Center Tile (1,1) */}
        <polygon points="180,106 228,130 180,154 132,130" fill="var(--iso-top)" stroke="var(--border-subtle)" strokeWidth="1.2" />
        <polygon points="132,130 180,154 180,174 132,150" fill="var(--iso-left)" />
        <polygon points="180,154 228,130 228,150 180,174" fill="var(--iso-right)" />

        {/* Goal Tile (2,1) */}
        <polygon points="228,130 276,154 228,178 180,154" fill="var(--accent-emerald-soft)" stroke="var(--accent-emerald)" strokeWidth="1.5" />
        <polygon points="180,154 228,178 228,196 180,172" fill="var(--iso-left)" />
        <polygon points="228,178 276,154 276,172 228,196" fill="var(--iso-right)" />

        {/* Front Tile (1,2) */}
        <polygon points="132,130 180,154 132,178 84,154" fill="var(--iso-top)" stroke="var(--border-subtle)" strokeWidth="1.2" />
        <polygon points="84,154 132,178 132,196 84,172" fill="var(--iso-left)" />
        <polygon points="132,178 180,154 180,172 132,196" fill="var(--iso-right)" />

        {/* Variable Energy Cube on (0,1) */}
        <g transform="translate(0, -14)">
          <polygon points="132,76 154,87 132,98 110,87" fill="var(--accent-blue)" />
          <polygon points="110,87 132,98 132,118 110,107" fill="#2563EB" />
          <polygon points="132,98 154,87 154,107 132,118" fill="#1D4ED8" />
          <text
            x="132"
            y="91"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="10"
            fontWeight="700"
            fontFamily="var(--font-mono)"
          >
            x=5
          </text>
        </g>

        {/* Energy Crystal on Goal Tile */}
        <g transform="translate(228, 122)">
          <polygon points="0,-20 12,-4 0,10 -12,-4" fill="var(--accent-amber)" />
          <polygon points="0,-20 12,-4 0,10" fill="#D97706" opacity="0.55" />
          <circle cx="0" cy="-6" r="16" fill="var(--accent-amber)" opacity="0.16" />
        </g>

        {/* Cozy Isometric Robot on Center Tile */}
        <g transform="translate(180, 108)">
          <ellipse cx="0" cy="18" rx="18" ry="8" fill="rgba(15, 23, 42, 0.14)" />
          {/* Body */}
          <polygon points="0,-16 18,-7 0,2 -18,-7" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
          <polygon points="-18,-7 0,2 0,18 -18,9" fill="#CBD5E1" />
          <polygon points="0,2 18,-7 18,9 0,18" fill="#94A3B8" />
          {/* Visor & Eyes */}
          <polygon points="3,-1 15,-7 15,3 3,9" fill="#1E293B" />
          <circle cx="7" cy="2" r="1.7" fill="var(--accent-emerald)" />
          <circle cx="12" cy="0" r="1.7" fill="var(--accent-emerald)" />
          {/* Antenna */}
          <line x1="0" y1="-16" x2="0" y2="-25" stroke="var(--accent-blue)" strokeWidth="2" />
          <circle cx="0" cy="-27" r="3.5" fill="var(--accent-amber)" />
        </g>
      </svg>

      <div className="mt-2 flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs">
        <span className="font-medium text-[var(--text-muted)]">
          Biến <code className="font-mono font-bold text-[var(--accent-blue)]">x = 5</code> đang phát sáng
        </span>
        <span className="font-semibold text-[var(--accent-emerald)]">Sẵn sàng chạy!</span>
      </div>
    </div>
  );
}

export default function HomePage() {
  const progress = useProgressStore((state) => state.progress);
  const { totalStars, completedLevels, completedLessons } = computeTotals(progress);
  const hasProgress = Object.keys(progress).length > 0;

  const continueTarget = useMemo(() => {
    if (!hasProgress) return null;

    const nextLesson = LESSONS.find((lesson) => !progress[lesson.id]?.completed);
    if (nextLesson) {
      return {
        href: `/learn/${nextLesson.chapterId}/${nextLesson.id}`,
        label: `Bài học: ${nextLesson.title}`,
      };
    }

    const nextLevel = LEVELS.find((level) => !progress[level.id]?.completed);
    if (nextLevel) {
      return {
        href: `/play/${nextLevel.chapterId}/${nextLevel.id}`,
        label: `Thử thách: ${nextLevel.title}`,
      };
    }

    return {
      href: '/play',
      label: 'Ôn luyện 17 màn chơi Robot',
    };
  }, [hasProgress, progress]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <section className="grid items-center gap-10 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-blue)] shadow-2xs">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Phòng thí nghiệm Python trực quan 2.5D</span>
          </div>

          <h1 className="text-3xl leading-tight font-extrabold tracking-tight text-[var(--text-ink)] sm:text-5xl">
            Chạm vào từng dòng Python cùng{' '}
            <span className="text-[var(--accent-blue)]">KT-Learning</span>
          </h1>

          <p className="max-w-2xl text-base leading-relaxed text-[var(--text-muted)] sm:text-lg">
            Không còn học vẹt cú pháp khô khan. Quan sát biến số, điều kiện, vòng lặp,
            danh sách và hàm sống dậy trên sân khấu Isometric, rồi tự tay viết code điều
            khiển Robot vượt qua 17 màn giải đố.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/learn"
              className="inline-flex items-center gap-2 rounded-2xl bg-[var(--accent-blue)] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:brightness-110 sm:text-base"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>Học trực quan</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>

            <Link
              href="/play"
              className="inline-flex items-center gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-5 py-3 text-sm font-bold text-[var(--text-ink)] shadow-2xs transition hover:-translate-y-0.5 hover:bg-[var(--bg-subtle)] sm:text-base"
            >
              <Gamepad2 className="h-4 w-4 text-[var(--accent-amber)]" aria-hidden="true" />
              <span>Thử thách Game</span>
            </Link>
          </div>

          {continueTarget && (
            <div className="pt-1">
              <Link
                href={continueTarget.href}
                className="inline-flex items-center gap-3 rounded-2xl border border-[var(--accent-emerald)]/35 bg-[var(--accent-emerald-soft)] px-4 py-2.5 text-sm font-semibold text-[var(--text-ink)] transition hover:brightness-95"
              >
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-[var(--accent-emerald)] text-white">
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                </span>
                <span>
                  <span className="font-bold">Tiếp tục hành trình</span>
                  <span className="ml-2 text-xs text-[var(--text-muted)]">
                    {continueTarget.label}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 text-[var(--accent-emerald)]" aria-hidden="true" />
              </Link>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-6 pt-2 text-sm text-[var(--text-muted)]">
            <div>
              <span className="font-extrabold text-[var(--text-ink)]">{CHAPTERS.length}</span>{' '}
              chương nền tảng
            </div>
            <div>
              <span className="font-extrabold text-[var(--text-ink)]">
                {hasProgress ? `${completedLessons}/${LESSONS.length}` : LESSONS.length}
              </span>{' '}
              bài học trực quan
            </div>
            <div>
              <span className="font-extrabold text-[var(--text-ink)]">
                {hasProgress ? `${completedLevels}/${MAX_MVP_LEVELS}` : MAX_MVP_LEVELS}
              </span>{' '}
              màn giải đố ({totalStars}/{MAX_MVP_STARS} sao)
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <MiniIsoLabIllustration />
        </div>
      </section>

      <section aria-labelledby="features-heading" className="mt-16">
        <div className="mb-6 flex items-center gap-2">
          <Compass className="h-5 w-5 text-[var(--accent-blue)]" aria-hidden="true" />
          <h2 id="features-heading" className="text-xl font-bold tracking-tight sm:text-2xl">
            Vì sao học Python tại đây dễ hiểu hơn?
          </h2>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {FEATURE_HIGHLIGHTS.map(({ title, description, icon: Icon, accentClass }) => (
            <article
              key={title}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 shadow-2xs transition hover:border-[var(--border-strong)]"
            >
              <div
                className={`mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl ${accentClass}`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold text-[var(--text-ink)]">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                {description}
              </p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
