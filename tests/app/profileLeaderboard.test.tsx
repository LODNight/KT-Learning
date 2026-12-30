import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CHAPTERS } from '@/content';
import { LESSON_CATALOG } from '@/content/catalog';
import { useProgressStore } from '@/store/useProgressStore';
import { MAX_MVP_LEVELS, MAX_MVP_STARS } from '@/types/progress';

const mockState = vi.hoisted(() => ({
  firebaseConfigured: true,
  fetchLeaderboard: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/profile',
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

vi.mock('@/lib/firebase/env', () => ({
  get isFirebaseConfigured() {
    return mockState.firebaseConfigured;
  },
}));

vi.mock('@/lib/firebase/config', () => ({
  get isFirebaseConfigured() {
    return mockState.firebaseConfigured;
  },
  getFirebaseAuth: () => null,
  getFirebaseDb: () => null,
}));

vi.mock('@/lib/firebase/progressSync', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/firebase/progressSync')>();
  return {
    ...actual,
    fetchLeaderboard: (...args: Parameters<typeof actual.fetchLeaderboard>) =>
      mockState.fetchLeaderboard(...args),
  };
});

import ProfilePage from '@/app/profile/page';
import LeaderboardPage from '@/app/leaderboard/page';

beforeEach(() => {
  window.localStorage.clear();
  mockState.firebaseConfigured = true;
  mockState.fetchLeaderboard.mockReset();
  mockState.fetchLeaderboard.mockResolvedValue([]);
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

describe('ProfilePage', () => {
  it('renders Hồ sơ học tập, guest banner, totals, 5-chapter progress breakdown, and Export/Import buttons', () => {
    useProgressStore.setState({
      progress: {
        'ch1-l1': {
          itemId: 'ch1-l1',
          type: 'lesson',
          completed: true,
          stars: 0,
          updatedAt: 1000,
        },
        'ch1-l2': {
          itemId: 'ch1-l2',
          type: 'lesson',
          completed: true,
          stars: 0,
          updatedAt: 1001,
        },
        'ch1-lv1': {
          itemId: 'ch1-lv1',
          type: 'level',
          completed: true,
          stars: 3,
          updatedAt: 1002,
        },
      },
    });

    render(<ProfilePage />);

    expect(
      screen.getByRole('heading', { name: /Hồ sơ học tập/i })
    ).toBeInTheDocument();

    // Guest banner with sign-in hint
    expect(screen.getByText(/Chế độ khách/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Đăng nhập/i })).toBeInTheDocument();

    // Totals summary
    expect(screen.getByText(new RegExp(`3\\s*/\\s*${MAX_MVP_STARS}`))).toBeInTheDocument();
    expect(
      screen.getByText(new RegExp(`2\\s*/\\s*${LESSON_CATALOG.length}`))
    ).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`1\\s*/\\s*${MAX_MVP_LEVELS}`))).toBeInTheDocument();

    // 5-chapter progress breakdown
    const chapterCards = screen.getAllByTestId('profile-chapter-card');
    expect(chapterCards).toHaveLength(CHAPTERS.length);
    for (const chapter of CHAPTERS) {
      expect(screen.getByText(chapter.title)).toBeInTheDocument();
    }

    // Export / Import buttons
    expect(
      screen.getByRole('button', { name: /Xuất tiến độ JSON/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Nhập tiến độ JSON/i })
    ).toBeInTheDocument();
  });

  it('shows signed-in user identity and imports valid JSON progress', async () => {
    useProgressStore.setState({
      user: {
        uid: 'user-123',
        displayName: 'Minh Khôi',
        email: 'khoi@example.com',
        photoURL: null,
      },
    });

    render(<ProfilePage />);

    expect(screen.getByText('Minh Khôi')).toBeInTheDocument();
    expect(screen.getByText('khoi@example.com')).toBeInTheDocument();

    const fileInput = screen.getByTestId('import-progress-input') as HTMLInputElement;
    const payload = JSON.stringify({
      'ch2-lv1': {
        itemId: 'ch2-lv1',
        type: 'level',
        completed: true,
        stars: 2,
        updatedAt: 2000,
      },
    });
    const file = new File([payload], 'kt-progress.json', {
      type: 'application/json',
    });

    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(screen.getByText(/Đã nhập thành công/i)).toBeInTheDocument();
    });
    expect(useProgressStore.getState().progress['ch2-lv1']?.stars).toBe(2);
  });

  it('exports progress JSON when Export button is clicked', () => {
    const createObjectURL = vi.fn(() => 'blob:kt-progress');
    const revokeObjectURL = vi.fn();
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});
    Object.defineProperty(URL, 'createObjectURL', {
      value: createObjectURL,
      writable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: revokeObjectURL,
      writable: true,
    });

    render(<ProfilePage />);

    const exportBtn = screen.getByRole('button', { name: /Xuất tiến độ JSON/i });
    fireEvent.click(exportBtn);

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Đã tải xuống tệp sao lưu/i)).toBeInTheDocument();
    clickSpy.mockRestore();
  });
});

describe('LeaderboardPage', () => {
  it('renders Bảng xếp hạng and ranked learners from fetchLeaderboard with medals and current user highlight', async () => {
    mockState.fetchLeaderboard.mockResolvedValue([
      {
        uid: 'u1',
        displayName: 'Minh Anh',
        photoURL: null,
        totalStars: 45,
        completedLevels: 15,
        updatedAt: 1000,
      },
      {
        uid: 'u2',
        displayName: 'Hoàng Nam',
        photoURL: null,
        totalStars: 38,
        completedLevels: 13,
        updatedAt: 1100,
      },
      {
        uid: 'u3',
        displayName: 'Lan Chi',
        photoURL: null,
        totalStars: 30,
        completedLevels: 10,
        updatedAt: 1200,
      },
      {
        uid: 'u4',
        displayName: 'Tuấn Kiệt',
        photoURL: null,
        totalStars: 18,
        completedLevels: 6,
        updatedAt: 1300,
      },
    ]);

    useProgressStore.setState({
      user: {
        uid: 'u2',
        displayName: 'Hoàng Nam',
        photoURL: null,
      },
    });

    render(<LeaderboardPage />);

    expect(
      screen.getByRole('heading', { name: /Bảng xếp hạng/i })
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Minh Anh')).toBeInTheDocument();
    });

    expect(mockState.fetchLeaderboard).toHaveBeenCalledWith(20);
    expect(screen.getByText(/45/)).toBeInTheDocument();
    expect(screen.getByText(/15/)).toBeInTheDocument();
    expect(screen.getByText('Hoàng Nam')).toBeInTheDocument();
    expect(screen.getByText('Lan Chi')).toBeInTheDocument();
    expect(screen.getByText('Tuấn Kiệt')).toBeInTheDocument();

    // Current user badge / highlight
    const currentRow = screen.getByTestId('leaderboard-row-u2');
    expect(currentRow).toHaveAttribute('data-current-user', 'true');
    expect(screen.getByText('Bạn')).toBeInTheDocument();

    // Top 3 medal indicators
    expect(screen.getByTestId('rank-medal-1')).toBeInTheDocument();
    expect(screen.getByTestId('rank-medal-2')).toBeInTheDocument();
    expect(screen.getByTestId('rank-medal-3')).toBeInTheDocument();
  });

  it('shows friendly Vietnamese offline state when Firebase is not configured', async () => {
    mockState.firebaseConfigured = false;

    render(<LeaderboardPage />);

    await waitFor(() => {
      expect(screen.getByText(/Chế độ ngoại tuyến/i)).toBeInTheDocument();
    });
    expect(mockState.fetchLeaderboard).not.toHaveBeenCalled();
  });

  it('shows friendly Vietnamese empty state when leaderboard has no entries yet', async () => {
    mockState.firebaseConfigured = true;
    mockState.fetchLeaderboard.mockResolvedValue([]);

    render(<LeaderboardPage />);

    await waitFor(() => {
      expect(screen.getByText(/Chưa có học viên nào trên bảng xếp hạng/i)).toBeInTheDocument();
    });
  });
});
