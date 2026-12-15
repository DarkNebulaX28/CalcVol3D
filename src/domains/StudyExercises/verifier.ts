import { evaluateIntegral, IntegralSpec } from '../IntegralCalculus';
import { SolidExercise, VerificationFeedback } from './types';

function closeTo(a: number, b: number, relTol = 0.04): boolean {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  return Math.abs(a - b) <= relTol * Math.max(1e-6, Math.abs(b));
}

export function verifyStudentIntegral(
  exercise: SolidExercise,
  studentSpec: IntegralSpec
): VerificationFeedback {
  const result = evaluateIntegral(studentSpec);
  const expected = exercise.expectedValue;

  if (!result.isValid) {
    return {
      isCorrect: false,
      score: 0,
      studentValue: NaN,
      expectedValue: expected,
      relativeError: 1,
      message: result.error ?? 'No se pudo evaluar tu integral. Revisa la sintaxis de los límites.',
      diagnosticTips: [
        'Verifica que todos los paréntesis estén cerrados y usa * para multiplicar o variables explícitas.',
      ],
    };
  }

  const studentVal = result.value;
  const relErr = Math.abs(studentVal - expected) / Math.max(1e-6, Math.abs(expected));

  if (relErr <= 0.025) {
    return {
      isCorrect: true,
      score: 100,
      studentValue: studentVal,
      expectedValue: expected,
      relativeError: relErr,
      message: `¡Excelente! Tu integral da ${studentVal.toFixed(4)}, coincidiendo con el volumen exacto ${exercise.exactVolumeLabel}.`,
      diagnosticTips: result.warnings,
    };
  }

  const tips: string[] = [...result.warnings];

  if (studentVal < 0 && closeTo(Math.abs(studentVal), expected)) {
    tips.push(
      'El resultado tiene la magnitud correcta pero es negativo: revisa si invertiste algún límite inferior y superior.'
    );
  } else if (closeTo(studentVal * 2, expected)) {
    tips.push(
      'Tu resultado es aproximadamente la mitad del esperado. Revisa si integraste solo la mitad de la región (ej. θ hasta π en lugar de 2π).'
    );
  } else if (closeTo(studentVal * 4, expected)) {
    tips.push(
      'Tu resultado es un cuarto del esperado. Verifica si restringiste el ángulo θ solo al primer cuadrante [0, π/2].'
    );
  } else if (closeTo(studentVal, expected * 2)) {
    tips.push(
      'Tu resultado es el doble del esperado. Revisa si el intervalo simétrico o θ está duplicado.'
    );
  }

  // Check if student forgot Jacobian in cylindrical/spherical by comparing with cartesian integral of same bounds
  if (studentSpec.coordinateSystem !== 'cartesian' && studentSpec.integrand.trim() === '1') {
    const noJacSpec: IntegralSpec = {
      ...studentSpec,
      coordinateSystem: 'cartesian',
    };
    const noJacRes = evaluateIntegral(noJacSpec);
    if (noJacRes.isValid && closeTo(noJacRes.value, expected)) {
      tips.push(
        'Parece que tus límites corresponden a otro sistema o faltó considerar el Jacobiano.'
      );
    }
  }

  if (tips.length === 0) {
    tips.push(
      'Compara tus límites con las proyecciones XY, XZ, YZ del visor 3D o consulta una pista.'
    );
  }

  return {
    isCorrect: false,
    score: Math.max(0, Math.round((1 - Math.min(1, relErr)) * 60)),
    studentValue: studentVal,
    expectedValue: expected,
    relativeError: relErr,
    message: `Tu integral dio ${studentVal.toFixed(4)}, pero el volumen esperado es ${expected.toFixed(4)} (${exercise.exactVolumeLabel}).`,
    diagnosticTips: tips,
  };
}
