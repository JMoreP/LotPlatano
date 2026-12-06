import Ionicons from '@expo/vector-icons/Ionicons';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import type {
  CategoriaDiagnostico,
  RegistroDiagnostico,
  SeveridadDiagnostico,
} from '@/services/plantDiagnosticsService';
import { triggerHaptic } from '@/utils/haptics';

interface DiagnosticResultModalProps {
  visible: boolean;
  registro: RegistroDiagnostico | null;
  onClose: () => void;
  onRetakePhoto?: () => void;
  onOpenHistory?: () => void;
}

const CATEGORIA_LABEL: Record<CategoriaDiagnostico, string> = {
  hongo: 'Fúngica',
  bacteria: 'Bacteriana',
  plaga: 'Plaga',
  nutricional: 'Nutricional',
  hidrico_termico: 'Hídrico / Térmico',
  sana: 'Planta Sana',
  no_concluyente: 'No Concluyente',
};

const SEVERIDAD_LABEL: Record<SeveridadDiagnostico, string> = {
  baja: 'Severidad Baja',
  media: 'Severidad Media',
  alta: 'Severidad Alta',
};

export function DiagnosticResultModal({
  visible,
  registro,
  onClose,
  onRetakePhoto,
  onOpenHistory,
}: DiagnosticResultModalProps) {
  const theme = useTheme();
  const isDark = useIsDark();
  const insets = useSafeAreaInsets();

  if (!registro) return null;

  const { resultado } = registro;
  const esNoConcluyente =
    !resultado.esValidaParaDiagnostico ||
    resultado.categoria === 'no_concluyente' ||
    resultado.confianza < 55;

  const sevColors =
    resultado.severidad === 'alta'
      ? {
          bg: isDark ? 'rgba(239, 68, 68, 0.16)' : Palette.red100,
          fg: isDark ? Palette.red400 : Palette.red800,
        }
      : resultado.severidad === 'media'
        ? {
            bg: isDark ? 'rgba(245, 158, 11, 0.16)' : Palette.amber100,
            fg: isDark ? Palette.amber400 : Palette.amber800,
          }
        : {
            bg: isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.12)',
            fg: isDark ? Palette.green400 : Palette.green700,
          };

  const sheetBg = isDark ? '#141820' : '#F8FAFC';
  const cardBg = isDark ? '#1B2029' : '#FFFFFF';
  const borderCol = isDark ? 'rgba(255, 255, 255, 0.10)' : theme.border;

  const formattedDate = new Date(registro.fechaISO).toLocaleString('es-ES', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: sheetBg,
              borderColor: borderCol,
              paddingBottom: Math.max(insets.bottom + 16, 24),
            },
          ]}>
          {/* Grabber superior */}
          <View style={styles.grabberRow}>
            <View
              style={[
                styles.grabberPill,
                {
                  backgroundColor: isDark
                    ? 'rgba(255, 255, 255, 0.25)'
                    : 'rgba(15, 23, 42, 0.18)',
                },
              ]}
            />
          </View>

          {/* Barra superior */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <ThemedText style={[styles.headerTitle, { color: theme.text }]}>
                Resultado Fitopatológico
              </ThemedText>
              <ThemedText
                style={[styles.headerMeta, { color: theme.textTertiary }]}>
                {formattedDate} •{' '}
                {registro.origen === 'gemini_vision'
                  ? 'Gemini Vision IA'
                  : 'Pre-diagnóstico Offline'}
              </ThemedText>
            </View>

            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityLabel="Cerrar resultado"
              style={[
                styles.closeBtn,
                {
                  backgroundColor: isDark
                    ? 'rgba(255, 255, 255, 0.08)'
                    : 'rgba(15, 23, 42, 0.06)',
                },
              ]}>
              <Ionicons name="close" size={18} color={theme.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}>
            {esNoConcluyente ? (
              <View
                style={[
                  styles.inconclusiveCard,
                  { backgroundColor: cardBg, borderColor: borderCol },
                ]}>
                <View
                  style={[
                    styles.inconclusiveIcon,
                    {
                      backgroundColor: isDark
                        ? 'rgba(245, 158, 11, 0.16)'
                        : Palette.amber100,
                    },
                  ]}>
                  <Ionicons
                    name="camera-outline"
                    size={28}
                    color={Palette.amber500}
                  />
                </View>
                <ThemedText
                  style={[styles.inconclusiveTitle, { color: theme.text }]}>
                  Imagen o evidencia no concluyente
                </ThemedText>
                <ThemedText
                  style={[
                    styles.inconclusiveDesc,
                    { color: theme.textSecondary },
                  ]}>
                  {resultado.explicacion}
                </ThemedText>
                <ThemedText
                  style={[
                    styles.inconclusiveHint,
                    { color: theme.textTertiary },
                  ]}>
                  Sugerencia: acerque la cámara al tejido afectado con buena luz
                  natural o seleccione los síntomas visibles en el lote.
                </ThemedText>

                {onRetakePhoto && (
                  <Pressable
                    onPress={() => {
                      triggerHaptic('light');
                      onClose();
                      onRetakePhoto();
                    }}
                    style={[
                      styles.primaryBtn,
                      { backgroundColor: Palette.green600 },
                    ]}>
                    <Ionicons name="camera" size={16} color="#FFFFFF" />
                    <ThemedText style={styles.primaryBtnText}>
                      Tomar foto más nítida
                    </ThemedText>
                  </Pressable>
                )}
              </View>
            ) : (
              <>
                {/* Tarjeta principal de patología */}
                <View
                  style={[
                    styles.card,
                    { backgroundColor: cardBg, borderColor: borderCol },
                  ]}>
                  <View style={styles.badgesRow}>
                    <View
                      style={[styles.badge, { backgroundColor: sevColors.bg }]}>
                      <ThemedText
                        style={[styles.badgeText, { color: sevColors.fg }]}>
                        {SEVERIDAD_LABEL[resultado.severidad]}
                      </ThemedText>
                    </View>

                    <View
                      style={[
                        styles.badge,
                        {
                          backgroundColor: isDark
                            ? 'rgba(255, 255, 255, 0.08)'
                            : 'rgba(15, 23, 42, 0.06)',
                        },
                      ]}>
                      <ThemedText
                        style={[
                          styles.badgeText,
                          { color: theme.textSecondary },
                        ]}>
                        {CATEGORIA_LABEL[resultado.categoria]}
                      </ThemedText>
                    </View>

                    <View style={styles.confidencePill}>
                      <ThemedText
                        style={[
                          styles.confidenceText,
                          { color: theme.tint },
                        ]}>
                        {resultado.confianza}% conf.
                      </ThemedText>
                    </View>
                  </View>

                  <ThemedText
                    style={[styles.pathologyTitle, { color: theme.text }]}>
                    {resultado.patologia}
                  </ThemedText>
                  {resultado.nombreCientifico.length > 0 && (
                    <ThemedText
                      style={[
                        styles.scientificName,
                        { color: theme.textSecondary },
                      ]}>
                      {resultado.nombreCientifico}
                    </ThemedText>
                  )}

                  <ThemedText
                    style={[
                      styles.explanationText,
                      { color: theme.textSecondary },
                    ]}>
                    {resultado.explicacion}
                  </ThemedText>

                  {/* Contexto del ESP32 registrado en el momento */}
                  <View
                    style={[
                      styles.telemetryStrip,
                      {
                        backgroundColor: isDark
                          ? 'rgba(255, 255, 255, 0.04)'
                          : 'rgba(15, 23, 42, 0.03)',
                        borderColor: borderCol,
                      },
                    ]}>
                    <ThemedText
                      style={[
                        styles.telemetryItem,
                        { color: theme.textSecondary },
                      ]}>
                      Etapa: {registro.etapaCultivo}
                    </ThemedText>
                    <ThemedText
                      style={[
                        styles.telemetryItem,
                        styles.tabular,
                        { color: theme.textSecondary },
                      ]}>
                      Temp:{' '}
                      {registro.temperaturaActual !== null
                        ? `${registro.temperaturaActual.toFixed(1)} °C`
                        : '--'}{' '}
                      • Hum:{' '}
                      {registro.humedadActual !== null
                        ? `${registro.humedadActual.toFixed(1)}%`
                        : '--'}
                    </ThemedText>
                  </View>
                </View>

                {/* Alerta de consulta a agrónomo */}
                {resultado.requiereAgronomo && (
                  <View
                    style={[
                      styles.agronomoBanner,
                      {
                        backgroundColor: isDark
                          ? 'rgba(239, 68, 68, 0.14)'
                          : Palette.red100,
                        borderColor: isDark
                          ? 'rgba(248, 113, 113, 0.30)'
                          : 'rgba(220, 38, 38, 0.22)',
                      },
                    ]}>
                    <Ionicons
                      name="alert-circle"
                      size={20}
                      color={isDark ? Palette.red400 : Palette.red800}
                    />
                    <View style={styles.flex1}>
                      <ThemedText
                        style={[
                          styles.agronomoTitle,
                          { color: isDark ? Palette.red400 : Palette.red800 },
                        ]}>
                        Se recomienda validación de un agrónomo
                      </ThemedText>
                      <ThemedText
                        style={[
                          styles.agronomoSub,
                          { color: isDark ? '#FCA5A5' : '#7F1D1D' },
                        ]}>
                        Por riesgo sanitario o nivel de confianza, confirme en
                        campo antes de aplicar tratamientos de alto impacto.
                      </ThemedText>
                    </View>
                  </View>
                )}

                {/* Lista numerada de acciones recomendadas */}
                <View
                  style={[
                    styles.card,
                    { backgroundColor: cardBg, borderColor: borderCol },
                  ]}>
                  <ThemedText
                    style={[styles.sectionTitle, { color: theme.text }]}>
                    Acciones Recomendadas
                  </ThemedText>

                  <View style={styles.actionsList}>
                    {resultado.accionesRecomendadas.map((accion, index) => (
                      <View key={`${index}-${accion.slice(0, 12)}`} style={styles.actionRow}>
                        <View
                          style={[
                            styles.stepNumber,
                            {
                              backgroundColor: isDark
                                ? 'rgba(16, 185, 129, 0.16)'
                                : 'rgba(5, 150, 105, 0.12)',
                            },
                          ]}>
                          <ThemedText
                            style={[
                              styles.stepNumberText,
                              { color: theme.tint },
                            ]}>
                            {index + 1}
                          </ThemedText>
                        </View>
                        <ThemedText
                          style={[
                            styles.actionText,
                            { color: theme.textSecondary },
                          ]}>
                          {accion}
                        </ThemedText>
                      </View>
                    ))}
                  </View>
                </View>
              </>
            )}

            {/* Acceso rápido al historial */}
            {onOpenHistory && (
              <Pressable
                onPress={() => {
                  triggerHaptic('light');
                  onClose();
                  onOpenHistory();
                }}
                style={[
                  styles.historyBtn,
                  {
                    borderColor: borderCol,
                    backgroundColor: cardBg,
                  },
                ]}>
                <Ionicons
                  name="time-outline"
                  size={16}
                  color={theme.textSecondary}
                />
                <ThemedText
                  style={[
                    styles.historyBtnText,
                    { color: theme.textSecondary },
                  ]}>
                  Ver historial de diagnósticos guardados
                </ThemedText>
              </Pressable>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.48)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    paddingHorizontal: Spacing.four,
  },
  grabberRow: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 6,
  },
  grabberPill: {
    width: 36,
    height: 4,
    borderRadius: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.two,
    gap: Spacing.two,
  },
  headerLeft: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    lineHeight: 23,
    fontFamily: Fonts.sansExtraBold,
    letterSpacing: -0.4,
  },
  headerMeta: {
    fontSize: 12,
    fontFamily: Fonts.sans,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingTop: Spacing.two,
    paddingBottom: Spacing.four,
    gap: Spacing.three,
  },
  card: {
    borderRadius: Radius.xl,
    borderWidth: 1,
    padding: Spacing.four,
    gap: Spacing.two,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  badgeText: {
    fontSize: 11,
    fontFamily: Fonts.sansBold,
  },
  confidencePill: {
    marginLeft: 'auto',
  },
  confidenceText: {
    fontSize: 12,
    fontFamily: Fonts.sansBold,
    fontVariant: ['tabular-nums'],
  },
  pathologyTitle: {
    fontSize: 20,
    lineHeight: 25,
    fontFamily: Fonts.sansExtraBold,
    letterSpacing: -0.4,
    marginTop: 2,
  },
  scientificName: {
    fontSize: 13,
    fontStyle: 'italic',
    fontFamily: Fonts.sansSemiBold,
  },
  explanationText: {
    fontSize: 13.5,
    lineHeight: 20,
    fontFamily: Fonts.sans,
    marginTop: 2,
  },
  telemetryStrip: {
    marginTop: Spacing.two,
    padding: Spacing.two + 2,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  telemetryItem: {
    fontSize: 11.5,
    fontFamily: Fonts.sansSemiBold,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  agronomoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two + 2,
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  flex1: {
    flex: 1,
  },
  agronomoTitle: {
    fontSize: 13,
    fontFamily: Fonts.sansBold,
  },
  agronomoSub: {
    fontSize: 12,
    lineHeight: 17,
    fontFamily: Fonts.sans,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 14,
    fontFamily: Fonts.sansBold,
    marginBottom: 4,
  },
  actionsList: {
    gap: Spacing.two + 2,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two + 2,
  },
  stepNumber: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNumberText: {
    fontSize: 11.5,
    fontFamily: Fonts.sansBold,
    fontVariant: ['tabular-nums'],
  },
  actionText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    fontFamily: Fonts.sans,
  },
  inconclusiveCard: {
    borderRadius: Radius.xl,
    borderWidth: 1,
    padding: Spacing.five,
    alignItems: 'center',
    gap: Spacing.three,
  },
  inconclusiveIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inconclusiveTitle: {
    fontSize: 17,
    fontFamily: Fonts.sansBold,
    textAlign: 'center',
  },
  inconclusiveDesc: {
    fontSize: 13.5,
    lineHeight: 20,
    fontFamily: Fonts.sans,
    textAlign: 'center',
  },
  inconclusiveHint: {
    fontSize: 12,
    lineHeight: 17,
    fontFamily: Fonts.sans,
    textAlign: 'center',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: Radius.full,
    marginTop: Spacing.one,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontFamily: Fonts.sansBold,
  },
  historyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  historyBtnText: {
    fontSize: 13,
    fontFamily: Fonts.sansSemiBold,
  },
});
