import { AstNode } from './types';

export type CompiledAstFn = (vars: Record<string, number>) => number;

function getConstantValue(node: AstNode): number | null {
  if (node.type === 'number' || node.type === 'constant') {
    return node.value;
  }
  return null;
}

export function compileAst(node: AstNode): CompiledAstFn {
  switch (node.type) {
    case 'number': {
      const v = node.value;
      return () => v;
    }
    case 'constant': {
      const v = node.value;
      return () => v;
    }
    case 'variable': {
      const name = node.name;
      return (vars) => {
        const val = vars[name];
        return val === undefined ? 0 : val;
      };
    }
    case 'unary': {
      const c = getConstantValue(node.operand);
      if (c !== null) {
        const val = node.op === '-' ? -c : c;
        return () => val;
      }
      const inner = compileAst(node.operand);
      return node.op === '-' ? (vars) => -inner(vars) : inner;
    }
    case 'binary': {
      const lc = getConstantValue(node.left);
      const rc = getConstantValue(node.right);
      if (lc !== null && rc !== null) {
        let folded: number;
        switch (node.op) {
          case '+':
            folded = lc + rc;
            break;
          case '-':
            folded = lc - rc;
            break;
          case '*':
            folded = lc * rc;
            break;
          case '/':
            folded = Math.abs(rc) < 1e-15 ? NaN : lc / rc;
            break;
          case '^':
            folded = Math.pow(lc, rc);
            break;
        }
        return () => folded;
      }
      const left = compileAst(node.left);
      const right = compileAst(node.right);
      switch (node.op) {
        case '+':
          return (vars) => left(vars) + right(vars);
        case '-':
          return (vars) => left(vars) - right(vars);
        case '*':
          return (vars) => left(vars) * right(vars);
        case '/':
          return (vars) => {
            const b = right(vars);
            return Math.abs(b) < 1e-15 ? NaN : left(vars) / b;
          };
        case '^': {
          if (rc === 2) {
            return (vars) => {
              const v = left(vars);
              return v * v;
            };
          }
          if (rc === 3) {
            return (vars) => {
              const v = left(vars);
              return v * v * v;
            };
          }
          if (rc === 0.5) {
            return (vars) => {
              const v = left(vars);
              return v < 0 ? NaN : Math.sqrt(v);
            };
          }
          if (rc === 1) return left;
          if (rc === 0) return () => 1;
          return (vars) => Math.pow(left(vars), right(vars));
        }
      }
    }
    case 'call': {
      const fnName = node.name;
      const args = node.args.map(compileAst);
      const a0 = args[0];
      const a1 = args[1];
      switch (fnName) {
        case 'sqrt':
          return (vars) => {
            const v = a0(vars);
            return v < 0 ? NaN : Math.sqrt(v);
          };
        case 'abs':
          return (vars) => Math.abs(a0(vars));
        case 'sin':
          return (vars) => Math.sin(a0(vars));
        case 'cos':
          return (vars) => Math.cos(a0(vars));
        case 'tan':
          return (vars) => Math.tan(a0(vars));
        case 'asin':
          return (vars) => Math.asin(a0(vars));
        case 'acos':
          return (vars) => Math.acos(a0(vars));
        case 'atan':
          return (vars) => Math.atan(a0(vars));
        case 'atan2':
          return (vars) => Math.atan2(a0(vars), a1(vars));
        case 'ln':
          return (vars) => {
            const v = a0(vars);
            return v <= 0 ? NaN : Math.log(v);
          };
        case 'log':
          return (vars) => {
            const v = a0(vars);
            return v <= 0 ? NaN : Math.log10(v);
          };
        case 'exp':
          return (vars) => Math.exp(a0(vars));
        case 'floor':
          return (vars) => Math.floor(a0(vars));
        case 'ceil':
          return (vars) => Math.ceil(a0(vars));
        case 'min':
          if (args.length === 2) {
            return (vars) => Math.min(a0(vars), a1(vars));
          }
          return (vars) => {
            let m = Infinity;
            for (let i = 0; i < args.length; i++) {
              const v = args[i](vars);
              if (v < m) m = v;
            }
            return m;
          };
        case 'max':
          if (args.length === 2) {
            return (vars) => Math.max(a0(vars), a1(vars));
          }
          return (vars) => {
            let m = -Infinity;
            for (let i = 0; i < args.length; i++) {
              const v = args[i](vars);
              if (v > m) m = v;
            }
            return m;
          };
        default:
          return () => NaN;
      }
    }
  }
}

export function evaluateAst(node: AstNode, vars: Record<string, number>): number {
  return compileAst(node)(vars);
}

export function collectVariables(node: AstNode, target = new Set<string>()): Set<string> {
  switch (node.type) {
    case 'variable':
      target.add(node.name);
      break;
    case 'unary':
      collectVariables(node.operand, target);
      break;
    case 'binary':
      collectVariables(node.left, target);
      collectVariables(node.right, target);
      break;
    case 'call':
      for (const arg of node.args) {
        collectVariables(arg, target);
      }
      break;
    default:
      break;
  }
  return target;
}
