import type { IntegralSpec, IntegralStep } from '../IntegralCalculus/types';
import { SliceData, SolidModel } from './types';

export interface SolidVolumeEquationSummary {
  pretty: string;
  label?: string | null;
  enabled: boolean;
  effectiveSide?: string;
}

export interface SolidVolumeStepsInput {
  equations: SolidVolumeEquationSummary[];
  firstOctant: boolean;
  solidModel: SolidModel;
  sliceData?: SliceData | null;
  activeSource: 'equations' | 'integral';
  integralSpec?: IntegralSpec;
  volumeHint?: string | null;
}

function fmt(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return '0';
  if (Math.abs(n) < 1e-6) return '0';
  return Number(n.toFixed(digits)).toString();
}

/**
 * Generates pedagogical step-by-step volume & geometry explanations
 * synchronized with what the user sees in the 3D viewport.
 */
export function generateSolidVolumeSteps(input: SolidVolumeStepsInput): IntegralStep[] {
  const {
    equations,
    firstOctant,
    solidModel,
    sliceData,
    activeSource,
    integralSpec,
    volumeHint,
  } = input;

  const activeEqs = equations.filter((e) => e.enabled && e.pretty.trim().length > 0);
  const eqSummary =
    activeEqs.length > 0
      ? activeEqs.map((e) => e.pretty).join('  ;  ')
      : 'Sin ecuaciones activas';

  if (solidModel.isEmpty) {
    return [
      {
        stepNumber: 1,
        title: 'Región de intersección vacía',
        formula: eqSummary,
        explanation:
          'Con las restricciones actuales no hay puntos (x, y, z) que satisfagan todas las desigualdades al mismo tiempo.',
        visualCue:
          'Prueba invertir el signo (≤ o ≥) de alguna superficie o desactivar temporalmente una restricción en Álgebra.',
      },
      {
        stepNumber: 2,
        title: 'Verifica la escala de la caja 3D',
        formula: `[${fmt(solidModel.bounds.minX)}, ${fmt(solidModel.bounds.maxX)}] × [${fmt(solidModel.bounds.minY)}, ${fmt(solidModel.bounds.maxY)}] × [${fmt(solidModel.bounds.minZ)}, ${fmt(solidModel.bounds.maxZ)}]`,
        explanation:
          'Si el sólido está fuera de este rango o el radio es muy grande, amplía la escala en Ajustes o activa el 1er Octante según corresponda.',
        visualCue: 'También puedes usar "Ejemplo" arriba para cargar un sólido clásico completo.',
      },
    ];
  }

  const b = solidModel.bounds;
  const areaXY = solidModel.projections.XY.areaEstimate;
  const areaXZ = solidModel.projections.XZ.areaEstimate;
  const areaYZ = solidModel.projections.YZ.areaEstimate;

  const octantText = firstOctant ? '  (con x ≥ 0, y ≥ 0, z ≥ 0)' : '';
  const sliceFormula = sliceData
    ? `A(${sliceData.axis} = ${fmt(sliceData.value)}) ≈ ${fmt(sliceData.areaEstimate, 3)} u²`
    : `V = ∫[${fmt(b.minZ)}..${fmt(b.maxZ)}] A(z) dz`;

  const hintSuffix = volumeHint ? `  (${volumeHint})` : '';
  const integralSummary =
    activeSource === 'integral' && integralSpec
      ? `Integrando: ${integralSpec.integrand || '1'}  ·  Orden: ${integralSpec.order.replaceAll('_', ' ')}`
      : `V = ∭_E 1 dV ≈ ${fmt(solidModel.volumeEstimate, 3)} u³${hintSuffix}`;

  return [
    {
      stepNumber: 1,
      title: 'Superficies frontera del sólido',
      formula: `${eqSummary}${octantText}`,
      explanation:
        activeSource === 'integral'
          ? 'El sólido se genera directamente a partir de los límites de integración definidos en la pestaña Integrales.'
          : 'Cada ecuación o desigualdad define una superficie (techo, piso o pared lateral) que encierra la región sólida E.',
      visualCue:
        'Cada color en el visor 3D identifica la cara generada por una superficie distinta.',
      actionLabel: 'Mostrar/ocultar superficies completas',
      actionId: 'toggle_refs',
    },
    {
      stepNumber: 2,
      title: 'Intersección de desigualdades (Región E)',
      formula: `E ⊂ [${fmt(b.minX)}, ${fmt(b.maxX)}] × [${fmt(b.minY)}, ${fmt(b.maxY)}] × [${fmt(b.minZ)}, ${fmt(b.maxZ)}]`,
      explanation:
        'El sólido E está formado únicamente por los puntos (x, y, z) que cumplen simultáneamente todas las desigualdades activas.',
      visualCue:
        'Las aristas oscuras en el 3D marcan exactamente las curvas donde se intersecan dos superficies.',
    },
    {
      stepNumber: 3,
      title: 'Proyecciones sobre los planos coordenados',
      formula: `Área(XY) ≈ ${fmt(areaXY)}  ·  Área(XZ) ≈ ${fmt(areaXZ)}  ·  Área(YZ) ≈ ${fmt(areaYZ)} u²`,
      explanation:
        'Proyectar el sólido sobre el plano XY elimina la variable z y revela la región 2D D que define los límites externos e intermedios de la integral.',
      visualCue:
        'La sombra traslúcida en el plano inferior representa la región D de integración en 2D.',
      actionLabel: 'Activar sombra XY en 3D',
      actionId: 'show_xy',
    },
    {
      stepNumber: 4,
      title: 'Secciones transversales A(c) (Cavalieri)',
      formula: sliceFormula,
      explanation: sliceData
        ? `Al cortar el sólido con el plano ${sliceData.axis} = ${fmt(sliceData.value)}, se obtiene una lámina 2D de área A ≈ ${fmt(sliceData.areaEstimate, 3)} u². Integrar A(c) reconstruye el volumen.`
        : 'Cortar el sólido con planos paralelos (x = c, y = c o z = c) produce áreas A(c) cuya integral acumulada equivale al volumen total.',
      visualCue:
        'El plano naranja en el visor 3D muestra una rebanada transversal A(c) del sólido.',
      actionLabel: 'Activar/ajustar corte 3D',
      actionId: 'enable_slice',
    },
    {
      stepNumber: 5,
      title: 'Planteamiento de la integral de volumen',
      formula: integralSummary,
      explanation: `El volumen estimado del sólido es ≈ ${fmt(solidModel.volumeEstimate, 3)} u³${hintSuffix}. Para calcularlo analíticamente, expresa el techo y piso en la integral interna y la sombra en las integrales externas.`,
      visualCue:
        'Puedes verificar y modificar los límites exactos paso a paso en la pestaña Integrales.',
      actionLabel: 'Ir a Integrales →',
      actionId: 'open_integrals',
    },
  ];
}
