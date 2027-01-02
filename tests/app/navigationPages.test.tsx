import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { CHAPTERS, LESSONS, LEVELS } from '@/content';
import { CodeEditor } from '@/components/editor/CodeEditor';
import { useProgressStore } from '@/store/useProgressStore';
import { useThemeStore } from '@/store/useThemeStore';

vi.mock('next/dynamic', () => ({
  default: (loader: () => Promise<unknown>) => {
    const src = loader.toString();
    if (src.includes('CodeEditor')) return CodeEditor;
    return () => null;
  },
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

vi.mock('@/lib/firebase/challenges', () => ({
  fetchPublishedChallenges: vi.fn(async () => []),
  fetchChallengeLeaderboard: vi.fn(async () => []),
  fetchMyChallengeProgress: vi.fn(async () => ({})),
}));

import HomePage from '@/app/page';
import LearnMapPage from '@/app/learn/page';
import PlayMapPage from '@/app/play/page';
import { Navbar } from '@/components/layout/Navbar';
import { AuthModal } from '@/components/auth/AuthModal';

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, '', '/');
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

describe('LearnPage (Unified Hub)', () => {
  it('renders grouped 10-chapter sidebar, shows core theory upfront, and switches lessons in-memory on click', () => {
    render(<LearnMapPage />);

    const sidebar = screen.getByTestId('learn-sidebar-desktop');
    expect(within(sidebar).getByText(/Chặng 1/i)).toBeInTheDocument();
    expect(within(sidebar).getByText(/Chặng 2/i)).toBeInTheDocument();
    expect(within(sidebar).getByText(/Chặng 3/i)).toBeInTheDocument();

    for (const chapter of CHAPTERS) {
      expect(screen.getByTestId(`sidebar-chapter-${chapter.id}`)).toBeInTheDocument();
    }

    // Core theory panel is visible immediately on load for ch1-l1
    const panel = screen.getByTestId('core-theory-panel');
    expect(panel).toBeInTheDocument();
    expect(within(panel).getByText(LESSONS[0].goalVi)).toBeInTheDocument();
    expect(within(sidebar).getByTestId('chapter-challenge-cta')).toHaveAttribute(
      'href',
      '/play/ch1/ch1-lv1'
    );

    // Expanding Chapter 6 and clicking its first lesson switches immediately in-memory
    fireEvent.click(screen.getByTestId('sidebar-chapter-ch6'));
    const ch6First = LESSONS.find((l) => l.chapterId === 'ch6')!;
    fireEvent.click(within(sidebar).getByRole('button', { name: new RegExp(escapeRegex(ch6First.title)) }));
    expect(screen.getByRole('heading', { level: 1, name: ch6First.title })).toBeInTheDocument();
    expect(within(screen.getByTestId('core-theory-panel')).getByText(ch6First.goalVi)).toBeInTheDocument();
  });

  it('marks completed lessons in sidebar and auto-loads the next unfinished lesson', () => {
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

    expect(screen.getByTestId('lesson-completed-ch1-l1')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: LESSONS[1].title })).toBeInTheDocument();
  });

  it('supports accent-insensitive lesson search inside the grouped sidebar', () => {
    render(<LearnMapPage />);

    const searchInput = screen.getByLabelText(/Tìm kiếm bài lý thuyết/i);
    fireEvent.change(searchInput, { target: { value: 'de quy' } });

    const results = screen.getByTestId('learn-sidebar-search-results');
    expect(results).toHaveTextContent(/Đệ quy/i);

    fireEvent.click(within(results).getByRole('button', { name: /Xóa lọc/i }));
    expect(screen.queryByTestId('learn-sidebar-search-results')).not.toBeInTheDocument();
    expect(screen.getByTestId('sidebar-chapter-ch1')).toBeInTheDocument();
  });
});

describe('PlayMapPage (2.5D Game Overworld)', () => {
  it('renders 10 island buttons, interactive 2.5D overworld map, mission briefing card, and switches nodes & islands', () => {
    render(<PlayMapPage />);

    const islands = screen.getAllByTestId('play-chapter-card');
    expect(islands).toHaveLength(CHAPTERS.length);

    const overworld = screen.getByTestId('iso-overworld-map');
    expect(overworld).toBeInTheDocument();

    const ch1Levels = LEVELS.filter((l) => l.chapterId === 'ch1');
    for (const lvl of ch1Levels) {
      expect(screen.getByTestId(`overworld-node-${lvl.id}`)).toBeInTheDocument();
    }

    // Default selected level is ch1-lv1 (fill-blank)
    expect(screen.getByTestId('play-mission-cta')).toHaveAttribute(
      'href',
      '/play/ch1/ch1-lv1'
    );
    expect(screen.getByTestId('mission-briefing-card')).toHaveTextContent('Điền khuyết');

    // Click node Màn 2 -> briefing updates to debug level
    fireEvent.click(screen.getByTestId('overworld-node-ch1-lv2'));
    expect(screen.getByTestId('play-mission-cta')).toHaveAttribute(
      'href',
      '/play/ch1/ch1-lv2'
    );
    expect(screen.getByTestId('mission-briefing-card')).toHaveTextContent('Sửa lỗi');

    // Click node Màn 3 -> briefing updates to free level
    fireEvent.click(screen.getByTestId('overworld-node-ch1-lv3'));
    expect(screen.getByTestId('mission-briefing-card')).toHaveTextContent('Tự viết');

    // Click Island 6 -> overworld switches to ch6 levels
    fireEvent.click(islands[5]);
    expect(screen.getByTestId('overworld-node-ch6-lv1')).toBeInTheDocument();
    expect(screen.getByTestId('play-mission-cta')).toHaveAttribute(
      'href',
      '/play/ch6/ch6-lv1'
    );
  });

  it('renders 2 main navigation tabs (campaign islands + Robot challenges) and switches cleanly', async () => {
    render(<PlayMapPage />);

    const chaptersTab = screen.getByRole('tab', { name: /Bản đồ Chiến dịch/i });
    const challengesTab = screen.getByRole('tab', { name: /Thử thách & Bài thi Robot/i });
    expect(chaptersTab).toHaveAttribute('aria-selected', 'true');
    expect(challengesTab).toHaveAttribute('aria-selected', 'false');

    fireEvent.click(challengesTab);
    expect(challengesTab).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByText(/Chinh phục đề thi Python cùng Robot/i)).toBeInTheDocument();
  });

  it('displays earned stars for completed levels when selected on the overworld map', () => {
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

    // Auto-resume targets ch1-lv2; clicking ch1-lv1 node inspects its 3-star trophy
    expect(screen.getByTestId('play-resume-cta')).toHaveAttribute(
      'href',
      '/play/ch1/ch1-lv2'
    );
    fireEvent.click(screen.getByTestId('overworld-node-ch1-lv1'));
    const starsBadge = screen.getByTestId('level-stars-ch1-lv1');
    expect(starsBadge).toHaveAttribute('data-stars', '3');
    expect(starsBadge).toHaveTextContent('3/3');
  });
});

describe('Navbar', () => {
  it('renders brand logo, navigation links, theme toggle, and opens AuthModal on login click', () => {
    render(<Navbar />);

    expect(screen.getByRole('link', { name: /KT-Learning/i })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: /Lý thuyết/i })).toHaveAttribute('href', '/learn');
    expect(screen.getByRole('link', { name: /Thực hành & Bài thi/i })).toHaveAttribute('href', '/play');
    expect(screen.queryByRole('link', { name: /Đấu trường Robot/i })).not.toBeInTheDocument();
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
