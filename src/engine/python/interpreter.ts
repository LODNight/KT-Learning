import {
  createEmptyWorldState,
  type CallFrameSnapshot,
  type ExecutionResult,
  type PyValue,
  type TraceEvent,
  type TraceStep,
  type VariableSnapshot,
  type WorldState,
} from '@/types/trace';
import {
  callBuiltin,
  callListMethod,
  callStringMethod,
  clonePyValue,
  formatPyValue,
  isBuiltinFunction,
  isTruthy,
  pyTypeName,
  pyValuesEqual,
} from './builtins';
import { PythonFriendlyError, createFriendlyError } from './errors';
import {
  parse,
  type ExprNode,
  type ProgramNode,
  type StmtNode,
} from './parser';
import { applyWorldAction, cloneWorld, isWorldAction } from './world';

export const DEFAULT_MAX_STEPS = 500;
export const DEFAULT_MAX_CALL_DEPTH = 64;
const MAX_REPEAT_LENGTH = 10_000;

export interface RunPythonOptions {
  maxSteps?: number;
  maxCallDepth?: number;
}

interface UserFunction {
  name: string;
  params: string[];
  body: StmtNode[];
  line: number;
}

interface ActiveFrame {
  functionName: string;
  args: Record<string, PyValue>;
  locals: Record<string, PyValue>;
  callLine: number;
}

class BreakSignal {}
class ContinueSignal {}
class ReturnSignal {
  constructor(public readonly value: PyValue) {}
}

function hasOwn(obj: Record<string, PyValue>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function cloneRecord(record: Record<string, PyValue>, line: number): Record<string, PyValue> {
  const copy: Record<string, PyValue> = {};
  for (const key of Object.keys(record)) {
    copy[key] = clonePyValue(record[key], line);
  }
  return copy;
}

function exprToSource(expr: ExprNode): string {
  switch (expr.type) {
    case 'NumberLiteral':
      return expr.raw;
    case 'StringLiteral':
      return `'${expr.value}'`;
    case 'BooleanLiteral':
      return expr.value ? 'True' : 'False';
    case 'NoneLiteral':
      return 'None';
    case 'ListLiteral':
      return `[${expr.elements.map(exprToSource).join(', ')}]`;
    case 'IdentifierExpr':
      return expr.name;
    case 'UnaryExpr':
      return expr.operator === 'not'
        ? `not ${exprToSource(expr.operand)}`
        : `${expr.operator}${exprToSource(expr.operand)}`;
    case 'BinaryExpr':
      return `${exprToSource(expr.left)} ${expr.operator} ${exprToSource(expr.right)}`;
    case 'CallExpr':
      return `${exprToSource(expr.callee)}(${expr.args.map(exprToSource).join(', ')})`;
    case 'IndexExpr':
      return `${exprToSource(expr.object)}[${exprToSource(expr.index)}]`;
    case 'SliceExpr': {
      const start = expr.start ? exprToSource(expr.start) : '';
      const end = expr.end ? exprToSource(expr.end) : '';
      const step = expr.step ? `:${exprToSource(expr.step)}` : '';
      return `${exprToSource(expr.object)}[${start}:${end}${step}]`;
    }
    case 'AttributeExpr':
      return `${exprToSource(expr.object)}.${expr.attribute}`;
  }
}

class Interpreter {
  private readonly maxSteps: number;
  private readonly maxCallDepth: number;
  private readonly globals: Record<string, PyValue> = {};
  private readonly functions = new Map<string, UserFunction>();
  private readonly callStack: ActiveFrame[] = [];
  private readonly output: string[] = [];
  private readonly steps: TraceStep[] = [];
  private world: WorldState;
  private loopDepth = 0;

  constructor(initialWorld: WorldState, options?: RunPythonOptions) {
    this.world = cloneWorld(initialWorld);
    this.maxSteps = options?.maxSteps ?? DEFAULT_MAX_STEPS;
    this.maxCallDepth = options?.maxCallDepth ?? DEFAULT_MAX_CALL_DEPTH;
  }

  public getSteps(): TraceStep[] {
    return this.steps;
  }

  public execute(program: ProgramNode): void {
    this.execBlock(program.body);
  }

  private snapshotVariables(line: number): VariableSnapshot {
    const global = cloneRecord(this.globals, line);
    const top = this.callStack[this.callStack.length - 1];
    if (!top) {
      return { global };
    }
    return {
      global,
      local: cloneRecord(top.locals, line),
    };
  }

  private snapshotCallStack(line: number): CallFrameSnapshot[] {
    return this.callStack.map((frame) => ({
      functionName: frame.functionName,
      args: cloneRecord(frame.args, line),
      locals: cloneRecord(frame.locals, line),
      callLine: frame.callLine,
    }));
  }

  private recordStep(
    event: TraceEvent,
    line: number,
    explanationVi: string,
    extra?: {
      conditionEval?: { expr: string; result: boolean };
      loopInfo?: { label: string; iteration: number; total?: number };
      changedVars?: string[];
    }
  ): void {
    if (this.steps.length >= this.maxSteps) {
      throw createFriendlyError(
        'MAX_STEPS_EXCEEDED',
        line,
        `Chương trình đã vượt quá giới hạn ${this.maxSteps} bước thực thi (dòng ${line}).`,
        'Có thể bạn đang bị vòng lặp vô hạn (ví dụ: quên tăng biến đếm hoặc điều kiện while luôn đúng).'
      );
    }

    const step: TraceStep = {
      stepIndex: this.steps.length,
      line,
      event,
      explanationVi,
      variables: this.snapshotVariables(line),
      changedVars: extra?.changedVars ? [...extra.changedVars] : [],
      callStack: this.snapshotCallStack(line),
      output: [...this.output],
      // world is cloned once on init and replaced immutably by applyWorldAction, so sharing avoids per-step deep clones
      worldState: this.world,
    };

    if (extra?.conditionEval) {
      step.conditionEval = { ...extra.conditionEval };
    }
    if (extra?.loopInfo) {
      step.loopInfo = { ...extra.loopInfo };
    }

    this.steps.push(step);
  }

  private readVariable(name: string, line: number): PyValue {
    const top = this.callStack[this.callStack.length - 1];
    if (top && hasOwn(top.locals, name)) {
      return top.locals[name];
    }
    if (hasOwn(this.globals, name)) {
      return this.globals[name];
    }
    throw createFriendlyError(
      'NAME_ERROR',
      line,
      `Biến '${name}' chưa được khai báo trước khi sử dụng (dòng ${line}).`,
      `Hãy gán giá trị cho '${name}' trước dòng ${line}, ví dụ: ${name} = 0.`
    );
  }

  private writeVariable(name: string, value: PyValue): void {
    const top = this.callStack[this.callStack.length - 1];
    if (top) {
      top.locals[name] = value;
    } else {
      this.globals[name] = value;
    }
  }

  private execBlock(stmts: StmtNode[]): void {
    for (const stmt of stmts) {
      this.execStmt(stmt);
    }
  }

  private execStmt(stmt: StmtNode): void {
    switch (stmt.type) {
      case 'DefStmt': {
        this.functions.set(stmt.name, {
          name: stmt.name,
          params: [...stmt.params],
          body: stmt.body,
          line: stmt.line,
        });
        this.recordStep(
          'assign',
          stmt.line,
          `Định nghĩa hàm '${stmt.name}(${stmt.params.join(', ')})'.`
        );
        return;
      }

      case 'AssignStmt':
        this.execAssign(stmt);
        return;

      case 'IfStmt': {
        const condExpr = exprToSource(stmt.condition);
        const condValue = this.evalExpr(stmt.condition);
        const condBool = isTruthy(condValue);
        this.recordStep(
          'branch',
          stmt.line,
          `Kiểm tra điều kiện if (${condExpr}) → ${condBool ? 'Đúng' : 'Sai'}.`,
          { conditionEval: { expr: condExpr, result: condBool } }
        );
        if (condBool) {
          this.execBlock(stmt.body);
          return;
        }

        for (const elif of stmt.elifs) {
          const elifExpr = exprToSource(elif.condition);
          const elifValue = this.evalExpr(elif.condition);
          const elifBool = isTruthy(elifValue);
          this.recordStep(
            'branch',
            elif.line,
            `Kiểm tra điều kiện elif (${elifExpr}) → ${elifBool ? 'Đúng' : 'Sai'}.`,
            { conditionEval: { expr: elifExpr, result: elifBool } }
          );
          if (elifBool) {
            this.execBlock(elif.body);
            return;
          }
        }

        if (stmt.elseBody) {
          this.recordStep(
            'branch',
            stmt.elseBody[0]?.line ?? stmt.line,
            'Các điều kiện trên đều sai, thực hiện nhánh else.'
          );
          this.execBlock(stmt.elseBody);
        }
        return;
      }

      case 'ForStmt': {
        const iterLabel = `for ${stmt.variable} in ${exprToSource(stmt.iterable)}`;
        const iterableValue = this.evalExpr(stmt.iterable);
        let items: PyValue[];
        if (Array.isArray(iterableValue)) {
          items = iterableValue.map((item) => clonePyValue(item, stmt.line));
        } else if (typeof iterableValue === 'string') {
          items = Array.from(iterableValue);
        } else {
          throw createFriendlyError(
            'TYPE_ERROR',
            stmt.line,
            `Không thể lặp bằng 'for' trên giá trị kiểu ${pyTypeName(iterableValue)} (dòng ${stmt.line}).`,
            'Hãy lặp trên một danh sách, chuỗi hoặc range(...).'
          );
        }

        if (items.length === 0) {
          this.recordStep(
            'loop',
            stmt.line,
            `Vòng lặp '${iterLabel}' không có phần tử nào để duyệt.`,
            { loopInfo: { label: iterLabel, iteration: 0, total: 0 } }
          );
          return;
        }

        this.loopDepth += 1;
        try {
          for (let i = 0; i < items.length; i += 1) {
            const currentItem = clonePyValue(items[i], stmt.line);
            this.writeVariable(stmt.variable, currentItem);
            this.recordStep(
              'loop',
              stmt.line,
              `Lượt lặp ${i + 1}/${items.length}: gán ${stmt.variable} = ${formatPyValue(currentItem)}.`,
              {
                loopInfo: {
                  label: iterLabel,
                  iteration: i + 1,
                  total: items.length,
                },
                changedVars: [stmt.variable],
              }
            );
            try {
              this.execBlock(stmt.body);
            } catch (signal) {
              if (signal instanceof BreakSignal) break;
              if (signal instanceof ContinueSignal) continue;
              throw signal;
            }
          }
        } finally {
          this.loopDepth -= 1;
        }
        return;
      }

      case 'WhileStmt': {
        const condExpr = exprToSource(stmt.condition);
        const loopLabel = `while ${condExpr}`;
        let iteration = 0;
        this.loopDepth += 1;
        try {
          while (true) {
            const condValue = this.evalExpr(stmt.condition);
            const condBool = isTruthy(condValue);
            this.recordStep(
              'loop',
              stmt.line,
              condBool
                ? `Kiểm tra '${loopLabel}' → Đúng (lượt ${iteration + 1}).`
                : `Kiểm tra '${loopLabel}' → Sai, kết thúc vòng lặp.`,
              {
                conditionEval: { expr: condExpr, result: condBool },
                loopInfo: {
                  label: loopLabel,
                  iteration: condBool ? iteration + 1 : iteration,
                },
              }
            );
            if (!condBool) break;
            iteration += 1;
            try {
              this.execBlock(stmt.body);
            } catch (signal) {
              if (signal instanceof BreakSignal) break;
              if (signal instanceof ContinueSignal) continue;
              throw signal;
            }
          }
        } finally {
          this.loopDepth -= 1;
        }
        return;
      }

      case 'BreakStmt': {
        if (this.loopDepth === 0) {
          throw createFriendlyError(
            'SYNTAX_ERROR',
            stmt.line,
            `Lệnh 'break' ở dòng ${stmt.line} chỉ dùng được bên trong vòng lặp for hoặc while.`
          );
        }
        this.recordStep(
          'loop',
          stmt.line,
          'Gặp lệnh break: thoát khỏi vòng lặp ngay lập tức.'
        );
        throw new BreakSignal();
      }

      case 'ContinueStmt': {
        if (this.loopDepth === 0) {
          throw createFriendlyError(
            'SYNTAX_ERROR',
            stmt.line,
            `Lệnh 'continue' ở dòng ${stmt.line} chỉ dùng được bên trong vòng lặp for hoặc while.`
          );
        }
        this.recordStep(
          'loop',
          stmt.line,
          'Gặp lệnh continue: chuyển sang lượt lặp tiếp theo.'
        );
        throw new ContinueSignal();
      }

      case 'PassStmt':
        return;

      case 'ReturnStmt': {
        const top = this.callStack[this.callStack.length - 1];
        if (!top) {
          throw createFriendlyError(
            'SYNTAX_ERROR',
            stmt.line,
            `Lệnh 'return' ở dòng ${stmt.line} chỉ dùng được bên trong hàm def.`
          );
        }
        const returnValue = stmt.value ? this.evalExpr(stmt.value) : null;
        this.recordStep(
          'return',
          stmt.line,
          `Trả về giá trị ${formatPyValue(returnValue)} từ hàm '${top.functionName}'.`
        );
        throw new ReturnSignal(returnValue);
      }

      case 'ExprStmt': {
        this.evalExpr(stmt.expression);
        return;
      }
    }
  }

  private execAssign(stmt: Extract<StmtNode, { type: 'AssignStmt' }>): void {
    if (stmt.target.type === 'IdentifierTarget') {
      const name = stmt.target.name;
      const rhsValue = this.evalExpr(stmt.value);
      let nextValue: PyValue;
      let explanationVi: string;

      if (stmt.operator === '=') {
        nextValue = rhsValue;
        explanationVi = `Gán biến '${name}' = ${formatPyValue(nextValue)}.`;
      } else if (stmt.operator === '+=') {
        const current = this.readVariable(name, stmt.line);
        nextValue = this.applyBinaryOp('+', current, rhsValue, stmt.line);
        explanationVi = `Cập nhật '${name}' += ${formatPyValue(rhsValue)} → ${formatPyValue(nextValue)}.`;
      } else {
        const current = this.readVariable(name, stmt.line);
        nextValue = this.applyBinaryOp('-', current, rhsValue, stmt.line);
        explanationVi = `Cập nhật '${name}' -= ${formatPyValue(rhsValue)} → ${formatPyValue(nextValue)}.`;
      }

      this.writeVariable(name, nextValue);
      this.recordStep('assign', stmt.line, explanationVi, {
        changedVars: [name],
      });
      return;
    }

    // IndexTarget assignment: obj[idx] = val
    const targetObj = this.evalExpr(stmt.target.object);
    if (!Array.isArray(targetObj)) {
      throw createFriendlyError(
        'TYPE_ERROR',
        stmt.line,
        `Không thể gán phần tử theo chỉ số cho kiểu ${pyTypeName(targetObj)} (dòng ${stmt.line}).`,
        'Chỉ danh sách (list) mới hỗ trợ thay đổi phần tử bằng cú pháp arr[i] = giá_trị.'
      );
    }
    const rawIdx = this.evalExpr(stmt.target.index);
    const resolvedIdx = this.resolveIndex(targetObj.length, rawIdx, stmt.line);
    const rhsValue = this.evalExpr(stmt.value);
    const nextValue =
      stmt.operator === '='
        ? rhsValue
        : stmt.operator === '+='
          ? this.applyBinaryOp('+', targetObj[resolvedIdx], rhsValue, stmt.line)
          : this.applyBinaryOp('-', targetObj[resolvedIdx], rhsValue, stmt.line);

    targetObj[resolvedIdx] = clonePyValue(nextValue, stmt.line);
    const targetLabel = exprToSource(stmt.target.object);
    const changedVars =
      stmt.target.object.type === 'IdentifierExpr'
        ? [stmt.target.object.name]
        : [];
    this.recordStep(
      'assign',
      stmt.line,
      `Cập nhật ${targetLabel}[${formatPyValue(rawIdx)}] = ${formatPyValue(nextValue)}.`,
      { changedVars }
    );
  }

  private repeatString(str: string, count: number, line: number): string {
    if (count <= 0 || str.length === 0) return '';
    const totalLength = str.length * count;
    if (totalLength > MAX_REPEAT_LENGTH) {
      throw createFriendlyError(
        'VALUE_ERROR',
        line,
        `Chuỗi lặp quá dài (${totalLength} ký tự, tối đa ${MAX_REPEAT_LENGTH}) ở dòng ${line}.`,
        'Hãy giảm số lần lặp để tránh làm treo trình duyệt.'
      );
    }
    return str.repeat(count);
  }

  private repeatList(list: PyValue[], count: number, line: number): PyValue[] {
    if (count <= 0 || list.length === 0) return [];
    const totalLength = list.length * count;
    if (totalLength > MAX_REPEAT_LENGTH) {
      throw createFriendlyError(
        'VALUE_ERROR',
        line,
        `Danh sách lặp quá lớn (${totalLength} phần tử, tối đa ${MAX_REPEAT_LENGTH}) ở dòng ${line}.`,
        'Hãy giảm số lần lặp để tránh làm treo trình duyệt.'
      );
    }
    const repeated: PyValue[] = [];
    for (let i = 0; i < count; i += 1) {
      repeated.push(...list.map((item) => clonePyValue(item, line)));
    }
    return repeated;
  }

  private resolveIndex(length: number, rawIndex: PyValue, line: number): number {
    if (typeof rawIndex !== 'number' || !Number.isInteger(rawIndex)) {
      throw createFriendlyError(
        'TYPE_ERROR',
        line,
        `Chỉ số phải là số nguyên nhưng nhận được kiểu ${pyTypeName(rawIndex)} (dòng ${line}).`
      );
    }
    const resolved = rawIndex < 0 ? length + rawIndex : rawIndex;
    if (resolved < 0 || resolved >= length) {
      throw createFriendlyError(
        'INDEX_ERROR',
        line,
        `Chỉ số ${rawIndex} nằm ngoài phạm vi (độ dài ${length}) ở dòng ${line}.`,
        length > 0
          ? `Chỉ số hợp lệ từ ${-length} đến ${length - 1}.`
          : 'Danh sách hiện đang rỗng.'
      );
    }
    return resolved;
  }

  private applyBinaryOp(
    operator: Extract<ExprNode, { type: 'BinaryExpr' }>['operator'],
    left: PyValue,
    right: PyValue,
    line: number
  ): PyValue {
    switch (operator) {
      case '==':
        return pyValuesEqual(left, right);
      case '!=':
        return !pyValuesEqual(left, right);
      case '<':
      case '<=':
      case '>':
      case '>=': {
        if (
          (typeof left === 'number' && typeof right === 'number') ||
          (typeof left === 'string' && typeof right === 'string')
        ) {
          if (operator === '<') return left < right;
          if (operator === '<=') return left <= right;
          if (operator === '>') return left > right;
          return left >= right;
        }
        throw createFriendlyError(
          'TYPE_ERROR',
          line,
          `Không thể so sánh '${operator}' giữa ${pyTypeName(left)} và ${pyTypeName(right)} (dòng ${line}).`
        );
      }
      case 'in':
      case 'not in': {
        let found = false;
        if (Array.isArray(right)) {
          found = right.some((item) => pyValuesEqual(item, left));
        } else if (typeof right === 'string') {
          if (typeof left !== 'string') {
            throw createFriendlyError(
              'TYPE_ERROR',
              line,
              `Toán tử '${operator}' với chuỗi yêu cầu vế trái cũng là chuỗi (dòng ${line}).`
            );
          }
          found = right.includes(left);
        } else {
          throw createFriendlyError(
            'TYPE_ERROR',
            line,
            `Không thể dùng toán tử '${operator}' với kiểu ${pyTypeName(right)} (dòng ${line}).`
          );
        }
        return operator === 'in' ? found : !found;
      }
      case '+': {
        if (typeof left === 'number' && typeof right === 'number') {
          return left + right;
        }
        if (typeof left === 'string' && typeof right === 'string') {
          const totalLength = left.length + right.length;
          if (totalLength > MAX_REPEAT_LENGTH) {
            throw createFriendlyError(
              'VALUE_ERROR',
              line,
              `Chuỗi sau khi ghép quá dài (${totalLength} ký tự, tối đa ${MAX_REPEAT_LENGTH}) ở dòng ${line}.`,
              'Hãy giảm số lần ghép chuỗi để tránh làm treo trình duyệt.'
            );
          }
          return left + right;
        }
        if (Array.isArray(left) && Array.isArray(right)) {
          const totalLength = left.length + right.length;
          if (totalLength > MAX_REPEAT_LENGTH) {
            throw createFriendlyError(
              'VALUE_ERROR',
              line,
              `Danh sách sau khi nối quá lớn (${totalLength} phần tử, tối đa ${MAX_REPEAT_LENGTH}) ở dòng ${line}.`,
              'Hãy giảm số lần nối danh sách để tránh làm treo trình duyệt.'
            );
          }
          return [
            ...left.map((item) => clonePyValue(item, line)),
            ...right.map((item) => clonePyValue(item, line)),
          ];
        }
        throw createFriendlyError(
          'TYPE_ERROR',
          line,
          `Không thể cộng kiểu ${pyTypeName(left)} với ${pyTypeName(right)} (dòng ${line}).`,
          'Nếu muốn ghép chuỗi và số, hãy dùng str(so).'
        );
      }
      case '-': {
        if (typeof left === 'number' && typeof right === 'number') {
          return left - right;
        }
        throw createFriendlyError(
          'TYPE_ERROR',
          line,
          `Không thể trừ kiểu ${pyTypeName(left)} với ${pyTypeName(right)} (dòng ${line}).`
        );
      }
      case '*': {
        if (typeof left === 'number' && typeof right === 'number') {
          return left * right;
        }
        if (typeof left === 'string' && typeof right === 'number' && Number.isInteger(right)) {
          return this.repeatString(left, right, line);
        }
        if (typeof left === 'number' && Number.isInteger(left) && typeof right === 'string') {
          return this.repeatString(right, left, line);
        }
        if (Array.isArray(left) && typeof right === 'number' && Number.isInteger(right)) {
          return this.repeatList(left, right, line);
        }
        if (typeof left === 'number' && Number.isInteger(left) && Array.isArray(right)) {
          return this.repeatList(right, left, line);
        }
        throw createFriendlyError(
          'TYPE_ERROR',
          line,
          `Không thể nhân kiểu ${pyTypeName(left)} với ${pyTypeName(right)} (dòng ${line}).`
        );
      }
      case '/':
      case '//':
      case '%': {
        if (typeof left !== 'number' || typeof right !== 'number') {
          throw createFriendlyError(
            'TYPE_ERROR',
            line,
            `Phép '${operator}' chỉ áp dụng cho số (dòng ${line}).`
          );
        }
        if (right === 0) {
          throw createFriendlyError(
            'ZERO_DIVISION',
            line,
            `Không thể chia cho 0 ở dòng ${line}.`,
            'Hãy kiểm tra mẫu số khác 0 trước khi thực hiện phép chia.'
          );
        }
        if (operator === '/') return left / right;
        if (operator === '//') return Math.floor(left / right);
        const mod = ((left % right) + right) % right;
        return Object.is(mod, -0) ? 0 : mod;
      }
      default:
        throw createFriendlyError(
          'TYPE_ERROR',
          line,
          `Toán tử '${operator}' không được hỗ trợ ở dòng ${line}.`
        );
    }
  }

  private evalExpr(expr: ExprNode): PyValue {
    switch (expr.type) {
      case 'NumberLiteral':
        return expr.value;
      case 'StringLiteral':
        return expr.value;
      case 'BooleanLiteral':
        return expr.value;
      case 'NoneLiteral':
        return null;
      case 'ListLiteral':
        return expr.elements.map((element) => this.evalExpr(element));
      case 'IdentifierExpr':
        return this.readVariable(expr.name, expr.line);
      case 'UnaryExpr': {
        const value = this.evalExpr(expr.operand);
        if (expr.operator === 'not') return !isTruthy(value);
        if (typeof value !== 'number') {
          throw createFriendlyError(
            'TYPE_ERROR',
            expr.line,
            `Toán tử đơn ngôi '${expr.operator}' chỉ áp dụng cho số (dòng ${expr.line}).`
          );
        }
        return expr.operator === '-' ? -value : value;
      }
      case 'BinaryExpr': {
        if (expr.operator === 'and') {
          const left = this.evalExpr(expr.left);
          return isTruthy(left) ? this.evalExpr(expr.right) : left;
        }
        if (expr.operator === 'or') {
          const left = this.evalExpr(expr.left);
          return isTruthy(left) ? left : this.evalExpr(expr.right);
        }
        const left = this.evalExpr(expr.left);
        const right = this.evalExpr(expr.right);
        return this.applyBinaryOp(expr.operator, left, right, expr.line);
      }
      case 'IndexExpr': {
        const obj = this.evalExpr(expr.object);
        const rawIdx = this.evalExpr(expr.index);
        if (Array.isArray(obj)) {
          const idx = this.resolveIndex(obj.length, rawIdx, expr.line);
          return obj[idx];
        }
        if (typeof obj === 'string') {
          const idx = this.resolveIndex(obj.length, rawIdx, expr.line);
          return obj[idx];
        }
        throw createFriendlyError(
          'TYPE_ERROR',
          expr.line,
          `Không thể lấy phần tử theo chỉ số từ kiểu ${pyTypeName(obj)} (dòng ${expr.line}).`
        );
      }
      case 'SliceExpr': {
        const obj = this.evalExpr(expr.object);
        if (typeof obj !== 'string' && !Array.isArray(obj)) {
          throw createFriendlyError(
            'TYPE_ERROR',
            expr.line,
            `Phép cắt lát [a:b] chỉ áp dụng cho chuỗi (str) hoặc danh sách (list), không hỗ trợ kiểu ${pyTypeName(obj)} (dòng ${expr.line}).`
          );
        }
        const rawStart = expr.start ? this.evalExpr(expr.start) : null;
        const rawEnd = expr.end ? this.evalExpr(expr.end) : null;
        const rawStep = expr.step ? this.evalExpr(expr.step) : null;

        const parseSliceInt = (val: PyValue, label: string): number | null => {
          if (val === null) return null;
          if (typeof val !== 'number' || !Number.isInteger(val)) {
            throw createFriendlyError(
              'TYPE_ERROR',
              expr.line,
              `Chỉ số ${label} trong phép cắt lát phải là số nguyên (dòng ${expr.line}).`
            );
          }
          return val;
        };

        const step = parseSliceInt(rawStep, 'bước nhảy') ?? 1;
        if (step === 0) {
          throw createFriendlyError(
            'VALUE_ERROR',
            expr.line,
            `Bước nhảy trong phép cắt lát không thể bằng 0 (dòng ${expr.line}).`,
            'Hãy dùng bước nhảy khác 0, ví dụ s[::-1] để đảo ngược chuỗi.'
          );
        }

        const len = obj.length;
        const startInput = parseSliceInt(rawStart, 'bắt đầu');
        const endInput = parseSliceInt(rawEnd, 'kết thúc');

        let start: number;
        let end: number;
        if (step > 0) {
          start = startInput === null ? 0 : startInput < 0 ? Math.max(0, len + startInput) : Math.min(len, startInput);
          end = endInput === null ? len : endInput < 0 ? Math.max(0, len + endInput) : Math.min(len, endInput);
        } else {
          start = startInput === null ? len - 1 : startInput < 0 ? Math.max(-1, len + startInput) : Math.min(len - 1, startInput);
          end = endInput === null ? -1 : endInput < 0 ? Math.max(-1, len + endInput) : Math.min(len - 1, endInput);
        }

        if (typeof obj === 'string') {
          let out = '';
          if (step > 0) {
            for (let i = start; i < end; i += step) out += obj[i];
          } else {
            for (let i = start; i > end; i += step) out += obj[i];
          }
          return out;
        }

        const outList: PyValue[] = [];
        if (step > 0) {
          for (let i = start; i < end; i += step) outList.push(clonePyValue(obj[i], expr.line));
        } else {
          for (let i = start; i > end; i += step) outList.push(clonePyValue(obj[i], expr.line));
        }
        return outList;
      }
      case 'AttributeExpr':
        throw createFriendlyError(
          'ATTRIBUTE_ERROR',
          expr.line,
          `Thuộc tính '.${expr.attribute}' không thể truy cập trực tiếp (dòng ${expr.line}).`,
          'Chỉ hỗ trợ gọi phương thức danh sách như .append(x) hoặc .pop().'
        );
      case 'CallExpr':
        return this.evalCall(expr);
    }
  }

  private evalCall(expr: Extract<ExprNode, { type: 'CallExpr' }>): PyValue {
    if (expr.callee.type === 'AttributeExpr') {
      const target = this.evalExpr(expr.callee.object);
      const args = expr.args.map((arg) => this.evalExpr(arg));
      const method = expr.callee.attribute;

      if (typeof target === 'string') {
        return callStringMethod(target, method, args, expr.line);
      }

      if (!Array.isArray(target)) {
        throw createFriendlyError(
          'ATTRIBUTE_ERROR',
          expr.line,
          `Giá trị kiểu ${pyTypeName(target)} không có phương thức '.${method}()' (dòng ${expr.line}).`
        );
      }
      const result = callListMethod(target, method, args, expr.line);
      const objName = exprToSource(expr.callee.object);
      const changedVars =
        expr.callee.object.type === 'IdentifierExpr'
          ? [expr.callee.object.name]
          : [];
      const explanationVi =
        method === 'append'
          ? `Thêm ${formatPyValue(args[0])} vào cuối danh sách '${objName}'.`
          : `Lấy và xóa phần tử ${formatPyValue(result)} khỏi danh sách '${objName}'.`;
      this.recordStep('assign', expr.line, explanationVi, { changedVars });
      return result;
    }

    if (expr.callee.type !== 'IdentifierExpr') {
      throw createFriendlyError(
        'TYPE_ERROR',
        expr.line,
        `Biểu thức '${exprToSource(expr.callee)}' không thể gọi như một hàm (dòng ${expr.line}).`
      );
    }

    const name = expr.callee.name;
    const args = expr.args.map((arg) => this.evalExpr(arg));

    if (name === 'print') {
      const lineText = args.map((arg) => formatPyValue(arg)).join(' ');
      this.output.push(lineText);
      this.recordStep('print', expr.line, `In ra màn hình: ${lineText}`);
      return null;
    }

    const userFn = this.functions.get(name);
    if (userFn) {
      return this.callUserFunction(userFn, args, expr.line);
    }

    if (isWorldAction(name)) {
      const actionRes = applyWorldAction(this.world, name, args, expr.line);
      this.world = actionRes.world;
      this.recordStep('world_action', expr.line, actionRes.explanationVi);
      return actionRes.result;
    }

    if (isBuiltinFunction(name)) {
      return callBuiltin(name, args, expr.line);
    }

    throw createFriendlyError(
      'NAME_ERROR',
      expr.line,
      `Không tìm thấy hàm '${name}()' (dòng ${expr.line}).`,
      `Hãy kiểm tra lại chính tả tên hàm hoặc khai báo hàm '${name}' bằng 'def' trước khi gọi.`
    );
  }

  private callUserFunction(
    fn: UserFunction,
    args: PyValue[],
    callLine: number
  ): PyValue {
    if (args.length !== fn.params.length) {
      throw createFriendlyError(
        'ARITY_ERROR',
        callLine,
        `Hàm '${fn.name}()' cần ${fn.params.length} tham số nhưng nhận được ${args.length} (dòng ${callLine}).`,
        `Khai báo hàm: def ${fn.name}(${fn.params.join(', ')}):`
      );
    }

    if (this.callStack.length >= this.maxCallDepth) {
      throw createFriendlyError(
        'MAX_CALL_DEPTH',
        callLine,
        `Số lần gọi hàm lồng nhau vượt quá giới hạn ${this.maxCallDepth} (dòng ${callLine}).`,
        'Hàm có thể đang tự gọi lại chính nó (đệ quy) mà thiếu điều kiện dừng.'
      );
    }

    const frameArgs: Record<string, PyValue> = {};
    const locals: Record<string, PyValue> = {};
    fn.params.forEach((param, idx) => {
      frameArgs[param] = clonePyValue(args[idx], callLine);
      locals[param] = args[idx];
    });

    const frame: ActiveFrame = {
      functionName: fn.name,
      args: frameArgs,
      locals,
      callLine,
    };

    const prevLoopDepth = this.loopDepth;
    this.loopDepth = 0;
    this.callStack.push(frame);

    try {
      const formattedArgs = fn.params
        .map((p) => `${p}=${formatPyValue(frameArgs[p])}`)
        .join(', ');
      this.recordStep(
        'call',
        callLine,
        `Gọi hàm '${fn.name}(${formattedArgs})'.`
      );
      this.execBlock(fn.body);
      this.recordStep(
        'return',
        fn.line,
        `Hàm '${fn.name}()' kết thúc và trả về None.`
      );
      return null;
    } catch (signal) {
      if (signal instanceof ReturnSignal) {
        return signal.value;
      }
      throw signal;
    } finally {
      this.callStack.pop();
      this.loopDepth = prevLoopDepth;
    }
  }
}

/**
 * Parses and executes a Python-subset program step by step, returning an
 * immutable array of TraceStep snapshots and any beginner-friendly Vietnamese error.
 */
export function runPython(
  source: string,
  initialWorld?: WorldState,
  options?: RunPythonOptions
): ExecutionResult {
  const world = initialWorld ? cloneWorld(initialWorld) : createEmptyWorldState(5, 5);
  const interpreter = new Interpreter(world, options);

  try {
    const program = parse(source);
    interpreter.execute(program);
    return { steps: interpreter.getSteps() };
  } catch (err) {
    if (err instanceof PythonFriendlyError) {
      return {
        steps: interpreter.getSteps(),
        error: err.friendly,
      };
    }
    return {
      steps: interpreter.getSteps(),
      error: {
        code: 'INTERNAL_ERROR',
        line: 1,
        messageVi: 'Đã xảy ra lỗi không mong muốn khi chạy chương trình.',
        hintVi: 'Hãy kiểm tra lại mã nguồn và thử chạy lại.',
      },
    };
  }
}
