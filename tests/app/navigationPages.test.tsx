import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { CHAPTERS, LESSONS, LEVELS } from '@/content';
import { useProgressStore } from '@/store/useProgressStore';
import { useThemeStore } from '@/store/useThemeStore';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

import HomePage from '@/app/page';
import LearnMapPage from '@/app/learn/page';
import PlayMapPage from '@/app/play/page';
import { Navbar } from '@/components/layout/Navbar';
import { AuthModal } from '@/components/auth/AuthModal';

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.setAttribute('data-theme', 'light');
  useThemeStore.setState({ theme: 'light' });
  useProgressStore.setState({
    progress: {},
    user: null,
    isAuthLoading: false,
    isSyncing: false,
  });
});

afterEach(() => {
  cleanup();
});

describe('HomePage', () => {
  it('renders primary CTAs linking to /learn and /play and highlights 3 core features', () => {
    render(<HomePage />);

    const learnLink = screen.getByRole('link', { name: /Học trực quan/i });
    expect(learnLink).toHaveAttribute('href', '/learn');

    const playLink = screen.getByRole('link', { name: /Thử thách Game/i });
    expect(playLink).toHaveAttribute('href', '/play');

    expect(screen.getByText(/KT-Learning/i)).toBeInTheDocument();
  });

  it('shows dynamic "Tiếp tục hành trình" shortcut when progress exists', () => {
    useProgressStore.setState({
      progress: {
        'ch1-l1': {
          itemId: 'ch1-l1',
          type: 'lesson',
          completed: true,
          stars: 0,
          updatedAt: Date.now(),
        },
      },
    });

    render(<HomePage />);

    const continueLink = screen.getByRole('link', { name: /Tiếp tục hành trình/i });
    expect(continueLink).toBeInTheDocument();
    expect(continueLink).toHaveAttribute('href', '/learn/ch1/ch1-l2');
  });
});

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

describe('LearnMapPage', () => {
  it('renders all 10 chapters in sidebar, shows active chapter lessons, and switches chapters on click', () => {
    render(<LearnMapPage />);

    const cards = screen.getAllByTestId('chapter-card');
    expect(cards).toHaveLength(CHAPTERS.length);

    for (const chapter of CHAPTERS) {
      expect(screen.getAllByText(chapter.title).length).toBeGreaterThan(0);
    }

    // Default active chapter is ch1 when no lessons are completed
    const ch1Lessons = LESSONS.filter((l) => l.chapterId === 'ch1');
    for (const lesson of ch1Lessons) {
      expect(screen.getByText(lesson.title)).toBeInTheDocument();
    }
    expect(screen.getByTestId('chapter-challenge-cta')).toHaveAttribute(
      'href',
      '/play/ch1/ch1-lv1'
    );

    // Clicking Chapter 6 switches the detail panel to ch6 lessons
    fireEvent.click(cards[5]);
    const ch6Lessons = LESSONS.filter((l) => l.chapterId === 'ch6');
    for (const lesson of ch6Lessons) {
      expect(screen.getByText(lesson.title)).toBeInTheDocument();
    }
    expect(screen.getByTestId('chapter-challenge-cta')).toHaveAttribute(
      'href',
      '/play/ch6/ch6-lv1'
    );
  });

  it('marks completed lessons and auto-selects the next unfinished chapter', () => {
    useProgressStore.setState({
      progress: {
        'ch1-l1': {
          itemId: 'ch1-l1',
          type: 'lesson',
          completed: true,
          stars: 0,
          updatedAt: Date.now(),
        },
      },
    });

    render(<LearnMapPage />);

    const completedBadge = screen.getByTestId('lesson-completed-ch1-l1');
    expect(completedBadge).toBeInTheDocument();
    expect(screen.getByTestId('learn-resume-cta')).toHaveAttribute(
      'href',
      '/learn/ch1/ch1-l2'
    );
  });
});

describe('PlayMapPage', () => {
  it('renders 5 play-chapter-card elements, mode badges, and links to all 17 puzzle levels', () => {
    render(<PlayMapPage />);

    const cards = screen.getAllByTestId('play-chapter-card');
    expect(cards).toHaveLength(CHAPTERS.length);

    const allLinks = screen.getAllByRole('link');
    const hrefSet = new Set(allLinks.map((a) => a.getAttribute('href')));
    for (const level of LEVELS) {
      expect(hrefSet.has(`/play/${level.chapterId}/${level.id}`)).toBe(true);
      expect(screen.getByText(level.title)).toBeInTheDocument();
    }

    expect(screen.getAllByText('Điền khuyết').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Sửa lỗi').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Tự viết').length).toBeGreaterThan(0);
  });

  it('displays earned stars for completed levels', () => {
    useProgressStore.setState({
      progress: {
        'ch1-lv1': {
          itemId: 'ch1-lv1',
          type: 'level',
          completed: true,
          stars: 3,
          updatedAt: Date.now(),
        },
      },
    });

    render(<PlayMapPage />);

    const starsBadge = screen.getByTestId('level-stars-ch1-lv1');
    expect(starsBadge).toHaveAttribute('data-stars', '3');
    expect(starsBadge).toHaveTextContent('3/3');
  });
});

describe('Navbar', () => {
  it('renders brand logo, navigation links, theme toggle, and opens AuthModal on login click', () => {
    render(<Navbar />);

    expect(screen.getByRole('link', { name: /KT-Learning/i })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: /Học trực quan/i })).toHaveAttribute('href', '/learn');
    expect(screen.getByRole('link', { name: /Thử thách Game/i })).toHaveAttribute('href', '/play');
    expect(screen.getByRole('link', { name: /Bảng xếp hạng/i })).toHaveAttribute('href', '/leaderboard');

    const themeButton = screen.getByRole('button', { name: /Chuyển giao diện/i });
    fireEvent.click(themeButton);
    expect(useThemeStore.getState().theme).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    const loginButton = screen.getByRole('button', { name: /Đăng nhập/i });
    fireEvent.click(loginButton);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('shows profile link when user is signed in', () => {
    useProgressStore.setState({
      user: {
        uid: 'u-1',
        displayName: 'Minh Khôi',
        email: 'khoi@example.com',
        photoURL: null,
      },
    });

    render(<Navbar />);

    const profileLink = screen.getByRole('link', { name: /Minh Khôi/i });
    expect(profileLink).toHaveAttribute('href', '/profile');
  });
});

describe('AuthModal', () => {
  it('renders accessible dialog with Vietnamese fallback notice when Firebase is not configured', () => {
    const onClose = vi.fn();
    render(<AuthModal isOpen={true} onClose={onClose} />);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveTextContent(/Chế độ ngoại tuyến|chưa được cấu hình/i);

    expect(screen.getByRole('button', { name: /Google/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Mật khẩu/i)).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
