import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  Alert as RNAlert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DiagnosticResultModal } from '@/components/DiagnosticResultModal';
import { NuevaLaborModal } from '@/components/NuevaLaborModal';
import { ThemedText } from '@/components/themed-text';
import { GradientCard } from '@/components/ui/GradientCard';
import { BottomTabInset, Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { useSettings } from '@/context/SettingsContext';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import { useLatestReading } from '@/hooks/useLatestReading';
import {
  cumpleFiltroBitacora,
  eliminarLaborBitacora,
  type EventoBitacora,
  type FiltroBitacora,
  formatearFechaCortaBitacora,
  generarResumenTextoBitacora,
  guardarLaborBitacora,
  type NuevaLaborInput,
  obtenerLineaTiempoUnificada,
  obtenerMetaLabor,
} from '@/services/bitacoraService';
import type { RegistroDiagnostico } from '@/services/plantDiagnosticsService';
import { isHapticsEnabled, triggerHaptic } from '@/utils/haptics';
import { calcularEstadoFenologico } from '@/utils/phenology';

interface FilterChipOption {
  id: FiltroBitacora;
  label: string;
}

const FILTER_OPTIONS: readonly FilterChipOption[] = [
  { id: 'todas', label: 'Todas' },
  { id: 'labores', label: 'Labores' },
  { id: 'fitosanitario', label: 'Fitosanitario' },
  { id: 'cosecha', label: 'Cosecha' },
];

export default function BitacoraScreen() {
  const theme = useTheme();
  const isDark = useIsDark();
  const insets = useSafeAreaInsets();
  const { plantingDate } = useSettings();
  const { data: reading } = useLatestReading();

  const phenology = useMemo(
    () => calcularEstadoFenologico(plantingDate),
    [plantingDate]
  );

  const [eventos, setEventos] = useState<EventoBitacora[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtroActivo, setFiltroActivo] = useState<FiltroBitacora>('todas');
  const [modalNuevaLaborVisible, setModalNuevaLaborVisible] = useState(false);
  const [diagnosticoSeleccionado, setDiagnosticoSeleccionado] =
    useState<RegistroDiagnostico | null>(null);

  const cargarLineaTiempo = useCallback(async () => {
    try {
      const lista = await obtenerLineaTiempoUnificada();
      setEventos(lista);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      cargarLineaTiempo().catch(() => {});
    }, [cargarLineaTiempo])
  );

  const eventosFiltrados = useMemo(
    () => eventos.filter((ev) => cumpleFiltroBitacora(ev, filtroActivo)),
    [eventos, filtroActivo]
  );

  const resumenConteos = useMemo(() => {
    let labores = 0;
    let diagnosticos = 0;
    for (const ev of eventos) {
      if (ev.kind === 'labor') labores += 1;
      else diagnosticos += 1;
    }
    return { total: eventos.length, labores, diagnosticos };
  }, [eventos]);

  const handleSelectFilter = (filtro: FiltroBitacora) => {
    if (isHapticsEnabled()) {
      Haptics.selectionAsync().catch(() => {});
    }
    setFiltroActivo(filtro);
  };

  const handleGuardarLabor = useCallback(
    async (entrada: NuevaLaborInput) => {
      await guardarLaborBitacora(entrada);
      await cargarLineaTiempo();
    },
    [cargarLineaTiempo]
  );

  const handleEliminarLabor = useCallback(
    (id: string, nombreLabor: string) => {
      RNAlert.alert(
        'Eliminar registro',
        `¿Deseas eliminar "${nombreLabor}" de la bitácora del lote?`,
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Eliminar',
            style: 'destructive',
            onPress: async () => {
              triggerHaptic('medium');
              await eliminarLaborBitacora(id);
              await cargarLineaTiempo();
            },
          },
        ]
      );
    },
    [cargarLineaTiempo]
  );

  const handleCompartirResumen = useCallback(async () => {
    triggerHaptic('light');
    const mensaje = generarResumenTextoBitacora(
      eventosFiltrados,
      phenology.etapa.nombre,
      phenology.diasTranscurridos
    );
    try {
      await Share.share({ message: mensaje });
    } catch {
      // Cancelado por el usuario
    }
  }, [eventosFiltrados, phenology.etapa.nombre, phenology.diasTranscurridos]);

  const getSeverityColors = (severidad: 'baja' | 'media' | 'alta') => {
    if (severidad === 'alta') {
      return {
        bg: isDark ? 'rgba(239, 68, 68, 0.18)' : 'rgba(239, 68, 68, 0.12)',
        text: isDark ? Palette.red400 : Palette.red800,
        label: 'Alta',
      };
    }
    if (severidad === 'media') {
      return {
        bg: isDark ? 'rgba(245, 158, 11, 0.18)' : 'rgba(245, 158, 11, 0.14)',
        text: isDark ? Palette.amber400 : Palette.amber800,
        label: 'Media',
      };
    }
    return {
      bg: isDark ? 'rgba(16, 185, 129, 0.18)' : 'rgba(16, 185, 129, 0.12)',
      text: isDark ? Palette.green400 : Palette.green700,
      label: 'Baja',
    };
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + Spacing.three,
            paddingBottom: BottomTabInset + Spacing.five,
          },
        ]}>
        {/* Cabecera Editorial + Acción de Compartir */}
        <View style={styles.headerRow}>
          <View style={styles.editorialHeader}>
            <ThemedText style={[styles.editorialTitle, { color: theme.text }]}>
              Bitácora del Lote
            </ThemedText>
            <ThemedText style={[styles.editorialSubtitle, { color: theme.textSecondary }]}>
              Línea de tiempo de labores y fitosanidad
            </ThemedText>
          </View>

          <Pressable
            accessibilityLabel="Compartir resumen de bitácora"
            onPress={handleCompartirResumen}
            style={({ pressed }) => [
              styles.shareIconBtn,
              {
                backgroundColor: theme.backgroundElement,
                borderColor: theme.borderSubtle,
              },
              pressed && styles.pressed,
            ]}>
            <Ionicons name="share-social-outline" size={19} color={theme.textSecondary} />
          </Pressable>
        </View>

        {/* Tarjetas Bento de resumen estilo Apple/Samsung Health + Botón Registrar */}
        <View style={styles.bentoSummaryRow}>
          <View style={styles.bentoSummaryCol}>
            <GradientCard
              gradient={
                isDark
                  ? (['#1D2129', '#171B22'] as const)
                  : (['#F3FBF6', '#ECF8F1'] as const)
              }
              padding={Spacing.four}>
              <View style={styles.bentoCardTop}>
                <Ionicons name="leaf" size={17} color={Palette.green500} />
                <ThemedText style={[styles.bentoCardTitle, { color: theme.text }]}>
                  Labores
                </ThemedText>
              </View>
              <ThemedText style={[styles.bentoBigValue, { color: theme.text }]}>
                {resumenConteos.labores}
              </ThemedText>
              <ThemedText style={[styles.bentoCaption, { color: theme.textTertiary }]}>
                registradas
              </ThemedText>
            </GradientCard>
          </View>

          <View style={styles.bentoSummaryCol}>
            <GradientCard
              gradient={
                isDark
                  ? (['#1D2129', '#171B22'] as const)
                  : (['#F2F9FF', '#EBF5FF'] as const)
              }
              padding={Spacing.four}>
              <View style={styles.bentoCardTop}>
                <Ionicons name="scan" size={17} color={Palette.sky500} />
                <ThemedText style={[styles.bentoCardTitle, { color: theme.text }]}>
                  Diagnósticos
                </ThemedText>
              </View>
              <ThemedText style={[styles.bentoBigValue, { color: theme.text }]}>
                {resumenConteos.diagnosticos}
              </ThemedText>
              <ThemedText style={[styles.bentoCaption, { color: theme.textTertiary }]}>
                inspecciones
              </ThemedText>
            </GradientCard>
          </View>
        </View>

        <Pressable
          onPress={() => {
            triggerHaptic('light');
            setModalNuevaLaborVisible(true);
          }}
          style={({ pressed }) => [
            styles.primaryBtn,
            {
              backgroundColor: isDark ? '#F8FAFC' : '#111827',
            },
            pressed && styles.pressed,
          ]}>
          <Ionicons name="add" size={20} color={isDark ? '#090B0E' : '#FFFFFF'} />
          <ThemedText
            style={[
              styles.primaryBtnText,
              { color: isDark ? '#090B0E' : '#FFFFFF' },
            ]}>
            Registrar Labor
          </ThemedText>
        </Pressable>

        {/* Filtros rápidos */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}>
          {FILTER_OPTIONS.map((option) => {
            const active = filtroActivo === option.id;
            return (
              <Pressable
                key={option.id}
                onPress={() => handleSelectFilter(option.id)}
                style={({ pressed }) => [
                  styles.filterPill,
                  {
                    backgroundColor: active
                      ? isDark
                        ? '#F8FAFC'
                        : '#111827'
                      : isDark
                        ? '#161A22'
                        : '#FFFFFF',
                    borderColor: active
                      ? isDark
                        ? '#F8FAFC'
                        : '#111827'
                      : theme.border,
                  },
                  pressed && styles.pressed,
                ]}>
                <ThemedText
                  style={[
                    styles.filterPillText,
                    {
                      color: active
                        ? isDark
                          ? '#090B0E'
                          : '#FFFFFF'
                        : theme.textSecondary,
                    },
                  ]}>
                  {option.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Línea de Tiempo Unificada */}
        {loading ? (
          <GradientCard padding={Spacing.four}>
            <ThemedText style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
              Cargando línea de tiempo del lote...
            </ThemedText>
          </GradientCard>
        ) : eventosFiltrados.length === 0 ? (
          <GradientCard padding={Spacing.five}>
            <View style={styles.emptyState}>
              <View
                style={[
                  styles.emptyIconWrap,
                  {
                    backgroundColor: isDark
                      ? 'rgba(16, 185, 129, 0.14)'
                      : 'rgba(16, 185, 129, 0.10)',
                  },
                ]}>
                <Ionicons name="journal-outline" size={28} color={Palette.green500} />
              </View>
              <ThemedText style={[styles.emptyTitle, { color: theme.text }]}>
                {filtroActivo === 'todas'
                  ? 'Tu bitácora está lista'
                  : 'Sin registros en esta categoría'}
              </ThemedText>
              <ThemedText style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
                {filtroActivo === 'todas'
                  ? 'Registra riegos, fertilizaciones o deshojes. Los diagnósticos de IA aparecerán aquí automáticamente.'
                  : 'Prueba otro filtro o registra una nueva labor de campo.'}
              </ThemedText>
            </View>
          </GradientCard>
        ) : (
          <View style={styles.timelineList}>
            {eventosFiltrados.map((evento) => {
              if (evento.kind === 'labor') {
                const { labor } = evento;
                const meta = obtenerMetaLabor(labor.tipoLabor);
                return (
                  <GradientCard key={evento.id} padding={Spacing.four}>
                    <View style={styles.eventHeader}>
                      <View style={styles.eventTitleGroup}>
                        <View
                          style={[
                            styles.eventIconBox,
                            { backgroundColor: `${meta.color}20` },
                          ]}>
                          <Ionicons name={meta.icono} size={18} color={meta.color} />
                        </View>
                        <View style={styles.eventTextCol}>
                          <ThemedText style={[styles.eventTitle, { color: theme.text }]}>
                            {meta.etiqueta}
                          </ThemedText>
                          <ThemedText
                            style={[styles.eventDate, { color: theme.textTertiary }]}>
                            {formatearFechaCortaBitacora(labor.fechaISO)} · Día{' '}
                            {labor.diaCiclo}/300
                          </ThemedText>
                        </View>
                      </View>

                      <Pressable
                        accessibilityLabel={`Eliminar ${meta.etiqueta}`}
                        onPress={() => handleEliminarLabor(labor.id, meta.etiqueta)}
                        hitSlop={8}
                        style={({ pressed }) => [
                          styles.deleteIconBtn,
                          pressed && styles.pressed,
                        ]}>
                        <Ionicons
                          name="trash-outline"
                          size={16}
                          color={theme.textTertiary}
                        />
                      </Pressable>
                    </View>

                    {/* Metadatos de la labor */}
                    {(labor.productoDosis || labor.responsable) && (
                      <View style={styles.metaPillsRow}>
                        {labor.productoDosis && (
                          <View
                            style={[
                              styles.metaPill,
                              {
                                backgroundColor: theme.backgroundElement,
                                borderColor: theme.borderSubtle,
                              },
                            ]}>
                            <Ionicons
                              name="flask-outline"
                              size={12}
                              color={theme.textSecondary}
                            />
                            <ThemedText
                              style={[styles.metaPillText, { color: theme.text }]}>
                              {labor.productoDosis}
                            </ThemedText>
                          </View>
                        )}
                        {labor.responsable && (
                          <View
                            style={[
                              styles.metaPill,
                              {
                                backgroundColor: theme.backgroundElement,
                                borderColor: theme.borderSubtle,
                              },
                            ]}>
                            <Ionicons
                              name="person-outline"
                              size={12}
                              color={theme.textSecondary}
                            />
                            <ThemedText
                              style={[styles.metaPillText, { color: theme.text }]}>
                              {labor.responsable}
                            </ThemedText>
                          </View>
                        )}
                      </View>
                    )}

                    {labor.observacion && (
                      <ThemedText
                        style={[styles.eventNotes, { color: theme.textSecondary }]}>
                        {labor.observacion}
                      </ThemedText>
                    )}

                    {/* Snapshot de telemetría */}
                    <View
                      style={[
                        styles.snapshotFooter,
                        { borderTopColor: theme.borderSubtle },
                      ]}>
                      <ThemedText
                        style={[styles.snapshotText, { color: theme.textTertiary }]}>
                        {labor.etapaCultivo}
                      </ThemedText>
                      <ThemedText
                        style={[styles.snapshotValues, { color: theme.textSecondary }]}>
                        {labor.humedadActual !== null
                          ? `${labor.humedadActual.toFixed(0)}% hum`
                          : '--'}{' '}
                        ·{' '}
                        {labor.temperaturaActual !== null
                          ? `${labor.temperaturaActual.toFixed(1)} °C`
                          : '--'}
                      </ThemedText>
                    </View>
                  </GradientCard>
                );
              }

              // Evento de Diagnóstico IA integrado
              const { diagnostico } = evento;
              const sev = getSeverityColors(diagnostico.resultado.severidad);

              return (
                <Pressable
                  key={evento.id}
                  onPress={() => {
                    triggerHaptic('light');
                    setDiagnosticoSeleccionado(diagnostico);
                  }}
                  style={({ pressed }) => [pressed && styles.pressed]}>
                  <GradientCard padding={Spacing.four}>
                    <View style={styles.eventHeader}>
                      <View style={styles.eventTitleGroup}>
                        <View
                          style={[
                            styles.eventIconBox,
                            {
                              backgroundColor: isDark
                                ? 'rgba(14, 165, 233, 0.18)'
                                : 'rgba(14, 165, 233, 0.12)',
                            },
                          ]}>
                          <Ionicons name="scan-outline" size={18} color="#0EA5E9" />
                        </View>
                        <View style={styles.eventTextCol}>
                          <ThemedText style={[styles.eventTitle, { color: theme.text }]}>
                            {diagnostico.resultado.patologia}
                          </ThemedText>
                          <ThemedText
                            style={[styles.eventDate, { color: theme.textTertiary }]}>
                            {formatearFechaCortaBitacora(diagnostico.fechaISO)} · Diagnóstico
                          </ThemedText>
                        </View>
                      </View>

                      <View style={[styles.severityPill, { backgroundColor: sev.bg }]}>
                        <ThemedText style={[styles.severityText, { color: sev.text }]}>
                          {sev.label} · {diagnostico.resultado.confianza}%
                        </ThemedText>
                      </View>
                    </View>

                    <ThemedText
                      numberOfLines={2}
                      style={[styles.eventNotes, { color: theme.textSecondary }]}>
                      {diagnostico.resultado.explicacion}
                    </ThemedText>

                    <View
                      style={[
                        styles.snapshotFooter,
                        { borderTopColor: theme.borderSubtle },
                      ]}>
                      <ThemedText
                        style={[styles.snapshotText, { color: theme.textTertiary }]}>
                        {diagnostico.etapaCultivo}
                      </ThemedText>
                      <View style={styles.inspectLinkRow}>
                        <ThemedText style={[styles.inspectLink, { color: theme.tint }]}>
                          Ver detalle
                        </ThemedText>
                        <Ionicons name="chevron-forward" size={13} color={theme.tint} />
                      </View>
                    </View>
                  </GradientCard>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Modal para registrar nueva labor */}
      <NuevaLaborModal
        visible={modalNuevaLaborVisible}
        onClose={() => setModalNuevaLaborVisible(false)}
        onSave={handleGuardarLabor}
        diaCiclo={phenology.diasTranscurridos}
        etapaCultivo={phenology.etapa.nombre}
        temperaturaActual={reading?.temperatura ?? null}
        humedadActual={reading?.humedad ?? null}
      />

      {/* Modal de detalle al tocar un diagnóstico IA en la línea de tiempo */}
      <DiagnosticResultModal
        visible={diagnosticoSeleccionado !== null}
        registro={diagnosticoSeleccionado}
        onClose={() => setDiagnosticoSeleccionado(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  content: {
    paddingHorizontal: Spacing.four,
    gap: Spacing.four,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  editorialHeader: {
    flex: 1,
    gap: 4,
  },
  editorialTitle: {
    fontFamily: Fonts.sansExtraBold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.6,
  },
  editorialSubtitle: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    lineHeight: 18,
  },
  shareIconBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bentoSummaryRow: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  bentoSummaryCol: {
    flex: 1,
  },
  bentoCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: Spacing.two,
  },
  bentoCardTitle: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 14,
    letterSpacing: -0.2,
  },
  bentoBigValue: {
    fontFamily: Fonts.sansExtraBold,
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  bentoCaption: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    lineHeight: 16,
  },
  primaryBtnWrap: {
    borderRadius: Radius['2xl'],
    overflow: 'hidden',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: Radius['2xl'],
  },
  primaryBtnText: {
    fontFamily: Fonts.sansBold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  filterPillText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 12.5,
    lineHeight: 16,
  },
  emptyState: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
  emptyIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontFamily: Fonts.sansBold,
    fontSize: 16,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  timelineList: {
    gap: Spacing.three,
  },
  eventHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  eventTitleGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  eventIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventTextCol: {
    flex: 1,
    gap: 2,
  },
  eventTitle: {
    fontFamily: Fonts.sansBold,
    fontSize: 15,
    lineHeight: 20,
  },
  eventDate: {
    fontFamily: Fonts.sans,
    fontSize: 11.5,
    lineHeight: 15,
    fontVariant: ['tabular-nums'],
  },
  deleteIconBtn: {
    padding: 4,
  },
  metaPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  metaPillText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 11.5,
    lineHeight: 15,
  },
  eventNotes: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 10,
  },
  severityPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  severityText: {
    fontFamily: Fonts.sansBold,
    fontSize: 11,
    lineHeight: 14,
    fontVariant: ['tabular-nums'],
  },
  snapshotFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  snapshotText: {
    fontFamily: Fonts.sans,
    fontSize: 11.5,
    lineHeight: 15,
  },
  snapshotValues: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 11.5,
    lineHeight: 15,
    fontVariant: ['tabular-nums'],
  },
  inspectLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  inspectLink: {
    fontFamily: Fonts.sansBold,
    fontSize: 12,
    lineHeight: 15,
  },
  pressed: {
    opacity: 0.78,
  },
});
