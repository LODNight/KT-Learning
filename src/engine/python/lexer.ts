import { createFriendlyError } from './errors';

export type TokenType =
  | 'NUMBER'
  | 'STRING'
  | 'IDENT'
  | 'TRUE'
  | 'FALSE'
  | 'NONE'
  | 'AND'
  | 'OR'
  | 'NOT'
  | 'IN'
  | 'IF'
  | 'ELIF'
  | 'ELSE'
  | 'FOR'
  | 'WHILE'
  | 'BREAK'
  | 'CONTINUE'
  | 'PASS'
  | 'DEF'
  | 'CLASS'
  | 'TRY'
  | 'EXCEPT'
  | 'RETURN'
  | 'DEL'
  | 'PLUS'
  | 'MINUS'
  | 'STAR'
  | 'SLASH'
  | 'DOUBLE_SLASH'
  | 'PERCENT'
  | 'EQ'
  | 'PLUS_EQ'
  | 'MINUS_EQ'
  | 'EQ_EQ'
  | 'NOT_EQ'
  | 'LT'
  | 'LTE'
  | 'GT'
  | 'GTE'
  | 'LPAREN'
  | 'RPAREN'
  | 'LBRACKET'
  | 'RBRACKET'
  | 'LBRACE'
  | 'RBRACE'
  | 'COMMA'
  | 'COLON'
  | 'DOT'
  | 'NEWLINE'
  | 'INDENT'
  | 'DEDENT'
  | 'EOF';

export interface Token {
  type: TokenType;
  value: string;
  line: number;
  column: number;
}

const KEYWORDS: Record<string, TokenType> = {
  True: 'TRUE',
  False: 'FALSE',
  None: 'NONE',
  and: 'AND',
  or: 'OR',
  not: 'NOT',
  in: 'IN',
  if: 'IF',
  elif: 'ELIF',
  else: 'ELSE',
  for: 'FOR',
  while: 'WHILE',
  break: 'BREAK',
  continue: 'CONTINUE',
  pass: 'PASS',
  def: 'DEF',
  class: 'CLASS',
  try: 'TRY',
  except: 'EXCEPT',
  return: 'RETURN',
  del: 'DEL',
};

const TAB_WIDTH = 4;

function isDigit(ch: string): boolean {
  return ch >= '0' && ch <= '9';
}

function isIdentStart(ch: string): boolean {
  return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_';
}

function isIdentPart(ch: string): boolean {
  return isIdentStart(ch) || isDigit(ch);
}

/**
 * Tokenizes a Python-subset source string into a stream of tokens with
 * INDENT/DEDENT/NEWLINE structure and UTF-8 string support.
 */
export function tokenize(source: string): Token[] {
  const normalized = source.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const tokens: Token[] = [];
  const indentStack: number[] = [0];
  const bracketStack: Array<{ char: '(' | '[' | '{'; line: number }> = [];

  let pos = 0;
  let line = 1;
  let lineStart = 0;
  let atLineStart = true;

  const length = normalized.length;

  const emit = (type: TokenType, value: string, tokLine: number, tokCol: number) => {
    tokens.push({ type, value, line: tokLine, column: tokCol });
  };

  while (pos < length) {
    if (atLineStart && bracketStack.length === 0) {
      let indent = 0;
      while (pos < length) {
        const ch = normalized[pos];
        if (ch === ' ') {
          indent += 1;
          pos += 1;
        } else if (ch === '\t') {
          indent += TAB_WIDTH;
          pos += 1;
        } else {
          break;
        }
      }

      if (pos >= length) {
        break;
      }

      const nextCh = normalized[pos];
      if (nextCh === '\n') {
        pos += 1;
        line += 1;
        lineStart = pos;
        continue;
      }

      if (nextCh === '#') {
        while (pos < length && normalized[pos] !== '\n') {
          pos += 1;
        }
        if (pos < length && normalized[pos] === '\n') {
          pos += 1;
          line += 1;
          lineStart = pos;
        }
        continue;
      }

      const currentIndent = indentStack[indentStack.length - 1];
      if (indent > currentIndent) {
        if (tokens.length === 0) {
          throw createFriendlyError(
            'UNEXPECTED_INDENT',
            line,
            `Thụt lề dư thừa ở dòng ${line}. Dòng đầu tiên không thể thụt vào.`,
            'Hãy xóa các khoảng trắng thừa ở đầu dòng đầu tiên.'
          );
        }
        indentStack.push(indent);
        emit('INDENT', '', line, 1);
      } else if (indent < currentIndent) {
        while (indentStack[indentStack.length - 1] > indent) {
          indentStack.pop();
          emit('DEDENT', '', line, 1);
        }
        if (indentStack[indentStack.length - 1] !== indent) {
          throw createFriendlyError(
            'INDENTATION_ERROR',
            line,
            `Thụt lề không đồng nhất ở dòng ${line}. Số khoảng trắng không khớp với các khối lệnh trước đó.`,
            'Hãy căn chỉnh số khoảng trắng đầu dòng (thường là 4 khoảng trắng mỗi cấp) cho khớp với khối lệnh bên ngoài.'
          );
        }
      }

      atLineStart = false;
      continue;
    }

    const ch = normalized[pos];
    const col = pos - lineStart + 1;

    if (ch === ' ' || ch === '\t') {
      pos += 1;
      continue;
    }

    if (ch === '#') {
      while (pos < length && normalized[pos] !== '\n') {
        pos += 1;
      }
      continue;
    }

    if (ch === '\n') {
      const nlLine = line;
      pos += 1;
      line += 1;
      lineStart = pos;
      if (bracketStack.length === 0) {
        emit('NEWLINE', '\n', nlLine, col);
        atLineStart = true;
      }
      continue;
    }

    // String literals (supports UTF-8 Vietnamese text and single/double/triple quotes)
    if (ch === '"' || ch === "'") {
      const startLine = line;
      const startCol = col;
      const isTriple = normalized.slice(pos, pos + 3) === ch.repeat(3);
      const quoteLen = isTriple ? 3 : 1;
      pos += quoteLen;

      let value = '';
      let closed = false;

      while (pos < length) {
        if (isTriple) {
          if (normalized.slice(pos, pos + 3) === ch.repeat(3)) {
            pos += 3;
            closed = true;
            break;
          }
        } else if (normalized[pos] === ch) {
          pos += 1;
          closed = true;
          break;
        }

        const curr = normalized[pos];
        if (!isTriple && curr === '\n') {
          break;
        }

        if (curr === '\\') {
          pos += 1;
          if (pos >= length) break;
          const esc = normalized[pos];
          pos += 1;
          switch (esc) {
            case 'n':
              value += '\n';
              break;
            case 't':
              value += '\t';
              break;
            case 'r':
              value += '\r';
              break;
            case '\\':
              value += '\\';
              break;
            case "'":
              value += "'";
              break;
            case '"':
              value += '"';
              break;
            case '\n':
              line += 1;
              lineStart = pos;
              break;
            default:
              value += '\\' + esc;
              break;
          }
          continue;
        }

        if (curr === '\n') {
          line += 1;
          lineStart = pos + 1;
        }
        value += curr;
        pos += 1;
      }

      if (!closed) {
        const quoteDisplay = isTriple ? ch.repeat(3) : ch;
        throw createFriendlyError(
          'UNTERMINATED_STRING',
          startLine,
          `Chuỗi ký tự ở dòng ${startLine} chưa được đóng bằng dấu ${quoteDisplay}.`,
          `Hãy thêm dấu ${quoteDisplay} vào cuối chuỗi.`
        );
      }

      emit('STRING', value, startLine, startCol);
      continue;
    }

    // Numeric literals (int & float)
    if (isDigit(ch)) {
      const start = pos;
      while (pos < length && isDigit(normalized[pos])) {
        pos += 1;
      }
      if (normalized[pos] === '.' && pos + 1 < length && isDigit(normalized[pos + 1])) {
        pos += 1;
        while (pos < length && isDigit(normalized[pos])) {
          pos += 1;
        }
      }
      if (pos < length && isIdentStart(normalized[pos])) {
        throw createFriendlyError(
          'INVALID_NUMBER',
          line,
          `Số hoặc tên biến không hợp lệ ở dòng ${line}: '${normalized.slice(start, pos + 1)}'.`,
          'Tên biến trong Python không được bắt đầu bằng chữ số.'
        );
      }
      emit('NUMBER', normalized.slice(start, pos), line, col);
      continue;
    }

    // Identifiers and keywords
    if (isIdentStart(ch)) {
      const start = pos;
      while (pos < length && isIdentPart(normalized[pos])) {
        pos += 1;
      }
      const word = normalized.slice(start, pos);
      const kwType = KEYWORDS[word];
      emit(kwType ?? 'IDENT', word, line, col);
      continue;
    }

    // Two-character operators
    const two = normalized.slice(pos, pos + 2);
    if (two === '==') {
      emit('EQ_EQ', '==', line, col);
      pos += 2;
      continue;
    }
    if (two === '!=') {
      emit('NOT_EQ', '!=', line, col);
      pos += 2;
      continue;
    }
    if (two === '<=') {
      emit('LTE', '<=', line, col);
      pos += 2;
      continue;
    }
    if (two === '>=') {
      emit('GTE', '>=', line, col);
      pos += 2;
      continue;
    }
    if (two === '+=') {
      emit('PLUS_EQ', '+=', line, col);
      pos += 2;
      continue;
    }
    if (two === '-=') {
      emit('MINUS_EQ', '-=', line, col);
      pos += 2;
      continue;
    }
    if (two === '//') {
      emit('DOUBLE_SLASH', '//', line, col);
      pos += 2;
      continue;
    }
    if (two === '&&') {
      throw createFriendlyError(
        'UNSUPPORTED_OPERATOR',
        line,
        `Toán tử '&&' không dùng trong Python (dòng ${line}).`,
        "Trong Python, hãy dùng từ khóa 'and' thay cho '&&'."
      );
    }
    if (two === '||') {
      throw createFriendlyError(
        'UNSUPPORTED_OPERATOR',
        line,
        `Toán tử '||' không dùng trong Python (dòng ${line}).`,
        "Trong Python, hãy dùng từ khóa 'or' thay cho '||'."
      );
    }

    // Single-character operators and delimiters
    switch (ch) {
      case '+':
        emit('PLUS', '+', line, col);
        pos += 1;
        break;
      case '-':
        emit('MINUS', '-', line, col);
        pos += 1;
        break;
      case '*':
        emit('STAR', '*', line, col);
        pos += 1;
        break;
      case '/':
        emit('SLASH', '/', line, col);
        pos += 1;
        break;
      case '%':
        emit('PERCENT', '%', line, col);
        pos += 1;
        break;
      case '=':
        emit('EQ', '=', line, col);
        pos += 1;
        break;
      case '<':
        emit('LT', '<', line, col);
        pos += 1;
        break;
      case '>':
        emit('GT', '>', line, col);
        pos += 1;
        break;
      case '(':
        bracketStack.push({ char: '(', line });
        emit('LPAREN', '(', line, col);
        pos += 1;
        break;
      case ')': {
        const top = bracketStack.pop();
        if (!top || top.char !== '(') {
          throw createFriendlyError(
            'UNMATCHED_BRACKET',
            line,
            `Dấu đóng ngoặc ')' dư thừa hoặc không khớp ở dòng ${line}.`,
            'Hãy kiểm tra lại các cặp dấu ngoặc tròn (...) xem đã mở và đóng đủ chưa.'
          );
        }
        emit('RPAREN', ')', line, col);
        pos += 1;
        break;
      }
      case '[':
        bracketStack.push({ char: '[', line });
        emit('LBRACKET', '[', line, col);
        pos += 1;
        break;
      case ']': {
        const top = bracketStack.pop();
        if (!top || top.char !== '[') {
          throw createFriendlyError(
            'UNMATCHED_BRACKET',
            line,
            `Dấu đóng ngoặc vuông ']' dư thừa hoặc không khớp ở dòng ${line}.`,
            'Hãy kiểm tra lại các cặp dấu ngoặc vuông [...] cho danh sách hoặc chỉ số.'
          );
        }
        emit('RBRACKET', ']', line, col);
        pos += 1;
        break;
      }
      case '{':
        bracketStack.push({ char: '{', line });
        emit('LBRACE', '{', line, col);
        pos += 1;
        break;
      case '}': {
        const top = bracketStack.pop();
        if (!top || top.char !== '{') {
          throw createFriendlyError(
            'UNMATCHED_BRACKET',
            line,
            `Dấu đóng ngoặc nhọn '}' dư thừa hoặc không khớp ở dòng ${line}.`,
            'Hãy kiểm tra lại các cặp dấu ngoặc nhọn {...} cho từ điển (dict) hoặc tập hợp (set).'
          );
        }
        emit('RBRACE', '}', line, col);
        pos += 1;
        break;
      }
      case ',':
        emit('COMMA', ',', line, col);
        pos += 1;
        break;
      case ':':
        emit('COLON', ':', line, col);
        pos += 1;
        break;
      case '.':
        emit('DOT', '.', line, col);
        pos += 1;
        break;
      case '!':
        throw createFriendlyError(
          'UNSUPPORTED_OPERATOR',
          line,
          `Dấu '!' đứng một mình không hợp lệ trong Python (dòng ${line}).`,
          "Hãy dùng '!=' để so sánh khác nhau, hoặc dùng 'not' để phủ định."
        );
      default:
        throw createFriendlyError(
          'UNEXPECTED_CHAR',
          line,
          `Ký tự không hợp lệ '${ch}' ở dòng ${line}.`,
          'Hãy kiểm tra xem bạn có gõ nhầm ký tự đặc biệt hoặc thiếu dấu nháy cho chuỗi không.'
        );
    }
  }

  if (bracketStack.length > 0) {
    const unclosed = bracketStack[bracketStack.length - 1];
    const closing = unclosed.char === '(' ? ')' : unclosed.char === '[' ? ']' : '}';
    const errCode =
      unclosed.char === '('
        ? 'UNCLOSED_PAREN'
        : unclosed.char === '['
          ? 'UNCLOSED_BRACKET'
          : 'UNCLOSED_BRACE';
    throw createFriendlyError(
      errCode,
      unclosed.line,
      `Dấu '${unclosed.char}' mở ở dòng ${unclosed.line} chưa được đóng bằng '${closing}'.`,
      `Hãy thêm dấu '${closing}' tương ứng.`
    );
  }

  if (tokens.length > 0) {
    const lastType = tokens[tokens.length - 1].type;
    if (lastType !== 'NEWLINE' && lastType !== 'DEDENT') {
      emit('NEWLINE', '\n', line, 1);
    }
  }

  while (indentStack.length > 1) {
    indentStack.pop();
    emit('DEDENT', '', line, 1);
  }

  emit('EOF', '', line, 1);
  return tokens;
}
