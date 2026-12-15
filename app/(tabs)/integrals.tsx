import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { IntegralFormulaCard } from '../../src/components/IntegralFormulaCard';
import { MathKeypad } from '../../src/components/MathKeypad';
import { SolidViewport3D } from '../../src/components/SolidViewport3D';
import { StepByStepGuide } from '../../src/components/StepByStepGuide';
import {
  CoordinateSystem,
  evaluateIntegral,
  getVariablesForOrder,
  IntegralDimension,
  IntegralOrder,
  IntegralSpec,
} from '../../src/domains/IntegralCalculus';
import { buildSolidFromIntegralSpec } from '../../src/domains/SolidGeometry';
import { useWorkspace } from '../../src/state/WorkspaceContext';

type FieldKey =
  | 'integrand'
  | 'outerMin'
  | 'outerMax'
  | 'middleMin'
  | 'middleMax'
  | 'innerMin'
  | 'innerMax';

const ORDERS_BY_MODE: Record<
  IntegralDimension,
  Record<CoordinateSystem, Array<{ order: IntegralOrder; label: string }>>
> = {
  double: {
    cartesian: [
      { order: 'dy_dx', label: 'dy dx' },
      { order: 'dx_dy', label: 'dx dy' },
    ],
    cylindrical: [
      { order: 'dr_dtheta', label: 'r dr dθ' },
      { order: 'dtheta_dr', label: 'r dθ dr' },
    ],
    spherical: [{ order: 'dr_dtheta', label: 'r dr dθ' }],
  },
  triple: {
    cartesian: [
      { order: 'dz_dy_dx', label: 'dz dy dx' },
      { order: 'dz_dx_dy', label: 'dz dx dy' },
      { order: 'dy_dz_dx', label: 'dy dz dx' },
      { order: 'dy_dx_dz', label: 'dy dx dz' },
      { order: 'dx_dz_dy', label: 'dx dz dy' },
      { order: 'dx_dy_dz', label: 'dx dy dz' },
    ],
    cylindrical: [
      { order: 'dz_dr_dtheta', label: 'r dz dr dθ' },
      { order: 'dr_dz_dtheta', label: 'r dr dz dθ' },
    ],
    spherical: [{ order: 'drho_dphi_dtheta', label: 'ρ²sinφ dρ dφ dθ' }],
  },
};

export default function IntegralsScreen() {
  const router = useRouter();
  const { integralSpec, setIntegralSpec, viewCurrentIntegralIn3D } = useWorkspace();
  const [focusedField, setFocusedField] = useState<FieldKey>('innerMax');
  const [showPreview3D, setShowPreview3D] = useState(false);
  const [isInteracting3D, setIsInteracting3D] = useState(false);

  const result = useMemo(() => evaluateIntegral(integralSpec), [integralSpec]);

  const previewSolid = useMemo(() => {
    if (!showPreview3D) return null;
    try {
      return buildSolidFromIntegralSpec(integralSpec, { steps: 18 });
    } catch {
      return null;
    }
  }, [integralSpec, showPreview3D]);

  const switchMode = (dim: IntegralDimension, sys: CoordinateSystem) => {
    const effectiveSys: CoordinateSystem =
      dim === 'double' && sys === 'spherical' ? 'cylindrical' : sys;
    const defaultOrder = ORDERS_BY_MODE[dim][effectiveSys][0].order;
    const vars = getVariablesForOrder(defaultOrder);

    let defaultLimits: IntegralSpec['limits'] = {
      outerVar: vars.outerVar,
      outerMin: '0',
      outerMax: '2',
      middleVar: vars.middleVar,
      middleMin: '0',
      middleMax: '2',
      innerVar: vars.innerVar,
      innerMin: '0',
      innerMax: '4 - x^2 - y^2',
    };

    if (effectiveSys === 'cylindrical') {
      defaultLimits = {
        outerVar: vars.outerVar,
        outerMin: '0',
        outerMax: '2*pi',
        middleVar: vars.middleVar,
        middleMin: '0',
        middleMax: '2',
        innerVar: vars.innerVar,
        innerMin: '0',
        innerMax: '4 - r^2',
      };
    } else if (effectiveSys === 'spherical') {
      defaultLimits = {
        outerVar: 'theta',
        outerMin: '0',
        outerMax: '2*pi',
        middleVar: 'phi',
        middleMin: '0',
        middleMax: 'pi/4',
        innerVar: 'rho',
        innerMin: '0',
        innerMax: '2',
      };
    }

    setIntegralSpec({
      dimension: dim,
      coordinateSystem: effectiveSys,
      order: defaultOrder,
      integrand: '1',
      limits: defaultLimits,
    });
  };

  const switchOrder = (order: IntegralOrder) => {
    const vars = getVariablesForOrder(order);
    setIntegralSpec((prev) => ({
      ...prev,
      order,
      limits: {
        ...prev.limits,
        outerVar: vars.outerVar,
        middleVar: vars.middleVar,
        innerVar: vars.innerVar,
      },
    }));
  };

  const updateLimit = (key: FieldKey, value: string) => {
    if (key === 'integrand') {
      setIntegralSpec((prev) => ({ ...prev, integrand: value }));
      return;
    }
    setIntegralSpec((prev) => ({
      ...prev,
      limits: {
        ...prev.limits,
        [key]: value,
      },
    }));
  };

  const handleKeypadInsert = (token: string) => {
    const current =
      focusedField === 'integrand'
        ? integralSpec.integrand
        : integralSpec.limits[focusedField] ?? '';
    updateLimit(focusedField, `${current}${token}`);
  };

  const handleKeypadBackspace = () => {
    const current =
      focusedField === 'integrand'
        ? integralSpec.integrand
        : integralSpec.limits[focusedField] ?? '';
    if (current.length > 0) {
      updateLimit(focusedField, current.slice(0, -1));
    }
  };

  const handleKeypadClear = () => {
    updateLimit(focusedField, '');
  };

  const availableOrders =
    ORDERS_BY_MODE[integralSpec.dimension][integralSpec.coordinateSystem];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      scrollEnabled={!isInteracting3D}
      keyboardShouldPersistTaps="handled"
    >
      {/* Dimension & System selectors */}
      <View style={styles.card}>
        <Text style={styles.label}>Tipo de integral</Text>
        <View style={styles.row}>
          {(['double', 'triple'] as IntegralDimension[]).map((dim) => (
            <TouchableOpacity
              key={dim}
              style={[styles.segBtn, integralSpec.dimension === dim && styles.segActive]}
              onPress={() => switchMode(dim, integralSpec.coordinateSystem)}
            >
              <Text
                style={[
                  styles.segText,
                  integralSpec.dimension === dim && styles.segTextActive,
                ]}
              >
                {dim === 'double' ? '∬ Doble' : '∭ Triple'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={[styles.label, { marginTop: 10 }]}>Sistema de coordenadas</Text>
        <View style={styles.row}>
          <TouchableOpacity
            style={[
              styles.segBtn,
              integralSpec.coordinateSystem === 'cartesian' && styles.segActive,
            ]}
            onPress={() => switchMode(integralSpec.dimension, 'cartesian')}
          >
            <Text
              style={[
                styles.segText,
                integralSpec.coordinateSystem === 'cartesian' && styles.segTextActive,
              ]}
            >
              Cartesianas
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.segBtn,
              integralSpec.coordinateSystem === 'cylindrical' && styles.segActive,
            ]}
            onPress={() => switchMode(integralSpec.dimension, 'cylindrical')}
          >
            <Text
              style={[
                styles.segText,
                integralSpec.coordinateSystem === 'cylindrical' && styles.segTextActive,
              ]}
            >
              {integralSpec.dimension === 'double' ? 'Polares' : 'Cilíndricas'}
            </Text>
          </TouchableOpacity>
          {integralSpec.dimension === 'triple' && (
            <TouchableOpacity
              style={[
                styles.segBtn,
                integralSpec.coordinateSystem === 'spherical' && styles.segActive,
              ]}
              onPress={() => switchMode('triple', 'spherical')}
            >
              <Text
                style={[
                  styles.segText,
                  integralSpec.coordinateSystem === 'spherical' && styles.segTextActive,
                ]}
              >
                Esféricas
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <Text style={[styles.label, { marginTop: 10 }]}>Orden de integración</Text>
        <View style={styles.orderRow}>
          {availableOrders.map((o) => (
            <TouchableOpacity
              key={o.order}
              style={[
                styles.orderChip,
                integralSpec.order === o.order && styles.orderChipActive,
              ]}
              onPress={() => switchOrder(o.order)}
            >
              <Text
                style={[
                  styles.orderText,
                  integralSpec.order === o.order && styles.segTextActive,
                ]}
              >
                {o.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Limits Editor */}
      <View style={styles.card}>
        <Text style={styles.label}>Límites e integrando</Text>

        <View style={styles.limitRow}>
          <Text style={styles.varTag}>Externo ({integralSpec.limits.outerVar})</Text>
          <TextInput
            style={[styles.input, focusedField === 'outerMin' && styles.inputFocused]}
            value={integralSpec.limits.outerMin}
            onFocus={() => setFocusedField('outerMin')}
            onChangeText={(t) => updateLimit('outerMin', t)}
            placeholder="min"
            placeholderTextColor="#64748B"
            autoCapitalize="none"
          />
          <Text style={styles.toText}>a</Text>
          <TextInput
            style={[styles.input, focusedField === 'outerMax' && styles.inputFocused]}
            value={integralSpec.limits.outerMax}
            onFocus={() => setFocusedField('outerMax')}
            onChangeText={(t) => updateLimit('outerMax', t)}
            placeholder="max"
            placeholderTextColor="#64748B"
            autoCapitalize="none"
          />
        </View>

        <View style={styles.limitRow}>
          <Text style={styles.varTag}>Medio ({integralSpec.limits.middleVar})</Text>
          <TextInput
            style={[styles.input, focusedField === 'middleMin' && styles.inputFocused]}
            value={integralSpec.limits.middleMin}
            onFocus={() => setFocusedField('middleMin')}
            onChangeText={(t) => updateLimit('middleMin', t)}
            placeholder="min"
            placeholderTextColor="#64748B"
            autoCapitalize="none"
          />
          <Text style={styles.toText}>a</Text>
          <TextInput
            style={[styles.input, focusedField === 'middleMax' && styles.inputFocused]}
            value={integralSpec.limits.middleMax}
            onFocus={() => setFocusedField('middleMax')}
            onChangeText={(t) => updateLimit('middleMax', t)}
            placeholder="max"
            placeholderTextColor="#64748B"
            autoCapitalize="none"
          />
        </View>

        {integralSpec.dimension === 'triple' && (
          <View style={styles.limitRow}>
            <Text style={styles.varTag}>Interno ({integralSpec.limits.innerVar})</Text>
            <TextInput
              style={[styles.input, focusedField === 'innerMin' && styles.inputFocused]}
              value={integralSpec.limits.innerMin ?? '0'}
              onFocus={() => setFocusedField('innerMin')}
              onChangeText={(t) => updateLimit('innerMin', t)}
              placeholder="min"
              placeholderTextColor="#64748B"
              autoCapitalize="none"
            />
            <Text style={styles.toText}>a</Text>
            <TextInput
              style={[styles.input, focusedField === 'innerMax' && styles.inputFocused]}
              value={integralSpec.limits.innerMax ?? '1'}
              onFocus={() => setFocusedField('innerMax')}
              onChangeText={(t) => updateLimit('innerMax', t)}
              placeholder="max"
              placeholderTextColor="#64748B"
              autoCapitalize="none"
            />
          </View>
        )}

        <View style={styles.limitRow}>
          <Text style={styles.varTag}>Integrando f</Text>
          <TextInput
            style={[styles.input, focusedField === 'integrand' && styles.inputFocused]}
            value={integralSpec.integrand}
            onFocus={() => setFocusedField('integrand')}
            onChangeText={(t) => updateLimit('integrand', t)}
            placeholder="1 para volumen"
            placeholderTextColor="#64748B"
            autoCapitalize="none"
          />
        </View>
      </View>

      <MathKeypad
        onInsert={handleKeypadInsert}
        onBackspace={handleKeypadBackspace}
        onClear={handleKeypadClear}
        title="Insertar en campo activo"
      />

      <IntegralFormulaCard spec={integralSpec} result={result} />

      <View style={styles.actionRow}>
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() => {
            viewCurrentIntegralIn3D();
            router.push('/(tabs)');
          }}
        >
          <Text style={styles.primaryBtnText}>Visualizar sólido en 3D</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.secondaryBtn}
          onPress={() => setShowPreview3D((p) => !p)}
        >
          <Text style={styles.secondaryBtnText}>
            {showPreview3D ? 'Ocultar vista' : 'Vista rápida aquí'}
          </Text>
        </TouchableOpacity>
      </View>

      {showPreview3D && previewSolid && (
        <SolidViewport3D
          solidModel={previewSolid}
          height={235}
          subtitle="Sólido generado desde tus límites"
          onInteractChange={setIsInteracting3D}
        />
      )}

      <StepByStepGuide steps={result.steps} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#090E1A',
  },
  content: {
    padding: 14,
    paddingBottom: 34,
  },
  card: {
    backgroundColor: '#0F172A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1E293B',
    padding: 12,
    marginBottom: 10,
  },
  label: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  segBtn: {
    flex: 1,
    backgroundColor: '#1E293B',
    borderRadius: 9,
    paddingVertical: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  segActive: {
    backgroundColor: '#0284C7',
    borderColor: '#38BDF8',
  },
  segText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '700',
  },
  segTextActive: {
    color: '#FFFFFF',
  },
  orderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  orderChip: {
    backgroundColor: '#1E293B',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#334155',
  },
  orderChipActive: {
    backgroundColor: '#7C3AED',
    borderColor: '#A78BFA',
  },
  orderText: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '700',
  },
  limitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  varTag: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '700',
    width: 96,
  },
  input: {
    flex: 1,
    backgroundColor: '#090E1A',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
    color: '#F8FAFC',
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13,
    fontWeight: '600',
  },
  inputFocused: {
    borderColor: '#38BDF8',
  },
  toText: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '700',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  primaryBtn: {
    flex: 1,
    backgroundColor: '#0284C7',
    borderRadius: 11,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  secondaryBtn: {
    backgroundColor: '#1E293B',
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: '#93C5FD',
    fontSize: 13,
    fontWeight: '700',
  },
});
