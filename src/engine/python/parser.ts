import { createFriendlyError } from './errors';
import { tokenize, type Token, type TokenType } from './lexer';

export type AssignTarget =
  | { type: 'IdentifierTarget'; name: string; line: number }
  | { type: 'IndexTarget'; object: ExprNode; index: ExprNode; line: number }
  | { type: 'AttributeTarget'; object: ExprNode; attribute: string; line: number }
  | { type: 'TupleTarget'; names: string[]; line: number };

export interface ElifBranch {
  condition: ExprNode;
  body: StmtNode[];
  line: number;
}

export type StmtNode =
  | {
      type: 'AssignStmt';
      target: AssignTarget;
      operator: '=' | '+=' | '-=';
      value: ExprNode;
      line: number;
    }
  | {
      type: 'IfStmt';
      condition: ExprNode;
      body: StmtNode[];
      elifs: ElifBranch[];
      elseBody?: StmtNode[];
      line: number;
    }
  | {
      type: 'ForStmt';
      variable: string;
      iterable: ExprNode;
      body: StmtNode[];
      line: number;
    }
  | {
      type: 'WhileStmt';
      condition: ExprNode;
      body: StmtNode[];
      line: number;
    }
  | { type: 'BreakStmt'; line: number }
  | { type: 'ContinueStmt'; line: number }
  | { type: 'PassStmt'; line: number }
  | {
      type: 'DefStmt';
      name: string;
      params: string[];
      defaults?: Array<ExprNode | null>;
      body: StmtNode[];
      line: number;
    }
  | {
      type: 'ClassStmt';
      name: string;
      baseName?: string;
      methods: Array<Extract<StmtNode, { type: 'DefStmt' }>>;
      line: number;
    }
  | {
      type: 'TryStmt';
      body: StmtNode[];
      handlers: Array<{ errorType?: string; body: StmtNode[]; line: number }>;
      line: number;
    }
  | { type: 'ReturnStmt'; value?: ExprNode; line: number }
  | { type: 'DelStmt'; object: ExprNode; index: ExprNode; line: number }
  | { type: 'ExprStmt'; expression: ExprNode; line: number };

export type BinaryOp =
  | 'or'
  | 'and'
  | '=='
  | '!='
  | '<'
  | '<='
  | '>'
  | '>='
  | 'in'
  | 'not in'
  | '+'
  | '-'
  | '*'
  | '/'
  | '//'
  | '%';

export type ExprNode =
  | { type: 'NumberLiteral'; value: number; raw: string; line: number }
  | { type: 'StringLiteral'; value: string; line: number }
  | { type: 'BooleanLiteral'; value: boolean; line: number }
  | { type: 'NoneLiteral'; line: number }
  | { type: 'ListLiteral'; elements: ExprNode[]; line: number }
  | { type: 'TupleLiteral'; elements: ExprNode[]; line: number }
  | { type: 'SetLiteral'; elements: ExprNode[]; line: number }
  | {
      type: 'DictLiteral';
      entries: Array<{ key: ExprNode; value: ExprNode }>;
      line: number;
    }
  | { type: 'IdentifierExpr'; name: string; line: number }
  | {
      type: 'UnaryExpr';
      operator: '-' | '+' | 'not';
      operand: ExprNode;
      line: number;
    }
  | {
      type: 'BinaryExpr';
      operator: BinaryOp;
      left: ExprNode;
      right: ExprNode;
      line: number;
    }
  | { type: 'CallExpr'; callee: ExprNode; args: ExprNode[]; line: number }
  | { type: 'IndexExpr'; object: ExprNode; index: ExprNode; line: number }
  | {
      type: 'SliceExpr';
      object: ExprNode;
      start: ExprNode | null;
      end: ExprNode | null;
      step: ExprNode | null;
      line: number;
    }
  | {
      type: 'AttributeExpr';
      object: ExprNode;
      attribute: string;
      line: number;
    };

export interface ProgramNode {
  type: 'Program';
  body: StmtNode[];
}

class Parser {
  private readonly tokens: Token[];
  private pos = 0;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private peek(offset = 0): Token {
    const idx = this.pos + offset;
    if (idx >= this.tokens.length) {
      return this.tokens[this.tokens.length - 1];
    }
    return this.tokens[idx];
  }

  private previous(): Token {
    return this.tokens[Math.max(0, this.pos - 1)];
  }

  private check(type: TokenType): boolean {
    return this.peek().type === type;
  }

  private advance(): Token {
    const tok = this.peek();
    if (tok.type !== 'EOF') {
      this.pos += 1;
    }
    return tok;
  }

  private match(...types: TokenType[]): boolean {
    for (const type of types) {
      if (this.check(type)) {
        this.advance();
        return true;
      }
    }
    return false;
  }

  private consumeNewlines(): void {
    while (this.check('NEWLINE')) {
      this.advance();
    }
  }

  private isLineTerminator(): boolean {
    return this.check('NEWLINE') || this.check('EOF') || this.check('DEDENT');
  }

  private expectLineTerminator(): void {
    if (this.check('NEWLINE')) {
      this.advance();
      return;
    }
    if (this.check('EOF') || this.check('DEDENT')) {
      return;
    }
    const tok = this.peek();
    throw createFriendlyError(
      'UNEXPECTED_TOKEN',
      tok.line,
      `Cú pháp dư thừa '${tok.value || tok.type}' ở dòng ${tok.line}.`,
      'Mỗi câu lệnh nên nằm trên một dòng riêng biệt.'
    );
  }

  public parseProgram(): ProgramNode {
    const body: StmtNode[] = [];
    this.consumeNewlines();

    while (!this.check('EOF')) {
      if (this.check('INDENT')) {
        const tok = this.peek();
        throw createFriendlyError(
          'UNEXPECTED_INDENT',
          tok.line,
          `Thụt lề dư thừa ở dòng ${tok.line}. Dòng này không thuộc khối lệnh nào.`,
          'Hãy xóa khoảng trắng thụt đầu dòng nếu câu lệnh không nằm trong if, for, while hoặc def.'
        );
      }
      body.push(this.parseStatement());
      this.consumeNewlines();
    }

    return { type: 'Program', body };
  }

  private parseStatement(): StmtNode {
    const tok = this.peek();

    switch (tok.type) {
      case 'IF':
        return this.parseIf();
      case 'ELIF':
        throw createFriendlyError(
          'UNEXPECTED_ELIF',
          tok.line,
          `Từ khóa 'elif' ở dòng ${tok.line} không có lệnh 'if' đứng trước.`,
          "Hãy chắc chắn 'elif' nằm ngay sau một khối 'if' và thẳng hàng với 'if'."
        );
      case 'ELSE':
        throw createFriendlyError(
          'UNEXPECTED_ELSE',
          tok.line,
          `Từ khóa 'else' ở dòng ${tok.line} không có lệnh 'if' hoặc 'elif' đứng trước.`,
          "Hãy chắc chắn 'else' nằm ngay sau một khối 'if'/'elif' và thẳng hàng với nó."
        );
      case 'FOR':
        return this.parseFor();
      case 'WHILE':
        return this.parseWhile();
      case 'DEF':
        return this.parseDef();
      case 'CLASS':
        return this.parseClass();
      case 'TRY':
        return this.parseTry();
      case 'EXCEPT':
        throw createFriendlyError(
          'UNEXPECTED_EXCEPT',
          tok.line,
          `Từ khóa 'except' ở dòng ${tok.line} không có lệnh 'try' đứng trước.`,
          "Hãy đặt 'except' ngay sau khối 'try:' và thẳng hàng với 'try'."
        );
      case 'RETURN':
      case 'BREAK':
      case 'CONTINUE':
      case 'PASS':
        return this.parseSimpleStatementLine();
      default:
        return this.parseSimpleStatementLine();
    }
  }

  private parseSimpleStatementLine(): StmtNode {
    const stmt = this.parseSimpleStatement();
    this.expectLineTerminator();
    return stmt;
  }

  private parseSimpleStatement(): StmtNode {
    const tok = this.peek();

    if (this.match('BREAK')) {
      return { type: 'BreakStmt', line: tok.line };
    }
    if (this.match('CONTINUE')) {
      return { type: 'ContinueStmt', line: tok.line };
    }
    if (this.match('PASS')) {
      return { type: 'PassStmt', line: tok.line };
    }
    if (this.match('RETURN')) {
      if (this.isLineTerminator()) {
        return { type: 'ReturnStmt', line: tok.line };
      }
      const value = this.parseExpression();
      return { type: 'ReturnStmt', value, line: tok.line };
    }
    if (this.match('DEL')) {
      const targetExpr = this.parseExpression();
      if (targetExpr.type !== 'IndexExpr') {
        throw createFriendlyError(
          'INVALID_DEL_TARGET',
          tok.line,
          `Lệnh 'del' ở dòng ${tok.line} cần chỉ định khóa hoặc chỉ số cần xóa.`,
          'Ví dụ đúng: del diem["an"] hoặc del arr[0].'
        );
      }
      return {
        type: 'DelStmt',
        object: targetExpr.object,
        index: targetExpr.index,
        line: tok.line,
      };
    }

    const expr = this.parseExpression();

    // Tuple unpacking assignment: a, b = expr
    if (expr.type === 'IdentifierExpr' && this.match('COMMA')) {
      const names: string[] = [expr.name];
      while (true) {
        const nextTok = this.peek();
        if (!this.match('IDENT')) {
          throw createFriendlyError(
            'INVALID_ASSIGN_TARGET',
            nextTok.line,
            `Tên biến không hợp lệ khi tách tuple ở dòng ${nextTok.line}.`,
            'Ví dụ đúng: x, y = vi_tri'
          );
        }
        names.push(nextTok.value);
        if (!this.match('COMMA')) break;
      }
      if (!this.match('EQ')) {
        throw createFriendlyError(
          'UNEXPECTED_TOKEN',
          expr.line,
          `Thiếu dấu '=' sau danh sách biến tách tuple ở dòng ${expr.line}.`,
          'Ví dụ đúng: x, y = (2, 3)'
        );
      }
      const value = this.parseExpression();
      return {
        type: 'AssignStmt',
        target: { type: 'TupleTarget', names, line: expr.line },
        operator: '=',
        value,
        line: expr.line,
      };
    }

    if (this.match('EQ', 'PLUS_EQ', 'MINUS_EQ')) {
      const opTok = this.previous();
      const operator = opTok.value as '=' | '+=' | '-=';
      let target: AssignTarget;

      if (expr.type === 'IdentifierExpr') {
        target = { type: 'IdentifierTarget', name: expr.name, line: expr.line };
      } else if (expr.type === 'IndexExpr') {
        target = {
          type: 'IndexTarget',
          object: expr.object,
          index: expr.index,
          line: expr.line,
        };
      } else if (expr.type === 'AttributeExpr') {
        target = {
          type: 'AttributeTarget',
          object: expr.object,
          attribute: expr.attribute,
          line: expr.line,
        };
      } else {
        throw createFriendlyError(
          'INVALID_ASSIGN_TARGET',
          opTok.line,
          `Không thể gán giá trị vào biểu thức ở dòng ${opTok.line}.`,
          'Phía bên trái dấu gán phải là tên biến (ví dụ: x = 5) hoặc phần tử danh sách (ví dụ: arr[0] = 5).'
        );
      }

      const value = this.parseExpression();
      return {
        type: 'AssignStmt',
        target,
        operator,
        value,
        line: expr.line,
      };
    }

    return { type: 'ExprStmt', expression: expr, line: expr.line };
  }

  private parseBlock(headerKeyword: string, headerLine: number): StmtNode[] {
    if (!this.match('COLON')) {
      throw createFriendlyError(
        'MISSING_COLON',
        headerLine,
        `Thiếu dấu hai chấm ':' ở cuối dòng lệnh '${headerKeyword}' (dòng ${headerLine}).`,
        `Hãy thêm dấu ':' vào cuối dòng ${headerLine} trước khi xuống dòng cho khối lệnh.`
      );
    }

    if (!this.check('NEWLINE')) {
      if (this.check('EOF')) {
        throw createFriendlyError(
          'EXPECTED_INDENT',
          headerLine,
          `Khối lệnh '${headerKeyword}' ở dòng ${headerLine} đang bị trống.`,
          "Hãy xuống dòng và thụt lề 4 khoảng trắng cho các lệnh bên trong (hoặc dùng 'pass')."
        );
      }
      const inlineStmt = this.parseSimpleStatement();
      this.expectLineTerminator();
      return [inlineStmt];
    }

    this.advance(); // consume NEWLINE
    this.consumeNewlines();

    if (!this.match('INDENT')) {
      const nextTok = this.peek();
      const errLine = nextTok.type === 'EOF' ? headerLine : nextTok.line;
      throw createFriendlyError(
        'EXPECTED_INDENT',
        errLine,
        `Thiếu thụt lề sau dấu ':' của lệnh '${headerKeyword}' (dòng ${headerLine}).`,
        'Hãy thụt vào đầu dòng (thường 4 khoảng trắng) cho các câu lệnh nằm bên trong khối này.'
      );
    }

    const stmts: StmtNode[] = [];
    this.consumeNewlines();

    while (!this.check('DEDENT') && !this.check('EOF')) {
      if (this.check('INDENT')) {
        const tok = this.peek();
        throw createFriendlyError(
          'UNEXPECTED_INDENT',
          tok.line,
          `Thụt lề dư thừa ở dòng ${tok.line}.`,
          'Các câu lệnh trong cùng khối phải thẳng hàng với nhau.'
        );
      }
      stmts.push(this.parseStatement());
      this.consumeNewlines();
    }

    if (this.check('DEDENT')) {
      this.advance();
    }

    if (stmts.length === 0) {
      throw createFriendlyError(
        'EXPECTED_INDENT',
        headerLine,
        `Khối lệnh '${headerKeyword}' ở dòng ${headerLine} không được để trống.`,
        "Hãy thêm ít nhất một câu lệnh hoặc từ khóa 'pass' vào bên trong."
      );
    }

    return stmts;
  }

  private parseIf(): StmtNode {
    const ifTok = this.advance();
    const condition = this.parseExpression();
    const body = this.parseBlock('if', ifTok.line);
    const elifs: ElifBranch[] = [];

    this.consumeNewlines();
    while (this.match('ELIF')) {
      const elifTok = this.previous();
      const elifCond = this.parseExpression();
      const elifBody = this.parseBlock('elif', elifTok.line);
      elifs.push({ condition: elifCond, body: elifBody, line: elifTok.line });
      this.consumeNewlines();
    }

    let elseBody: StmtNode[] | undefined;
    if (this.match('ELSE')) {
      const elseTok = this.previous();
      elseBody = this.parseBlock('else', elseTok.line);
    }

    return {
      type: 'IfStmt',
      condition,
      body,
      elifs,
      elseBody,
      line: ifTok.line,
    };
  }

  private parseFor(): StmtNode {
    const forTok = this.advance();
    const varTok = this.peek();

    if (!this.match('IDENT')) {
      throw createFriendlyError(
        'INVALID_FOR_VAR',
        forTok.line,
        `Thiếu tên biến lặp hợp lệ sau 'for' ở dòng ${forTok.line}.`,
        'Ví dụ đúng: for i in range(5):'
      );
    }

    if (!this.match('IN')) {
      throw createFriendlyError(
        'MISSING_IN',
        forTok.line,
        `Thiếu từ khóa 'in' trong vòng lặp 'for' ở dòng ${forTok.line}.`,
        `Hãy viết theo mẫu: for ${varTok.value} in danh_sach:`
      );
    }

    const iterable = this.parseExpression();
    const body = this.parseBlock('for', forTok.line);

    return {
      type: 'ForStmt',
      variable: varTok.value,
      iterable,
      body,
      line: forTok.line,
    };
  }

  private parseWhile(): StmtNode {
    const whileTok = this.advance();
    const condition = this.parseExpression();
    const body = this.parseBlock('while', whileTok.line);

    return {
      type: 'WhileStmt',
      condition,
      body,
      line: whileTok.line,
    };
  }

  private parseDef(): StmtNode {
    const defTok = this.advance();
    const nameTok = this.peek();

    if (!this.match('IDENT')) {
      throw createFriendlyError(
        'INVALID_FUNC_NAME',
        defTok.line,
        `Thiếu tên hàm hợp lệ sau 'def' ở dòng ${defTok.line}.`,
        'Ví dụ đúng: def tinh_tong(a, b):'
      );
    }

    if (!this.match('LPAREN')) {
      throw createFriendlyError(
        'MISSING_LPAREN',
        defTok.line,
        `Thiếu dấu mở ngoặc '(' sau tên hàm '${nameTok.value}' ở dòng ${defTok.line}.`,
        `Hãy viết: def ${nameTok.value}():`
      );
    }

    const params: string[] = [];
    const defaults: Array<ExprNode | null> = [];
    let seenDefault = false;
    if (!this.check('RPAREN')) {
      while (true) {
        const paramTok = this.peek();
        if (!this.match('IDENT')) {
          throw createFriendlyError(
            'INVALID_PARAM',
            paramTok.line,
            `Tên tham số không hợp lệ trong hàm '${nameTok.value}' ở dòng ${paramTok.line}.`,
            'Tham số hàm phải là tên biến hợp lệ cách nhau bởi dấu phẩy.'
          );
        }
        if (params.includes(paramTok.value)) {
          throw createFriendlyError(
            'DUPLICATE_PARAM',
            paramTok.line,
            `Tham số '${paramTok.value}' bị lặp lại trong hàm '${nameTok.value}' ở dòng ${paramTok.line}.`,
            'Mỗi tham số của hàm cần có tên khác nhau.'
          );
        }
        params.push(paramTok.value);

        if (this.match('EQ')) {
          seenDefault = true;
          defaults.push(this.parseExpression());
        } else {
          if (seenDefault) {
            throw createFriendlyError(
              'SYNTAX_ERROR',
              paramTok.line,
              `Tham số '${paramTok.value}' không có giá trị mặc định không được đứng sau tham số mặc định (dòng ${paramTok.line}).`,
              'Hãy đặt tất cả các tham số có giá trị mặc định (ví dụ: b=1) ở phía sau cùng.'
            );
          }
          defaults.push(null);
        }

        if (!this.match('COMMA')) {
          break;
        }
        if (this.check('RPAREN')) {
          break;
        }
      }
    }

    if (!this.match('RPAREN')) {
      throw createFriendlyError(
        'MISSING_RPAREN',
        defTok.line,
        `Thiếu dấu đóng ngoặc ')' trong khai báo hàm '${nameTok.value}' ở dòng ${defTok.line}.`,
        'Hãy kiểm tra lại các dấu ngoặc trong danh sách tham số.'
      );
    }

    const body = this.parseBlock('def', defTok.line);

    return {
      type: 'DefStmt',
      name: nameTok.value,
      params,
      defaults,
      body,
      line: defTok.line,
    };
  }

  private parseClass(): StmtNode {
    const classTok = this.advance();
    const nameTok = this.peek();

    if (!this.match('IDENT')) {
      throw createFriendlyError(
        'INVALID_CLASS_NAME',
        classTok.line,
        `Thiếu tên lớp (class) hợp lệ ở dòng ${classTok.line}.`,
        'Ví dụ đúng: class Robot:'
      );
    }

    let baseName: string | undefined;
    if (this.match('LPAREN')) {
      if (!this.check('RPAREN')) {
        const baseTok = this.peek();
        if (!this.match('IDENT')) {
          throw createFriendlyError(
            'INVALID_CLASS_NAME',
            baseTok.line,
            `Tên lớp cha không hợp lệ trong 'class ${nameTok.value}(...)' ở dòng ${baseTok.line}.`,
            'Ví dụ đúng: class RobotVip(Robot):'
          );
        }
        baseName = baseTok.value;
      }
      if (!this.match('RPAREN')) {
        throw createFriendlyError(
          'MISSING_RPAREN',
          classTok.line,
          `Thiếu dấu đóng ngoặc ')' trong khai báo 'class ${nameTok.value}' ở dòng ${classTok.line}.`
        );
      }
    }

    const body = this.parseBlock('class', classTok.line);
    const methods: Array<Extract<StmtNode, { type: 'DefStmt' }>> = [];
    for (const stmt of body) {
      if (stmt.type === 'DefStmt') {
        methods.push(stmt);
      } else if (stmt.type === 'PassStmt') {
        continue;
      } else {
        throw createFriendlyError(
          'UNSUPPORTED_CLASS_BODY',
          stmt.line,
          `Trong thân 'class ${nameTok.value}' chỉ hỗ trợ định nghĩa phương thức 'def' hoặc 'pass' (dòng ${stmt.line}).`,
          'Hãy khai báo thuộc tính bên trong phương thức def __init__(self, ...):.'
        );
      }
    }

    return {
      type: 'ClassStmt',
      name: nameTok.value,
      baseName,
      methods,
      line: classTok.line,
    };
  }

  private parseTry(): StmtNode {
    const tryTok = this.advance();
    const body = this.parseBlock('try', tryTok.line);
    const handlers: Array<{ errorType?: string; body: StmtNode[]; line: number }> = [];

    this.consumeNewlines();
    while (this.match('EXCEPT')) {
      const exceptTok = this.previous();
      let errorType: string | undefined;
      if (!this.check('COLON')) {
        const typeTok = this.peek();
        if (!this.match('IDENT')) {
          throw createFriendlyError(
            'INVALID_EXCEPT',
            typeTok.line,
            `Tên loại lỗi không hợp lệ sau 'except' ở dòng ${typeTok.line}.`,
            'Ví dụ đúng: except ValueError: hoặc except:'
          );
        }
        errorType = typeTok.value;
      }
      const handlerBody = this.parseBlock('except', exceptTok.line);
      handlers.push({ errorType, body: handlerBody, line: exceptTok.line });
      this.consumeNewlines();
    }

    if (handlers.length === 0) {
      throw createFriendlyError(
        'MISSING_EXCEPT',
        tryTok.line,
        `Khối 'try' ở dòng ${tryTok.line} cần ít nhất một khối 'except:' đi kèm.`,
        'Hãy thêm khối except: ngay bên dưới khối try.'
      );
    }

    return {
      type: 'TryStmt',
      body,
      handlers,
      line: tryTok.line,
    };
  }

  // Expression precedence: or < and < not < comparisons < + - < * / // % < unary < postfix < primary

  private parseExpression(): ExprNode {
    return this.parseOr();
  }

  private parseOr(): ExprNode {
    let left = this.parseAnd();
    while (this.match('OR')) {
      const opTok = this.previous();
      const right = this.parseAnd();
      left = {
        type: 'BinaryExpr',
        operator: 'or',
        left,
        right,
        line: opTok.line,
      };
    }
    return left;
  }

  private parseAnd(): ExprNode {
    let left = this.parseNot();
    while (this.match('AND')) {
      const opTok = this.previous();
      const right = this.parseNot();
      left = {
        type: 'BinaryExpr',
        operator: 'and',
        left,
        right,
        line: opTok.line,
      };
    }
    return left;
  }

  private parseNot(): ExprNode {
    if (this.match('NOT')) {
      const opTok = this.previous();
      const operand = this.parseNot();
      return {
        type: 'UnaryExpr',
        operator: 'not',
        operand,
        line: opTok.line,
      };
    }
    return this.parseComparison();
  }

  private matchComparisonOp(): { operator: BinaryOp; line: number } | null {
    const tok = this.peek();
    if (this.match('EQ_EQ')) return { operator: '==', line: tok.line };
    if (this.match('NOT_EQ')) return { operator: '!=', line: tok.line };
    if (this.match('LT')) return { operator: '<', line: tok.line };
    if (this.match('LTE')) return { operator: '<=', line: tok.line };
    if (this.match('GT')) return { operator: '>', line: tok.line };
    if (this.match('GTE')) return { operator: '>=', line: tok.line };
    if (this.match('IN')) return { operator: 'in', line: tok.line };
    if (tok.type === 'NOT' && this.peek(1).type === 'IN') {
      this.advance();
      this.advance();
      return { operator: 'not in', line: tok.line };
    }
    return null;
  }

  private parseComparison(): ExprNode {
    const left = this.parseAddSub();
    const first = this.matchComparisonOp();
    if (!first) {
      return left;
    }

    const right = this.parseAddSub();
    const chained = this.matchComparisonOp();
    if (chained) {
      throw createFriendlyError(
        'CHAINED_COMPARISON',
        chained.line,
        `Phép so sánh nối tiếp ở dòng ${chained.line} chưa được hỗ trợ trong trình biên dịch này.`,
        "Hãy tách thành 2 điều kiện nối bằng 'and', ví dụ: 0 < x and x < 10."
      );
    }

    return {
      type: 'BinaryExpr',
      operator: first.operator,
      left,
      right,
      line: first.line,
    };
  }

  private parseAddSub(): ExprNode {
    let left = this.parseMulDiv();

    while (this.match('PLUS', 'MINUS')) {
      const opTok = this.previous();
      const right = this.parseMulDiv();
      left = {
        type: 'BinaryExpr',
        operator: opTok.value as '+' | '-',
        left,
        right,
        line: opTok.line,
      };
    }

    return left;
  }

  private parseMulDiv(): ExprNode {
    let left = this.parseUnary();

    while (this.match('STAR', 'SLASH', 'DOUBLE_SLASH', 'PERCENT')) {
      const opTok = this.previous();
      const right = this.parseUnary();
      left = {
        type: 'BinaryExpr',
        operator: opTok.value as '*' | '/' | '//' | '%',
        left,
        right,
        line: opTok.line,
      };
    }

    return left;
  }

  private parseUnary(): ExprNode {
    if (this.match('MINUS', 'PLUS')) {
      const opTok = this.previous();
      const operand = this.parseUnary();
      return {
        type: 'UnaryExpr',
        operator: opTok.value as '-' | '+',
        operand,
        line: opTok.line,
      };
    }
    return this.parsePostfix();
  }

  private parsePostfix(): ExprNode {
    let expr = this.parsePrimary();

    while (true) {
      if (this.match('LPAREN')) {
        const parenTok = this.previous();
        const args: ExprNode[] = [];
        if (!this.check('RPAREN')) {
          while (true) {
            args.push(this.parseExpression());
            if (!this.match('COMMA')) break;
            if (this.check('RPAREN')) break;
          }
        }
        if (!this.match('RPAREN')) {
          throw createFriendlyError(
            'MISSING_RPAREN',
            parenTok.line,
            `Thiếu dấu đóng ngoặc ')' khi gọi hàm ở dòng ${parenTok.line}.`,
            'Hãy kiểm tra lại danh sách đối số truyền vào hàm.'
          );
        }
        expr = { type: 'CallExpr', callee: expr, args, line: parenTok.line };
      } else if (this.match('LBRACKET')) {
        const bracketTok = this.previous();
        if (this.check('RBRACKET')) {
          throw createFriendlyError(
            'EMPTY_INDEX',
            bracketTok.line,
            `Thiếu chỉ số bên trong dấu '[...]' ở dòng ${bracketTok.line}.`,
            'Hãy điền vị trí phần tử cần truy cập, ví dụ: arr[0] hoặc s[1:4].'
          );
        }

        const firstExpr = this.check('COLON') ? null : this.parseExpression();
        if (this.match('COLON')) {
          const endExpr =
            this.check('COLON') || this.check('RBRACKET') ? null : this.parseExpression();
          let stepExpr: ExprNode | null = null;
          if (this.match('COLON')) {
            stepExpr = this.check('RBRACKET') ? null : this.parseExpression();
          }
          if (!this.match('RBRACKET')) {
            throw createFriendlyError(
              'MISSING_RBRACKET',
              bracketTok.line,
              `Thiếu dấu đóng ngoặc vuông ']' sau phép cắt lát ở dòng ${bracketTok.line}.`,
              'Ví dụ cắt lát đúng: s[0:4], s[:3], s[::-1].'
            );
          }
          expr = {
            type: 'SliceExpr',
            object: expr,
            start: firstExpr,
            end: endExpr,
            step: stepExpr,
            line: bracketTok.line,
          };
        } else {
          if (!this.match('RBRACKET')) {
            throw createFriendlyError(
              'MISSING_RBRACKET',
              bracketTok.line,
              `Thiếu dấu đóng ngoặc vuông ']' ở dòng ${bracketTok.line}.`,
              'Hãy đóng ngoặc vuông sau chỉ số phần tử.'
            );
          }
          expr = {
            type: 'IndexExpr',
            object: expr,
            index: firstExpr!,
            line: bracketTok.line,
          };
        }
      } else if (this.match('DOT')) {
        const dotTok = this.previous();
        const attrTok = this.peek();
        if (!this.match('IDENT')) {
          throw createFriendlyError(
            'INVALID_ATTRIBUTE',
            dotTok.line,
            `Thiếu tên phương thức hoặc thuộc tính sau dấu '.' ở dòng ${dotTok.line}.`,
            'Ví dụ đúng: items.append(1)'
          );
        }
        expr = {
          type: 'AttributeExpr',
          object: expr,
          attribute: attrTok.value,
          line: dotTok.line,
        };
      } else {
        break;
      }
    }

    return expr;
  }

  private parsePrimary(): ExprNode {
    const tok = this.peek();

    if (this.match('NUMBER')) {
      return {
        type: 'NumberLiteral',
        value: Number(tok.value),
        raw: tok.value,
        line: tok.line,
      };
    }

    if (this.match('STRING')) {
      return {
        type: 'StringLiteral',
        value: tok.value,
        line: tok.line,
      };
    }

    if (this.match('TRUE')) {
      return { type: 'BooleanLiteral', value: true, line: tok.line };
    }

    if (this.match('FALSE')) {
      return { type: 'BooleanLiteral', value: false, line: tok.line };
    }

    if (this.match('NONE')) {
      return { type: 'NoneLiteral', line: tok.line };
    }

    if (this.match('IDENT')) {
      return { type: 'IdentifierExpr', name: tok.value, line: tok.line };
    }

    if (this.match('LPAREN')) {
      if (this.match('RPAREN')) {
        return { type: 'TupleLiteral', elements: [], line: tok.line };
      }
      const first = this.parseExpression();
      if (this.match('COMMA')) {
        const elements: ExprNode[] = [first];
        if (!this.check('RPAREN')) {
          while (true) {
            elements.push(this.parseExpression());
            if (!this.match('COMMA')) break;
            if (this.check('RPAREN')) break;
          }
        }
        if (!this.match('RPAREN')) {
          throw createFriendlyError(
            'MISSING_RPAREN',
            tok.line,
            `Thiếu dấu đóng ngoặc ')' cho tuple ở dòng ${tok.line}.`,
            'Hãy kiểm tra lại cặp dấu ngoặc tròn (...).'
          );
        }
        return { type: 'TupleLiteral', elements, line: tok.line };
      }
      if (!this.match('RPAREN')) {
        throw createFriendlyError(
          'MISSING_RPAREN',
          tok.line,
          `Thiếu dấu đóng ngoặc ')' cho biểu thức ở dòng ${tok.line}.`,
          'Hãy kiểm tra lại cặp dấu ngoặc tròn (...).'
        );
      }
      return first;
    }

    if (this.match('LBRACE')) {
      if (this.match('RBRACE')) {
        return { type: 'DictLiteral', entries: [], line: tok.line };
      }
      const firstExpr = this.parseExpression();
      if (this.match('COLON')) {
        const firstValue = this.parseExpression();
        const entries: Array<{ key: ExprNode; value: ExprNode }> = [
          { key: firstExpr, value: firstValue },
        ];
        while (this.match('COMMA')) {
          if (this.check('RBRACE')) break;
          const key = this.parseExpression();
          if (!this.match('COLON')) {
            const errTok = this.peek();
            throw createFriendlyError(
              'MISSING_COLON',
              errTok.line,
              `Thiếu dấu hai chấm ':' giữa khóa và giá trị trong từ điển (dòng ${errTok.line}).`,
              'Ví dụ đúng: {"do": 10, "xanh": 20}'
            );
          }
          const value = this.parseExpression();
          entries.push({ key, value });
        }
        if (!this.match('RBRACE')) {
          throw createFriendlyError(
            'MISSING_RBRACE',
            tok.line,
            `Thiếu dấu đóng ngoặc nhọn '}' cho từ điển ở dòng ${tok.line}.`,
            'Hãy đóng từ điển bằng dấu }.'
          );
        }
        return { type: 'DictLiteral', entries, line: tok.line };
      }

      const elements: ExprNode[] = [firstExpr];
      while (this.match('COMMA')) {
        if (this.check('RBRACE')) break;
        elements.push(this.parseExpression());
      }
      if (!this.match('RBRACE')) {
        throw createFriendlyError(
          'MISSING_RBRACE',
          tok.line,
          `Thiếu dấu đóng ngoặc nhọn '}' cho tập hợp (set) ở dòng ${tok.line}.`,
          'Hãy đóng tập hợp bằng dấu }.'
        );
      }
      return { type: 'SetLiteral', elements, line: tok.line };
    }

    if (this.match('LBRACKET')) {
      const elements: ExprNode[] = [];
      if (!this.check('RBRACKET')) {
        while (true) {
          elements.push(this.parseExpression());
          if (!this.match('COMMA')) break;
          if (this.check('RBRACKET')) break;
        }
      }
      if (!this.match('RBRACKET')) {
        throw createFriendlyError(
          'MISSING_RBRACKET',
          tok.line,
          `Thiếu dấu đóng ngoặc vuông ']' cho danh sách ở dòng ${tok.line}.`,
          'Hãy đóng danh sách bằng dấu ].'
        );
      }
      return { type: 'ListLiteral', elements, line: tok.line };
    }

    if (tok.type === 'NEWLINE' || tok.type === 'EOF' || tok.type === 'DEDENT') {
      throw createFriendlyError(
        'EXPECTED_EXPRESSION',
        tok.line,
        `Thiếu giá trị hoặc biểu thức ở dòng ${tok.line}.`,
        'Hãy kiểm tra xem câu lệnh có bị bỏ dở ở cuối dòng không.'
      );
    }

    throw createFriendlyError(
      'UNEXPECTED_TOKEN',
      tok.line,
      `Cú pháp không hợp lệ gần '${tok.value || tok.type}' ở dòng ${tok.line}.`,
      'Hãy kiểm tra lại chính tả từ khóa, dấu ngoặc hoặc toán tử trên dòng này.'
    );
  }
}

/**
 * Parses a Python-subset source string into an AST ProgramNode.
 * Throws PythonFriendlyError on lexical or syntax errors.
 */
export function parse(source: string): ProgramNode {
  const tokens = tokenize(source);
  const parser = new Parser(tokens);
  return parser.parseProgram();
}
