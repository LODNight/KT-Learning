import { describe, it, expect } from 'vitest';
import { tokenize } from '@/engine/python/lexer';
import { parse } from '@/engine/python/parser';
import { PythonFriendlyError } from '@/engine/python/errors';

describe('Python Lexer', () => {
  it('tokenizes UTF-8 Vietnamese strings and ignores # comments', () => {
    const source = [
      '# Chú thích tiếng Việt',
      'loi_chao = "Xin chào Việt Nam"  # inline comment',
      "ten = 'Lập trình'",
    ].join('\n');

    const tokens = tokenize(source);
    const stringTokens = tokens.filter((t) => t.type === 'STRING');
    expect(stringTokens.map((t) => t.value)).toEqual([
      'Xin chào Việt Nam',
      'Lập trình',
    ]);
    expect(stringTokens[0].line).toBe(2);
    expect(stringTokens[1].line).toBe(3);

    const identTokens = tokens.filter((t) => t.type === 'IDENT');
    expect(identTokens.map((t) => t.value)).toEqual(['loi_chao', 'ten']);
  });

  it('emits INDENT, DEDENT, and NEWLINE tokens accurately across nested blocks', () => {
    const source = [
      'if True:',
      '    x = 1',
      '    if x > 0:',
      '        y = 2',
      'z = 3',
    ].join('\n');

    const tokens = tokenize(source);
    const types = tokens.map((t) => t.type);
    expect(types.filter((t) => t === 'INDENT')).toHaveLength(2);
    expect(types.filter((t) => t === 'DEDENT')).toHaveLength(2);
    expect(types[types.length - 1]).toBe('EOF');
  });

  it('throws PythonFriendlyError with Vietnamese message on inconsistent indentation', () => {
    const source = [
      'if True:',
      '    x = 1',
      '  y = 2',
    ].join('\n');

    expect(() => tokenize(source)).toThrowError(PythonFriendlyError);
    try {
      tokenize(source);
    } catch (err) {
      expect(err).toBeInstanceOf(PythonFriendlyError);
      const friendlyErr = err as PythonFriendlyError;
      expect(friendlyErr.friendly.line).toBe(3);
      expect(friendlyErr.friendly.messageVi).toMatch(/thụt lề/i);
    }
  });
});

describe('Python Recursive-Descent Parser', () => {
  it('parses all 5 MVP chapter constructs into a structured AST', () => {
    const source = [
      'items = [1, 2, 3]',
      'items[0] = 10',
      'items.append(4)',
      '',
      'def double(x):',
      '    return x * 2',
      '',
      'for i in range(4):',
      '    if items[i] > 5 and not (i == 2):',
      '        print(double(items[i]))',
      '    elif items[i] == 2 or items[i] in [1, 2]:',
      '        continue',
      '    else:',
      '        break',
    ].join('\n');

    const ast = parse(source);
    expect(ast.type).toBe('Program');
    expect(ast.body).toHaveLength(5);

    // 1. items = [1, 2, 3]
    expect(ast.body[0]).toMatchObject({
      type: 'AssignStmt',
      operator: '=',
      target: { type: 'IdentifierTarget', name: 'items' },
      value: { type: 'ListLiteral' },
      line: 1,
    });

    // 2. items[0] = 10
    expect(ast.body[1]).toMatchObject({
      type: 'AssignStmt',
      operator: '=',
      target: {
        type: 'IndexTarget',
        object: { type: 'IdentifierExpr', name: 'items' },
        index: { type: 'NumberLiteral', value: 0 },
      },
      value: { type: 'NumberLiteral', value: 10 },
      line: 2,
    });

    // 3. items.append(4)
    expect(ast.body[2]).toMatchObject({
      type: 'ExprStmt',
      expression: {
        type: 'CallExpr',
        callee: {
          type: 'AttributeExpr',
          object: { type: 'IdentifierExpr', name: 'items' },
          attribute: 'append',
        },
        args: [{ type: 'NumberLiteral', value: 4 }],
      },
      line: 3,
    });

    // 4. def double(x): return x * 2
    expect(ast.body[3]).toMatchObject({
      type: 'DefStmt',
      name: 'double',
      params: ['x'],
      line: 5,
      body: [
        {
          type: 'ReturnStmt',
          line: 6,
          value: {
            type: 'BinaryExpr',
            operator: '*',
          },
        },
      ],
    });

    // 5. for i in range(4): if / elif / else / continue / break
    const forStmt = ast.body[4];
    expect(forStmt.type).toBe('ForStmt');
    if (forStmt.type === 'ForStmt') {
      expect(forStmt.variable).toBe('i');
      expect(forStmt.line).toBe(8);
      expect(forStmt.body).toHaveLength(1);
      const ifStmt = forStmt.body[0];
      expect(ifStmt.type).toBe('IfStmt');
      if (ifStmt.type === 'IfStmt') {
        expect(ifStmt.line).toBe(9);
        expect(ifStmt.elifs).toHaveLength(1);
        expect(ifStmt.elifs[0].body[0].type).toBe('ContinueStmt');
        expect(ifStmt.elseBody).toHaveLength(1);
        expect(ifStmt.elseBody?.[0].type).toBe('BreakStmt');
      }
    }
  });

  it('parses while, pass, +=, -=, not in, //, %, unary minus, and literals', () => {
    const source = [
      'count = 10',
      'flag = True',
      'empty = None',
      'while count > 0:',
      '    count -= 1',
      '    if count not in [1, 2]:',
      '        count += -0',
      '    else:',
      '        pass',
      'rem = 7 % 3 + 7 // 3',
    ].join('\n');

    const ast = parse(source);
    expect(ast.body).toHaveLength(5);
    expect(ast.body[1]).toMatchObject({
      type: 'AssignStmt',
      value: { type: 'BooleanLiteral', value: true },
    });
    expect(ast.body[2]).toMatchObject({
      type: 'AssignStmt',
      value: { type: 'NoneLiteral' },
    });
    expect(ast.body[3].type).toBe('WhileStmt');
  });

  it('throws PythonFriendlyError when missing ":" after if on line 2', () => {
    const source = [
      'x = 5',
      'if x > 0',
      '    print(x)',
    ].join('\n');

    expect(() => parse(source)).toThrowError(PythonFriendlyError);
    try {
      parse(source);
    } catch (err) {
      expect(err).toBeInstanceOf(PythonFriendlyError);
      const friendlyErr = err as PythonFriendlyError;
      expect(friendlyErr.friendly.line).toBe(2);
      expect(friendlyErr.friendly.messageVi).toContain(':');
    }
  });

  it('throws PythonFriendlyError on inconsistent indentation during parse', () => {
    const source = [
      'def test():',
      '    a = 1',
      '   b = 2',
    ].join('\n');

    expect(() => parse(source)).toThrowError(PythonFriendlyError);
    try {
      parse(source);
    } catch (err) {
      expect(err).toBeInstanceOf(PythonFriendlyError);
      const friendlyErr = err as PythonFriendlyError;
      expect(friendlyErr.friendly.line).toBe(3);
      expect(friendlyErr.friendly.messageVi).toMatch(/thụt lề/i);
    }
  });

  it('respects operator precedence: or < and < not < comparisons < + - < * / // % < unary -', () => {
    const source = 'res = -1 + 2 * 3 == 5 and not False or True';
    const ast = parse(source);
    const assign = ast.body[0];
    expect(assign.type).toBe('AssignStmt');
    if (assign.type === 'AssignStmt') {
      // Top-level binary should be 'or'
      expect(assign.value).toMatchObject({
        type: 'BinaryExpr',
        operator: 'or',
        left: {
          type: 'BinaryExpr',
          operator: 'and',
          left: {
            type: 'BinaryExpr',
            operator: '==',
            left: {
              type: 'BinaryExpr',
              operator: '+',
              left: { type: 'UnaryExpr', operator: '-' },
              right: { type: 'BinaryExpr', operator: '*' },
            },
          },
          right: {
            type: 'UnaryExpr',
            operator: 'not',
          },
        },
        right: { type: 'BooleanLiteral', value: true },
      });
    }
  });

  it('handles empty/comment-only input, tab indentation, and multi-line lists', () => {
    expect(parse('# chỉ có chú thích\n\n  # chú thích thụt lề')).toEqual({
      type: 'Program',
      body: [],
    });

    const tabbed = [
      'if True:',
      '\titems = [',
      '\t\t1,',
      '\t\t2,',
      '\t]',
    ].join('\n');
    const ast = parse(tabbed);
    expect(ast.body).toHaveLength(1);
    expect(ast.body[0].type).toBe('IfStmt');
  });

  it('throws PythonFriendlyError for unterminated strings, unclosed parens, and orphan else', () => {
    expect(() => parse('s = "Xin chào')).toThrowError(PythonFriendlyError);
    expect(() => parse('print(1, 2')).toThrowError(PythonFriendlyError);
    expect(() => parse('else:\n    pass')).toThrowError(PythonFriendlyError);
  });

  it('rejects chained comparisons like 0 < x < 10 with CHAINED_COMPARISON and Vietnamese hint', () => {
    expect(() => parse('ok = 0 < x < 10')).toThrowError(PythonFriendlyError);
    try {
      parse('ok = 0 < x < 10');
    } catch (err) {
      expect(err).toBeInstanceOf(PythonFriendlyError);
      const friendlyErr = err as PythonFriendlyError;
      expect(friendlyErr.friendly.code).toBe('CHAINED_COMPARISON');
      expect(friendlyErr.friendly.line).toBe(1);
      expect(friendlyErr.friendly.hintVi).toContain('and');
    }
  });
});
