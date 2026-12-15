import { MathParseError, RelationOp } from './types';

export type TokenType =
  | 'number'
  | 'ident'
  | 'op'
  | 'lparen'
  | 'rparen'
  | 'comma'
  | 'rel'
  | 'eof';

export interface Token {
  type: TokenType;
  value: string;
  pos: number;
}

export const SUPPORTED_FUNCTIONS = new Set([
  'sqrt',
  'abs',
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'atan2',
  'ln',
  'log',
  'exp',
  'min',
  'max',
  'floor',
  'ceil',
]);

export const SUPPORTED_CONSTANTS = new Set(['pi', 'e']);

const IDENT_ALIASES: Record<string, string> = {
  'π': 'pi',
  'θ': 'theta',
  'ρ': 'rho',
  'φ': 'phi',
  '≤': '<=',
  '≥': '>=',
};

const SUPERSCRIPT_DIGITS: Record<string, string> = {
  '⁰': '0',
  '¹': '1',
  '²': '2',
  '³': '3',
  '⁴': '4',
  '⁵': '5',
  '⁶': '6',
  '⁷': '7',
  '⁸': '8',
  '⁹': '9',
};

function normalizeInput(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '≤') {
      out += '<=';
    } else if (ch === '≥') {
      out += '>=';
    } else if (ch === '≠') {
      throw new MathParseError(
        'El operador "≠" no define una región cerrada; usa <=, >= o =.',
        i
      );
    } else if (ch === 'π') {
      out += 'pi';
    } else if (ch === 'θ') {
      out += 'theta';
    } else if (ch === 'ρ') {
      out += 'rho';
    } else if (ch === 'φ') {
      out += 'phi';
    } else if (ch in SUPERSCRIPT_DIGITS) {
      let digits = SUPERSCRIPT_DIGITS[ch];
      while (i + 1 < raw.length && raw[i + 1] in SUPERSCRIPT_DIGITS) {
        i++;
        digits += SUPERSCRIPT_DIGITS[raw[i]];
      }
      out += `^${digits}`;
    } else if (ch === '√') {
      if (i + 1 < raw.length && raw[i + 1] === '(') {
        out += 'sqrt';
      } else {
        // Handle √2 or √x -> sqrt(2) or sqrt(x)
        let j = i + 1;
        while (j < raw.length && raw[j] === ' ') j++;
        let atom = '';
        while (
          j < raw.length &&
          ((raw[j] >= '0' && raw[j] <= '9') ||
            raw[j] === '.' ||
            (raw[j] >= 'a' && raw[j] <= 'z') ||
            (raw[j] >= 'A' && raw[j] <= 'Z'))
        ) {
          atom += raw[j];
          j++;
        }
        if (atom.length > 0) {
          out += `sqrt(${atom})`;
          i = j - 1;
        } else {
          out += 'sqrt(';
        }
      }
    } else if (ch === '*' && i + 1 < raw.length && raw[i + 1] === '*') {
      out += '^';
      i++;
    } else if (ch === '−' || ch === '–') {
      out += '-';
    } else if (ch === '×' || ch === '·') {
      out += '*';
    } else if (ch === '÷') {
      out += '/';
    } else {
      out += ch;
    }
  }
  return out;
}

function isDigit(ch: string): boolean {
  return ch >= '0' && ch <= '9';
}

function isAlpha(ch: string): boolean {
  return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_';
}

const KNOWN_VARIABLES = new Set(['x', 'y', 'z', 'r', 'theta', 'rho', 'phi', 't', 'u', 'v']);

function splitCombinedIdentifier(word: string, startPos: number): Token[] {
  const lower = word.toLowerCase();
  if (
    SUPPORTED_FUNCTIONS.has(lower) ||
    SUPPORTED_CONSTANTS.has(lower) ||
    KNOWN_VARIABLES.has(lower)
  ) {
    return [{ type: 'ident', value: lower, pos: startPos }];
  }

  // Split implicit multiplication like "xy", "xyz", "rcos", "pi" prefixes, etc.
  const multiTokens = [
    'theta',
    'rho',
    'phi',
    'atan2',
    'sqrt',
    'asin',
    'acos',
    'atan',
    'ceil',
    'floor',
    'abs',
    'sin',
    'cos',
    'tan',
    'exp',
    'log',
    'min',
    'max',
    'ln',
    'pi',
  ];

  const tokens: Token[] = [];
  let idx = 0;
  while (idx < lower.length) {
    let matched = '';
    for (const candidate of multiTokens) {
      if (lower.startsWith(candidate, idx)) {
        matched = candidate;
        break;
      }
    }
    if (matched) {
      tokens.push({ type: 'ident', value: matched, pos: startPos + idx });
      idx += matched.length;
      continue;
    }

    const ch = lower[idx];
    if (KNOWN_VARIABLES.has(ch) || ch === 'e') {
      tokens.push({ type: 'ident', value: ch, pos: startPos + idx });
      idx += 1;
      continue;
    }

    throw new MathParseError(
      `Identificador desconocido "${word}" en la posición ${startPos + 1}. Usa variables como x, y, z, r, theta, rho, phi, t, u, v o funciones como sqrt, sin, cos.`,
      startPos + idx
    );
  }

  return tokens;
}

function needsImplicitMultiply(prev: Token, next: Token): boolean {
  const prevIsValue =
    prev.type === 'number' ||
    prev.type === 'rparen' ||
    (prev.type === 'ident' && !SUPPORTED_FUNCTIONS.has(prev.value));

  const nextStartsValue =
    next.type === 'number' ||
    next.type === 'lparen' ||
    next.type === 'ident';

  return prevIsValue && nextStartsValue;
}

export function tokenize(rawInput: string): Token[] {
  const input = normalizeInput(rawInput);
  const rawTokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      i++;
      continue;
    }

    if (isDigit(ch) || (ch === '.' && i + 1 < input.length && isDigit(input[i + 1]))) {
      const start = i;
      let hasDot = ch === '.';
      i++;
      while (i < input.length) {
        const c = input[i];
        if (isDigit(c)) {
          i++;
        } else if (c === '.' && !hasDot) {
          hasDot = true;
          i++;
        } else {
          break;
        }
      }
      rawTokens.push({ type: 'number', value: input.slice(start, i), pos: start });
      continue;
    }

    if (isAlpha(ch)) {
      const start = i;
      i++;
      while (i < input.length && (isAlpha(input[i]) || isDigit(input[i]))) {
        i++;
      }
      const word = input.slice(start, i);
      const mapped = IDENT_ALIASES[word] ?? word;
      const split = splitCombinedIdentifier(mapped, start);
      rawTokens.push(...split);
      continue;
    }

    if (ch === '<' || ch === '>' || ch === '=') {
      const start = i;
      if ((ch === '<' || ch === '>') && input[i + 1] === '=') {
        rawTokens.push({ type: 'rel', value: `${ch}=` as RelationOp, pos: start });
        i += 2;
      } else {
        rawTokens.push({ type: 'rel', value: ch as RelationOp, pos: start });
        i += 1;
      }
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      rawTokens.push({ type: 'op', value: ch, pos: i });
      i++;
      continue;
    }

    if (ch === '(') {
      rawTokens.push({ type: 'lparen', value: ch, pos: i });
      i++;
      continue;
    }

    if (ch === ')') {
      rawTokens.push({ type: 'rparen', value: ch, pos: i });
      i++;
      continue;
    }

    if (ch === ',') {
      rawTokens.push({ type: 'comma', value: ch, pos: i });
      i++;
      continue;
    }

    throw new MathParseError(
      `Carácter no válido "${ch}" en la posición ${i + 1}.`,
      i
    );
  }

  const withImplicitMul: Token[] = [];
  for (let idx = 0; idx < rawTokens.length; idx++) {
    const curr = rawTokens[idx];
    if (withImplicitMul.length > 0) {
      const prev = withImplicitMul[withImplicitMul.length - 1];
      if (needsImplicitMultiply(prev, curr)) {
        withImplicitMul.push({ type: 'op', value: '*', pos: curr.pos });
      }
    }
    withImplicitMul.push(curr);
  }

  withImplicitMul.push({ type: 'eof', value: '', pos: input.length });
  return withImplicitMul;
}
