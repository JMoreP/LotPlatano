import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import {
  CATALOGO_LABORES,
  type NuevaLaborInput,
  type TipoLaborBitacora,
} from '@/services/bitacoraService';
import { isHapticsEnabled, triggerHaptic } from '@/utils/haptics';

interface NuevaLaborModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (entrada: NuevaLaborInput) => Promise<void>;
  diaCiclo: number;
  etapaCultivo: string;
  temperaturaActual: number | null;
  humedadActual: number | null;
}

export function NuevaLaborModal({
  visible,
  onClose,
  onSave,
  diaCiclo,
  etapaCultivo,
  temperaturaActual,
  humedadActual,
}: NuevaLaborModalProps) {
  const theme = useTheme();
  const isDark = useIsDark();
  const insets = useSafeAreaInsets();

  const [tipoLabor, setTipoLabor] = useState<TipoLaborBitacora>('riego');
  const [responsable, setResponsable] = useState('');
  const [productoDosis, setProductoDosis] = useState('');
  const [observacion, setObservacion] = useState('');
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setTipoLabor('riego');
    setResponsable('');
    setProductoDosis('');
    setObservacion('');
  };

  const handleClose = () => {
    if (saving) return;
    triggerHaptic('light');
    onClose();
  };

  const handleSelectLabor = (tipo: TipoLaborBitacora) => {
    if (isHapticsEnabled()) {
      Haptics.selectionAsync().catch(() => {});
    }
    setTipoLabor(tipo);
  };

  const handleConfirm = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onSave({
        tipoLabor,
        responsable,
        productoDosis,
        observacion,
        diaCiclo,
        etapaCultivo,
        temperaturaActual,
        humedadActual,
      });
      triggerHaptic('success');
      resetForm();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const sheetBg = isDark ? '#181C23' : '#FFFFFF';
  const inputBg = isDark ? '#222732' : '#F3F5F8';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={handleClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={handleClose} />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: sheetBg,
              borderColor: theme.borderSubtle,
              paddingBottom: Math.max(insets.bottom, Spacing.four) + Spacing.two,
            },
          ]}>
          {/* Grabber estilo iOS */}
          <View style={styles.grabberRow}>
            <View
              style={[
                styles.grabber,
                { backgroundColor: isDark ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.16)' },
              ]}
            />
          </View>

          {/* Cabecera del sheet */}
          <View style={styles.headerRow}>
            <View style={styles.headerTextBlock}>
              <ThemedText style={[styles.sheetTitle, { color: theme.text }]}>
                Registrar Labor
              </ThemedText>
              <ThemedText style={[styles.sheetSubtitle, { color: theme.textSecondary }]}>
                Día {diaCiclo}/300 · {etapaCultivo}
              </ThemedText>
            </View>
            <Pressable
              accessibilityLabel="Cerrar"
              onPress={handleClose}
              style={({ pressed }) => [
                styles.closeBtn,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.borderSubtle,
                },
                pressed && styles.pressed,
              ]}>
              <Ionicons name="close" size={18} color={theme.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}>
            {/* Selector de tipo de labor (grid 2 columnas) */}
            <ThemedText style={[styles.fieldLabel, { color: theme.textSecondary }]}>
              Tipo de labor en el lote
            </ThemedText>
            <View style={styles.laborGrid}>
              {CATALOGO_LABORES.map((item) => {
                const selected = item.tipo === tipoLabor;
                return (
                  <Pressable
                    key={item.tipo}
                    onPress={() => handleSelectLabor(item.tipo)}
                    style={({ pressed }) => [
                      styles.laborChip,
                      {
                        backgroundColor: selected
                          ? isDark
                            ? 'rgba(16, 185, 129, 0.16)'
                            : 'rgba(16, 185, 129, 0.10)'
                          : inputBg,
                        borderColor: selected ? Palette.green500 : theme.borderSubtle,
                      },
                      pressed && styles.pressed,
                    ]}>
                    <View
                      style={[
                        styles.laborIconBadge,
                        { backgroundColor: `${item.color}20` },
                      ]}>
                      <Ionicons name={item.icono} size={16} color={item.color} />
                    </View>
                    <ThemedText
                      numberOfLines={1}
                      style={[
                        styles.laborChipText,
                        { color: selected ? theme.text : theme.textSecondary },
                      ]}>
                      {item.etiqueta}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>

            {/* Contexto automático del sensor ESP32 */}
            <View
              style={[
                styles.contextBanner,
                {
                  backgroundColor: inputBg,
                  borderColor: theme.borderSubtle,
                },
              ]}>
              <Ionicons name="hardware-chip-outline" size={15} color={theme.tint} />
              <ThemedText style={[styles.contextText, { color: theme.textSecondary }]}>
                Snapshot automático:{' '}
                <ThemedText style={[styles.contextHighlight, { color: theme.text }]}>
                  {humedadActual !== null ? `${humedadActual.toFixed(0)}% hum.` : 'Hum. --'} ·{' '}
                  {temperaturaActual !== null
                    ? `${temperaturaActual.toFixed(1)} °C`
                    : 'Temp. --'}
                </ThemedText>
              </ThemedText>
            </View>

            {/* Campos opcionales */}
            <View style={styles.inputGroup}>
              <ThemedText style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                Responsable / Cuadrilla (opcional)
              </ThemedText>
              <TextInput
                value={responsable}
                onChangeText={setResponsable}
                placeholder="Ej. Carlos Méndez o Cuadrilla Norte"
                placeholderTextColor={theme.textTertiary}
                style={[
                  styles.textInput,
                  {
                    backgroundColor: inputBg,
                    borderColor: theme.borderSubtle,
                    color: theme.text,
                  },
                ]}
              />
            </View>

            <View style={styles.inputGroup}>
              <ThemedText style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                Producto / Dosis aplicada (opcional)
              </ThemedText>
              <TextInput
                value={productoDosis}
                onChangeText={setProductoDosis}
                placeholder="Ej. Triple 15 (120 g/planta) o Mancozeb 2 ml/L"
                placeholderTextColor={theme.textTertiary}
                style={[
                  styles.textInput,
                  {
                    backgroundColor: inputBg,
                    borderColor: theme.borderSubtle,
                    color: theme.text,
                  },
                ]}
              />
            </View>

            <View style={styles.inputGroup}>
              <ThemedText style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                Nota de campo (opcional)
              </ThemedText>
              <TextInput
                value={observacion}
                onChangeText={setObservacion}
                placeholder="Ej. Se retiraron hojas bajeras con manchas en surcos 3 y 4..."
                placeholderTextColor={theme.textTertiary}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                style={[
                  styles.textInput,
                  styles.multilineInput,
                  {
                    backgroundColor: inputBg,
                    borderColor: theme.borderSubtle,
                    color: theme.text,
                  },
                ]}
              />
            </View>
          </ScrollView>

          {/* Botón Guardar */}
          <Pressable
            disabled={saving}
            onPress={handleConfirm}
            style={({ pressed }) => [
              styles.saveBtnWrapper,
              (pressed || saving) && styles.pressed,
            ]}>
            <LinearGradient
              colors={theme.primaryGradient as unknown as [string, string]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.saveBtn}>
              <Ionicons name="checkmark-circle-outline" size={20} color="#FFFFFF" />
              <ThemedText style={styles.saveBtnText}>
                {saving ? 'Guardando...' : 'Guardar en Bitácora'}
              </ThemedText>
            </LinearGradient>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.48)',
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: Spacing.four,
  },
  grabberRow: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 8,
  },
  grabber: {
    width: 36,
    height: 4,
    borderRadius: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.three,
  },
  headerTextBlock: {
    flex: 1,
    gap: 2,
  },
  sheetTitle: {
    fontFamily: Fonts.sansExtraBold,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.4,
  },
  sheetSubtitle: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 12.5,
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: Radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    gap: Spacing.three,
    paddingBottom: Spacing.three,
  },
  fieldLabel: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 12.5,
    lineHeight: 16,
  },
  laborGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  laborChip: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  laborIconBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  laborChipText: {
    flex: 1,
    fontFamily: Fonts.sansSemiBold,
    fontSize: 13,
    lineHeight: 17,
  },
  contextBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  contextText: {
    flex: 1,
    fontFamily: Fonts.sans,
    fontSize: 12.5,
    lineHeight: 17,
  },
  contextHighlight: {
    fontFamily: Fonts.sansBold,
    fontSize: 12.5,
    fontVariant: ['tabular-nums'],
  },
  inputGroup: {
    gap: 6,
  },
  textInput: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontFamily: Fonts.sans,
    fontSize: 14,
    lineHeight: 19,
  },
  multilineInput: {
    minHeight: 78,
    paddingTop: 11,
  },
  saveBtnWrapper: {
    marginTop: Spacing.two,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: Radius.lg,
  },
  saveBtnText: {
    fontFamily: Fonts.sansBold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.82,
  },
});
