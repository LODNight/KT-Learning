import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { CHAPTERS, LESSONS, LEVELS } from '@/content/index';
import type { AdminDataset } from '@/lib/firebase/adminData';
import { useProgressStore } from '@/store/useProgressStore';

const mockState = vi.hoisted(() => ({
  fetchAdminDataset: vi.fn<() => Promise<AdminDataset>>(),
  pathname: '/admin',
  params: {} as Record<string, string>,
  push: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => mockState.pathname,
  useParams: () => mockState.params,
  useRouter: () => ({
    push: mockState.push,
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

vi.mock('@/lib/firebase/adminData', () => ({
  fetchAdminDataset: () => mockState.fetchAdminDataset(),
}));

import AdminLayout from '@/app/admin/layout';
import AdminOverviewPage from '@/app/admin/page';
import AdminLevelsPage from '@/app/admin/levels/page';
import AdminUsersPage from '@/app/admin/users/page';
import AdminUserDetailPage from '@/app/admin/users/[uid]/page';

const DAY_MS = 86_400_000;

function makeSampleDataset(): AdminDataset {
  const now = Date.now();
  const ch1Levels = LEVELS.filter((l) => l.chapterId === 'ch1');
  const ch2Levels = LEVELS.filter((l) => l.chapterId === 'ch2');
  const ch1Lessons = LESSONS.filter((l) => l.chapterId === 'ch1');

  const easyLevel = ch1Levels[0];
  const stuckLevel = ch1Levels[1];
  const legacyLevel = ch2Levels[0];
  const lesson1 = ch1Lessons[0];

  return {
    fetchedAt: now,
    users: [
      {
        uid: 'u-1',
        displayName: 'Nguyễn An',
        email: 'an@example.com',
        photoURL: null,
        createdAt: now - 20 * DAY_MS,
        updatedAt: now - 1 * DAY_MS,
      },
      {
        uid: 'u-2',
        displayName: 'Trần Bình',
        email: 'binh@school.vn',
        photoURL: null,
        createdAt: now - 15 * DAY_MS,
        updatedAt: now - 12 * DAY_MS,
      },
    ],
    progress: [
      {
        uid: 'u-1',
        itemId: lesson1.id,
        type: 'lesson',
        completed: true,
        stars: 0,
        updatedAt: now - 2 * DAY_MS,
      },
      {
        uid: 'u-1',
        itemId: easyLevel.id,
        type: 'level',
        completed: true,
        stars: 3,
        bestCode: 'x = 5\nprint(x)',
        attempts: 1,
        failedAttempts: 0,
        hintsUsed: 0,
        updatedAt: now - 1 * DAY_MS,
      },
      {
        uid: 'u-1',
        itemId: stuckLevel.id,
        type: 'level',
        completed: false,
        stars: 0,
        bestCode: 'move()',
        attempts: 6,
        failedAttempts: 5,
        hintsUsed: 2,
        lastError: 'NameError: x is not defined',
        updatedAt: now - 1 * DAY_MS,
      },
      {
        uid: 'u-2',
        itemId: stuckLevel.id,
        type: 'level',
        completed: false,
        stars: 0,
        attempts: 4,
        failedAttempts: 3,
        hintsUsed: 1,
        lastError: 'NameError: x is not defined',
        updatedAt: now - 12 * DAY_MS,
      },
      // Legacy record without telemetry fields (attempts/failedAttempts/hintsUsed/lastError)
      {
        uid: 'u-2',
        itemId: legacyLevel.id,
        type: 'level',
        completed: true,
        stars: 2,
        updatedAt: now - 40 * DAY_MS,
      },
    ],
  };
}

function setAdminUser(isAdmin: boolean) {
  useProgressStore.setState({
    user: {
      uid: isAdmin ? 'admin-1' : 'learner-1',
      displayName: isAdmin ? 'Admin' : 'Learner',
      email: isAdmin ? 'admin@example.com' : 'learner@example.com',
      photoURL: null,
      isAdmin,
    },
    isAuthLoading: false,
    isSyncing: false,
    progress: {},
  });
}

beforeEach(() => {
  mockState.fetchAdminDataset.mockReset();
  mockState.pathname = '/admin';
  mockState.params = {};
  mockState.push.mockReset();
  useProgressStore.setState({
    user: null,
    isAuthLoading: false,
    isSyncing: false,
    progress: {},
  });
});

afterEach(() => {
  cleanup();
});

describe('Admin pages', () => {
  it('blocks non-admin users and never calls fetchAdminDataset', () => {
    setAdminUser(false);
    render(
      <AdminLayout>
        <AdminOverviewPage />
      </AdminLayout>
    );

    expect(screen.getByText(/không có quyền truy cập/i)).toBeInTheDocument();
    expect(mockState.fetchAdminDataset).not.toHaveBeenCalled();
  });

  it('renders KPI counts and all 10 chapter progress bars on /admin for admins', async () => {
    setAdminUser(true);
    mockState.fetchAdminDataset.mockResolvedValue(makeSampleDataset());

    render(
      <AdminLayout>
        <AdminOverviewPage />
      </AdminLayout>
    );

    expect(await screen.findByText('Tổng người học')).toBeInTheDocument();
    expect(screen.getByText('Hoạt động 7 ngày')).toBeInTheDocument();
    expect(screen.getByText('Tổng màn hoàn thành')).toBeInTheDocument();
    expect(screen.getByText('Sao TB/người')).toBeInTheDocument();

    // u-1 completed 1 level (3 stars), u-2 completed 1 legacy level (2 stars) => avg 2.5
    expect(screen.getByText('2.5')).toBeInTheDocument();

    const bars = screen.getAllByRole('progressbar');
    expect(bars).toHaveLength(CHAPTERS.length);
    for (const chapter of CHAPTERS) {
      expect(
        screen.getByText(`Chương ${chapter.order}: ${chapter.title}`)
      ).toBeInTheDocument();
    }
  });

  it('renders stuck level before easier/unopened levels, filters by chapter & timeRange, and shows — for legacy rows', async () => {
    setAdminUser(true);
    const dataset = makeSampleDataset();
    mockState.pathname = '/admin/levels';
    mockState.fetchAdminDataset.mockResolvedValue(dataset);

    const ch1Levels = LEVELS.filter((l) => l.chapterId === 'ch1');
    const ch2Levels = LEVELS.filter((l) => l.chapterId === 'ch2');
    const easyLevel = ch1Levels[0];
    const stuckLevel = ch1Levels[1];
    const legacyLevel = ch2Levels[0];

    render(
      <AdminLayout>
        <AdminLevelsPage />
      </AdminLayout>
    );

    await waitFor(() => {
      expect(screen.getByText(stuckLevel.title)).toBeInTheDocument();
    });

    // Verify stuck-first ordering
    const bodyRows = screen.getAllByRole('row').slice(1);
    const stuckIdx = bodyRows.findIndex((row) =>
      row.textContent?.includes(stuckLevel.id)
    );
    const easyIdx = bodyRows.findIndex((row) =>
      row.textContent?.includes(easyLevel.id)
    );
    expect(stuckIdx).toBeGreaterThanOrEqual(0);
    expect(easyIdx).toBeGreaterThan(stuckIdx);

    // Verify aria-sort on the 5 sortable column headers
    const sortableLabels = ['Mở', 'Qua', 'Tỉ lệ qua', 'Sai TB', 'Gợi ý TB'];
    for (const label of sortableLabels) {
      const btn = screen.getByRole('button', { name: label });
      expect(btn.closest('th')).toHaveAttribute('aria-sort', 'none');
    }
    const passRateBtn = screen.getByRole('button', { name: 'Tỉ lệ qua' });
    fireEvent.click(passRateBtn);
    expect(passRateBtn.closest('th')).toHaveAttribute('aria-sort', 'ascending');
    fireEvent.click(passRateBtn);
    expect(passRateBtn.closest('th')).toHaveAttribute('aria-sort', 'descending');
    expect(screen.getByRole('button', { name: 'Mở' }).closest('th')).toHaveAttribute(
      'aria-sort',
      'none'
    );

    // Filter to chapter 2 (contains legacy level without telemetry)
    const chapterSelect = screen.getByLabelText(/Lọc theo chương/i);
    fireEvent.change(chapterSelect, { target: { value: 'ch2' } });

    const legacyRow = screen
      .getAllByRole('row')
      .slice(1)
      .find((row) => row.textContent?.includes(legacyLevel.id));
    expect(legacyRow).toBeDefined();
    if (legacyRow) {
      const cells = within(legacyRow).getAllByRole('cell');
      // Sai TB (index 5), Gợi ý TB (index 6), Lỗi phổ biến (index 7) are all '—'
      expect(cells[5]).toHaveTextContent('—');
      expect(cells[6]).toHaveTextContent('—');
      expect(cells[7]).toHaveTextContent('—');
    }

    // Legacy level is 40 days old => filtering to 7d yields empty filter message
    fireEvent.click(screen.getByRole('button', { name: '7 ngày' }));
    expect(
      screen.getByText(/Chưa có lượt học nào trong bộ lọc này/i)
    ).toBeInTheDocument();
  });

  it('filters learners on /admin/users by name or email', async () => {
    setAdminUser(true);
    mockState.pathname = '/admin/users';
    mockState.fetchAdminDataset.mockResolvedValue(makeSampleDataset());

    render(
      <AdminLayout>
        <AdminUsersPage />
      </AdminLayout>
    );

    expect(await screen.findByText('Nguyễn An')).toBeInTheDocument();
    expect(screen.getByText('Trần Bình')).toBeInTheDocument();

    const searchInput = screen.getByLabelText(/Tìm theo tên hoặc email/i);
    fireEvent.change(searchInput, { target: { value: 'binh@school.vn' } });

    expect(screen.queryByText('Nguyễn An')).not.toBeInTheDocument();
    expect(screen.getByText('Trần Bình')).toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: 'nguyễn an' } });
    expect(screen.getByText('Nguyễn An')).toBeInTheDocument();
    expect(screen.queryByText('Trần Bình')).not.toBeInTheDocument();
  });

  it('renders bestCode and lastError on /admin/users/[uid] and supports retry on error', async () => {
    setAdminUser(true);
    mockState.pathname = '/admin/users/u-1';
    mockState.params = { uid: 'u-1' };
    mockState.fetchAdminDataset
      .mockRejectedValueOnce(new Error('Lỗi kết nối mạng'))
      .mockResolvedValueOnce(makeSampleDataset());

    render(
      <AdminLayout>
        <AdminUserDetailPage />
      </AdminLayout>
    );

    expect(await screen.findByText('Lỗi kết nối mạng')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));

    expect(await screen.findByText('Nguyễn An')).toBeInTheDocument();
    expect(screen.getByText(/NameError: x is not defined/)).toBeInTheDocument();
    expect(screen.getByText(/x = 5/)).toBeInTheDocument();

    const ch1Lesson1 = LESSONS.filter((l) => l.chapterId === 'ch1')[0];
    const ch1Level1 = LEVELS.filter((l) => l.chapterId === 'ch1')[0];
    const lessonRow = screen.getByText(ch1Lesson1.id).closest('li');
    const levelRow = screen.getByText(ch1Level1.id).closest('li');
    expect(lessonRow).not.toBeNull();
    expect(within(lessonRow!).queryByText(/Lần thử:/)).not.toBeInTheDocument();
    expect(levelRow).not.toBeNull();
    expect(within(levelRow!).getByText(/Lần thử:/)).toBeInTheDocument();
  });
});
