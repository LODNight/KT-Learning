import type { PyValue } from '@/types/trace';
import { createFriendlyError } from './errors';

const MAX_RANGE_LENGTH = 10_000;
export const MAX_CLONE_NODES = 10_000;
export const MAX_CLONE_DEPTH = 32;

export const BUILTIN_NAMES = new Set<string>([
  'len',
  'range',
  'int',
  'float',
  'str',
  'abs',
  'min',
  'max',
]);

export function isBuiltinFunction(name: string): boolean {
  return BUILTIN_NAMES.has(name);
}

/**
 * Recursively deep-clones a PyValue so snapshots and copies never share mutable arrays.
 * Enforces element-node and nesting-depth caps to prevent exponential memory growth.
 */
export function clonePyValue(value: PyValue, line = 1): PyValue {
  let nodes = 0;
  const cloneInner = (current: PyValue, depth: number): PyValue => {
    if (!Array.isArray(current)) {
      return current;
    }
    if (depth >= MAX_CLONE_DEPTH) {
      throw createFriendlyError(
        'VALUE_ERROR',
        line,
        `Danh sách lồng nhau quá sâu (tối đa ${MAX_CLONE_DEPTH} cấp) ở dòng ${line}.`,
        'Hãy giảm độ sâu lồng nhau của danh sách để tránh làm treo trình duyệt.'
      );
    }
    const copy: PyValue[] = [];
    for (let i = 0; i < current.length; i += 1) {
      nodes += 1;
      if (nodes > MAX_CLONE_NODES) {
        throw createFriendlyError(
          'VALUE_ERROR',
          line,
          `Dữ liệu danh sách quá lớn (vượt quá ${MAX_CLONE_NODES} phần tử/nút) ở dòng ${line}.`,
          'Hãy giảm kích thước danh sách hoặc số lần lồng nhau để tránh làm treo trình duyệt.'
        );
      }
      copy.push(cloneInner(current[i], depth + 1));
    }
    return copy;
  };
  return cloneInner(value, 0);
}

/**
 * Type-safe deep equality for PyValue (distinguishes booleans from numbers).
 */
export function pyValuesEqual(left: PyValue, right: PyValue): boolean {
  if (Array.isArray(left) && Array.isArray(right)) {
    if (left.length !== right.length) return false;
    for (let i = 0; i < left.length; i += 1) {
      if (!pyValuesEqual(left[i], right[i])) return false;
    }
    return true;
  }
  if (Array.isArray(left) || Array.isArray(right)) {
    return false;
  }
  return left === right;
}

/**
 * Python truthiness rules for subset values.
 */
export function isTruthy(value: PyValue): boolean {
  if (value === null) return false;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0 && !Number.isNaN(value);
  if (typeof value === 'string') return value.length > 0;
  return value.length > 0;
}

function formatPyRepr(value: PyValue): string {
  if (typeof value === 'string') {
    const escaped = value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    return `'${escaped}'`;
  }
  return formatPyValue(value);
}

/**
 * Formats a PyValue the way Python's str() and print() display it.
 */
export function formatPyValue(value: PyValue): string {
  if (value === null) return 'None';
  if (typeof value === 'boolean') return value ? 'True' : 'False';
  if (typeof value === 'number') return Object.is(value, -0) ? '0' : String(value);
  if (typeof value === 'string') return value;
  return `[${value.map((item) => formatPyRepr(item)).join(', ')}]`;
}

export function pyTypeName(value: PyValue): string {
  if (value === null) return 'None';
  if (typeof value === 'boolean') return 'bool';
  if (typeof value === 'number') return Number.isInteger(value) ? 'int' : 'float';
  if (typeof value === 'string') return 'str';
  return 'list';
}

function requireArity(
  name: string,
  args: PyValue[],
  expected: number,
  line: number
): void {
  if (args.length !== expected) {
    throw createFriendlyError(
      'ARITY_ERROR',
      line,
      `Hàm '${name}()' cần đúng ${expected} đối số nhưng nhận được ${args.length} (dòng ${line}).`,
      `Hãy kiểm tra lại các đối số truyền vào '${name}(...)'.`
    );
  }
}

function requireInt(
  fnName: string,
  value: PyValue,
  line: number
): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw createFriendlyError(
      'TYPE_ERROR',
      line,
      `Hàm '${fnName}()' yêu cầu số nguyên nhưng nhận được giá trị kiểu ${pyTypeName(value)} (${formatPyValue(value)}) ở dòng ${line}.`,
      'Hãy truyền một số nguyên như 1, 2, 5.'
    );
  }
  return value;
}

function buildRange(args: PyValue[], line: number): PyValue[] {
  if (args.length < 1 || args.length > 3) {
    throw createFriendlyError(
      'ARITY_ERROR',
      line,
      `Hàm 'range()' nhận từ 1 đến 3 đối số nhưng bạn truyền ${args.length} (dòng ${line}).`,
      'Ví dụ đúng: range(5), range(1, 6), hoặc range(0, 10, 2).'
    );
  }

  let start = 0;
  let stop = 0;
  let step = 1;

  if (args.length === 1) {
    stop = requireInt('range', args[0], line);
  } else if (args.length === 2) {
    start = requireInt('range', args[0], line);
    stop = requireInt('range', args[1], line);
  } else {
    start = requireInt('range', args[0], line);
    stop = requireInt('range', args[1], line);
    step = requireInt('range', args[2], line);
  }

  if (step === 0) {
    throw createFriendlyError(
      'VALUE_ERROR',
      line,
      `Bước nhảy của 'range()' không thể bằng 0 (dòng ${line}).`,
      'Hãy dùng bước nhảy khác 0 (ví dụ: 1 hoặc -1).'
    );
  }

  const count =
    step > 0
      ? stop > start
        ? Math.ceil((stop - start) / step)
        : 0
      : start > stop
        ? Math.ceil((start - stop) / -step)
        : 0;

  if (count > MAX_RANGE_LENGTH) {
    throw createFriendlyError(
      'VALUE_ERROR',
      line,
      `Dãy 'range()' quá lớn (${count} phần tử, tối đa ${MAX_RANGE_LENGTH}) ở dòng ${line}.`,
      'Hãy thu hẹp khoảng giá trị trong range() để tránh treo chương trình.'
    );
  }

  const result: PyValue[] = [];
  if (step > 0) {
    for (let i = start; i < stop; i += step) {
      result.push(i);
    }
  } else {
    for (let i = start; i > stop; i += step) {
      result.push(i);
    }
  }
  return result;
}

function selectExtreme(
  name: 'min' | 'max',
  args: PyValue[],
  line: number
): PyValue {
  if (args.length === 0) {
    throw createFriendlyError(
      'ARITY_ERROR',
      line,
      `Hàm '${name}()' cần ít nhất 1 đối số (dòng ${line}).`,
      `Ví dụ: ${name}([3, 1, 2]) hoặc ${name}(3, 1, 2).`
    );
  }

  let items: PyValue[];
  if (args.length === 1) {
    if (!Array.isArray(args[0])) {
      throw createFriendlyError(
        'TYPE_ERROR',
        line,
        `Khi truyền 1 đối số cho '${name}()', đối số phải là danh sách (dòng ${line}).`,
        `Ví dụ: ${name}([1, 2, 3]) hoặc ${name}(1, 2).`
      );
    }
    items = args[0];
    if (items.length === 0) {
      throw createFriendlyError(
        'VALUE_ERROR',
        line,
        `Không thể tìm '${name}()' của một danh sách rỗng (dòng ${line}).`,
        'Hãy kiểm tra danh sách có ít nhất 1 phần tử trước khi gọi.'
      );
    }
  } else {
    items = args;
  }

  const first = items[0];
  if (typeof first !== 'number' && typeof first !== 'string') {
    throw createFriendlyError(
      'TYPE_ERROR',
      line,
      `Hàm '${name}()' chỉ hỗ trợ so sánh số hoặc chuỗi, không hỗ trợ kiểu ${pyTypeName(first)} (dòng ${line}).`
    );
  }
  let best: number | string = first;

  for (let i = 1; i < items.length; i += 1) {
    const current = items[i];
    if (
      (typeof current !== 'number' && typeof current !== 'string') ||
      typeof current !== typeof best
    ) {
      throw createFriendlyError(
        'TYPE_ERROR',
        line,
        `Hàm '${name}()' không thể so sánh ${pyTypeName(best)} với ${pyTypeName(current)} (dòng ${line}).`,
        'Hãy đảm bảo các phần tử đều là số hoặc đều là chuỗi.'
      );
    }
    if (name === 'min' ? current < best : current > best) {
      best = current;
    }
  }

  return best;
}

/**
 * Evaluates a pure built-in Python function (print is handled by the interpreter).
 */
export function callBuiltin(
  name: string,
  args: PyValue[],
  line: number
): PyValue {
  switch (name) {
    case 'len': {
      requireArity('len', args, 1, line);
      const target = args[0];
      if (typeof target === 'string' || Array.isArray(target)) {
        return target.length;
      }
      throw createFriendlyError(
        'TYPE_ERROR',
        line,
        `Hàm 'len()' chỉ áp dụng cho chuỗi hoặc danh sách, không dùng được cho ${pyTypeName(target)} (dòng ${line}).`
      );
    }

    case 'range':
      return buildRange(args, line);

    case 'int': {
      requireArity('int', args, 1, line);
      const val = args[0];
      if (typeof val === 'number') {
        if (!Number.isFinite(val)) {
          throw createFriendlyError(
            'VALUE_ERROR',
            line,
            `Không thể chuyển giá trị không hữu hạn sang int ở dòng ${line}.`
          );
        }
        return Math.trunc(val);
      }
      if (typeof val === 'boolean') return val ? 1 : 0;
      if (typeof val === 'string') {
        const trimmed = val.trim();
        if (!/^[+-]?\d+$/.test(trimmed)) {
          throw createFriendlyError(
            'VALUE_ERROR',
            line,
            `Không thể chuyển chuỗi '${val}' sang số nguyên int ở dòng ${line}.`,
            "Chuỗi hợp lệ cho int() ví dụ: '42' hoặc '-7'."
          );
        }
        return Number.parseInt(trimmed, 10);
      }
      throw createFriendlyError(
        'TYPE_ERROR',
        line,
        `Hàm 'int()' không hỗ trợ kiểu ${pyTypeName(val)} (dòng ${line}).`
      );
    }

    case 'float': {
      requireArity('float', args, 1, line);
      const val = args[0];
      if (typeof val === 'number') return val;
      if (typeof val === 'boolean') return val ? 1 : 0;
      if (typeof val === 'string') {
        const trimmed = val.trim();
        if (
          trimmed.length === 0 ||
          !/^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(trimmed)
        ) {
          throw createFriendlyError(
            'VALUE_ERROR',
            line,
            `Không thể chuyển chuỗi '${val}' sang số thực float ở dòng ${line}.`,
            "Chuỗi hợp lệ cho float() ví dụ: '3.14' hoặc '5'."
          );
        }
        return Number.parseFloat(trimmed);
      }
      throw createFriendlyError(
        'TYPE_ERROR',
        line,
        `Hàm 'float()' không hỗ trợ kiểu ${pyTypeName(val)} (dòng ${line}).`
      );
    }

    case 'str': {
      requireArity('str', args, 1, line);
      return formatPyValue(args[0]);
    }

    case 'abs': {
      requireArity('abs', args, 1, line);
      const val = args[0];
      if (typeof val === 'number') return Math.abs(val);
      if (typeof val === 'boolean') return val ? 1 : 0;
      throw createFriendlyError(
        'TYPE_ERROR',
        line,
        `Hàm 'abs()' yêu cầu một số nhưng nhận được kiểu ${pyTypeName(val)} (dòng ${line}).`
      );
    }

    case 'min':
      return selectExtreme('min', args, line);

    case 'max':
      return selectExtreme('max', args, line);

    default:
      throw createFriendlyError(
        'NAME_ERROR',
        line,
        `Không tìm thấy hàm '${name}' ở dòng ${line}.`
      );
  }
}

/**
 * Executes supported Python list methods (.append and .pop) in place.
 */
export function callListMethod(
  list: PyValue[],
  method: string,
  args: PyValue[],
  line: number
): PyValue {
  if (method === 'append') {
    requireArity('append', args, 1, line);
    list.push(clonePyValue(args[0], line));
    return null;
  }

  if (method === 'pop') {
    if (args.length > 1) {
      throw createFriendlyError(
        'ARITY_ERROR',
        line,
        `Phương thức '.pop()' nhận tối đa 1 đối số nhưng nhận được ${args.length} (dòng ${line}).`,
        'Dùng list.pop() để lấy phần tử cuối hoặc list.pop(i) để lấy phần tử thứ i.'
      );
    }
    if (list.length === 0) {
      throw createFriendlyError(
        'INDEX_ERROR',
        line,
        `Không thể gọi '.pop()' trên danh sách rỗng ở dòng ${line}.`,
        'Hãy kiểm tra độ dài danh sách (len(arr) > 0) trước khi lấy phần tử.'
      );
    }
    const rawIdx = args.length === 0 ? list.length - 1 : requireInt('pop', args[0], line);
    const resolvedIdx = rawIdx < 0 ? list.length + rawIdx : rawIdx;
    if (resolvedIdx < 0 || resolvedIdx >= list.length) {
      throw createFriendlyError(
        'INDEX_ERROR',
        line,
        `Chỉ số pop(${rawIdx}) nằm ngoài phạm vi danh sách (độ dài ${list.length}) ở dòng ${line}.`,
        `Chỉ số hợp lệ từ ${-list.length} đến ${list.length - 1}.`
      );
    }
    const [removed] = list.splice(resolvedIdx, 1);
    return removed;
  }

  throw createFriendlyError(
    'ATTRIBUTE_ERROR',
    line,
    `Danh sách không hỗ trợ phương thức '.${method}()' ở dòng ${line}.`,
    'Các phương thức danh sách được hỗ trợ là .append(x) và .pop(idx).'
  );
}

const MAX_STRING_RESULT_LENGTH = 10_000;

/**
 * Executes supported Python string methods (.upper, .lower, .strip, .split, .replace, .join).
 */
export function callStringMethod(
  str: string,
  method: string,
  args: PyValue[],
  line: number
): PyValue {
  switch (method) {
    case 'upper':
      requireArity('upper', args, 0, line);
      return str.toUpperCase();

    case 'lower':
      requireArity('lower', args, 0, line);
      return str.toLowerCase();

    case 'strip': {
      if (args.length > 1) {
        throw createFriendlyError(
          'ARITY_ERROR',
          line,
          `Phương thức '.strip()' nhận tối đa 1 đối số nhưng nhận được ${args.length} (dòng ${line}).`
        );
      }
      if (args.length === 0 || args[0] === null) {
        return str.trim();
      }
      if (typeof args[0] !== 'string') {
        throw createFriendlyError(
          'TYPE_ERROR',
          line,
          `Đối số của '.strip()' phải là chuỗi (str) ở dòng ${line}.`
        );
      }
      const chars = new Set(Array.from(args[0]));
      let start = 0;
      let end = str.length;
      while (start < end && chars.has(str[start])) start += 1;
      while (end > start && chars.has(str[end - 1])) end -= 1;
      return str.slice(start, end);
    }

    case 'split': {
      if (args.length > 1) {
        throw createFriendlyError(
          'ARITY_ERROR',
          line,
          `Phương thức '.split()' nhận tối đa 1 đối số nhưng nhận được ${args.length} (dòng ${line}).`
        );
      }
      if (args.length === 0 || args[0] === null) {
        const trimmed = str.trim();
        return trimmed.length === 0 ? [] : trimmed.split(/\s+/);
      }
      if (typeof args[0] !== 'string') {
        throw createFriendlyError(
          'TYPE_ERROR',
          line,
          `Ký tự phân tách trong '.split()' phải là chuỗi (str) ở dòng ${line}.`
        );
      }
      if (args[0].length === 0) {
        throw createFriendlyError(
          'VALUE_ERROR',
          line,
          `Ký tự phân tách trong '.split("")' không được rỗng (dòng ${line}).`,
          'Hãy truyền ký tự phân tách cụ thể, ví dụ: s.split(",") hoặc để trống s.split().'
        );
      }
      return str.split(args[0]);
    }

    case 'replace': {
      requireArity('replace', args, 2, line);
      const [oldStr, newStr] = args;
      if (typeof oldStr !== 'string' || typeof newStr !== 'string') {
        throw createFriendlyError(
          'TYPE_ERROR',
          line,
          `Phương thức '.replace(cu, moi)' yêu cầu cả hai đối số đều là chuỗi (dòng ${line}).`
        );
      }
      const replaced = str.split(oldStr).join(newStr);
      if (replaced.length > MAX_STRING_RESULT_LENGTH) {
        throw createFriendlyError(
          'VALUE_ERROR',
          line,
          `Kết quả sau '.replace()' quá dài (tối đa ${MAX_STRING_RESULT_LENGTH} ký tự, dòng ${line}).`
        );
      }
      return replaced;
    }

    case 'join': {
      requireArity('join', args, 1, line);
      const iterable = args[0];
      if (!Array.isArray(iterable)) {
        throw createFriendlyError(
          'TYPE_ERROR',
          line,
          `Phương thức '.join()' yêu cầu một danh sách (list) các chuỗi ở dòng ${line}.`,
          'Ví dụ đúng: "-".join(["A", "B", "C"]).'
        );
      }
      const parts: string[] = [];
      let totalLen = 0;
      for (const item of iterable) {
        if (typeof item !== 'string') {
          throw createFriendlyError(
            'TYPE_ERROR',
            line,
            `Mọi phần tử trong '.join()' phải là chuỗi (str), tìm thấy ${pyTypeName(item)} ở dòng ${line}.`,
            'Hãy chuyển số sang chuỗi bằng str(...) trước khi nối.'
          );
        }
        totalLen += item.length + (parts.length > 0 ? str.length : 0);
        if (totalLen > MAX_STRING_RESULT_LENGTH) {
          throw createFriendlyError(
            'VALUE_ERROR',
            line,
            `Chuỗi sau khi '.join()' quá dài (tối đa ${MAX_STRING_RESULT_LENGTH} ký tự, dòng ${line}).`
          );
        }
        parts.push(item);
      }
      return parts.join(str);
    }

    default:
      throw createFriendlyError(
        'ATTRIBUTE_ERROR',
        line,
        `Chuỗi (str) không hỗ trợ phương thức '.${method}()' (dòng ${line}).`,
        'Các phương thức chuỗi được hỗ trợ: .upper(), .lower(), .strip(), .split(), .replace(), .join().'
      );
  }
}
