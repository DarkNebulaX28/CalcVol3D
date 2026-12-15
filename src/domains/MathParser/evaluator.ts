import { AstNode } from './types';

function safeDiv(a: number, b: number): number {
  if (Math.abs(b) < 1e-15) {
    return NaN;
  }
  return a / b;
}

export function evaluateAst(node: AstNode, vars: Record<string, number>): number {
  switch (node.type) {
    case 'number':
      return node.value;
    case 'constant':
      return node.value;
    case 'variable': {
      const val = vars[node.name];
      return val === undefined ? 0 : val;
    }
    case 'unary': {
      const v = evaluateAst(node.operand, vars);
      return node.op === '-' ? -v : v;
    }
    case 'binary': {
      const left = evaluateAst(node.left, vars);
      const right = evaluateAst(node.right, vars);
      switch (node.op) {
        case '+':
          return left + right;
        case '-':
          return left - right;
        case '*':
          return left * right;
        case '/':
          return safeDiv(left, right);
        case '^':
          return Math.pow(left, right);
      }
    }
    case 'call': {
      const args = node.args.map((arg) => evaluateAst(arg, vars));
      switch (node.name) {
        case 'sqrt':
          return args[0] < 0 ? NaN : Math.sqrt(args[0]);
        case 'abs':
          return Math.abs(args[0]);
        case 'sin':
          return Math.sin(args[0]);
        case 'cos':
          return Math.cos(args[0]);
        case 'tan':
          return Math.tan(args[0]);
        case 'asin':
          return Math.asin(args[0]);
        case 'acos':
          return Math.acos(args[0]);
        case 'atan':
          return Math.atan(args[0]);
        case 'atan2':
          return Math.atan2(args[0], args[1]);
        case 'ln':
          return args[0] <= 0 ? NaN : Math.log(args[0]);
        case 'log':
          return args[0] <= 0 ? NaN : Math.log10(args[0]);
        case 'exp':
          return Math.exp(args[0]);
        case 'min':
          return Math.min(...args);
        case 'max':
          return Math.max(...args);
        case 'floor':
          return Math.floor(args[0]);
        case 'ceil':
          return Math.ceil(args[0]);
        default:
          return NaN;
      }
    }
  }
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
