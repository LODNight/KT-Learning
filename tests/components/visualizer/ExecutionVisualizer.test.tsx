import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ExecutionVisualizer } from '@/components/visualizer/ExecutionVisualizer';
import {
  createEmptyWorldState,
  type FriendlyError,
  type TraceStep,
} from '@/types/trace';

afterEach(() => {
  cleanup();
});

function makeStep(overrides: Partial<TraceStep> = {}): TraceStep {
  return {
    stepIndex: 0,
    line: 1,
    event: 'assign',
    explanationVi: 'Gán giá trị 10 cho biến score.',
    variables: {
      global: {},
    },
    changedVars: [],
    callStack: [],
    output: [],
    worldState: createEmptyWorldState(4, 4),
    ...overrides,
  };
}

describe('ExecutionVisualizer', () => {
  it('renders clean Vietnamese empty state when step is null and error is undefined', () => {
    render(<ExecutionVisualizer step={null} />);

    const root = screen.getByTestId('execution-visualizer');
    expect(root).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(root.textContent).toMatch(/Chạy/);
    expect(root.textContent).toMatch(/Bước tiếp/);
  });

  it('renders explanation banner, conditionEval (True & False), loopInfo, variables with type badges and changedVars highlight, callStack, and console output', () => {
    const step = makeStep({
      stepIndex: 4,
      line: 7,
      event: 'branch',
      explanationVi: 'Kiểm tra điều kiện rẽ nhánh trong vòng lặp.',
      conditionEval: { expr: 'score >= 5', result: true },
      loopInfo: { label: 'for i in range(3)', iteration: 2, total: 3 },
      variables: {
        global: {
          score: 10,
          ratio: 1.5,
          name: 'An',
          passed: true,
          items: [1, 2, 3],
          empty: null,
        },
        local: {
          bonus: 5,
        },
      },
      changedVars: ['score', 'bonus'],
      callStack: [
        {
          functionName: 'tinh_diem',
          args: { base: 10 },
          locals: { bonus: 5 },
          callLine: 12,
        },
      ],
      output: ['Xin chào An', 'Tổng: 15'],
    });

    const { rerender } = render(<ExecutionVisualizer step={step} />);

    const root = screen.getByTestId('execution-visualizer');
    expect(root).toBeInTheDocument();

    // 1. Current Step Explanation Banner
    expect(
      screen.getByText('Kiểm tra điều kiện rẽ nhánh trong vòng lặp.')
    ).toBeInTheDocument();
    expect(screen.getByText('Dòng 7')).toBeInTheDocument();

    const condPill = screen.getByTestId('condition-eval-pill');
    expect(condPill.textContent).toContain('score >= 5');
    expect(condPill.textContent).toContain('Đúng ✓');
    expect(condPill).toHaveAttribute('data-result', 'true');

    const loopBadge = screen.getByTestId('loop-info-badge');
    expect(loopBadge.textContent).toContain('for i in range(3)');
    expect(loopBadge.textContent).toContain('2/3');

    // 2. Variable Inspector (Biến hiện tại)
    const varSection = screen.getByTestId('variable-inspector');
    expect(within(varSection).getByText('Biến hiện tại')).toBeInTheDocument();

    const scoreRow = screen.getByTestId('var-item-global-score');
    expect(scoreRow).toHaveAttribute('data-changed', 'true');
    expect(within(scoreRow).getByText('10')).toBeInTheDocument();
    expect(within(scoreRow).getByText('int')).toBeInTheDocument();

    const itemsRow = screen.getByTestId('var-item-global-items');
    expect(itemsRow).toHaveAttribute('data-changed', 'false');
    expect(within(itemsRow).getByText('[1, 2, 3]')).toBeInTheDocument();
    expect(within(itemsRow).getByText('list')).toBeInTheDocument();

    const ratioRow = screen.getByTestId('var-item-global-ratio');
    expect(within(ratioRow).getByText('float')).toBeInTheDocument();

    const nameRow = screen.getByTestId('var-item-global-name');
    expect(within(nameRow).getByText('str')).toBeInTheDocument();

    const passedRow = screen.getByTestId('var-item-global-passed');
    expect(within(passedRow).getByText('True')).toBeInTheDocument();
    expect(within(passedRow).getByText('bool')).toBeInTheDocument();

    const emptyRow = screen.getByTestId('var-item-global-empty');
    expect(within(emptyRow).getAllByText('None')).toHaveLength(2);

    const bonusRow = screen.getByTestId('var-item-local-bonus');
    expect(bonusRow).toHaveAttribute('data-changed', 'true');
    expect(within(bonusRow).getByText('5')).toBeInTheDocument();
    expect(within(bonusRow).getByText('int')).toBeInTheDocument();

    // 3. Call Stack (Ngăn xếp hàm)
    const stackSection = screen.getByTestId('call-stack-section');
    expect(within(stackSection).getByText('Ngăn xếp hàm')).toBeInTheDocument();
    expect(within(stackSection).getByText(/tinh_diem/)).toBeInTheDocument();
    expect(within(stackSection).getByText('Dòng 12')).toBeInTheDocument();

    // 4. Console Output (Kết quả in)
    const outputSection = screen.getByTestId('console-output-section');
    expect(within(outputSection).getByText('Kết quả in')).toBeInTheDocument();
    expect(within(outputSection).getByText('Xin chào An')).toBeInTheDocument();
    expect(within(outputSection).getByText('Tổng: 15')).toBeInTheDocument();

    // Re-render with False condition and empty callStack/output
    rerender(
      <ExecutionVisualizer
        step={makeStep({
          line: 8,
          explanationVi: 'Điều kiện không thỏa.',
          conditionEval: { expr: 'x > 100', result: false },
          callStack: [],
          output: [],
        })}
      />
    );

    const falsePill = screen.getByTestId('condition-eval-pill');
    expect(falsePill.textContent).toContain('x > 100');
    expect(falsePill.textContent).toContain('Sai ✗');
    expect(falsePill).toHaveAttribute('data-result', 'false');

    expect(screen.queryByTestId('call-stack-section')).not.toBeInTheDocument();
    const emptyOutput = screen.getByTestId('console-output-section');
    expect(emptyOutput.textContent).toMatch(/Chưa có kết quả in/i);
  });

  it('renders Friendly Vietnamese Error banner with Dòng 2, messageVi, and hintVi', () => {
    const error: FriendlyError = {
      code: 'NAME_ERROR',
      line: 2,
      messageVi: "Biến 'diem' chưa được khai báo trước khi sử dụng (dòng 2).",
      hintVi: 'Hãy gán giá trị cho biến trước khi đọc nó, ví dụ: diem = 0.',
    };

    render(<ExecutionVisualizer step={null} error={error} />);

    const alert = screen.getByRole('alert');
    expect(alert).toBeInTheDocument();
    expect(within(alert).getByText('Dòng 2')).toBeInTheDocument();
    expect(
      within(alert).getByText(
        "Biến 'diem' chưa được khai báo trước khi sử dụng (dòng 2)."
      )
    ).toBeInTheDocument();
    expect(
      within(alert).getByText(
        'Hãy gán giá trị cho biến trước khi đọc nó, ví dụ: diem = 0.'
      )
    ).toBeInTheDocument();
  });

  it('renders Friendly Vietnamese Error banner alongside last valid step without crashing when hintVi is omitted', () => {
    const step = makeStep({
      line: 1,
      explanationVi: 'Gán a = 1.',
      variables: { global: { a: 1 } },
    });
    const error: FriendlyError = {
      code: 'ZERO_DIVISION',
      line: 2,
      messageVi: 'Không thể chia cho 0 ở dòng 2.',
    };

    render(<ExecutionVisualizer step={step} error={error} />);

    const alert = screen.getByRole('alert');
    expect(within(alert).getByText('Dòng 2')).toBeInTheDocument();
    expect(
      within(alert).getByText('Không thể chia cho 0 ở dòng 2.')
    ).toBeInTheDocument();
    expect(screen.getByText('Gán a = 1.')).toBeInTheDocument();
    expect(screen.getByTestId('var-item-global-a')).toBeInTheDocument();
  });

  it('renders interactive stepper, jumps to clicked step, and displays unified lessonNote inside explanation banner', () => {
    const onJump = vi.fn();
    const step = makeStep({
      stepIndex: 1,
      line: 2,
      explanationVi: 'Gán diem_moi_vien = 1.5.',
      variables: { global: { diem_moi_vien: 1.5 } },
    });

    render(
      <ExecutionVisualizer
        step={step}
        totalSteps={4}
        currentStepIndex={1}
        onJumpToStep={onJump}
        lessonNote="Số thực (float) dùng dấu chấm thập phân."
      />
    );

    const stepper = screen.getByTestId('execution-stepper');
    expect(stepper).toBeInTheDocument();
    expect(screen.getByTestId('stepper-step-2')).toHaveAttribute('aria-current', 'step');

    fireEvent.click(screen.getByTestId('stepper-step-4'));
    expect(onJump).toHaveBeenCalledWith(3);

    const banner = screen.getByTestId('step-explanation-banner');
    expect(within(banner).getByTestId('lesson-line-explanation')).toHaveTextContent(
      'Số thực (float) dùng dấu chấm thập phân.'
    );
  });
});
