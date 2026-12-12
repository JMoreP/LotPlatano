import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Sharing from 'expo-sharing';
import { type ComponentRef, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { ThemedText } from '@/components/themed-text';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import type { Device, Reading } from '@/types/firestore';
import { triggerHaptic } from '@/utils/haptics';
import type { EstadoFenologico } from '@/utils/phenology';
import { isDeviceOnline } from '@/utils/sensorStatus';

interface ShareReportModalProps {
  visible: boolean;
  onClose: () => void;
  device: Device | null;
  reading: Reading | null;
  phenologyState: EstadoFenologico | null;
  nowMs: number;
}

export function ShareReportModal({
  visible,
  onClose,
  device,
  reading,
  phenologyState,
  nowMs,
}: ShareReportModalProps) {
  const theme = useTheme();
  const isDark = useIsDark();
  const reportCardRef = useRef<ComponentRef<typeof View>>(null);
  const [sharing, setSharing] = useState(false);

  const online = isDeviceOnline(device?.lastSeen, nowMs);
  const nowFormatted = new Date().toLocaleString('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const handleShare = async () => {
    try {
      triggerHaptic('medium');
      setSharing(true);

      if (!reportCardRef.current) {
        throw new Error('No se pudo encontrar el componente a capturar.');
      }

      const isAvailable = await Sharing.isAvailableAsync();
      if (!isAvailable) {
        Alert.alert(
          'Compartir no disponible',
          'La función de compartir archivos no está soportada en este entorno.'
        );
        return;
      }

      // Capturar tarjeta ejecutiva con view-shot
      const uri = await captureRef(reportCardRef, {
        format: 'png',
        quality: 1.0,
        result: 'tmpfile',
      });

      await Sharing.shareAsync(uri, {
        mimeType: 'image/png',
        dialogTitle: 'Compartir Reporte del Lote — lotPlatano',
        UTI: 'public.png',
      });
    } catch (err) {
      console.warn('Error al capturar y compartir reporte:', err);
      const msg = err instanceof Error ? err.message : 'Error desconocido al compartir';
      Alert.alert('Error al compartir', msg);
    } finally {
      setSharing(false);
    }
  };

  // Humedad y diagnóstico
  const humidity = reading?.humedad ?? null;
  const temp = reading?.temperatura ?? null;

  let humidityStateLabel = 'Sin datos';
  let humidityColor = '#64748B';
  if (humidity !== null) {
    if (phenologyState) {
      if (humidity < phenologyState.humedadMin) {
        humidityStateLabel = 'Bajo (Déficit Hídrico)';
        humidityColor = '#F59E0B';
      } else if (humidity > phenologyState.humedadMax) {
        humidityStateLabel = 'Alto (Saturado)';
        humidityColor = '#0EA5E9';
      } else {
        humidityStateLabel = 'Óptimo Fenológico';
        humidityColor = '#10B981';
      }
    } else {
      if (humidity < 35) {
        humidityStateLabel = 'Seco';
        humidityColor = '#F59E0B';
      } else if (humidity > 65) {
        humidityStateLabel = 'Saturado';
        humidityColor = '#0EA5E9';
      } else {
        humidityStateLabel = 'Óptimo';
        humidityColor = '#10B981';
      }
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.modalBackdrop}>
        <View
          style={[
            styles.modalContainer,
            {
              backgroundColor: theme.backgroundElevated,
              borderColor: theme.border,
            },
          ]}>
          {/* Header del modal */}
          <View style={styles.modalHeader}>
            <View>
              <ThemedText style={styles.modalTitle}>Reporte Ejecutivo del Lote</ThemedText>
              <ThemedText style={[styles.modalSubtitle, { color: theme.textSecondary }]}>
                Listo para compartir por WhatsApp o exportar
              </ThemedText>
            </View>
            <Pressable onPress={onClose} hitSlop={10} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color={theme.textSecondary} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            {/* Tarjeta Ejecutiva a Capturar con ViewShot */}
            <View
              ref={reportCardRef}
              collapsable={false}
              style={[
                styles.captureCard,
                {
                  backgroundColor: isDark ? '#141820' : '#FFFFFF',
                  borderColor: isDark ? '#2A303D' : '#E2E8F0',
                },
              ]}>
              {/* Encabezado con branding */}
              <LinearGradient
                colors={['#059669', '#10B981']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.cardBrandBanner}>
                <View style={styles.brandLeft}>
                  <Ionicons name="leaf" size={20} color="#FFFFFF" />
                  <ThemedText style={styles.brandTitle}>lotPlatano</ThemedText>
                </View>
                <ThemedText style={styles.brandTag}>AGRI-TECH TELEMETRY</ThemedText>
              </LinearGradient>

              {/* Contenido principal */}
              <View style={styles.cardBody}>
                {/* Metadatos de fecha y estado de antena */}
                <View style={styles.metaRow}>
                  <ThemedText style={[styles.metaText, { color: isDark ? '#A1AAB8' : '#64748B' }]}>
                    📅 {nowFormatted}
                  </ThemedText>
                  <View
                    style={[
                      styles.statusPill,
                      {
                        backgroundColor: online ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                      },
                    ]}>
                    <View
                      style={[
                        styles.statusDot,
                        { backgroundColor: online ? '#10B981' : '#EF4444' },
                      ]}
                    />
                    <ThemedText
                      style={[
                        styles.statusText,
                        { color: online ? '#10B981' : '#EF4444' },
                      ]}>
                      {online ? 'ESP32 En Línea' : 'ESP32 Desconectado'}
                    </ThemedText>
                  </View>
                </View>

                {/* Métricas clave */}
                <View style={styles.metricsGrid}>
                  {/* Humedad */}
                  <View
                    style={[
                      styles.metricBox,
                      {
                        backgroundColor: isDark ? '#1C212B' : '#F8FAFC',
                        borderColor: isDark ? '#2A303D' : '#E2E8F0',
                      },
                    ]}>
                    <ThemedText style={[styles.metricLabel, { color: isDark ? '#A1AAB8' : '#64748B' }]}>
                      HUMEDAD DEL SUELO
                    </ThemedText>
                    <ThemedText style={[styles.metricValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                      {humidity !== null ? `${humidity.toFixed(1)}%` : '--'}
                    </ThemedText>
                    <View style={[styles.evalTag, { backgroundColor: `${humidityColor}20` }]}>
                      <ThemedText style={[styles.evalTagText, { color: humidityColor }]}>
                        {humidityStateLabel}
                      </ThemedText>
                    </View>
                  </View>

                  {/* Temperatura */}
                  <View
                    style={[
                      styles.metricBox,
                      {
                        backgroundColor: isDark ? '#1C212B' : '#F8FAFC',
                        borderColor: isDark ? '#2A303D' : '#E2E8F0',
                      },
                    ]}>
                    <ThemedText style={[styles.metricLabel, { color: isDark ? '#A1AAB8' : '#64748B' }]}>
                      TEMPERATURA
                    </ThemedText>
                    <ThemedText style={[styles.metricValue, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
                      {temp !== null ? `${temp.toFixed(1)}°C` : '--'}
                    </ThemedText>
                    <ThemedText style={[styles.tempNote, { color: isDark ? '#A1AAB8' : '#64748B' }]}>
                      {temp !== null && temp > 26 ? '⚠️ Sobre umbral de 26°C' : '✓ Rango agronómico'}
                    </ThemedText>
                  </View>
                </View>

                {/* Resumen Fenológico */}
                {phenologyState && (
                  <View
                    style={[
                      styles.phenologyBox,
                      {
                        backgroundColor: isDark ? '#1C212B' : '#F0FDF4',
                        borderColor: isDark ? '#2A303D' : '#BBF7D0',
                      },
                    ]}>
                    <View style={styles.phenologyHeader}>
                      <Ionicons name="nutrition" size={16} color={phenologyState.etapa.color} />
                      <ThemedText
                        style={[
                          styles.phenologyStage,
                          { color: phenologyState.etapa.color },
                        ]}>
                        {phenologyState.etapa.nombre} (Día {phenologyState.diasTranscurridos}/300)
                      </ThemedText>
                    </View>
                    <ThemedText
                      style={[
                        styles.phenologyDetails,
                        { color: isDark ? '#CBD5E1' : '#334155' },
                      ]}>
                      • Progreso del ciclo: {phenologyState.porcentajeCiclo}%
                    </ThemedText>
                    <ThemedText
                      style={[
                        styles.phenologyDetails,
                        { color: isDark ? '#CBD5E1' : '#334155' },
                      ]}>
                      • Rango óptimo en esta etapa: {phenologyState.humedadMin}% – {phenologyState.humedadMax}%
                    </ThemedText>
                    <ThemedText
                      style={[
                        styles.phenologyDetails,
                        { color: isDark ? '#CBD5E1' : '#334155' },
                      ]}>
                      • Cosecha estimada: {phenologyState.fechaCosechaEstimada}
                    </ThemedText>
                  </View>
                )}

                {/* Footer de la tarjeta con firma */}
                <View style={styles.cardFooter}>
                  <ThemedText style={[styles.footerText, { color: isDark ? '#64748B' : '#94A3B8' }]}>
                    Generado automáticamente desde la App Móvil lotPlatano • Monitoreo IoT
                  </ThemedText>
                </View>
              </View>
            </View>
          </ScrollView>

          {/* Botones de acción */}
          <View style={styles.actionButtonsRow}>
            <Pressable
              onPress={onClose}
              style={[
                styles.cancelButton,
                {
                  borderColor: theme.border,
                  backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(0, 0, 0, 0.04)',
                },
              ]}>
              <ThemedText style={[styles.cancelButtonText, { color: theme.textSecondary }]}>
                Cerrar
              </ThemedText>
            </Pressable>

            <Pressable
              onPress={handleShare}
              disabled={sharing}
              style={[
                styles.shareButton,
                {
                  backgroundColor: '#10B981',
                  opacity: sharing ? 0.7 : 1,
                },
              ]}>
              {sharing ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="logo-whatsapp" size={18} color="#FFFFFF" />
                  <ThemedText style={styles.shareButtonText}>Compartir Imagen</ThemedText>
                </>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.three,
  },
  modalContainer: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '90%',
    borderRadius: Radius['2xl'],
    borderWidth: 1,
    padding: Spacing.four,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.three,
  },
  modalTitle: {
    fontSize: 17,
    fontFamily: Fonts.sansBold,
  },
  modalSubtitle: {
    fontSize: 12,
    fontFamily: Fonts.sans,
    marginTop: 2,
  },
  closeBtn: {
    padding: 4,
  },
  scrollContent: {
    paddingBottom: Spacing.two,
  },
  captureCard: {
    borderRadius: Radius.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  cardBrandBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontFamily: Fonts.sansBold,
  },
  brandTag: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 10,
    fontFamily: Fonts.sansBold,
    letterSpacing: 1.2,
  },
  cardBody: {
    padding: Spacing.four,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.three,
  },
  metaText: {
    fontSize: 11,
    fontFamily: Fonts.sansSemiBold,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 10,
    fontFamily: Fonts.sansBold,
  },
  metricsGrid: {
    flexDirection: 'row',
    gap: Spacing.three,
    marginBottom: Spacing.three,
  },
  metricBox: {
    flex: 1,
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  metricLabel: {
    fontSize: 9,
    fontFamily: Fonts.sansBold,
    letterSpacing: 0.8,
  },
  metricValue: {
    fontSize: 22,
    fontFamily: Fonts.sansBold,
    marginVertical: 4,
  },
  evalTag: {
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radius.sm,
  },
  evalTagText: {
    fontSize: 10,
    fontFamily: Fonts.sansBold,
  },
  tempNote: {
    fontSize: 10,
    fontFamily: Fonts.sans,
  },
  phenologyBox: {
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
    marginBottom: Spacing.three,
  },
  phenologyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  phenologyStage: {
    fontSize: 13,
    fontFamily: Fonts.sansBold,
  },
  phenologyDetails: {
    fontSize: 11,
    lineHeight: 16,
    fontFamily: Fonts.sans,
  },
  cardFooter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(150, 150, 150, 0.2)',
    paddingTop: 8,
    marginTop: 4,
  },
  footerText: {
    fontSize: 9,
    fontFamily: Fonts.sans,
    textAlign: 'center',
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.three,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: Radius.xl,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    fontSize: 13,
    fontFamily: Fonts.sansSemiBold,
  },
  shareButton: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: Radius.xl,
  },
  shareButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: Fonts.sansBold,
  },
});
