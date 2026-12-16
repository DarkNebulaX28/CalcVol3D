import { Ionicons } from '@expo/vector-icons';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { BRAND } from '../config/brand';
import {
  checkForGitHubUpdate,
  ReleaseInfo,
  UpdateCheckResult,
} from '../domains/AppUpdates';
import {
  loadDismissedUpdateVersion,
  saveDismissedUpdateVersion,
} from '../state/updateStorage';
import { COLORS, ICON_SIZE, MATH_FONT, RADII, SPACING, TYPOGRAPHY } from '../theme/tokens';
import { TactilePressable } from './TactilePressable';

interface AppUpdatesContextValue {
  isChecking: boolean;
  lastResult: UpdateCheckResult | null;
  checkManually: () => Promise<void>;
  openUpdateModal: () => void;
}

const AppUpdatesContext = createContext<AppUpdatesContextValue | null>(null);

export function useAppUpdates(): AppUpdatesContextValue {
  const ctx = useContext(AppUpdatesContext);
  if (!ctx) {
    throw new Error('useAppUpdates debe usarse dentro de UpdateProvider');
  }
  return ctx;
}

function formatApkSize(bytes: number | null): string | null {
  if (!bytes || bytes <= 0) return null;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function UpdateProvider({ children }: { children: React.ReactNode }) {
  const [isChecking, setIsChecking] = useState(false);
  const [lastResult, setLastResult] = useState<UpdateCheckResult | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const autoCheckedRef = useRef(false);

  const runCheck = useCallback(async (manual: boolean) => {
    setIsChecking(true);
    try {
      const res = await checkForGitHubUpdate(BRAND.version, {
        owner: BRAND.githubRepo.owner,
        repo: BRAND.githubRepo.name,
      });
      setLastResult(res);

      if (res.status === 'update-available' && res.latest) {
        if (manual) {
          setModalVisible(true);
        } else {
          const dismissed = await loadDismissedUpdateVersion();
          if (dismissed !== res.latest.version) {
            setModalVisible(true);
          }
        }
      }
    } finally {
      setIsChecking(false);
    }
  }, []);

  useEffect(() => {
    if (autoCheckedRef.current) return;
    autoCheckedRef.current = true;
    const timer = setTimeout(() => {
      void runCheck(false);
    }, 2300);
    return () => clearTimeout(timer);
  }, [runCheck]);

  const checkManually = useCallback(async () => {
    await runCheck(true);
  }, [runCheck]);

  const openUpdateModal = useCallback(() => {
    if (lastResult?.status === 'update-available' && lastResult.latest) {
      setModalVisible(true);
    }
  }, [lastResult]);

  const handleDismiss = async () => {
    const ver = lastResult?.latest?.version;
    setModalVisible(false);
    if (ver) {
      await saveDismissedUpdateVersion(ver);
    }
  };

  const handleOpenUrl = async (url: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      }
    } catch {
      // Ignore browser open failure
    }
  };

  const value = useMemo<AppUpdatesContextValue>(
    () => ({
      isChecking,
      lastResult,
      checkManually,
      openUpdateModal,
    }),
    [isChecking, lastResult, checkManually, openUpdateModal]
  );

  const latest: ReleaseInfo | undefined = lastResult?.latest;
  const apkSize = latest ? formatApkSize(latest.apkSizeBytes) : null;

  return (
    <AppUpdatesContext.Provider value={value}>
      {children}

      <Modal
        visible={modalVisible && Boolean(latest)}
        transparent
        animationType="fade"
        onRequestClose={handleDismiss}
      >
        <View style={styles.backdrop}>
          <View style={styles.card}>
            <View style={styles.topBadgeRow}>
              <View style={styles.pill}>
                <Ionicons name="sparkles" size={13} color={COLORS.primary} />
                <Text style={styles.pillText}>NUEVA ACTUALIZACIÓN</Text>
              </View>
              <Text style={styles.versionArrow}>
                v{BRAND.version} → v{latest?.version}
              </Text>
            </View>

            <Text style={styles.title}>{latest?.title ?? 'Nueva versión disponible'}</Text>

            {apkSize && (
              <View style={styles.apkInfoRow}>
                <Ionicons name="logo-android" size={14} color={COLORS.success} />
                <Text style={styles.apkInfoText}>
                  APK Android listo para instalar ({apkSize})
                </Text>
              </View>
            )}

            <ScrollView style={styles.notesScroll} showsVerticalScrollIndicator={false}>
              <Text style={styles.notesText}>
                {latest?.notes && latest.notes.length > 0
                  ? latest.notes
                  : 'Mejoras de rendimiento, correcciones y nuevas funciones disponibles en GitHub Releases.'}
              </Text>
            </ScrollView>

            <View style={styles.actionsCol}>
              <TactilePressable
                scaleTo={0.97}
                style={styles.primaryBtn}
                onPress={() => {
                  if (latest) {
                    void handleOpenUrl(latest.apkDownloadUrl ?? latest.releaseUrl);
                  }
                }}
              >
                <Ionicons name="download-outline" size={ICON_SIZE.md} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>
                  {latest?.apkDownloadUrl ? 'Descargar APK desde GitHub' : 'Ir a GitHub Releases'}
                </Text>
              </TactilePressable>

              <View style={styles.secondaryRow}>
                <TactilePressable
                  scaleTo={0.97}
                  style={styles.secondaryBtn}
                  onPress={() => {
                    if (latest) void handleOpenUrl(latest.releaseUrl);
                  }}
                >
                  <Ionicons name="logo-github" size={ICON_SIZE.sm} color={COLORS.textSecondary} />
                  <Text style={styles.secondaryBtnText}>Ver notas</Text>
                </TactilePressable>

                <TactilePressable
                  scaleTo={0.97}
                  style={styles.ghostBtn}
                  onPress={handleDismiss}
                >
                  <Text style={styles.ghostBtnText}>Más tarde</Text>
                </TactilePressable>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </AppUpdatesContext.Provider>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: COLORS.scrim,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.xl,
    gap: SPACING.md,
  },
  topBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pillText: {
    color: COLORS.primary,
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  versionArrow: {
    color: COLORS.textSecondary,
    fontFamily: MATH_FONT,
    fontSize: 12,
    fontWeight: '700',
  },
  title: {
    ...TYPOGRAPHY.title,
    fontSize: 20,
  },
  apkInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.successSoft,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  apkInfoText: {
    color: COLORS.success,
    fontSize: 12.5,
    fontWeight: '700',
  },
  notesScroll: {
    maxHeight: 160,
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
  },
  notesText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
  actionsCol: {
    gap: 10,
    marginTop: 4,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primaryBg,
    borderRadius: RADII.md,
    minHeight: 46,
    paddingHorizontal: 16,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md,
    minHeight: 42,
  },
  secondaryBtnText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  ghostBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceInset,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    minHeight: 42,
  },
  ghostBtnText: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
});
