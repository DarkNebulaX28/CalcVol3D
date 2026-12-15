import { IntegralSpec, IntegralStep } from './types';

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function tryRational(val: number, maxDenom = 24, tol = 2e-3): { p: number; q: number } | null {
  if (!Number.isFinite(val) || Math.abs(val) < 1e-9) {
    return null;
  }
  const sign = val < 0 ? -1 : 1;
  const absVal = Math.abs(val);
  for (let q = 1; q <= maxDenom; q++) {
    const p = Math.round(absVal * q);
    if (p > 0 && Math.abs(absVal - p / q) <= tol) {
      const g = gcd(p, q);
      return { p: sign * (p / g), q: q / g };
    }
  }
  return null;
}

function formatCoef(p: number, q: number, suffix: string): string {
  if (suffix === '') {
    return q === 1 ? `${p}` : `${p}/${q}`;
  }
  const absP = Math.abs(p);
  const sign = p < 0 ? '-' : '';
  const numPart = absP === 1 ? suffix : `${absP}${suffix}`;
  return q === 1 ? `${sign}${numPart}` : `${sign}${numPart}/${q}`;
}

export function detectClosedFormHint(value: number): string | null {
  if (!Number.isFinite(value)) {
    return null;
  }
  if (Math.abs(value) < 1e-6) {
    return '= 0';
  }

  const bases: Array<{ factor: number; label: string; maxDenom: number }> = [
    { factor: 1, label: '', maxDenom: 12 },
    { factor: Math.PI, label: 'π', maxDenom: 12 },
    { factor: Math.PI * Math.SQRT2, label: 'π√2', maxDenom: 6 },
    { factor: Math.SQRT2, label: '√2', maxDenom: 6 },
    { factor: Math.PI * Math.sqrt(3), label: 'π√3', maxDenom: 6 },
  ];

  let best: { text: string; err: number } | null = null;
  for (const base of bases) {
    const ratio = value / base.factor;
    const rat = tryRational(ratio, base.maxDenom, 1.5e-3);
    if (rat) {
      const approx = (rat.p / rat.q) * base.factor;
      const err = Math.abs(approx - value);
      if (!best || err < best.err - 1e-6) {
        best = { text: `≈ ${formatCoef(rat.p, rat.q, base.label)}`, err };
      }
    }
  }

  return best ? best.text : null;
}

function prettyVar(v: string): string {
  switch (v) {
    case 'theta':
      return 'θ';
    case 'rho':
      return 'ρ';
    case 'phi':
      return 'φ';
    default:
      return v;
  }
}

export function getJacobianDescription(spec: IntegralSpec): {
  label: string;
  explanation: string;
} {
  if (spec.dimension === 'double') {
    if (spec.coordinateSystem === 'cylindrical') {
      return {
        label: 'r',
        explanation: 'En coordenadas polares, el elemento de área es dA = r dr dθ.',
      };
    }
    return {
      label: '1',
      explanation: 'En coordenadas cartesianas, el elemento de área es dA = dy dx (o dx dy).',
    };
  }

  switch (spec.coordinateSystem) {
    case 'cylindrical':
      return {
        label: 'r',
        explanation: 'En coordenadas cilíndricas, el diferencial de volumen es dV = r dz dr dθ.',
      };
    case 'spherical':
      return {
        label: 'ρ² sin(φ)',
        explanation:
          'En coordenadas esféricas, el diferencial de volumen es dV = ρ² sin(φ) dρ dφ dθ.',
      };
    default:
      return {
        label: '1',
        explanation: 'En coordenadas cartesianas, el diferencial de volumen es dV = dz dy dx.',
      };
  }
}

export function generateGuidedSteps(spec: IntegralSpec, value: number): IntegralStep[] {
  const { limits, dimension, coordinateSystem, integrand, order } = spec;
  const jac = getJacobianDescription(spec);
  const outerV = prettyVar(limits.outerVar);
  const midV = prettyVar(limits.middleVar);
  const innerV = limits.innerVar ? prettyVar(limits.innerVar) : '';

  const systemLabel =
    coordinateSystem === 'cartesian'
      ? 'Cartesianas'
      : coordinateSystem === 'cylindrical'
        ? dimension === 'double'
          ? 'Polares'
          : 'Cilíndricas'
        : 'Esféricas';

  const jacSuffix = jac.label === '1' ? '' : ` · ${jac.label}`;
  const diffOrder = order.replaceAll('theta', 'θ').replaceAll('rho', 'ρ').replaceAll('phi', 'φ').replaceAll('_', ' ');

  const steps: IntegralStep[] = [
    {
      stepNumber: 1,
      title: `Sistema ${systemLabel} y Jacobiano`,
      formula: dimension === 'double' ? `dA = ${jac.label === '1' ? diffOrder : `${jac.label} ${diffOrder}`}` : `dV = ${jac.label === '1' ? diffOrder : `${jac.label} ${diffOrder}`}`,
      explanation: jac.explanation,
    },
  ];

  if (dimension === 'triple') {
    steps.push({
      stepNumber: 2,
      title: `Límite interno en ${innerV} (techo y piso)`,
      formula: `${limits.innerMin ?? '0'} ≤ ${innerV} ≤ ${limits.innerMax ?? '1'}`,
      explanation: `Al fijar (${outerV}, ${midV}), la variable ${innerV} recorre desde la superficie inferior hasta la superior del sólido.`,
    });
    steps.push({
      stepNumber: 3,
      title: `Región proyectada en (${outerV}, ${midV})`,
      formula: `${limits.outerMin} ≤ ${outerV} ≤ ${limits.outerMax},   ${limits.middleMin} ≤ ${midV} ≤ ${limits.middleMax}`,
      explanation: `Estos límites describen la sombra 2D del sólido sobre el plano correspondiente para barrer toda la base.`,
    });
  } else {
    steps.push({
      stepNumber: 2,
      title: `Región 2D en (${outerV}, ${midV})`,
      formula: `${limits.outerMin} ≤ ${outerV} ≤ ${limits.outerMax},   ${limits.middleMin} ≤ ${midV} ≤ ${limits.middleMax}`,
      explanation: `La curva inferior y superior de ${midV} en función de ${outerV} delimitan la región D de integración.`,
    });
  }

  steps.push({
    stepNumber: steps.length + 1,
    title: 'Integral iterada completa',
    formula:
      dimension === 'double'
        ? `∫[${limits.outerMin}..${limits.outerMax}] ∫[${limits.middleMin}..${limits.middleMax}] (${integrand})${jacSuffix} ${diffOrder}`
        : `∫[${limits.outerMin}..${limits.outerMax}] ∫[${limits.middleMin}..${limits.middleMax}] ∫[${limits.innerMin ?? '0'}..${limits.innerMax ?? '1'}] (${integrand})${jacSuffix} ${diffOrder}`,
    explanation:
      'Se integra de adentro hacia afuera manteniendo constantes las variables exteriores en cada etapa.',
  });

  const hint = detectClosedFormHint(value);
  steps.push({
    stepNumber: steps.length + 1,
    title: 'Resultado numérico',
    formula: hint ? `${value.toFixed(4)}  (${hint})` : `${value.toFixed(4)}`,
    explanation:
      'Calculado por cuadratura compuesta de Gauss-Legendre directamente en el dispositivo.',
  });

  return steps;
}
