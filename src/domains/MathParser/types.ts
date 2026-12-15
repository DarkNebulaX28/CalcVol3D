export type RelationOp = '<=' | '>=' | '<' | '>' | '=';

export type AstNode =
  | { type: 'number'; value: number }
  | { type: 'variable'; name: string }
  | { type: 'constant'; name: 'pi' | 'e'; value: number }
  | { type: 'unary'; op: '+' | '-'; operand: AstNode }
  | { type: 'binary'; op: '+' | '-' | '*' | '/' | '^'; left: AstNode; right: AstNode }
  | { type: 'call'; name: string; args: AstNode[] };

export interface ParsedExpression {
  raw: string;
  ast: AstNode;
  variables: Set<string>;
  evaluate: (vars: Record<string, number>) => number;
}

export interface ParsedConstraint {
  id: string;
  raw: string;
  lhs: ParsedExpression;
  rhs: ParsedExpression;
  op: RelationOp;
  effectiveSide: '<=' | '>=' | '=';
  isReferenceOnly: boolean;
  color: string;
  enabled: boolean;
  label: string;
  evaluateSigned: (x: number, y: number, z: number) => number;
  evaluateEqualityResidual: (x: number, y: number, z: number) => number;
  evaluateSignedWithCtx: (ctx: Record<string, number>) => number;
  evaluateEqualityWithCtx: (ctx: Record<string, number>) => number;
}

export type InputKind = 'inequality' | 'chained' | 'equation' | 'expression';

export interface ParsedInputResult {
  raw: string;
  normalizedRaw: string;
  pretty: string;
  kind: InputKind;
  constraints: ParsedConstraint[];
  surfaceLabel: string;
  sideLabels: [string, string, string];
  implicitTarget?: 'z' | 'zero';
  effectiveSide: '<=' | '>=' | '=' | 'band';
  canToggleSide: boolean;
}

export class MathParseError extends Error {
  readonly position: number;

  constructor(message: string, position = 0) {
    super(message);
    this.name = 'MathParseError';
    this.position = position;
  }
}
