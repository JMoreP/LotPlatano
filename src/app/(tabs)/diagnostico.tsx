import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { Image, type ImageSource } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { type ComponentProps, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DiagnosticResultModal } from '@/components/DiagnosticResultModal';
import { ThemedText } from '@/components/themed-text';
import { GradientCard } from '@/components/ui/GradientCard';
import {
  BottomTabInset,
  Fonts,
  Palette,
  Radius,
  Spacing,
} from '@/constants/theme';
import { useSettings } from '@/context/SettingsContext';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import { useLatestReading } from '@/hooks/useLatestReading';
import {
  analizarDiagnosticoCampo,
  limpiarHistorialDiagnosticos,
  obtenerCantidadPendientes,
  obtenerHistorialDiagnosticos,
  type RegistroDiagnostico,
  sincronizarDiagnosticosPendientes,
  verificarConectividad,
} from '@/services/plantDiagnosticsService';
import { isHapticsEnabled, triggerHaptic } from '@/utils/haptics';
import { calcularEstadoFenologico } from '@/utils/phenology';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface SymptomOption {
  id: string;
  title: string;
  subtitle: string;
  icon: IoniconName;
  image: ImageSource;
}

const SYMPTOM_OPTIONS: readonly SymptomOption[] = [
  {
    id: 'Manchas amarillas (Clorosis en lámina foliar)',
    title: 'Manchas amarillas',
    subtitle: 'Clorosis en lámina foliar',
    icon: 'sunny-outline',
    image: require('../../assets/images/sintomas/clorosis.png'),
  },
  {
    id: 'Borde seco (Necrosis perimetral)',
    title: 'Borde seco',
    subtitle: 'Necrosis perimetral',
    icon: 'flame-outline',
    image: require('../../assets/images/sintomas/necrosis.png'),
  },
  {
    id: 'Hojas caídas (Pérdida de turgencia)',
    title: 'Hojas caídas',
    subtitle: 'Pérdida de turgencia',
    icon: 'trending-down-outline',
    image: require('../../assets/images/sintomas/turgencia.png'),
  },
  {
    id: 'Puntos negros (Manchas fúngicas activas)',
    title: 'Puntos negros',
    subtitle: 'Manchas fúngicas activas',
    icon: 'bug-outline',
    image: require('../../assets/images/sintomas/fungicas.png'),
  },
] as const;

interface SelectedPhoto {
  uri: string;
  base64?: string;
  mimeType?: string;
}

export default function DiagnosticoScreen() {
  const theme = useTheme();
  const isDark = useIsDark();
  const insets = useSafeAreaInsets();
  const { plantingDate } = useSettings();
  const { data: latestReading } = useLatestReading();

  const estadoFenologico = useMemo(
    () => calcularEstadoFenologico(plantingDate),
    [plantingDate]
  );

  const [photo, setPhoto] = useState<SelectedPhoto | null>(null);
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [freeObservation, setFreeObservation] = useState('');
  const [analyzing, setAnalyzing] = useState(false);

  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [syncingQueue, setSyncingQueue] = useState<boolean>(false);

  const [historial, setHistorial] = useState<RegistroDiagnostico[]>([]);
  const [activeResult, setActiveResult] = useState<RegistroDiagnostico | null>(
    null
  );
  const [resultModalVisible, setResultModalVisible] = useState(false);
  const [historyModalVisible, setHistoryModalVisible] = useState(false);

  const refreshLocalState = useCallback(async () => {
    const [online, pend, hist] = await Promise.all([
      verificarConectividad(),
      obtenerCantidadPendientes(),
      obtenerHistorialDiagnosticos(),
    ]);
    setIsOnline(online);
    setPendingCount(pend);
    setHistorial(hist);
    return { online, pend };
  }, []);

  const handleSyncPending = useCallback(
    async (silent = false) => {
      setSyncingQueue(true);
      try {
        const res = await sincronizarDiagnosticosPendientes();
        await refreshLocalState();
        if (!silent && res.sincronizados > 0) {
          triggerHaptic('success');
          Alert.alert(
            'Sincronización completada',
            `Se analizaron ${res.sincronizados} diagnóstico(s) pendiente(s) con Gemini Vision.`
          );
        }
      } finally {
        setSyncingQueue(false);
      }
    },
    [refreshLocalState]
  );

  useEffect(() => {
    let active = true;
    async function init() {
      const { online, pend } = await refreshLocalState();
      if (active && online && pend > 0) {
        await handleSyncPending(true);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [refreshLocalState, handleSyncPending]);

  const handleTakePhoto = async () => {
    triggerHaptic('light');
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Permiso de cámara requerido',
          'Habilite el permiso de cámara para fotografiar síntomas en campo.'
        );
        return;
      }
      const res = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.7,
        base64: true,
        allowsEditing: false,
      });
      if (!res.canceled && res.assets[0]) {
        const asset = res.assets[0];
        setPhoto({
          uri: asset.uri,
          base64: asset.base64 ?? undefined,
          mimeType: asset.mimeType ?? 'image/jpeg',
        });
      }
    } catch {
      Alert.alert('Aviso', 'No se pudo abrir la cámara en este dispositivo.');
    }
  };

  const handlePickFromGallery = async () => {
    triggerHaptic('light');
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Permiso de galería requerido',
          'Habilite el acceso a fotos para seleccionar evidencia del lote.'
        );
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.7,
        base64: true,
        allowsEditing: false,
      });
      if (!res.canceled && res.assets[0]) {
        const asset = res.assets[0];
        setPhoto({
          uri: asset.uri,
          base64: asset.base64 ?? undefined,
          mimeType: asset.mimeType ?? 'image/jpeg',
        });
      }
    } catch {
      Alert.alert('Aviso', 'No se pudo abrir la galería de imágenes.');
    }
  };

  const toggleSymptom = (symptomId: string) => {
    if (isHapticsEnabled()) {
      Haptics.selectionAsync().catch(() => {});
    }
    setSelectedSymptoms((prev) =>
      prev.includes(symptomId)
        ? prev.filter((item) => item !== symptomId)
        : [...prev, symptomId]
    );
  };

  const canDiagnose =
    Boolean(photo) ||
    selectedSymptoms.length > 0 ||
    freeObservation.trim().length > 0;

  const handleRunDiagnosis = async () => {
    if (!canDiagnose || analyzing) return;
    triggerHaptic('medium');
    setAnalyzing(true);
    try {
      const res = await analizarDiagnosticoCampo({
        imagenBase64: photo?.base64,
        imagenMimeType: photo?.mimeType,
        imagenUriLocal: photo?.uri,
        sintomasSeleccionados: selectedSymptoms,
        observacionLibre: freeObservation.trim() || undefined,
        temperaturaActual: latestReading?.temperatura ?? null,
        humedadActual: latestReading?.humedad ?? null,
        etapaCultivo: estadoFenologico.etapa.nombre,
      });

      await refreshLocalState();
      setActiveResult(res.registro);
      setResultModalVisible(true);
      triggerHaptic(
        res.registro.resultado.requiereAgronomo ? 'warning' : 'success'
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo completar el diagnóstico.';
      Alert.alert('Error en diagnóstico', msg);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleClearHistory = () => {
    Alert.alert(
      'Limpiar historial',
      '¿Desea eliminar los diagnósticos guardados localmente?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            await limpiarHistorialDiagnosticos();
            await refreshLocalState();
          },
        },
      ]
    );
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.three },
        ]}>
        {/* 1. Cabecera Editorial */}
        <View style={styles.header}>
          <View style={styles.headerTextCol}>
            <ThemedText style={[styles.title, { color: theme.text }]}>
              Diagnóstico de Campo
            </ThemedText>
            <ThemedText
              style={[styles.subtitle, { color: theme.textSecondary }]}>
              Capture una foto de la planta, seleccione síntomas visibles o
              describa lo que observa en el lote.
            </ThemedText>
          </View>

          <Pressable
            onPress={() => {
              triggerHaptic('light');
              setHistoryModalVisible(true);
            }}
            style={({ pressed }) => [
              styles.historyPill,
              {
                backgroundColor: isDark
                  ? 'rgba(255, 255, 255, 0.08)'
                  : '#FFFFFF',
                borderColor: isDark ? theme.borderSubtle : theme.border,
                opacity: pressed ? 0.75 : 1,
              },
            ]}>
            <Ionicons
              name="time-outline"
              size={15}
              color={theme.tint}
            />
            <ThemedText style={[styles.historyPillText, { color: theme.text }]}>
              {historial.length}
            </ThemedText>
          </Pressable>
        </View>

        {/* Banner de conectividad y cola pendiente */}
        {(!isOnline || pendingCount > 0) && (
          <View
            style={[
              styles.statusBanner,
              {
                backgroundColor: !isOnline
                  ? isDark
                    ? 'rgba(245, 158, 11, 0.14)'
                    : Palette.amber100
                  : isDark
                    ? 'rgba(14, 165, 233, 0.14)'
                    : Palette.sky100,
                borderColor: !isOnline
                  ? 'rgba(245, 158, 11, 0.30)'
                  : 'rgba(14, 165, 233, 0.30)',
              },
            ]}>
            <Ionicons
              name={!isOnline ? 'cloud-offline-outline' : 'cloud-upload-outline'}
              size={18}
              color={!isOnline ? Palette.amber500 : Palette.sky500}
            />
            <View style={styles.flex1}>
              <ThemedText
                style={[styles.statusBannerTitle, { color: theme.text }]}>
                {!isOnline
                  ? 'Modo Offline Activo'
                  : `${pendingCount} diagnóstico(s) en cola`}
              </ThemedText>
              <ThemedText
                style={[
                  styles.statusBannerSub,
                  { color: theme.textSecondary },
                ]}>
                {!isOnline
                  ? 'Los casos se pre-analizan en el lote y se envían a IA al volver la señal.'
                  : 'Hay análisis offline listos para procesarse con Gemini Vision.'}
              </ThemedText>
            </View>
            {isOnline && pendingCount > 0 && (
              <Pressable
                onPress={() => handleSyncPending(false)}
                disabled={syncingQueue}
                style={[styles.syncBtn, { backgroundColor: Palette.sky500 }]}>
                {syncingQueue ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <ThemedText style={styles.syncBtnText}>Sincronizar</ThemedText>
                )}
              </Pressable>
            )}
          </View>
        )}

        {/* 2. Tarjeta de Evidencia Fotográfica (Principal) */}
        <GradientCard padding={Spacing.four}>
          <View style={styles.cardTitleRow}>
            <View style={styles.cardTitleLeft}>
              <View
                style={[
                  styles.iconBubble,
                  {
                    backgroundColor: isDark
                      ? 'rgba(16, 185, 129, 0.16)'
                      : 'rgba(5, 150, 105, 0.10)',
                  },
                ]}>
                <Ionicons name="camera" size={18} color={theme.tint} />
              </View>
              <View>
                <ThemedText style={[styles.cardTitle, { color: theme.text }]}>
                  Evidencia Fotográfica
                </ThemedText>
                <ThemedText
                  style={[styles.cardSub, { color: theme.textTertiary }]}>
                  Recomendado para análisis visual con IA
                </ThemedText>
              </View>
            </View>
          </View>

          {photo ? (
            <View style={styles.previewWrap}>
              <Image
                source={{ uri: photo.uri }}
                contentFit="cover"
                style={styles.previewImage}
              />
              <View style={styles.previewActionsRow}>
                <Pressable
                  onPress={handleTakePhoto}
                  style={[
                    styles.previewActionBtn,
                    {
                      backgroundColor: isDark
                        ? 'rgba(255, 255, 255, 0.08)'
                        : theme.backgroundElement,
                    },
                  ]}>
                  <Ionicons
                    name="camera-outline"
                    size={15}
                    color={theme.text}
                  />
                  <ThemedText
                    style={[styles.previewActionText, { color: theme.text }]}>
                    Cambiar foto
                  </ThemedText>
                </Pressable>
                <Pressable
                  onPress={() => {
                    triggerHaptic('light');
                    setPhoto(null);
                  }}
                  style={[
                    styles.previewActionBtn,
                    {
                      backgroundColor: isDark
                        ? 'rgba(239, 68, 68, 0.16)'
                        : Palette.red100,
                    },
                  ]}>
                  <Ionicons
                    name="trash-outline"
                    size={15}
                    color={isDark ? Palette.red400 : Palette.red800}
                  />
                  <ThemedText
                    style={[
                      styles.previewActionText,
                      { color: isDark ? Palette.red400 : Palette.red800 },
                    ]}>
                    Quitar
                  </ThemedText>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.photoButtonsRow}>
              <Pressable
                onPress={handleTakePhoto}
                style={({ pressed }) => [
                  styles.photoPrimaryBtn,
                  { opacity: pressed ? 0.85 : 1 },
                ]}>
                <LinearGradient
                  colors={theme.primaryGradient as unknown as [string, string]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.photoPrimaryGradient}>
                  <Ionicons name="camera" size={18} color="#FFFFFF" />
                  <ThemedText style={styles.photoPrimaryText}>
                    Tomar Foto
                  </ThemedText>
                </LinearGradient>
              </Pressable>

              <Pressable
                onPress={handlePickFromGallery}
                style={({ pressed }) => [
                  styles.photoSecondaryBtn,
                  {
                    backgroundColor: isDark
                      ? 'rgba(255, 255, 255, 0.06)'
                      : theme.backgroundElement,
                    borderColor: isDark ? theme.borderSubtle : theme.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}>
                <Ionicons
                  name="images-outline"
                  size={18}
                  color={theme.text}
                />
                <ThemedText
                  style={[styles.photoSecondaryText, { color: theme.text }]}>
                  Galería
                </ThemedText>
              </Pressable>
            </View>
          )}
        </GradientCard>

        {/* 3. Cuadrícula 2x2 de Síntomas Frecuentes */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <ThemedText style={[styles.sectionTitle, { color: theme.text }]}>
              Síntomas Frecuentes
            </ThemedText>
            <ThemedText
              style={[styles.sectionOptional, { color: theme.textTertiary }]}>
              Atajos opcionales
            </ThemedText>
          </View>

          <View style={styles.grid2x2}>
            {SYMPTOM_OPTIONS.map((item) => {
              const selected = selectedSymptoms.includes(item.id);
              return (
                <Pressable
                  key={item.id}
                  onPress={() => toggleSymptom(item.id)}
                  style={({ pressed }) => [
                    styles.symptomCard,
                    theme.cardShadow,
                    {
                      backgroundColor: isDark ? '#181C23' : '#FFFFFF',
                      borderColor: selected
                        ? Palette.green500
                        : isDark
                          ? theme.borderSubtle
                          : theme.border,
                      borderWidth: selected ? 2 : 1,
                      opacity: pressed ? 0.9 : 1,
                    },
                  ]}>
                  <View style={styles.symptomImageWrap}>
                    <Image
                      source={item.image}
                      contentFit="cover"
                      style={styles.symptomImage}
                    />
                    {selected && (
                      <View style={styles.checkBadge}>
                        <Ionicons name="checkmark" size={13} color="#FFFFFF" />
                      </View>
                    )}
                  </View>

                  <View style={styles.symptomInfo}>
                    <View style={styles.symptomTitleRow}>
                      <Ionicons
                        name={item.icon}
                        size={14}
                        color={selected ? Palette.green500 : theme.textSecondary}
                      />
                      <ThemedText
                        numberOfLines={1}
                        style={[
                          styles.symptomTitle,
                          {
                            color: selected ? theme.tint : theme.text,
                          },
                        ]}>
                        {item.title}
                      </ThemedText>
                    </View>
                    <ThemedText
                      numberOfLines={2}
                      style={[
                        styles.symptomSubtitle,
                        { color: theme.textSecondary },
                      ]}>
                      {item.subtitle}
                    </ThemedText>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* 4. Campo de Observación Libre */}
        <GradientCard padding={Spacing.four}>
          <ThemedText style={[styles.inputLabel, { color: theme.text }]}>
            Otro síntoma o detalle en campo (opcional)
          </ThemedText>
          <TextInput
            value={freeObservation}
            onChangeText={setFreeObservation}
            multiline
            numberOfLines={3}
            placeholder="Ej. galerías en el cormo, pudrición acuosa, racimo deformado..."
            placeholderTextColor={theme.textTertiary}
            textAlignVertical="top"
            style={[
              styles.freeInput,
              {
                color: theme.text,
                backgroundColor: isDark
                  ? 'rgba(0, 0, 0, 0.25)'
                  : 'rgba(15, 23, 42, 0.03)',
                borderColor: isDark ? theme.borderSubtle : theme.border,
              },
            ]}
          />
        </GradientCard>

        {/* 5. Banner de contexto ESP32 + Botón Realizar Diagnóstico */}
        <View style={styles.submitBlock}>
          <View
            style={[
              styles.telemetryContextPill,
              {
                backgroundColor: isDark
                  ? 'rgba(255, 255, 255, 0.05)'
                  : 'rgba(15, 23, 42, 0.04)',
              },
            ]}>
            <Ionicons
              name="hardware-chip-outline"
              size={14}
              color={theme.textSecondary}
            />
            <ThemedText
              style={[
                styles.telemetryContextText,
                { color: theme.textSecondary },
              ]}>
              Se incluirá: {estadoFenologico.etapa.nombre} •{' '}
              {latestReading?.temperatura != null
                ? `${latestReading.temperatura.toFixed(1)} °C`
                : '-- °C'}{' '}
              •{' '}
              {latestReading?.humedad != null
                ? `${latestReading.humedad.toFixed(1)}%`
                : '--%'}
            </ThemedText>
          </View>

          <Pressable
            onPress={handleRunDiagnosis}
            disabled={!canDiagnose || analyzing}
            style={({ pressed }) => [
              styles.diagnoseBtnShadow,
              { opacity: !canDiagnose ? 0.5 : pressed ? 0.88 : 1 },
            ]}>
            <LinearGradient
              colors={theme.primaryGradient as unknown as [string, string]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.diagnoseBtn}>
              {analyzing ? (
                <>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                  <ThemedText style={styles.diagnoseBtnText}>
                    Analizando tejido y telemetría...
                  </ThemedText>
                </>
              ) : (
                <>
                  <Ionicons name="scan" size={18} color="#FFFFFF" />
                  <ThemedText style={styles.diagnoseBtnText}>
                    Realizar Diagnóstico
                  </ThemedText>
                </>
              )}
            </LinearGradient>
          </Pressable>
        </View>
      </ScrollView>

      {/* Modal de Resultado Fitopatológico */}
      <DiagnosticResultModal
        visible={resultModalVisible}
        registro={activeResult}
        onClose={() => setResultModalVisible(false)}
        onRetakePhoto={handleTakePhoto}
        onOpenHistory={() => setHistoryModalVisible(true)}
      />

      {/* Modal de Historial de Diagnósticos */}
      <Modal
        visible={historyModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setHistoryModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setHistoryModalVisible(false)}
          />
          <View
            style={[
              styles.historySheet,
              {
                backgroundColor: isDark ? '#141820' : '#F8FAFC',
                borderColor: isDark ? theme.borderSubtle : theme.border,
                paddingBottom: Math.max(insets.bottom + 16, 24),
              },
            ]}>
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

            <View style={styles.historyHeader}>
              <ThemedText style={[styles.historyTitle, { color: theme.text }]}>
                Historial de Diagnósticos
              </ThemedText>
              <View style={styles.historyHeaderActions}>
                {historial.length > 0 && (
                  <Pressable onPress={handleClearHistory} hitSlop={8}>
                    <ThemedText
                      style={[
                        styles.clearHistoryText,
                        { color: isDark ? Palette.red400 : Palette.red800 },
                      ]}>
                      Limpiar
                    </ThemedText>
                  </Pressable>
                )}
                <Pressable
                  onPress={() => setHistoryModalVisible(false)}
                  hitSlop={10}>
                  <Ionicons
                    name="close"
                    size={22}
                    color={theme.textSecondary}
                  />
                </Pressable>
              </View>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.historyList}>
              {historial.length === 0 ? (
                <ThemedText
                  style={[
                    styles.emptyHistoryText,
                    { color: theme.textSecondary },
                  ]}>
                  Aún no hay diagnósticos guardados en este dispositivo.
                </ThemedText>
              ) : (
                historial.map((item) => (
                  <Pressable
                    key={item.id}
                    onPress={() => {
                      triggerHaptic('light');
                      setHistoryModalVisible(false);
                      setActiveResult(item);
                      setResultModalVisible(true);
                    }}
                    style={[
                      styles.historyItemCard,
                      {
                        backgroundColor: isDark ? '#1B2029' : '#FFFFFF',
                        borderColor: isDark ? theme.borderSubtle : theme.border,
                      },
                    ]}>
                    <View style={styles.historyItemTop}>
                      <ThemedText
                        numberOfLines={1}
                        style={[
                          styles.historyItemTitle,
                          { color: theme.text },
                        ]}>
                        {item.resultado.patologia}
                      </ThemedText>
                      <View
                        style={[
                          styles.syncTag,
                          {
                            backgroundColor:
                              item.estadoSincronizacion === 'completado'
                                ? isDark
                                  ? 'rgba(16, 185, 129, 0.16)'
                                  : 'rgba(16, 185, 129, 0.12)'
                                : isDark
                                  ? 'rgba(245, 158, 11, 0.16)'
                                  : Palette.amber100,
                          },
                        ]}>
                        <ThemedText
                          style={[
                            styles.syncTagText,
                            {
                              color:
                                item.estadoSincronizacion === 'completado'
                                  ? theme.tint
                                  : isDark
                                    ? Palette.amber400
                                    : Palette.amber800,
                            },
                          ]}>
                          {item.estadoSincronizacion === 'completado'
                            ? 'IA'
                            : 'Pendiente'}
                        </ThemedText>
                      </View>
                    </View>
                    <ThemedText
                      style={[
                        styles.historyItemMeta,
                        { color: theme.textTertiary },
                      ]}>
                      {new Date(item.fechaISO).toLocaleString('es-ES', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      • {item.resultado.confianza}% conf.
                    </ThemedText>
                  </Pressable>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  content: {
    padding: Spacing.four,
    paddingBottom: BottomTabInset + Spacing.five,
    gap: Spacing.four,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  headerTextCol: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontFamily: Fonts.sansExtraBold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.6,
  },
  subtitle: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    lineHeight: 18,
  },
  historyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: Radius.full,
    borderWidth: 1,
    marginTop: 2,
  },
  historyPillText: {
    fontSize: 12.5,
    fontFamily: Fonts.sansBold,
    fontVariant: ['tabular-nums'],
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 2,
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  flex1: {
    flex: 1,
  },
  statusBannerTitle: {
    fontSize: 13,
    fontFamily: Fonts.sansBold,
  },
  statusBannerSub: {
    fontSize: 11.5,
    lineHeight: 16,
    fontFamily: Fonts.sans,
    marginTop: 1,
  },
  syncBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.full,
  },
  syncBtnText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontFamily: Fonts.sansBold,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.three,
  },
  cardTitleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 2,
  },
  iconBubble: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 15.5,
    fontFamily: Fonts.sansBold,
  },
  cardSub: {
    fontSize: 11.5,
    fontFamily: Fonts.sans,
  },
  photoButtonsRow: {
    flexDirection: 'row',
    gap: Spacing.two + 2,
  },
  photoPrimaryBtn: {
    flex: 1.4,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  photoPrimaryGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
  },
  photoPrimaryText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontFamily: Fonts.sansBold,
  },
  photoSecondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 13,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  photoSecondaryText: {
    fontSize: 13.5,
    fontFamily: Fonts.sansSemiBold,
  },
  previewWrap: {
    gap: Spacing.two + 2,
  },
  previewImage: {
    width: '100%',
    height: 190,
    borderRadius: Radius.lg,
  },
  previewActionsRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  previewActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: Radius.md,
  },
  previewActionText: {
    fontSize: 12.5,
    fontFamily: Fonts.sansSemiBold,
  },
  sectionBlock: {
    gap: Spacing.two + 2,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  sectionTitle: {
    fontSize: 15,
    fontFamily: Fonts.sansBold,
  },
  sectionOptional: {
    fontSize: 11.5,
    fontFamily: Fonts.sans,
  },
  grid2x2: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  symptomCard: {
    width: '48%',
    borderRadius: Radius.xl,
    overflow: 'hidden',
  },
  symptomImageWrap: {
    width: '100%',
    aspectRatio: 4 / 3,
    position: 'relative',
  },
  symptomImage: {
    width: '100%',
    height: '100%',
  },
  checkBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Palette.green500,
    alignItems: 'center',
    justifyContent: 'center',
  },
  symptomInfo: {
    padding: Spacing.three - 2,
    gap: 3,
  },
  symptomTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  symptomTitle: {
    fontSize: 13,
    fontFamily: Fonts.sansBold,
    flexShrink: 1,
  },
  symptomSubtitle: {
    fontSize: 11,
    lineHeight: 15,
    fontFamily: Fonts.sans,
  },
  inputLabel: {
    fontSize: 13.5,
    fontFamily: Fonts.sansBold,
    marginBottom: Spacing.two,
  },
  freeInput: {
    minHeight: 78,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 2,
    fontSize: 13.5,
    lineHeight: 19,
    fontFamily: Fonts.sans,
  },
  submitBlock: {
    gap: Spacing.two + 2,
  },
  telemetryContextPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: Radius.full,
  },
  telemetryContextText: {
    fontSize: 11.5,
    fontFamily: Fonts.sansSemiBold,
    fontVariant: ['tabular-nums'],
  },
  diagnoseBtnShadow: {
    borderRadius: Radius.xl,
    overflow: 'hidden',
  },
  diagnoseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
  },
  diagnoseBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: Fonts.sansBold,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.48)',
    justifyContent: 'flex-end',
  },
  historySheet: {
    maxHeight: '78%',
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
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.two,
  },
  historyTitle: {
    fontSize: 17,
    fontFamily: Fonts.sansExtraBold,
  },
  historyHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  clearHistoryText: {
    fontSize: 13,
    fontFamily: Fonts.sansSemiBold,
  },
  historyList: {
    paddingVertical: Spacing.two,
    gap: Spacing.two,
  },
  emptyHistoryText: {
    fontSize: 13,
    fontFamily: Fonts.sans,
    textAlign: 'center',
    paddingVertical: Spacing.five,
  },
  historyItemCard: {
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
    gap: 4,
  },
  historyItemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  historyItemTitle: {
    flex: 1,
    fontSize: 14,
    fontFamily: Fonts.sansBold,
  },
  syncTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  syncTagText: {
    fontSize: 10.5,
    fontFamily: Fonts.sansBold,
  },
  historyItemMeta: {
    fontSize: 11.5,
    fontFamily: Fonts.sans,
    fontVariant: ['tabular-nums'],
  },
});
