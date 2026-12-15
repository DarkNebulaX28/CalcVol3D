import {
  buildCoordinateContext,
  cylindricalToCartesian,
  parseExpression,
  sphericalToCartesian,
} from '../MathParser';
import { integrate1D } from './gaussLegendre';
import {
  detectClosedFormHint,
  generateGuidedSteps,
  getJacobianDescription,
} from './symbolicFormat';
import { IntegralResult, IntegralSpec } from './types';

function makeContextForVars(
  spec: IntegralSpec,
  vars: Record<string, number>
): Record<string, number> {
  if (spec.coordinateSystem === 'cylindrical') {
    const r = vars.r ?? 0;
    const theta = vars.theta ?? 0;
    const z = vars.z ?? 0;
    return { ...cylindricalToCartesian(r, theta, z), ...vars };
  }
  if (spec.coordinateSystem === 'spherical') {
    const rho = vars.rho ?? 0;
    const phi = vars.phi ?? 0;
    const theta = vars.theta ?? 0;
    return { ...sphericalToCartesian(rho, phi, theta), ...vars };
  }
  return buildCoordinateContext(vars.x ?? 0, vars.y ?? 0, vars.z ?? 0);
}

export function evaluateIntegral(spec: IntegralSpec): IntegralResult {
  const jac = getJacobianDescription(spec);

  try {
    const integrandExpr = parseExpression(spec.integrand || '1');
    const outerMinExpr = parseExpression(spec.limits.outerMin);
    const outerMaxExpr = parseExpression(spec.limits.outerMax);
    const midMinExpr = parseExpression(spec.limits.middleMin);
    const midMaxExpr = parseExpression(spec.limits.middleMax);
    const innerMinExpr =
      spec.dimension === 'triple'
        ? parseExpression(spec.limits.innerMin ?? '0')
        : null;
    const innerMaxExpr =
      spec.dimension === 'triple'
        ? parseExpression(spec.limits.innerMax ?? '1')
        : null;

    const a = outerMinExpr.evaluate({});
    const b = outerMaxExpr.evaluate({});
    if (!Number.isFinite(a) || !Number.isFinite(b)) {
      return {
        value: NaN,
        formattedExactHint: null,
        jacobianExpression: jac.label,
        steps: [],
        warnings: [],
        isValid: false,
        error: 'Los límites externos deben evaluar a números reales finitos.',
      };
    }

    const warnings: string[] = [];
    if (a > b) {
      warnings.push(
        `El límite inferior externo (${spec.limits.outerMin}) es mayor que el superior (${spec.limits.outerMax}); el resultado cambia de signo.`
      );
    }

    let invertedMiddleCount = 0;
    let invertedInnerCount = 0;
    const outerVar = spec.limits.outerVar;
    const midVar = spec.limits.middleVar;
    const innerVar = spec.limits.innerVar ?? 'z';

    const evalOuterSlice = (u: number): number => {
      const baseVars: Record<string, number> = { [outerVar]: u };
      const baseCtx = makeContextForVars(spec, baseVars);
      const c = midMinExpr.evaluate(baseCtx);
      const d = midMaxExpr.evaluate(baseCtx);
      if (!Number.isFinite(c) || !Number.isFinite(d)) {
        return 0;
      }
      if (c > d) {
        invertedMiddleCount++;
      }

      if (spec.dimension === 'double') {
        return integrate1D(
          (v) => {
            const ctx = makeContextForVars(spec, { [outerVar]: u, [midVar]: v });
            const fVal = integrandExpr.evaluate(ctx);
            if (!Number.isFinite(fVal)) {
              return 0;
            }
            const jacobian = spec.coordinateSystem === 'cylindrical' ? ctx.r : 1;
            return fVal * jacobian;
          },
          c,
          d,
          2
        );
      }

      return integrate1D(
        (v) => {
          const midCtx = makeContextForVars(spec, { [outerVar]: u, [midVar]: v });
          const e = innerMinExpr!.evaluate(midCtx);
          const f = innerMaxExpr!.evaluate(midCtx);
          if (!Number.isFinite(e) || !Number.isFinite(f)) {
            return 0;
          }
          if (e > f) {
            invertedInnerCount++;
          }
          return integrate1D(
            (w) => {
              const ctx = makeContextForVars(spec, {
                [outerVar]: u,
                [midVar]: v,
                [innerVar]: w,
              });
              const fVal = integrandExpr.evaluate(ctx);
              if (!Number.isFinite(fVal)) {
                return 0;
              }
              let jacobian = 1;
              if (spec.coordinateSystem === 'cylindrical') {
                jacobian = ctx.r;
              } else if (spec.coordinateSystem === 'spherical') {
                jacobian = ctx.rho * ctx.rho * Math.sin(ctx.phi);
              }
              return fVal * jacobian;
            },
            e,
            f,
            2
          );
        },
        c,
        d,
        2
      );
    };

    const value = integrate1D(evalOuterSlice, a, b, 2);
    const uMid = 0.5 * (a + b);
    const midSliceVal = evalOuterSlice(uMid);

    if (invertedMiddleCount > 0) {
      warnings.push(
        `En parte del dominio el límite inferior de ${midVar} supera al superior.`
      );
    }
    if (invertedInnerCount > 0) {
      warnings.push(
        `En parte del dominio el límite inferior de ${innerVar} supera al superior.`
      );
    }

    if (!Number.isFinite(value)) {
      return {
        value: NaN,
        formattedExactHint: null,
        jacobianExpression: jac.label,
        steps: [],
        warnings,
        isValid: false,
        error: 'La integral produjo un valor indefinido (revisa raíces negativas o divisiones por cero).',
      };
    }

    return {
      value,
      formattedExactHint: detectClosedFormHint(value),
      jacobianExpression: jac.label,
      steps: generateGuidedSteps(spec, value, {
        varName: outerVar,
        midpoint: uMid,
        sliceValue: midSliceVal,
        a,
        b,
      }),
      warnings,
      isValid: true,
    };
  } catch (err) {
    return {
      value: NaN,
      formattedExactHint: null,
      jacobianExpression: jac.label,
      steps: [],
      warnings: [],
      isValid: false,
      error: err instanceof Error ? err.message : 'Error al evaluar la integral.',
    };
  }
}
