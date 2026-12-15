import {
  createMutableCoordinateContext,
  fillCoordinateContext,
} from './coordinateTransforms';
import { collectVariables, compileAst } from './evaluator';
import { SUPPORTED_CONSTANTS, SUPPORTED_FUNCTIONS, Token, tokenize } from './tokenizer';
import {
  AstNode,
  MathParseError,
  ParsedConstraint,
  ParsedExpression,
  RelationOp,
} from './types';

class RecursiveDescentParser {
  private readonly tokens: Token[];
  private cursor = 0;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private peek(): Token {
    return this.tokens[this.cursor];
  }

  private consume(): Token {
    const tok = this.tokens[this.cursor];
    this.cursor++;
    return tok;
  }

  parseFull(): AstNode {
    if (this.peek().type === 'eof') {
      throw new MathParseError('La expresión está vacía. Escribe una fórmula como z <= 4 - x^2 - y^2.', 0);
    }
    const expr = this.parseAddSub();
    if (this.peek().type !== 'eof') {
      const tok = this.peek();
      throw new MathParseError(
        `Símbolo inesperado "${tok.value}" en la posición ${tok.pos + 1}.`,
        tok.pos
      );
    }
    return expr;
  }

  private parseAddSub(): AstNode {
    let node = this.parseMulDiv();
    while (
      this.peek().type === 'op' &&
      (this.peek().value === '+' || this.peek().value === '-')
    ) {
      const op = this.consume().value as '+' | '-';
      const right = this.parseMulDiv();
      node = { type: 'binary', op, left: node, right };
    }
    return node;
  }

  private parseMulDiv(): AstNode {
    let node = this.parseUnary();
    while (
      this.peek().type === 'op' &&
      (this.peek().value === '*' || this.peek().value === '/')
    ) {
      const op = this.consume().value as '*' | '/';
      const right = this.parseUnary();
      node = { type: 'binary', op, left: node, right };
    }
    return node;
  }

  private parseUnary(): AstNode {
    if (
      this.peek().type === 'op' &&
      (this.peek().value === '+' || this.peek().value === '-')
    ) {
      const op = this.consume().value as '+' | '-';
      const operand = this.parseUnary();
      return { type: 'unary', op, operand };
    }
    return this.parsePower();
  }

  private parsePower(): AstNode {
    const base = this.parsePrimary();
    if (this.peek().type === 'op' && this.peek().value === '^') {
      this.consume();
      const exponent = this.parseUnary();
      return { type: 'binary', op: '^', left: base, right: exponent };
    }
    return base;
  }

  private parsePrimary(): AstNode {
    const tok = this.peek();

    if (tok.type === 'number') {
      this.consume();
      const num = Number(tok.value);
      if (!Number.isFinite(num)) {
        throw new MathParseError(`Número inválido "${tok.value}".`, tok.pos);
      }
      return { type: 'number', value: num };
    }

    if (tok.type === 'ident') {
      this.consume();
      if (SUPPORTED_CONSTANTS.has(tok.value)) {
        return {
          type: 'constant',
          name: tok.value as 'pi' | 'e',
          value: tok.value === 'pi' ? Math.PI : Math.E,
        };
      }

      if (SUPPORTED_FUNCTIONS.has(tok.value)) {
        if (this.peek().type !== 'lparen') {
          throw new MathParseError(
            `La función "${tok.value}" necesita paréntesis, por ejemplo ${tok.value}(x).`,
            this.peek().pos
          );
        }
        this.consume(); // '('
        const args: AstNode[] = [];
        if (this.peek().type !== 'rparen') {
          args.push(this.parseAddSub());
          while (this.peek().type === 'comma') {
            this.consume();
            args.push(this.parseAddSub());
          }
        }
        if (this.peek().type !== 'rparen') {
          throw new MathParseError(
            `Falta cerrar el paréntesis ")" de la función "${tok.value}".`,
            this.peek().pos
          );
        }
        this.consume(); // ')'
        const expectedArity = tok.value === 'atan2' ? 2 : tok.value === 'min' || tok.value === 'max' ? -1 : 1;
        if (expectedArity === 1 && args.length !== 1) {
          throw new MathParseError(
            `La función "${tok.value}" recibe exactamente 1 argumento.`,
            tok.pos
          );
        }
        if (expectedArity === 2 && args.length !== 2) {
          throw new MathParseError(
            `La función "${tok.value}" recibe exactamente 2 argumentos.`,
            tok.pos
          );
        }
        if (expectedArity === -1 && args.length < 2) {
          throw new MathParseError(
            `La función "${tok.value}" necesita al menos 2 argumentos separados por coma.`,
            tok.pos
          );
        }
        return { type: 'call', name: tok.value, args };
      }

      return { type: 'variable', name: tok.value };
    }

    if (tok.type === 'lparen') {
      this.consume();
      const inner = this.parseAddSub();
      if (this.peek().type !== 'rparen') {
        throw new MathParseError(
          `Falta cerrar el paréntesis ")" que abriste en la posición ${tok.pos + 1}.`,
          this.peek().pos
        );
      }
      this.consume();
      return inner;
    }

    throw new MathParseError(
      `Se esperaba un número, variable o paréntesis en la posición ${tok.pos + 1}, pero se encontró "${tok.value || 'fin de línea'}".`,
      tok.pos
    );
  }
}

export function parseExpression(raw: string): ParsedExpression {
  const trimmed = raw.trim();
  const tokens = tokenize(trimmed);
  for (const tok of tokens) {
    if (tok.type === 'rel') {
      throw new MathParseError(
        `No se esperaba el operador relacional "${tok.value}" en una expresión numérica.`,
        tok.pos
      );
    }
  }
  const parser = new RecursiveDescentParser(tokens);
  const ast = parser.parseFull();
  const variables = collectVariables(ast);
  const compiled = compileAst(ast);

  return {
    raw: trimmed,
    ast,
    variables,
    evaluate: compiled,
  };
}

export interface ParseConstraintOptions {
  id?: string;
  color?: string;
  enabled?: boolean;
  label?: string;
  defaultSide?: '<=' | '>=' | '=';
}

export function parseConstraint(
  raw: string,
  options: ParseConstraintOptions = {}
): ParsedConstraint {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new MathParseError('La ecuación está vacía. Ejemplo válido: z <= 4 - x^2 - y^2.', 0);
  }

  const tokens = tokenize(trimmed);
  const relTokens = tokens.filter((t) => t.type === 'rel');
  if (relTokens.length === 0) {
    throw new MathParseError(
      'Falta un operador de relación (=, <= o >=). Ejemplo: x^2 + y^2 <= 4.',
      trimmed.length
    );
  }
  if (relTokens.length > 1) {
    throw new MathParseError(
      'Usa una sola relación por línea (ej. separa "0 <= z <= 4" en "z >= 0" y "z <= 4").',
      relTokens[1].pos
    );
  }

  const relTok = relTokens[0];
  const relIndex = tokens.indexOf(relTok);
  const lhsTokens = [...tokens.slice(0, relIndex), { type: 'eof' as const, value: '', pos: relTok.pos }];
  const rhsTokens = tokens.slice(relIndex + 1);

  if (lhsTokens.length <= 1 || rhsTokens.length <= 1) {
    throw new MathParseError(
      'Escribe una expresión válida a ambos lados de la relación.',
      relTok.pos
    );
  }

  const lhsAst = new RecursiveDescentParser(lhsTokens).parseFull();
  const rhsAst = new RecursiveDescentParser(rhsTokens).parseFull();

  const lhsVars = collectVariables(lhsAst);
  const rhsVars = collectVariables(rhsAst);
  const allVars = new Set<string>([...lhsVars, ...rhsVars]);

  const lhsCompiled = compileAst(lhsAst);
  const rhsCompiled = compileAst(rhsAst);

  const lhsExpr: ParsedExpression = {
    raw: trimmed,
    ast: lhsAst,
    variables: lhsVars,
    evaluate: lhsCompiled,
  };
  const rhsExpr: ParsedExpression = {
    raw: trimmed,
    ast: rhsAst,
    variables: rhsVars,
    evaluate: rhsCompiled,
  };

  const op = relTok.value as RelationOp;
  const effectiveSide: '<=' | '>=' | '=' =
    op === '=' ? options.defaultSide ?? '<=' : op === '<' ? '<=' : op === '>' ? '>=' : op;
  const isReferenceOnly = op === '=' && effectiveSide === '=';

  const scratch = createMutableCoordinateContext();

  const evaluateEqualityWithCtx = (ctx: Record<string, number>): number => {
    const l = lhsCompiled(ctx);
    const r = rhsCompiled(ctx);
    if (!Number.isFinite(l) || !Number.isFinite(r)) {
      return NaN;
    }
    return l - r;
  };

  const evaluateSignedWithCtx = (ctx: Record<string, number>): number => {
    const diff = evaluateEqualityWithCtx(ctx);
    if (!Number.isFinite(diff)) {
      return 1e6;
    }
    return effectiveSide === '>=' ? -diff : diff;
  };

  const evaluateEqualityResidual = (x: number, y: number, z: number): number => {
    fillCoordinateContext(x, y, z, scratch);
    return evaluateEqualityWithCtx(scratch);
  };

  const evaluateSigned = (x: number, y: number, z: number): number => {
    fillCoordinateContext(x, y, z, scratch);
    return evaluateSignedWithCtx(scratch);
  };

  // Validate variable set is known (already checked in tokenizer, kept for clarity)
  void allVars;

  return {
    id: options.id ?? `eq-${Math.random().toString(36).slice(2, 8)}`,
    raw: trimmed,
    lhs: lhsExpr,
    rhs: rhsExpr,
    op,
    effectiveSide,
    isReferenceOnly,
    color: options.color ?? '#38BDF8',
    enabled: options.enabled ?? true,
    label: options.label ?? trimmed,
    evaluateSigned,
    evaluateEqualityResidual,
    evaluateSignedWithCtx,
    evaluateEqualityWithCtx,
  };
}
