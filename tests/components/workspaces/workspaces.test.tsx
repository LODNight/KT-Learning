import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { EditorView } from '@codemirror/view';
import { LESSONS, LEVELS } from '@/content';
import { getLessonGuide } from '@/content/lessonGuides';
import { useProgressStore } from '@/store/useProgressStore';
import { useThemeStore } from '@/store/useThemeStore';
import { CodeEditor } from '@/components/editor/CodeEditor';
import { ExecutionVisualizer } from '@/components/visualizer/ExecutionVisualizer';
import { VictoryModal } from '@/components/play/VictoryModal';
import { LessonNavDrawer } from '@/components/workspaces/LessonNavDrawer';

vi.mock('next/dynamic', () => ({
  default: (loader: () => Promise<unknown>) => {
    const src = loader.toString();
    if (src.includes('CodeEditor')) return CodeEditor;
    if (src.includes('ExecutionVisualizer')) return ExecutionVisualizer;
    if (src.includes('VictoryModal')) return VictoryModal;
    if (src.includes('LessonNavDrawer')) return LessonNavDrawer;
    return () => null;
  },
}));

const mockNotFound = vi.fn(() => {
  throw new Error('NEXT_NOT_FOUND');
});

vi.mock('next/navigation', () => ({
  notFound: () => mockNotFound(),
  usePathname: () => '/',
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

import { LearnWorkspace } from '@/components/workspaces/LearnWorkspace';
import { PlayWorkspace } from '@/components/workspaces/PlayWorkspace';
import { HintDrawer } from '@/components/play/HintDrawer';
import LearnLessonPage from '@/app/learn/[chapter]/[lessonId]/page';
import PlayLevelPage from '@/app/play/[chapter]/[levelId]/page';

function getEditorView(container: HTMLElement): EditorView {
  const editorDom = container.querySelector('.cm-editor');
  expect(editorDom).not.toBeNull();
  const view = EditorView.findFromDOM(editorDom as HTMLElement);
  expect(view).not.toBeNull();
  return view!;
}

function setEditorCode(container: HTMLElement, code: string) {
  const view = getEditorView(container);
  act(() => {
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: code },
    });
  });
  return view;
}

beforeEach(() => {
  vi.useFakeTimers();
  mockNotFound.mockClear();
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
  vi.useRealTimers();
});

describe('LearnWorkspace', () => {
  it('opens on ① Kiến thức trọng tâm first, transitions to ② Thực hành 2.5D with starterCode preloaded, runs with step-history select layer, and marks lesson completed', () => {
    const lesson = LESSONS[0];
    const { container } = render(
      <LearnWorkspace lesson={lesson} guide={getLessonGuide(lesson.id)} />
    );

    expect(screen.getByRole('heading', { name: lesson.title })).toBeInTheDocument();
    expect(screen.getByTestId('lesson-guide-view')).toBeInTheDocument();
    expect(screen.getByText(lesson.goalVi)).toBeInTheDocument();

    // Transition to ② Thực hành 2.5D
    fireEvent.click(screen.getByTestId('start-practice-btn'));
    expect(screen.getByTestId('iso-lab-stage')).toHaveAttribute(
      'data-scene-type',
      lesson.sceneType
    );

    // Module 1 preloads starterCode so learners can immediately run and explore 2.5D
    expect(getEditorView(container).state.doc.toString()).toBe(lesson.starterCode);

    fireEvent.click(screen.getByRole('button', { name: /^Chạy$/i }));

    expect(screen.getByTestId('playback-step-indicator')).toHaveTextContent(
      /Bước\s+1\s*\/\s*[1-9]/i
    );
    expect(screen.getByTestId('step-history-select')).toBeInTheDocument();
    expect(screen.getByTestId('step-explanation-banner')).toBeInTheDocument();
    expect(screen.getByTestId('lesson-line-explanation')).toHaveTextContent(
      lesson.lineExplanationsVi[1]
    );
    expect(useProgressStore.getState().progress[lesson.id]?.completed).toBe(true);

    // Jumping via step history <select> layer updates the active step
    fireEvent.change(screen.getByTestId('step-history-select'), { target: { value: '1' } });
    expect(screen.getByTestId('playback-step-indicator')).toHaveTextContent(
      /Bước\s+2\s*\//i
    );
  });

  it('auto-plays steps at Math.round(800 / speed) ms and stops cleanly at the last step', () => {
    const lesson = LESSONS[0];
    render(<LearnWorkspace lesson={lesson} guide={getLessonGuide(lesson.id)} />);

    fireEvent.click(screen.getByTestId('start-practice-btn'));
    fireEvent.click(screen.getByRole('button', { name: '2x' }));
    fireEvent.click(screen.getByRole('button', { name: /^Chạy$/i }));

    expect(screen.getByTestId('playback-step-indicator')).toHaveTextContent(
      /Bước\s+1\s*\//i
    );

    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(screen.getByTestId('playback-step-indicator')).toHaveTextContent(
      /Bước\s+2\s*\//i
    );

    act(() => {
      vi.advanceTimersByTime(10000);
    });

    expect(screen.getByRole('button', { name: /Phát lại/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Bước tiếp/i })).toBeDisabled();
  });

  it('restores starter code on Khôi phục code mẫu, clears on Xóa trắng, and toggles mobile tabs', () => {
    const lesson = LESSONS[0];
    const { container } = render(
      <LearnWorkspace lesson={lesson} guide={getLessonGuide(lesson.id)} />
    );

    fireEvent.click(screen.getByTestId('start-practice-btn'));
    const view = setEditorCode(container, 'x = 999');
    expect(view.state.doc.toString()).toBe('x = 999');

    fireEvent.click(screen.getByRole('button', { name: /Khôi phục code mẫu/i }));
    expect(view.state.doc.toString()).toBe(lesson.starterCode);

    fireEvent.click(screen.getByRole('button', { name: /Xóa trắng/i }));
    expect(view.state.doc.toString()).toBe('');

    const stageTab = screen.getByRole('tab', { name: /Mô hình 2\.5D/i });
    const codeTab = screen.getByRole('tab', { name: /Codebase/i });
    expect(codeTab).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(stageTab);
    expect(stageTab).toHaveAttribute('aria-selected', 'true');
    expect(codeTab).toHaveAttribute('aria-selected', 'false');
  });

  it('opens and closes the slide-over LessonNavDrawer from the Focus Header', () => {
    const lesson = LESSONS[0];
    render(<LearnWorkspace lesson={lesson} guide={getLessonGuide(lesson.id)} />);

    expect(screen.queryByTestId('lesson-nav-drawer')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('workspace-nav-toggle'));

    const drawer = screen.getByTestId('lesson-nav-drawer');
    expect(drawer).toBeInTheDocument();
    expect(within(drawer).getByRole('link', { name: /^Học$/i })).toHaveAttribute(
      'href',
      '/learn'
    );
    expect(within(drawer).getByRole('link', { name: /^Game$/i })).toHaveAttribute(
      'href',
      '/play'
    );
    expect(
      within(drawer).getByRole('link', { name: new RegExp(lesson.title) })
    ).toHaveAttribute('aria-current', 'page');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByTestId('lesson-nav-drawer')).not.toBeInTheDocument();
  });

  it('renders optional predict prompt on ch3-l1 guide and reveals feedback without blocking practice CTA', () => {
    const lesson = LESSONS.find((l) => l.id === 'ch3-l1')!;
    const guide = getLessonGuide(lesson.id)!;
    render(<LearnWorkspace lesson={lesson} guide={guide} />);

    expect(screen.getByTestId('lesson-predict-card')).toBeInTheDocument();
    expect(screen.getByTestId('start-practice-btn')).toBeEnabled();

    fireEvent.click(screen.getByTestId(`predict-option-${guide.predictPrompt!.answerIndex}`));
    expect(screen.getByTestId('predict-feedback')).toHaveTextContent(/Chính xác/i);
  });
});

describe('PlayWorkspace', () => {
  it('starts completely empty with zero locked lines and reveals hints in the Gợi ý layer', () => {
    const level = LEVELS[0];
    const { container } = render(<PlayWorkspace level={level} />);

    expect(screen.getByRole('heading', { name: level.title })).toBeInTheDocument();
    expect(screen.getByTestId('iso-puzzle-stage')).toBeInTheDocument();
    expect(getEditorView(container).state.doc.toString()).toBe('');

    // Robot command cheat-chips bar
    expect(screen.getByTestId('robot-command-chips')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('cmd-chip-pick'));
    expect(screen.getByTestId('cmd-chip-description')).toHaveTextContent(/Nhặt tinh thể/i);

    // Open Hints layer from top Focus Header
    fireEvent.click(screen.getByRole('button', { name: /^Gợi ý/i }));
    const hintDrawer = screen.getByTestId('hint-drawer');
    const revealBtn = within(hintDrawer).getByRole('button', { name: /Gợi ý/i });
    expect(screen.queryByText(level.hintsVi[0])).not.toBeInTheDocument();

    fireEvent.click(revealBtn);
    expect(screen.getByText(level.hintsVi[0])).toBeInTheDocument();
    expect(screen.queryByText(level.hintsVi[1])).not.toBeInTheDocument();

    fireEvent.click(revealBtn);
    expect(screen.getByText(level.hintsVi[1])).toBeInTheDocument();
    expect(revealBtn).toBeDisabled();
  });

  it('passes LEVELS[0] when learner types referenceSolution from scratch, records 3 stars, and opens VictoryModal', () => {
    const level = LEVELS[0];
    const { container } = render(
      <PlayWorkspace
        level={level}
        nextLevelHref={`/play/${LEVELS[1].chapterId}/${LEVELS[1].id}`}
      />
    );

    setEditorCode(container, level.referenceSolution);
    fireEvent.click(screen.getByRole('button', { name: /^Chạy$/i }));

    expect(screen.queryByTestId('victory-modal')).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(15000);
    });

    const modal = screen.getByTestId('victory-modal');
    expect(modal).toBeInTheDocument();
    expect(screen.getByTestId('victory-stars')).toHaveAttribute('data-stars', '3');
    expect(screen.getByRole('link', { name: /Màn tiếp theo/i })).toHaveAttribute(
      'href',
      `/play/${LEVELS[1].chapterId}/${LEVELS[1].id}`
    );
    expect(screen.getByRole('button', { name: /Chơi lại/i })).toBeInTheDocument();

    expect(useProgressStore.getState().progress[level.id]?.stars).toBe(3);
    expect(useProgressStore.getState().progress[level.id]?.completed).toBe(true);
  });

  it('deducts 1 star when hints were used and shows failure feedback without passing', () => {
    const level = LEVELS[0];
    const { container } = render(<PlayWorkspace level={level} />);

    // First run empty code (fails)
    fireEvent.click(screen.getByRole('button', { name: /^Chạy$/i }));
    act(() => {
      vi.advanceTimersByTime(15000);
    });

    expect(screen.queryByTestId('victory-modal')).not.toBeInTheDocument();
    expect(screen.getByTestId('evaluation-feedback')).toBeInTheDocument();

    // Open Hints layer and reveal a hint, then type referenceSolution and re-run
    fireEvent.click(screen.getByRole('button', { name: /^Gợi ý/i }));
    const hintDrawer = screen.getByTestId('hint-drawer');
    fireEvent.click(within(hintDrawer).getByRole('button', { name: /Gợi ý/i }));

    setEditorCode(container, level.referenceSolution);
    fireEvent.click(screen.getByRole('button', { name: /^Chạy$/i }));
    act(() => {
      vi.advanceTimersByTime(15000);
    });

    expect(screen.getByTestId('victory-stars')).toHaveAttribute('data-stars', '2');
    expect(useProgressStore.getState().progress[level.id]?.stars).toBe(2);
  });

  it('clears editor to empty on Xóa trắng', () => {
    const freeLevel = LEVELS.find((lvl) => lvl.editorMode === 'free')!;
    const { container } = render(<PlayWorkspace level={freeLevel} />);

    const view = setEditorCode(container, freeLevel.referenceSolution);
    expect(view.state.doc.toString()).toBe(freeLevel.referenceSolution);

    fireEvent.click(screen.getByRole('button', { name: /Xóa trắng/i }));
    expect(view.state.doc.toString()).toBe('');
  });

  it('preloads starterCode on bridge level ch3-lv0 (prefillStarter: true)', () => {
    const bridgeLevel = LEVELS.find((lvl) => lvl.id === 'ch3-lv0')!;
    const { container } = render(<PlayWorkspace level={bridgeLevel} />);
    expect(getEditorView(container).state.doc.toString()).toBe(bridgeLevel.starterCode);
    expect(screen.getByRole('button', { name: /Khôi phục mẫu/i })).toBeInTheDocument();
  });
});

describe('HintDrawer & VictoryModal standalone contracts', () => {
  it('supports HintDrawer reveal callback', () => {
    const onRevealNext = vi.fn();
    render(
      <HintDrawer
        hintsVi={['Gợi ý một', 'Gợi ý hai']}
        revealedCount={1}
        onRevealNext={onRevealNext}
      />
    );

    expect(screen.getByText('Gợi ý một')).toBeInTheDocument();
    expect(screen.queryByText('Gợi ý hai')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Gợi ý/i }));
    expect(onRevealNext).toHaveBeenCalledTimes(1);
  });

  it('supports VictoryModal replay and Escape close', () => {
    const onReplay = vi.fn();
    const onClose = vi.fn();
    render(
      <VictoryModal
        isOpen={true}
        evaluation={{
          passed: true,
          stars: 3,
          reasonsVi: [],
          effectiveLines: 5,
          stepCount: 7,
        }}
        level={LEVELS[0]}
        nextLevelHref={null}
        onReplay={onReplay}
        onClose={onClose}
      />
    );

    expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByRole('link', { name: /Về bản đồ màn chơi/i })).toHaveAttribute(
      'href',
      '/play'
    );
    fireEvent.click(screen.getByRole('button', { name: /Chơi lại/i }));
    expect(onReplay).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('Dynamic route pages', () => {
  it('renders LearnLessonPage for valid lesson and calls notFound() for invalid IDs', async () => {
    const valid = await LearnLessonPage({
      params: Promise.resolve({ chapter: LESSONS[0].chapterId, lessonId: LESSONS[0].id }),
    });
    render(valid);
    expect(screen.getByRole('heading', { name: LESSONS[0].title })).toBeInTheDocument();

    await expect(
      LearnLessonPage({
        params: Promise.resolve({ chapter: 'ch99', lessonId: 'missing' }),
      })
    ).rejects.toThrow('NEXT_NOT_FOUND');
    expect(mockNotFound).toHaveBeenCalledTimes(1);
  });

  it('renders PlayLevelPage for valid level and calls notFound() for invalid IDs', async () => {
    const valid = await PlayLevelPage({
      params: Promise.resolve({ chapter: LEVELS[0].chapterId, levelId: LEVELS[0].id }),
    });
    render(valid);
    expect(screen.getByRole('heading', { name: LEVELS[0].title })).toBeInTheDocument();

    await expect(
      PlayLevelPage({
        params: Promise.resolve({ chapter: 'ch99', levelId: 'missing' }),
      })
    ).rejects.toThrow('NEXT_NOT_FOUND');
    expect(mockNotFound).toHaveBeenCalledTimes(1);
  });
});
