// 8-point Gauss-Legendre nodes and weights on [-1, 1]
const GL8_NODES = [
  -0.9602898564975363,
  -0.7966664774136267,
  -0.525532409916329,
  -0.1834346424956498,
  0.1834346424956498,
  0.525532409916329,
  0.7966664774136267,
  0.9602898564975363,
];

const GL8_WEIGHTS = [
  0.1012285362903763,
  0.2223810344533745,
  0.3137066458778873,
  0.362683783378362,
  0.362683783378362,
  0.3137066458778873,
  0.2223810344533745,
  0.1012285362903763,
];

export function integrate1D(
  fn: (t: number) => number,
  a: number,
  b: number,
  segments = 4
): number {
  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    return NaN;
  }
  if (Math.abs(b - a) < 1e-14) {
    return 0;
  }

  const h = (b - a) / segments;
  let total = 0;

  for (let s = 0; s < segments; s++) {
    const x0 = a + s * h;
    const x1 = x0 + h;
    const mid = 0.5 * (x0 + x1);
    const half = 0.5 * (x1 - x0);
    let segSum = 0;
    for (let i = 0; i < GL8_NODES.length; i++) {
      const val = fn(mid + half * GL8_NODES[i]);
      if (Number.isFinite(val)) {
        segSum += GL8_WEIGHTS[i] * val;
      }
    }
    total += half * segSum;
  }

  return total;
}
