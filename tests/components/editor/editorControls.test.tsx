import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { EditorView } from '@codemirror/view';
import { CodeEditor, canEditRange } from '@/components/editor/CodeEditor';
import { PlaybackBar, type PlaybackSpeed } from '@/components/editor/PlaybackBar';

afterEach(() => {
  cleanup();
});

describe('canEditRange', () => {
  it('blocks edits touching any locked line and allows unlocked ranges', () => {
    expect(canEditRange([1, 3], 1, 1)).toBe(false);
    expect(canEditRange([1, 3], 2, 2)).toBe(true);
    expect(canEditRange([1, 3], 1, 2)).toBe(false);
    expect(canEditRange([], 1, 5)).toBe(true);
  });

  it('handles multi-line and reversed ranges consistently', () => {
    expect(canEditRange([1, 4], 2, 3)).toBe(true);
    expect(canEditRange([1, 4], 3, 2)).toBe(true);
    expect(canEditRange([1, 3], 3, 2)).toBe(false);
  });
});

describe('CodeEditor', () => {
  it('renders starter code and emits onChange on user edit in free mode', () => {
    const onChange = vi.fn();
    const { container } = render(
      <CodeEditor
        value={'x = 1\ny = 2'}
        onChange={onChange}
        mode="free"
      />
    );

    const content = container.querySelector('.cm-content');
    expect(content).toBeInTheDocument();
    expect(content?.textContent).toContain('x = 1');
    expect(content?.textContent).toContain('y = 2');

    // Simulate editing via CodeMirror's view instance
    const editorDom = container.querySelector('.cm-editor');
    expect(editorDom).not.toBeNull();
    const view = EditorView.findFromDOM(editorDom as HTMLElement);
    expect(view).not.toBeNull();

    view!.dispatch({
      changes: { from: 0, to: 5, insert: 'x = 42' },
    });
    expect(onChange).toHaveBeenCalledWith('x = 42\ny = 2');

    const editorRoot = screen.getByTestId('code-editor');
    expect(editorRoot).toHaveAttribute('data-mode', 'free');
  });

  it('blocks edits to locked lines and allows edits to unlocked lines in fill-blank mode', () => {
    const onChange = vi.fn();
    const initialCode = 'energy = 5\nbonus = ___\ntotal = energy + bonus';
    const { container } = render(
      <CodeEditor
        value={initialCode}
        onChange={onChange}
        mode="fill-blank"
        lockedLines={[1, 3]}
      />
    );

    const lines = container.querySelectorAll('.cm-line');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toHaveClass('cm-locked-line');
    expect(lines[1]).not.toHaveClass('cm-locked-line');
    expect(lines[2]).toHaveClass('cm-locked-line');

    // Subtle lock indicator markers in the gutter for locked lines
    const lockIndicators = container.querySelectorAll('.cm-lock-indicator');
    expect(lockIndicators.length).toBeGreaterThanOrEqual(2);

    const view = EditorView.findFromDOM(
      container.querySelector('.cm-editor') as HTMLElement
    )!;

    // Attempting to edit locked line 1 should be rejected by transactionFilter
    const line1 = view.state.doc.line(1);
    view.dispatch({
      changes: { from: line1.from, to: line1.to, insert: 'hacked = 0' },
    });
    expect(view.state.doc.toString()).toBe(initialCode);
    expect(onChange).not.toHaveBeenCalled();

    // Attempting to edit across locked line 1 and unlocked line 2 should be rejected
    const line2 = view.state.doc.line(2);
    view.dispatch({
      changes: { from: line1.to, to: line2.from + 5, insert: 'x' },
    });
    expect(view.state.doc.toString()).toBe(initialCode);
    expect(onChange).not.toHaveBeenCalled();

    // Editing unlocked line 2 should succeed
    view.dispatch({
      changes: { from: line2.from + 8, to: line2.to, insert: '10' },
    });
    expect(view.state.doc.toString()).toBe(
      'energy = 5\nbonus = 10\ntotal = energy + bonus'
    );
    expect(onChange).toHaveBeenCalledWith(
      'energy = 5\nbonus = 10\ntotal = energy + bonus'
    );
  });

  it('rejects newline insertion and multiline paste on unlocked lines in fill-blank mode', () => {
    const onChange = vi.fn();
    const initialCode = 'energy = 5\nbonus = ___\ntotal = energy + bonus';
    const { container } = render(
      <CodeEditor
        value={initialCode}
        onChange={onChange}
        mode="fill-blank"
        lockedLines={[1, 3]}
      />
    );

    const view = EditorView.findFromDOM(
      container.querySelector('.cm-editor') as HTMLElement
    )!;
    const line2 = view.state.doc.line(2);

    // Pressing Enter / inserting '\n' on unlocked line 2 must be rejected
    view.dispatch({
      changes: { from: line2.to, to: line2.to, insert: '\n' },
    });
    expect(view.state.doc.toString()).toBe(initialCode);
    expect(onChange).not.toHaveBeenCalled();

    // Multiline paste on unlocked line 2 must also be rejected
    view.dispatch({
      changes: { from: line2.from + 8, to: line2.to, insert: '10\nextra = 1' },
    });
    expect(view.state.doc.toString()).toBe(initialCode);
    expect(onChange).not.toHaveBeenCalled();

    // Single-line edit on the same unlocked line still succeeds
    view.dispatch({
      changes: { from: line2.from + 8, to: line2.to, insert: '10' },
    });
    expect(view.state.doc.toString()).toBe(
      'energy = 5\nbonus = 10\ntotal = energy + bonus'
    );
    expect(onChange).toHaveBeenCalledWith(
      'energy = 5\nbonus = 10\ntotal = energy + bonus'
    );
  });

  it('highlights activeLine and errorLine via CodeMirror line decorations', () => {
    const { container, rerender } = render(
      <CodeEditor
        value={'a = 1\nb = 2\nc = 3'}
        onChange={vi.fn()}
        activeLine={2}
        errorLine={null}
      />
    );

    let lines = container.querySelectorAll('.cm-line');
    expect(lines[1]).toHaveClass('cm-active-exec-line');
    expect(lines[1]).not.toHaveClass('cm-error-line');

    rerender(
      <CodeEditor
        value={'a = 1\nb = 2\nc = 3'}
        onChange={vi.fn()}
        activeLine={null}
        errorLine={3}
      />
    );

    lines = container.querySelectorAll('.cm-line');
    expect(lines[1]).not.toHaveClass('cm-active-exec-line');
    expect(lines[2]).toHaveClass('cm-error-line');
  });

  it('updates displayed code when value prop changes externally even in fill-blank mode', () => {
    const { container, rerender } = render(
      <CodeEditor
        value={'line1\nline2\nline3'}
        onChange={vi.fn()}
        mode="fill-blank"
        lockedLines={[1, 3]}
      />
    );

    rerender(
      <CodeEditor
        value={'reset1\nreset2\nreset3'}
        onChange={vi.fn()}
        mode="fill-blank"
        lockedLines={[1, 3]}
      />
    );

    const content = container.querySelector('.cm-content');
    expect(content?.textContent).toContain('reset1');
    expect(content?.textContent).toContain('reset2');
  });

  it('applies theme data attribute for light and dark modes', () => {
    const { rerender } = render(
      <CodeEditor value="x = 1" onChange={vi.fn()} theme="light" />
    );
    expect(screen.getByTestId('code-editor')).toHaveAttribute('data-theme', 'light');

    rerender(<CodeEditor value="x = 1" onChange={vi.fn()} theme="dark" />);
    expect(screen.getByTestId('code-editor')).toHaveAttribute('data-theme', 'dark');
  });
});

describe('PlaybackBar', () => {
  function setup(overrides: Partial<React.ComponentProps<typeof PlaybackBar>> = {}) {
    const props: React.ComponentProps<typeof PlaybackBar> = {
      currentStep: 0,
      totalSteps: 5,
      isPlaying: false,
      speed: 1,
      onRun: vi.fn(),
      onReset: vi.fn(),
      onStepBack: vi.fn(),
      onStepForward: vi.fn(),
      onTogglePlay: vi.fn(),
      onSpeedChange: vi.fn(),
      ...overrides,
    };
    const result = render(<PlaybackBar {...props} />);
    return { ...result, props };
  }

  it('disables Lùi 1 bước at currentStep === 0 and enables Bước tiếp when totalSteps > 1', () => {
    setup({ currentStep: 0, totalSteps: 5 });

    const stepBackBtn = screen.getByRole('button', { name: /Lùi 1 bước/i });
    const stepForwardBtn = screen.getByRole('button', { name: /Bước tiếp/i });

    expect(stepBackBtn).toBeDisabled();
    expect(stepForwardBtn).toBeEnabled();
    expect(screen.getByText(/Bước\s+1\s*\/\s*5/i)).toBeInTheDocument();
  });

  it('disables Bước tiếp when totalSteps === 0 or at last step', () => {
    const { rerender, props } = setup({ currentStep: 0, totalSteps: 0 });
    expect(screen.getByRole('button', { name: /Lùi 1 bước/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Bước tiếp/i })).toBeDisabled();
    expect(screen.getByText(/Bước\s+0\s*\/\s*0/i)).toBeInTheDocument();

    rerender(<PlaybackBar {...props} currentStep={4} totalSteps={5} />);
    expect(screen.getByRole('button', { name: /Lùi 1 bước/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Bước tiếp/i })).toBeDisabled();
    expect(screen.getByText(/Bước\s+5\s*\/\s*5/i)).toBeInTheDocument();
  });

  it('toggles between Tiếp tục and Tạm dừng based on isPlaying', () => {
    const { rerender, props } = setup({ isPlaying: false });
    expect(screen.getByRole('button', { name: /Tiếp tục/i })).toBeInTheDocument();

    rerender(<PlaybackBar {...props} isPlaying={true} />);
    expect(screen.getByRole('button', { name: /Tạm dừng/i })).toBeInTheDocument();
  });

  it('triggers callbacks for Chạy, Về đầu, Lùi 1 bước, Tiếp tục, Bước tiếp, and speed buttons', () => {
    const { props } = setup({ currentStep: 2, totalSteps: 5, speed: 1 });

    fireEvent.click(screen.getByRole('button', { name: /Chạy/i }));
    expect(props.onRun).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Về đầu/i }));
    expect(props.onReset).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Lùi 1 bước/i }));
    expect(props.onStepBack).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Tiếp tục/i }));
    expect(props.onTogglePlay).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Bước tiếp/i }));
    expect(props.onStepForward).toHaveBeenCalledTimes(1);

    const speeds: PlaybackSpeed[] = [0.5, 1, 1.5, 2];
    for (const s of speeds) {
      const btn = screen.getByRole('button', { name: `${s}x` });
      expect(btn).toHaveAttribute('aria-pressed', s === 1 ? 'true' : 'false');
      fireEvent.click(btn);
      expect(props.onSpeedChange).toHaveBeenCalledWith(s);
    }
  });
});
