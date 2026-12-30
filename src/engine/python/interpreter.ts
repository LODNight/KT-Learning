import {
  createEmptyWorldState,
  isPyDict,
  isPyInstance,
  isPySet,
  isPyTuple,
  type CallFrameSnapshot,
  type ExecutionResult,
  type PyDict,
  type PyInstance,
  type PyValue,
  type TraceEvent,
  type TraceStep,
  type VariableSnapshot,
  type WorldState,
} from '@/types/trace';
import {
  callBuiltin,
  callDictMethod,
  callListMethod,
  callSetMethod,
  callStringMethod,
  clonePyValue,
  ensureHashableKey,
  findDictEntryIndex,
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
  defaults: Array<PyValue | undefined>;
  body: StmtNode[];
  line: number;
}

interface UserClass {
  name: string;
  baseName?: string;
  methods: Map<string, UserFunction>;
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

const ERROR_CODE_TO_PYTHON_NAME: Record<string, string> = {
  ZERO_DIVISION: 'ZeroDivisionError',
  VALUE_ERROR: 'ValueError',
  INDEX_ERROR: 'IndexError',
  KEY_ERROR: 'KeyError',
  TYPE_ERROR: 'TypeError',
  NAME_ERROR: 'NameError',
  ATTRIBUTE_ERROR: 'AttributeError',
};

function matchesExceptType(errorCode: string, expectedType?: string): boolean {
  const pyName = ERROR_CODE_TO_PYTHON_NAME[errorCode];
  if (!pyName) return false; // Never swallow MAX_STEPS_EXCEEDED or MAX_CALL_DEPTH
  if (!expectedType || expectedType === 'Exception') return true;
  return pyName === expectedType;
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
    case 'TupleLiteral':
      return expr.elements.length === 1
        ? `(${exprToSource(expr.elements[0])},)`
        : `(${expr.elements.map(exprToSource).join(', ')})`;
    case 'SetLiteral':
      return `{${expr.elements.map(exprToSource).join(', ')}}`;
    case 'DictLiteral':
      return `{${expr.entries.map((e) => `${exprToSource(e.key)}: ${exprToSource(e.value)}`).join(', ')}}`;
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
  private readonly classes = new Map<string, UserClass>();
  private readonly callStack: ActiveFrame[] = [];
  private readonly output: string[] = [];
  private readonly steps: TraceStep[] = [];
  private world: WorldState;
  private loopDepth = 0;
  private readonly loopStack: Array<{
    label: string;
    kind: 'for' | 'while';
    iteration: number;
    total?: number;
    varName?: string;
    items?: PyValue[];
    rangeStop?: number;
  }> = [];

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
      loopInfo?: TraceStep['loopInfo'];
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
      step.loopInfo = {
        ...extra.loopInfo,
        ...(extra.loopInfo.items ? { items: [...extra.loopInfo.items] } : {}),
      };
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
        const evaluatedDefaults: Array<PyValue | undefined> = (stmt.defaults ?? []).map(
          (defaultExpr) =>
            defaultExpr ? clonePyValue(this.evalExpr(defaultExpr), stmt.line) : undefined
        );
        this.functions.set(stmt.name, {
          name: stmt.name,
          params: [...stmt.params],
          defaults: evaluatedDefaults,
          body: stmt.body,
          line: stmt.line,
        });
        const sig = stmt.params
          .map((p, idx) =>
            evaluatedDefaults[idx] !== undefined
              ? `${p}=${formatPyValue(evaluatedDefaults[idx]!)}`
              : p
          )
          .join(', ');
        this.recordStep(
          'assign',
          stmt.line,
          `Định nghĩa hàm '${stmt.name}(${sig})'.`
        );
        return;
      }

      case 'ClassStmt': {
        if (stmt.baseName && !this.classes.has(stmt.baseName)) {
          throw createFriendlyError(
            'NAME_ERROR',
            stmt.line,
            `Không tìm thấy lớp cha '${stmt.baseName}' khi khai báo 'class ${stmt.name}(${stmt.baseName})' ở dòng ${stmt.line}.`,
            `Hãy khai báo 'class ${stmt.baseName}:' phía trên trước khi kế thừa.`
          );
        }
        const methods = new Map<string, UserFunction>();
        for (const m of stmt.methods) {
          const evaluatedDefaults: Array<PyValue | undefined> = (m.defaults ?? []).map(
            (defaultExpr) =>
              defaultExpr ? clonePyValue(this.evalExpr(defaultExpr), m.line) : undefined
          );
          methods.set(m.name, {
            name: m.name,
            params: [...m.params],
            defaults: evaluatedDefaults,
            body: m.body,
            line: m.line,
          });
        }
        this.classes.set(stmt.name, {
          name: stmt.name,
          baseName: stmt.baseName,
          methods,
          line: stmt.line,
        });
        const inheritNote = stmt.baseName ? ` (kế thừa từ ${stmt.baseName})` : '';
        this.recordStep(
          'assign',
          stmt.line,
          `Định nghĩa lớp 'class ${stmt.name}'${inheritNote} với ${methods.size} phương thức.`
        );
        return;
      }

      case 'TryStmt': {
        try {
          this.execBlock(stmt.body);
        } catch (err) {
          if (err instanceof PythonFriendlyError) {
            const matched = stmt.handlers.find((h) =>
              matchesExceptType(err.friendly.code, h.errorType)
            );
            if (matched) {
              const pyErrName =
                ERROR_CODE_TO_PYTHON_NAME[err.friendly.code] ?? err.friendly.code;
              this.recordStep(
                'branch',
                matched.line,
                `Cầu chì except bắt an toàn lỗi ${pyErrName} tại dòng ${err.friendly.line}.`
              );
              this.execBlock(matched.body);
              return;
            }
          }
          throw err;
        }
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
        const isRangeCall =
          stmt.iterable.type === 'CallExpr' &&
          stmt.iterable.callee.type === 'IdentifierExpr' &&
          stmt.iterable.callee.name === 'range';
        const readConstInt = (node?: ExprNode): number | undefined => {
          if (!node) return undefined;
          if (node.type === 'NumberLiteral') return node.value;
          if (
            node.type === 'UnaryExpr' &&
            node.operator === '-' &&
            node.operand.type === 'NumberLiteral'
          ) {
            return -node.operand.value;
          }
          return undefined;
        };
        let rangeStop: number | undefined;
        if (isRangeCall && stmt.iterable.type === 'CallExpr') {
          const stopArg =
            stmt.iterable.args.length === 1
              ? stmt.iterable.args[0]
              : stmt.iterable.args[1];
          rangeStop = readConstInt(stopArg);
        }

        const iterableValue = this.evalExpr(stmt.iterable);
        let items: PyValue[];
        if (Array.isArray(iterableValue)) {
          items = iterableValue.map((item) => clonePyValue(item, stmt.line));
        } else if (typeof iterableValue === 'string') {
          items = Array.from(iterableValue);
        } else if (isPyTuple(iterableValue) || isPySet(iterableValue)) {
          items = iterableValue.items.map((item) => clonePyValue(item, stmt.line));
        } else if (isPyDict(iterableValue)) {
          items = iterableValue.entries.map(([k]) => clonePyValue(k, stmt.line));
        } else {
          throw createFriendlyError(
            'TYPE_ERROR',
            stmt.line,
            `Không thể lặp bằng 'for' trên giá trị kiểu ${pyTypeName(iterableValue)} (dòng ${stmt.line}).`,
            'Hãy lặp trên danh sách (list), chuỗi (str), dict, tuple, set hoặc range(...).'
          );
        }

        // If range(var) used a variable stop, infer stop for positive step=1 numeric sequence
        if (
          isRangeCall &&
          rangeStop === undefined &&
          items.length > 0 &&
          typeof items[0] === 'number' &&
          typeof items[items.length - 1] === 'number' &&
          (items.length === 1 ||
            (typeof items[1] === 'number' && items[1] - items[0] === 1))
        ) {
          rangeStop = (items[items.length - 1] as number) + 1;
        }

        const previewItems = items.slice(0, 12);

        if (items.length === 0) {
          this.recordStep(
            'loop',
            stmt.line,
            `Vòng lặp '${iterLabel}' không có phần tử nào để duyệt.`,
            {
              loopInfo: {
                label: iterLabel,
                iteration: 0,
                total: 0,
                action: 'exit',
                depth: this.loopDepth + 1,
                kind: 'for',
                varName: stmt.variable,
                items: [],
                rangeStop,
              },
            }
          );
          return;
        }

        this.loopDepth += 1;
        const frame = {
          label: iterLabel,
          kind: 'for' as const,
          iteration: 0,
          total: items.length,
          varName: stmt.variable,
          items: previewItems,
          rangeStop,
        };
        this.loopStack.push(frame);
        try {
          for (let i = 0; i < items.length; i += 1) {
            const currentItem = clonePyValue(items[i], stmt.line);
            frame.iteration = i + 1;
            this.writeVariable(stmt.variable, currentItem);
            this.recordStep(
              'loop',
              stmt.line,
              `Lượt lặp ${i + 1}/${items.length}: gán ${stmt.variable} = ${formatPyValue(currentItem)}.`,
              {
                loopInfo: {
                  ...frame,
                  action: 'iter',
                  depth: this.loopDepth,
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
          this.loopStack.pop();
          this.loopDepth -= 1;
        }
        return;
      }

      case 'WhileStmt': {
        const condExpr = exprToSource(stmt.condition);
        const loopLabel = `while ${condExpr}`;
        let iteration = 0;
        this.loopDepth += 1;
        const frame = {
          label: loopLabel,
          kind: 'while' as const,
          iteration: 0,
        };
        this.loopStack.push(frame);
        try {
          while (true) {
            const condValue = this.evalExpr(stmt.condition);
            const condBool = isTruthy(condValue);
            const nextIter = condBool ? iteration + 1 : iteration;
            frame.iteration = nextIter;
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
                  iteration: nextIter,
                  action: condBool ? 'iter' : 'exit',
                  depth: this.loopDepth,
                  kind: 'while',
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
          this.loopStack.pop();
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
        const topLoop = this.loopStack[this.loopStack.length - 1];
        this.recordStep(
          'loop',
          stmt.line,
          'Gặp lệnh break: thoát khỏi vòng lặp ngay lập tức.',
          {
            loopInfo: topLoop
              ? { ...topLoop, action: 'break', depth: this.loopDepth }
              : {
                  label: 'loop',
                  iteration: 0,
                  action: 'break',
                  depth: this.loopDepth,
                },
          }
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
        const topLoop = this.loopStack[this.loopStack.length - 1];
        this.recordStep(
          'loop',
          stmt.line,
          'Gặp lệnh continue: chuyển sang lượt lặp tiếp theo.',
          {
            loopInfo: topLoop
              ? { ...topLoop, action: 'continue', depth: this.loopDepth }
              : {
                  label: 'loop',
                  iteration: 0,
                  action: 'continue',
                  depth: this.loopDepth,
                },
          }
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

      case 'DelStmt': {
        const targetObj = this.evalExpr(stmt.object);
        const rawKey = this.evalExpr(stmt.index);
        const objLabel = exprToSource(stmt.object);
        const changedVars =
          stmt.object.type === 'IdentifierExpr' ? [stmt.object.name] : [];

        if (isPyDict(targetObj)) {
          ensureHashableKey(rawKey, stmt.line, 'dict');
          const idx = findDictEntryIndex(targetObj, rawKey);
          if (idx === -1) {
            throw createFriendlyError(
              'KEY_ERROR',
              stmt.line,
              `Không tìm thấy khóa ${formatPyValue(rawKey)} trong từ điển '${objLabel}' để xóa (dòng ${stmt.line}).`
            );
          }
          targetObj.entries.splice(idx, 1);
          this.recordStep(
            'assign',
            stmt.line,
            `Xóa khóa ${formatPyValue(rawKey)} khỏi từ điển '${objLabel}'.`,
            { changedVars }
          );
          return;
        }
        if (Array.isArray(targetObj)) {
          const idx = this.resolveIndex(targetObj.length, rawKey, stmt.line);
          targetObj.splice(idx, 1);
          this.recordStep(
            'assign',
            stmt.line,
            `Xóa phần tử tại vị trí ${formatPyValue(rawKey)} của '${objLabel}'.`,
            { changedVars }
          );
          return;
        }
        throw createFriendlyError(
          'TYPE_ERROR',
          stmt.line,
          `Không thể dùng 'del' trên kiểu ${pyTypeName(targetObj)} (dòng ${stmt.line}).`,
          'Lệnh del dùng cho từ điển (del d[k]) hoặc danh sách (del arr[i]).'
        );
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

    if (stmt.target.type === 'TupleTarget') {
      const rhsValue = this.evalExpr(stmt.value);
      let items: PyValue[];
      if (isPyTuple(rhsValue)) {
        items = rhsValue.items;
      } else if (Array.isArray(rhsValue)) {
        items = rhsValue;
      } else {
        throw createFriendlyError(
          'TYPE_ERROR',
          stmt.line,
          `Không thể tách (unpack) kiểu ${pyTypeName(rhsValue)} vào ${stmt.target.names.length} biến (dòng ${stmt.line}).`,
          'Hãy tách từ một tuple hoặc danh sách, ví dụ: x, y = (2, 3).'
        );
      }
      if (items.length !== stmt.target.names.length) {
        throw createFriendlyError(
          'VALUE_ERROR',
          stmt.line,
          `Số biến tách (${stmt.target.names.length}) không khớp với số phần tử (${items.length}) ở dòng ${stmt.line}.`,
          'Hãy đảm bảo số biến ở vế trái bằng đúng độ dài tuple/list ở vế phải.'
        );
      }
      const pairs: string[] = [];
      stmt.target.names.forEach((name, idx) => {
        const val = clonePyValue(items[idx], stmt.line);
        this.writeVariable(name, val);
        pairs.push(`${name} = ${formatPyValue(val)}`);
      });
      this.recordStep(
        'assign',
        stmt.line,
        `Tách giá trị (unpack): ${pairs.join(', ')}.`,
        { changedVars: [...stmt.target.names] }
      );
      return;
    }

    if (stmt.target.type === 'AttributeTarget') {
      const targetObj = this.evalExpr(stmt.target.object);
      if (!isPyInstance(targetObj)) {
        throw createFriendlyError(
          'ATTRIBUTE_ERROR',
          stmt.line,
          `Không thể gán thuộc tính '.${stmt.target.attribute}' cho kiểu ${pyTypeName(targetObj)} (dòng ${stmt.line}).`,
          'Chỉ đối tượng tạo từ class (ví dụ: self.pin = 100) mới hỗ trợ gán thuộc tính.'
        );
      }
      const attr = stmt.target.attribute;
      const rhsValue = this.evalExpr(stmt.value);
      let nextValue: PyValue;
      if (stmt.operator === '=') {
        nextValue = rhsValue;
      } else {
        if (!hasOwn(targetObj.fields, attr)) {
          throw createFriendlyError(
            'ATTRIBUTE_ERROR',
            stmt.line,
            `Đối tượng '${targetObj.className}' chưa có thuộc tính '.${attr}' để cập nhật '${stmt.operator}' (dòng ${stmt.line}).`,
            `Hãy khởi tạo self.${attr} trong __init__ trước khi dùng '${stmt.operator}'.`
          );
        }
        nextValue =
          stmt.operator === '+='
            ? this.applyBinaryOp('+', targetObj.fields[attr], rhsValue, stmt.line)
            : this.applyBinaryOp('-', targetObj.fields[attr], rhsValue, stmt.line);
      }
      targetObj.fields[attr] = clonePyValue(nextValue, stmt.line);
      const targetLabel = exprToSource(stmt.target.object);
      const changedVars =
        stmt.target.object.type === 'IdentifierExpr' ? [stmt.target.object.name] : [];
      this.recordStep(
        'assign',
        stmt.line,
        `Gán thuộc tính ${targetLabel}.${attr} = ${formatPyValue(nextValue)}.`,
        { changedVars }
      );
      return;
    }

    // IndexTarget assignment: obj[idx] = val
    const targetObj = this.evalExpr(stmt.target.object);
    if (isPyDict(targetObj)) {
      const rawKey = this.evalExpr(stmt.target.index);
      ensureHashableKey(rawKey, stmt.line, 'dict');
      const rhsValue = this.evalExpr(stmt.value);
      const existingIdx = findDictEntryIndex(targetObj, rawKey);
      let nextValue: PyValue;
      if (stmt.operator === '=') {
        nextValue = rhsValue;
      } else {
        if (existingIdx === -1) {
          throw createFriendlyError(
            'KEY_ERROR',
            stmt.line,
            `Khóa ${formatPyValue(rawKey)} chưa tồn tại trong từ điển để cập nhật '${stmt.operator}' (dòng ${stmt.line}).`,
            'Hãy dùng d.get(k, 0) + giá_trị hoặc khởi tạo khóa trước.'
          );
        }
        nextValue =
          stmt.operator === '+='
            ? this.applyBinaryOp('+', targetObj.entries[existingIdx][1], rhsValue, stmt.line)
            : this.applyBinaryOp('-', targetObj.entries[existingIdx][1], rhsValue, stmt.line);
      }
      const clonedVal = clonePyValue(nextValue, stmt.line);
      if (existingIdx === -1) {
        targetObj.entries.push([clonePyValue(rawKey, stmt.line), clonedVal]);
      } else {
        targetObj.entries[existingIdx][1] = clonedVal;
      }
      const targetLabel = exprToSource(stmt.target.object);
      const changedVars =
        stmt.target.object.type === 'IdentifierExpr'
          ? [stmt.target.object.name]
          : [];
      this.recordStep(
        'assign',
        stmt.line,
        `${existingIdx === -1 ? 'Thêm' : 'Cập nhật'} ${targetLabel}[${formatPyValue(rawKey)}] = ${formatPyValue(nextValue)}.`,
        { changedVars }
      );
      return;
    }
    if (!Array.isArray(targetObj)) {
      const hint = isPyTuple(targetObj)
        ? 'Tuple là bất biến (immutable), không thể thay đổi phần tử sau khi tạo. Hãy dùng list nếu cần sửa.'
        : 'Chỉ danh sách (list) hoặc từ điển (dict) mới hỗ trợ gán bằng cú pháp obj[k] = giá_trị.';
      throw createFriendlyError(
        'TYPE_ERROR',
        stmt.line,
        `Không thể gán phần tử theo chỉ số cho kiểu ${pyTypeName(targetObj)} (dòng ${stmt.line}).`,
        hint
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
        } else if (isPyTuple(right) || isPySet(right)) {
          found = right.items.some((item) => pyValuesEqual(item, left));
        } else if (isPyDict(right)) {
          found = findDictEntryIndex(right, left) !== -1;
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
      case 'TupleLiteral':
        return {
          __pyType: 'tuple',
          items: expr.elements.map((element) => this.evalExpr(element)),
        };
      case 'SetLiteral': {
        const items: PyValue[] = [];
        for (const el of expr.elements) {
          const val = this.evalExpr(el);
          ensureHashableKey(val, expr.line, 'set');
          if (!items.some((existing) => pyValuesEqual(existing, val))) {
            items.push(clonePyValue(val, expr.line));
          }
        }
        return { __pyType: 'set', items };
      }
      case 'DictLiteral': {
        const dict: PyDict = { __pyType: 'dict', entries: [] };
        for (const entry of expr.entries) {
          const k = this.evalExpr(entry.key);
          ensureHashableKey(k, expr.line, 'dict');
          const v = this.evalExpr(entry.value);
          const existingIdx = findDictEntryIndex(dict, k);
          if (existingIdx === -1) {
            dict.entries.push([clonePyValue(k, expr.line), clonePyValue(v, expr.line)]);
          } else {
            dict.entries[existingIdx][1] = clonePyValue(v, expr.line);
          }
        }
        return dict;
      }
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
        if (isPyTuple(obj)) {
          const idx = this.resolveIndex(obj.items.length, rawIdx, expr.line);
          return obj.items[idx];
        }
        if (typeof obj === 'string') {
          const idx = this.resolveIndex(obj.length, rawIdx, expr.line);
          return obj[idx];
        }
        if (isPyDict(obj)) {
          ensureHashableKey(rawIdx, expr.line, 'dict');
          const idx = findDictEntryIndex(obj, rawIdx);
          if (idx === -1) {
            throw createFriendlyError(
              'KEY_ERROR',
              expr.line,
              `Không tìm thấy khóa ${formatPyValue(rawIdx)} trong từ điển (dòng ${expr.line}).`,
              'Hãy dùng d.get(khoa, gia_tri_mac_dinh) để tra cứu an toàn không bị lỗi KeyError.'
            );
          }
          return obj.entries[idx][1];
        }
        throw createFriendlyError(
          'TYPE_ERROR',
          expr.line,
          `Không thể lấy phần tử theo chỉ số từ kiểu ${pyTypeName(obj)} (dòng ${expr.line}).`
        );
      }
      case 'SliceExpr': {
        const obj = this.evalExpr(expr.object);
        if (typeof obj !== 'string' && !Array.isArray(obj) && !isPyTuple(obj)) {
          throw createFriendlyError(
            'TYPE_ERROR',
            expr.line,
            `Phép cắt lát [a:b] chỉ áp dụng cho chuỗi (str), list hoặc tuple — không hỗ trợ kiểu ${pyTypeName(obj)} (dòng ${expr.line}).`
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

        const seq = isPyTuple(obj) ? obj.items : obj;
        const len = seq.length;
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

        const outItems: PyValue[] = [];
        if (step > 0) {
          for (let i = start; i < end; i += step) outItems.push(clonePyValue(seq[i], expr.line));
        } else {
          for (let i = start; i > end; i += step) outItems.push(clonePyValue(seq[i], expr.line));
        }
        return isPyTuple(obj) ? { __pyType: 'tuple', items: outItems } : outItems;
      }
      case 'AttributeExpr': {
        const obj = this.evalExpr(expr.object);
        if (isPyInstance(obj)) {
          if (hasOwn(obj.fields, expr.attribute)) {
            return obj.fields[expr.attribute];
          }
          throw createFriendlyError(
            'ATTRIBUTE_ERROR',
            expr.line,
            `Đối tượng '${obj.className}' không có thuộc tính '.${expr.attribute}' (dòng ${expr.line}).`,
            `Hãy kiểm tra đã gán self.${expr.attribute} trong __init__ hoặc đúng chính tả tên thuộc tính chưa.`
          );
        }
        throw createFriendlyError(
          'ATTRIBUTE_ERROR',
          expr.line,
          `Thuộc tính '.${expr.attribute}' không thể truy cập trên kiểu ${pyTypeName(obj)} (dòng ${expr.line}).`,
          'Chỉ đối tượng của class mới đọc được thuộc tính trực tiếp (ví dụ: r.pin).'
        );
      }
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

      if (isPyDict(target)) {
        const res = callDictMethod(target, method, args, expr.line);
        if (res.mutated && res.explanationVi) {
          const changedVars =
            expr.callee.object.type === 'IdentifierExpr'
              ? [expr.callee.object.name]
              : [];
          this.recordStep('assign', expr.line, res.explanationVi, { changedVars });
        }
        return res.result;
      }

      if (isPySet(target)) {
        const res = callSetMethod(target, method, args, expr.line);
        if (res.mutated && res.explanationVi) {
          const changedVars =
            expr.callee.object.type === 'IdentifierExpr'
              ? [expr.callee.object.name]
              : [];
          this.recordStep('assign', expr.line, res.explanationVi, { changedVars });
        }
        return res.result;
      }

      if (isPyInstance(target)) {
        const methodFn = this.lookupClassMethod(target.className, method);
        if (!methodFn) {
          throw createFriendlyError(
            'ATTRIBUTE_ERROR',
            expr.line,
            `Lớp '${target.className}' không có phương thức '.${method}()' (dòng ${expr.line}).`,
            `Hãy kiểm tra lại tên phương thức hoặc bổ sung 'def ${method}(self):' trong class ${target.className}.`
          );
        }
        return this.callUserFunction(
          methodFn,
          [target, ...args],
          expr.line,
          `${target.className}.${method}`
        );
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

    const userClass = this.classes.get(name);
    if (userClass) {
      const instance: PyInstance = {
        __pyType: 'instance',
        className: userClass.name,
        fields: {},
      };
      const initFn = this.lookupClassMethod(userClass.name, '__init__');
      if (initFn) {
        this.callUserFunction(
          initFn,
          [instance, ...args],
          expr.line,
          `${userClass.name}.__init__`
        );
      } else if (args.length > 0) {
        throw createFriendlyError(
          'ARITY_ERROR',
          expr.line,
          `Lớp '${userClass.name}' không có __init__ nhận đối số nhưng bạn truyền ${args.length} đối số (dòng ${expr.line}).`
        );
      }
      return instance;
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

  private lookupClassMethod(className: string, methodName: string): UserFunction | null {
    let currName: string | undefined = className;
    let depth = 0;
    while (currName && depth < 16) {
      const cls = this.classes.get(currName);
      if (!cls) return null;
      const found = cls.methods.get(methodName);
      if (found) return found;
      currName = cls.baseName;
      depth += 1;
    }
    return null;
  }

  private callUserFunction(
    fn: UserFunction,
    args: PyValue[],
    callLine: number,
    displayName?: string
  ): PyValue {
    const fnDisplayName = displayName ?? fn.name;
    const requiredCount = fn.params.reduce(
      (count, _, idx) => (fn.defaults[idx] === undefined ? count + 1 : count),
      0
    );
    if (args.length < requiredCount || args.length > fn.params.length) {
      const expectedText =
        requiredCount === fn.params.length
          ? `${fn.params.length}`
          : `từ ${requiredCount} đến ${fn.params.length}`;
      throw createFriendlyError(
        'ARITY_ERROR',
        callLine,
        `Hàm '${fnDisplayName}()' cần ${expectedText} tham số nhưng nhận được ${args.length} (dòng ${callLine}).`,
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
      const resolvedArg =
        idx < args.length
          ? args[idx]
          : clonePyValue(fn.defaults[idx] as PyValue, callLine);
      frameArgs[param] = clonePyValue(resolvedArg, callLine);
      locals[param] = resolvedArg;
    });

    const frame: ActiveFrame = {
      functionName: fnDisplayName,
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
        `Gọi hàm '${fnDisplayName}(${formattedArgs})'.`
      );
      this.execBlock(fn.body);
      this.recordStep(
        'return',
        fn.line,
        `Hàm '${fnDisplayName}()' kết thúc và trả về None.`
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
