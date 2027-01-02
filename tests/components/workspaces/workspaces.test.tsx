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

import { LearnWorkspace, describeStepChanges } from '@/components/workspaces/LearnWorkspace';
import { PlayWorkspace } from '@/components/workspaces/PlayWorkspace';
import { HintDrawer } from '@/components/play/HintDrawer';
import { LiveStateCard } from '@/components/workspaces/LiveStateCard';
import { LessonStepTimeline } from '@/components/workspaces/LessonStepTimeline';
import { createEmptyWorldState, type TraceStep } from '@/types/trace';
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
  it('immediately renders 2.5D stage, spotlight code-editor, timeline, live-state-card, and Step 1 / N narrative without marking completed on mount', () => {
    const lesson = LESSONS[0];
    const { container } = render(
      <LearnWorkspace lesson={lesson} guide={getLessonGuide(lesson.id)} />
    );

    expect(screen.getByRole('heading', { level: 1, name: lesson.title })).toBeInTheDocument();
    expect(screen.getByTestId('iso-lab-stage')).toHaveAttribute(
      'data-scene-type',
      lesson.sceneType
    );
    expect(screen.getByTestId('code-editor')).toHaveAttribute('data-spotlight', 'true');
    expect(screen.getByTestId('lesson-step-timeline')).toBeInTheDocument();
    expect(screen.getByTestId('live-state-card')).toBeInTheDocument();
    expect(getEditorView(container).state.doc.toString()).toBe(lesson.starterCode);

    // Step 1 / N narrative is visible immediately
    expect(screen.getByTestId('step-narrative-card')).toHaveTextContent(
      /BƯỚC\s+1\s*\/\s*[1-9]/i
    );
    expect(screen.getByTestId('step-narrative-card')).toHaveTextContent(
      lesson.lineExplanationsVi[1]
    );

    // Must NOT mark lesson completed on mount
    expect(useProgressStore.getState().progress[lesson.id]?.completed).toBeFalsy();
  });

  it('steps with ArrowRight / ArrowLeft globally after closing theory dialog, and ignores arrows while focused inside .cm-content', () => {
    const lesson = LESSONS[0];
    const { container } = render(
      <LearnWorkspace lesson={lesson} guide={getLessonGuide(lesson.id)} />
    );

    // Dismiss the upfront theory dialog first
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('core-theory-panel')).not.toBeInTheDocument();

    expect(screen.getByTestId('step-narrative-card')).toHaveTextContent(
      /BƯỚC\s+1\s*\//i
    );

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByTestId('step-narrative-card')).toHaveTextContent(
      /BƯỚC\s+2\s*\//i
    );

    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByTestId('step-narrative-card')).toHaveTextContent(
      /BƯỚC\s+1\s*\//i
    );

    // Focus inside CodeMirror .cm-content should NOT step on ArrowRight
    const cmContent = container.querySelector('.cm-content') as HTMLElement;
    expect(cmContent).not.toBeNull();
    fireEvent.keyDown(cmContent, { key: 'ArrowRight', bubbles: true });
    expect(screen.getByTestId('step-narrative-card')).toHaveTextContent(
      /BƯỚC\s+1\s*\//i
    );
  });

  it('displays core theory as a centered modal dialog on mount, closes via CTA or Escape, and reopens from header', () => {
    const lesson = LESSONS.find((l) => l.id === 'ch3-l1')!;
    const guide = getLessonGuide(lesson.id)!;
    render(<LearnWorkspace lesson={lesson} guide={guide} />);

    // Core theory modal and predict prompt appear immediately on mount
    const dialog = screen.getByTestId('core-theory-panel');
    expect(dialog).toHaveAttribute('role', 'dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(within(dialog).getByText(lesson.goalVi)).toBeInTheDocument();
    expect(within(dialog).getByTestId('lesson-predict-card')).toBeInTheDocument();

    // Predict interaction works directly inside the dialog
    fireEvent.click(
      screen.getByTestId(`predict-option-${guide.predictPrompt!.answerIndex}`)
    );
    expect(screen.getByTestId('predict-feedback')).toHaveTextContent(/Chính xác/i);

    // Primary CTA closes the dialog cleanly
    fireEvent.click(screen.getByTestId('core-theory-start-btn'));
    expect(screen.queryByTestId('core-theory-panel')).not.toBeInTheDocument();

    // Header button reopens it; Escape closes it
    fireEvent.click(screen.getByTestId('core-theory-toggle'));
    expect(screen.getByTestId('core-theory-panel')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('core-theory-panel')).not.toBeInTheDocument();
  });

  it('marks code dirty on edit (data-spotlight="false"), completes on reaching last step after valid Chạy, and shows role="alert" on broken code', () => {
    const lesson = LESSONS[0];
    const { container } = render(
      <LearnWorkspace lesson={lesson} guide={getLessonGuide(lesson.id)} />
    );

    expect(screen.getByTestId('code-editor')).toHaveAttribute('data-spotlight', 'true');
    // No duplicate Chạy button when code matches current trace
    expect(screen.queryByRole('button', { name: /^Chạy$/i })).not.toBeInTheDocument();

    // Editing sets dirty state and reveals Chạy
    setEditorCode(container, 'x = 42\nprint(x)');
    expect(screen.getByTestId('code-editor')).toHaveAttribute('data-spotlight', 'false');

    // Running valid code clears dirty state; completes once playback finishes
    fireEvent.click(screen.getByRole('button', { name: /^Chạy$/i }));
    expect(screen.getByTestId('code-editor')).toHaveAttribute('data-spotlight', 'true');
    expect(useProgressStore.getState().progress[lesson.id]?.completed).toBeFalsy();

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(useProgressStore.getState().progress[lesson.id]?.completed).toBe(true);

    // Running broken code shows role="alert" without crashing
    setEditorCode(container, 'def broken(:');
    fireEvent.click(screen.getByRole('button', { name: /^Chạy$/i }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('marks lesson completed when stepping to the final step and prioritizes nextLessonHref over nextLevelHref in dock', () => {
    const lesson = LESSONS[0];
    render(
      <LearnWorkspace
        lesson={lesson}
        guide={getLessonGuide(lesson.id)}
        nextLessonHref={{ href: '/learn/ch1/ch1-l2', label: 'Bài 2' }}
        nextLevelHref="/play/ch1/ch1-lv1"
      />
    );

    expect(useProgressStore.getState().progress[lesson.id]?.completed).toBeFalsy();

    // Click the last step pill inside the timeline list
    const timeline = screen.getByTestId('lesson-step-timeline');
    const list = timeline.querySelector('ol')!;
    const stepButtons = within(list).getAllByRole('button');
    expect(stepButtons.length).toBeGreaterThan(1);
    expect(within(timeline).getByTestId('dock-next-btn')).toBeInTheDocument();

    fireEvent.click(stepButtons[stepButtons.length - 1]);
    expect(useProgressStore.getState().progress[lesson.id]?.completed).toBe(true);
    expect(within(timeline).getByTestId('dock-next-lesson')).toHaveAttribute(
      'href',
      '/learn/ch1/ch1-l2'
    );
    expect(within(timeline).getByRole('link', { name: /Thực chiến/i })).toHaveAttribute(
      'href',
      '/play/ch1/ch1-lv1'
    );

    // Close the upfront core theory dialog so the end-of-lesson quick-quiz CTA appears on the final step
    fireEvent.click(screen.getByTestId('core-theory-start-btn'));
    const quizCta = screen.getByTestId('lesson-quick-quiz-cta');
    fireEvent.click(quizCta);
    expect(screen.getByTestId('core-theory-panel')).toBeInTheDocument();
    expect(screen.getByTestId('lesson-predict-card')).toBeInTheDocument();
  });

  it('switches to a 1-click preset scenario and re-traces live without dirtying spotlight', () => {
    const lesson = LESSONS[0];
    const guide = getLessonGuide(lesson.id);
    expect(guide?.scenarios?.length).toBeGreaterThan(0);

    const { container } = render(<LearnWorkspace lesson={lesson} guide={guide} />);

    const scenarioBtn = screen.getByTestId('lesson-scenario-0');
    fireEvent.click(scenarioBtn);

    expect(scenarioBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('code-editor')).toHaveAttribute('data-spotlight', 'true');
    expect(container.querySelector('.cm-content')?.textContent).toContain('+ 50');
  });

  it('auto-plays steps at Math.round(800 / speed) ms and stops cleanly at the last step', () => {
    const lesson = LESSONS[0];
    render(<LearnWorkspace lesson={lesson} guide={getLessonGuide(lesson.id)} />);

    const speedBtn = screen.getByTestId('speed-cycle-btn');
    expect(speedBtn).toHaveTextContent('1x');
    fireEvent.click(speedBtn);
    expect(speedBtn).toHaveTextContent('1.5x');
    fireEvent.click(speedBtn);
    expect(speedBtn).toHaveTextContent('2x');

    fireEvent.click(screen.getByRole('button', { name: /^Phát$/i }));

    expect(screen.getByTestId('step-narrative-card')).toHaveTextContent(
      /BƯỚC\s+1\s*\//i
    );

    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(screen.getByTestId('step-narrative-card')).toHaveTextContent(
      /BƯỚC\s+2\s*\//i
    );

    act(() => {
      vi.advanceTimersByTime(10000);
    });

    expect(screen.getByRole('button', { name: /Phát lại/i })).toBeInTheDocument();
    expect(screen.queryByTestId('dock-next-btn')).not.toBeInTheDocument();
  });

  it('restores starter code on Khôi phục code mẫu and clears on Xóa trắng', () => {
    const lesson = LESSONS[0];
    const { container } = render(
      <LearnWorkspace lesson={lesson} guide={getLessonGuide(lesson.id)} />
    );

    const view = setEditorCode(container, 'x = 999');
    expect(view.state.doc.toString()).toBe('x = 999');
    expect(screen.getByTestId('code-editor')).toHaveAttribute('data-spotlight', 'false');

    fireEvent.click(screen.getByRole('button', { name: /Khôi phục code mẫu/i }));
    expect(view.state.doc.toString()).toBe(lesson.starterCode);
    expect(screen.getByTestId('code-editor')).toHaveAttribute('data-spotlight', 'true');

    fireEvent.click(screen.getByRole('button', { name: /Xóa trắng/i }));
    expect(view.state.doc.toString()).toBe('');
  });

  it('renders persistent grouped LearnSidebar and top navigation bar by default on desktop and toggles sidebar via workspace-nav-toggle', () => {
    const lesson = LESSONS[0];
    render(<LearnWorkspace lesson={lesson} guide={getLessonGuide(lesson.id)} />);

    const topNav = screen.getByRole('navigation', { name: /Điều hướng chính/i });
    expect(within(topNav).getByRole('link', { name: /^Game$/i })).toHaveAttribute(
      'href',
      '/play'
    );

    const sidebar = screen.getByTestId('learn-sidebar-desktop');
    expect(sidebar).toBeInTheDocument();
    expect(within(sidebar).getByText(/Chặng 1/i)).toBeInTheDocument();
    expect(within(sidebar).getByText(/Chặng 2/i)).toBeInTheDocument();
    expect(within(sidebar).getByText(/Chặng 3/i)).toBeInTheDocument();
    expect(
      within(sidebar).getByRole('link', { name: new RegExp(lesson.title) })
    ).toHaveAttribute('aria-current', 'page');

    // Toggle sidebar off and back on (jsdom default innerWidth is 1024)
    fireEvent.click(screen.getByTestId('workspace-nav-toggle'));
    expect(screen.queryByTestId('learn-sidebar-desktop')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('workspace-nav-toggle'));
    expect(screen.getByTestId('learn-sidebar-desktop')).toBeInTheDocument();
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
    expect(screen.getByRole('heading', { level: 1, name: LESSONS[0].title })).toBeInTheDocument();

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

function makeTraceStep(overrides: Partial<TraceStep> = {}): TraceStep {
  return {
    stepIndex: 0,
    line: 1,
    event: 'assign',
    explanationVi: 'Gán giá trị cho biến.',
    variables: { global: {} },
    changedVars: [],
    callStack: [],
    output: [],
    worldState: createEmptyWorldState(3, 3),
    ...overrides,
  };
}

describe('describeStepChanges', () => {
  it('lists new (+), updated (~), call, return (−) and print rows, capped at 3', () => {
    const prev = makeTraceStep({ variables: { global: { x: 1 } } });
    expect(
      describeStepChanges(
        prev,
        makeTraceStep({ variables: { global: { x: 5, y: 2 } }, changedVars: ['x', 'y'] })
      )
    ).toEqual([
      { mark: '~', text: 'x: 1 → 5' },
      { mark: '+', text: 'y = 2' },
    ]);

    const frame = { functionName: 'fact', args: { n: 2 }, callLine: 3, locals: {} };
    expect(
      describeStepChanges(prev, makeTraceStep({ variables: { global: { x: 1 } }, callStack: [frame] }))
    ).toEqual([{ mark: '+', text: 'Gọi fact(2)' }]);
    expect(
      describeStepChanges(
        makeTraceStep({ callStack: [frame] }),
        makeTraceStep({ output: ['2'] })
      )
    ).toEqual([
      { mark: '−', text: 'fact(2) trả về xong' },
      { mark: '+', text: 'In ra: 2' },
    ]);

    expect(
      describeStepChanges(
        null,
        makeTraceStep({ variables: { global: { a: 1, b: 2, c: 3, d: 4 } }, changedVars: ['a', 'b', 'c', 'd'] })
      )
    ).toHaveLength(3);
    expect(describeStepChanges(prev, null)).toEqual([]);
  });
});

describe('LiveStateCard', () => {
  it('renders Đang chạy and Đang chờ for callStack, highlights changedVars, and displays latest print output', () => {
    const step = makeTraceStep({
      stepIndex: 2,
      line: 5,
      event: 'print',
      variables: {
        global: { limit: 10 },
        local: { n: 2, total: 6 },
      },
      changedVars: ['total'],
      callStack: [
        { functionName: 'outer', args: { x: 10 }, locals: {}, callLine: 8 },
        { functionName: 'fact', args: { n: 2 }, locals: { n: 2, total: 6 }, callLine: 4 },
      ],
      output: ['Bắt đầu', 'Kết quả: 6'],
    });

    render(<LiveStateCard step={step} />);

    const card = screen.getByTestId('live-state-card');
    expect(card).toBeInTheDocument();

    // Call stack row: top frame vs lower frames
    expect(within(card).getByText(/Đang chạy/i)).toBeInTheDocument();
    expect(within(card).getByText(/fact\(2\)/)).toBeInTheDocument();
    expect(within(card).getByText(/Đang chờ/i)).toBeInTheDocument();
    expect(within(card).getByText(/outer\(10\)/)).toBeInTheDocument();

    // Merged variable chips with data-changed
    const totalChip = within(card).getByText(/total\s*=\s*6/).closest('[data-changed]');
    expect(totalChip).toHaveAttribute('data-changed', 'true');
    const limitChip = within(card).getByText(/limit\s*=\s*10/).closest('[data-changed]');
    expect(limitChip).toHaveAttribute('data-changed', 'false');

    // Latest print output + line count badge
    expect(within(card).getByText('Kết quả: 6')).toBeInTheDocument();
    expect(within(card).getByText(/2\s*dòng/i)).toBeInTheDocument();
  });

  it('renders a calm empty state when step is null or has no variables, stack, or output', () => {
    const { rerender } = render(<LiveStateCard step={null} />);
    expect(screen.getByTestId('live-state-card')).toHaveTextContent(
      'Chưa có biến hoặc kết quả in ở bước này.'
    );

    rerender(<LiveStateCard step={makeTraceStep()} />);
    expect(screen.getByTestId('live-state-card')).toHaveTextContent(
      'Chưa có biến hoặc kết quả in ở bước này.'
    );
  });
});

describe('LessonStepTimeline', () => {
  it('renders numbered step buttons 1..N with aria-current="step", shows ← → chuyển bước hint, and calls onJumpToStep on click', () => {
    const steps = [
      makeTraceStep({ stepIndex: 0, line: 1, explanationVi: 'Bước 1' }),
      makeTraceStep({ stepIndex: 1, line: 2, explanationVi: 'Bước 2' }),
      makeTraceStep({ stepIndex: 2, line: 3, explanationVi: 'Bước 3' }),
    ];
    const onJumpToStep = vi.fn();

    render(
      <LessonStepTimeline
        steps={steps}
        currentStepIndex={1}
        onJumpToStep={onJumpToStep}
      />
    );

    const timeline = screen.getByTestId('lesson-step-timeline');
    expect(timeline).toBeInTheDocument();
    expect(within(timeline).getByText(/BƯỚC TRONG BÀI/i)).toBeInTheDocument();
    expect(within(timeline).getByText(/← → chuyển bước/)).toBeInTheDocument();
    expect(within(timeline).getByText(/Bước\s+2\s*\/\s*3/i)).toBeInTheDocument();

    const btn1 = within(timeline).getByRole('button', { name: '1' });
    const btn2 = within(timeline).getByRole('button', { name: '2' });
    const btn3 = within(timeline).getByRole('button', { name: '3' });

    expect(btn1).not.toHaveAttribute('aria-current', 'step');
    expect(btn2).toHaveAttribute('aria-current', 'step');
    expect(btn3).not.toHaveAttribute('aria-current', 'step');

    fireEvent.click(btn3);
    expect(onJumpToStep).toHaveBeenCalledTimes(1);
    expect(onJumpToStep).toHaveBeenCalledWith(2);
  });
});
