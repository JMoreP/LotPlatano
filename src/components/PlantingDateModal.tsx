import Ionicons from '@expo/vector-icons/Ionicons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import { isHapticsEnabled } from '@/utils/haptics';
import { toLocalISODate } from '@/utils/phenology';

interface PlantingDateModalProps {
  visible: boolean;
  plantingDate: string;
  simulatedDay: number | null;
  onClose: () => void;
  onSaveDate: (isoDate: string) => void;
  onSelectSimulation: (day: number | null) => void;
}

const DATE_PRESETS = [
  { label: 'Hoy (Día 1)', months: 0, icon: 'sparkles-outline' as const },
  { label: 'Hace 2 meses', months: 2, icon: 'time-outline' as const },
  { label: 'Hace 5 meses', months: 5, icon: 'leaf-outline' as const },
  { label: 'Hace 8 meses', months: 8, icon: 'nutrition-outline' as const },
];

const STAGE_SIM_OPTIONS = [
  { label: 'Real', sub: 'Fecha actual', day: null as number | null },
  { label: 'Mes 1', sub: 'Brote', day: 25 },
  { label: 'Mes 4', sub: 'Vegetativo', day: 120 },
  { label: 'Mes 7', sub: 'Floración', day: 205 },
  { label: 'Mes 10', sub: 'Racimo', day: 285 },
];

export function PlantingDateModal({
  visible,
  plantingDate,
  simulatedDay,
  onClose,
  onSaveDate,
  onSelectSimulation,
}: PlantingDateModalProps) {
  const theme = useTheme();
  const isDark = useIsDark();
  const insets = useSafeAreaInsets();
  const [input, setInput] = useState(plantingDate);
  const isValid =
    /^\d{4}-\d{2}-\d{2}$/.test(input) && !Number.isNaN(new Date(input).getTime());

  const fireLightImpact = () => {
    if (!isHapticsEnabled()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  const fireSelection = () => {
    if (!isHapticsEnabled()) return;
    Haptics.selectionAsync().catch(() => {});
  };

  const applyPreset = (months: number) => {
    fireLightImpact();
    const d = new Date();
    d.setMonth(d.getMonth() - months);
    onSaveDate(toLocalISODate(d));
  };

  const saveCustom = () => {
    if (!isValid) return;
    fireLightImpact();
    onSaveDate(input);
  };

  const handleSimPick = (day: number | null) => {
    fireSelection();
    onSelectSimulation(day);
    onClose();
  };

  const groupedBg = isDark ? 'rgba(28, 33, 43, 0.90)' : '#FFFFFF';
  const sheetBg = isDark ? 'rgba(18, 22, 29, 0.92)' : 'rgba(242, 242, 247, 0.94)';
  const separatorColor = isDark
    ? 'rgba(255, 255, 255, 0.08)'
    : 'rgba(15, 23, 42, 0.08)';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      onShow={() => setInput(plantingDate)}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        {/* Bottom Sheet estilo iOS 18 HIG con Grabber de 36x4px e Inset Grouped List */}
        <View
          style={[
            styles.sheetContainer,
            {
              backgroundColor: sheetBg,
              borderColor: isDark
                ? 'rgba(255, 255, 255, 0.14)'
                : 'rgba(255, 255, 255, 0.80)',
              paddingBottom: Math.max(insets.bottom + 16, 24),
            },
          ]}>
          <BlurView
            intensity={isDark ? 55 : 85}
            tint={isDark ? 'dark' : 'light'}
            style={StyleSheet.absoluteFill}
          />

          {/* Píldora tirador superior (Grabber iOS 36x4px) */}
          <View style={styles.grabberRow}>
            <View
              style={[
                styles.grabberPill,
                {
                  backgroundColor: isDark
                    ? 'rgba(255, 255, 255, 0.28)'
                    : 'rgba(15, 23, 42, 0.20)',
                },
              ]}
            />
          </View>

          {/* Barra de título estilo iOS Sheet */}
          <View style={styles.sheetHeader}>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              style={styles.headerSideBtn}>
              <ThemedText
                style={[styles.cancelHeaderText, { color: theme.textSecondary }]}>
                Cerrar
              </ThemedText>
            </Pressable>

            <View style={styles.headerCenter}>
              <ThemedText style={[styles.sheetTitle, { color: theme.text }]}>
                Configurar Siembra
              </ThemedText>
            </View>

            <Pressable
              onPress={saveCustom}
              disabled={!isValid}
              hitSlop={10}
              style={[
                styles.headerSideBtn,
                styles.headerSideRight,
                { opacity: isValid ? 1 : 0.4 },
              ]}>
              <ThemedText style={[styles.doneHeaderText, { color: theme.tint }]}>
                Listo
              </ThemedText>
            </Pressable>
          </View>

          {/* GRUPO 1: Simulador de etapas (iOS Inset Grouped Card) */}
          <ThemedText style={[styles.groupHeader, { color: theme.textTertiary }]}>
            PREVISUALIZAR ETAPA FENOLÓGICA
          </ThemedText>
          <View
            style={[
              styles.insetGroupCard,
              {
                backgroundColor: groupedBg,
                borderColor: separatorColor,
              },
            ]}>
            <View style={styles.simChipsRow}>
              {STAGE_SIM_OPTIONS.map((opt) => {
                const active = simulatedDay === opt.day;
                return (
                  <Pressable
                    key={opt.label}
                    onPress={() => handleSimPick(opt.day)}
                    style={({ pressed }) => [
                      styles.simChip,
                      {
                        backgroundColor: active
                          ? isDark
                            ? 'rgba(52, 211, 153, 0.20)'
                            : 'rgba(5, 150, 105, 0.12)'
                          : isDark
                            ? 'rgba(255, 255, 255, 0.05)'
                            : 'rgba(15, 23, 42, 0.04)',
                        borderColor: active ? theme.tint : 'transparent',
                        opacity: pressed ? 0.75 : 1,
                      },
                    ]}>
                    <ThemedText
                      style={[
                        styles.simChipLabel,
                        {
                          color: active
                            ? isDark
                              ? Palette.green400
                              : Palette.green700
                            : theme.text,
                        },
                      ]}>
                      {opt.label}
                    </ThemedText>
                    <ThemedText
                      style={[
                        styles.simChipSub,
                        { color: active ? theme.tint : theme.textTertiary },
                      ]}>
                      {opt.sub}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* GRUPO 2: Filas agrupadas de Fecha de Siembra (iOS Inset Grouped List) */}
          <ThemedText style={[styles.groupHeader, { color: theme.textTertiary }]}>
            ACCESOS RÁPIDOS DE SIEMBRA
          </ThemedText>
          <View
            style={[
              styles.insetGroupCard,
              {
                backgroundColor: groupedBg,
                borderColor: separatorColor,
                paddingVertical: 2,
              },
            ]}>
            {DATE_PRESETS.map((preset, idx) => {
              const isLast = idx === DATE_PRESETS.length - 1;
              return (
                <Pressable
                  key={preset.label}
                  onPress={() => applyPreset(preset.months)}
                  style={({ pressed }) => [
                    styles.groupedRow,
                    !isLast && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: separatorColor,
                    },
                    pressed && {
                      backgroundColor: isDark
                        ? 'rgba(255,255,255,0.05)'
                        : 'rgba(15,23,42,0.04)',
                    },
                  ]}>
                  <View style={styles.rowLeft}>
                    <View
                      style={[
                        styles.rowIconWrap,
                        {
                          backgroundColor: isDark
                            ? 'rgba(52, 211, 153, 0.14)'
                            : 'rgba(5, 150, 105, 0.10)',
                        },
                      ]}>
                      <Ionicons name={preset.icon} size={15} color={theme.tint} />
                    </View>
                    <ThemedText style={[styles.rowLabel, { color: theme.text }]}>
                      {preset.label}
                    </ThemedText>
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={theme.textTertiary}
                  />
                </Pressable>
              );
            })}
          </View>

          {/* GRUPO 3: Fecha personalizada ISO */}
          <ThemedText style={[styles.groupHeader, { color: theme.textTertiary }]}>
            FECHA EXACTA (AAAA-MM-DD)
          </ThemedText>
          <View
            style={[
              styles.insetGroupCard,
              styles.inputRowCard,
              {
                backgroundColor: groupedBg,
                borderColor: isValid ? separatorColor : Palette.red500,
              },
            ]}>
            <Ionicons
              name="calendar-outline"
              size={18}
              color={theme.tint}
            />
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="2026-08-01"
              placeholderTextColor={theme.textTertiary}
              keyboardType="numbers-and-punctuation"
              maxLength={10}
              style={[styles.input, { color: theme.text }]}
            />
            <Pressable
              onPress={saveCustom}
              disabled={!isValid}
              style={({ pressed }) => [
                styles.confirmPillButton,
                {
                  backgroundColor: theme.tint,
                  opacity: !isValid ? 0.45 : pressed ? 0.8 : 1,
                },
              ]}>
              <ThemedText style={styles.confirmPillText}>Aplicar</ThemedText>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.42)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    width: '100%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderCurve: 'continuous',
    borderTopWidth: 0.8,
    paddingHorizontal: Spacing.four,
    overflow: 'hidden',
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
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    marginBottom: 4,
  },
  headerSideBtn: {
    minWidth: 64,
  },
  headerSideRight: {
    alignItems: 'flex-end',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  sheetTitle: {
    fontSize: 16,
    lineHeight: 20,
    fontFamily: Fonts.sansBold,
    letterSpacing: -0.3,
  },
  cancelHeaderText: {
    fontSize: 15,
    fontFamily: Fonts.sansSemiBold,
  },
  doneHeaderText: {
    fontSize: 15,
    fontFamily: Fonts.sansBold,
  },
  groupHeader: {
    fontSize: 11,
    lineHeight: 14,
    fontFamily: Fonts.sansSemiBold,
    letterSpacing: 0.6,
    marginTop: 12,
    marginBottom: 6,
    marginLeft: 12,
  },
  insetGroupCard: {
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  simChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 8,
    gap: 6,
  },
  simChip: {
    flexGrow: 1,
    minWidth: '18%',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  simChipLabel: {
    fontSize: 12,
    lineHeight: 15,
    fontFamily: Fonts.sansBold,
  },
  simChipSub: {
    fontSize: 10,
    lineHeight: 13,
    fontFamily: Fonts.sans,
    marginTop: 1,
  },
  groupedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rowIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 7,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    fontSize: 14,
    lineHeight: 18,
    fontFamily: Fonts.sansSemiBold,
  },
  inputRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
    gap: 10,
  },
  input: {
    flex: 1,
    height: 38,
    fontSize: 15,
    fontFamily: Fonts.sansSemiBold,
    fontVariant: ['tabular-nums'],
  },
  confirmPillButton: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.full,
  },
  confirmPillText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: Fonts.sansBold,
  },
});
