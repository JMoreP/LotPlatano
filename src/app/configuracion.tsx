import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { GradientCard } from '@/components/ui/GradientCard';
import { BottomTabInset, Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { type ThemePreference, useSettings } from '@/context/SettingsContext';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import { triggerHaptic } from '@/utils/haptics';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface ThemeOption {
  key: ThemePreference;
  label: string;
  icon: IoniconName;
}

const THEME_OPTIONS: ThemeOption[] = [
  { key: 'system', label: 'Sistema', icon: 'phone-portrait-outline' },
  { key: 'light', label: 'Claro', icon: 'sunny-outline' },
  { key: 'dark', label: 'Oscuro', icon: 'moon-outline' },
];

export default function ConfiguracionScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const isDark = useIsDark();

  const {
    themePreference,
    notificationsEnabled,
    hapticsEnabled,
    setThemePreference,
    setNotificationsEnabled,
    setHapticsEnabled,
    sendTestNotification,
  } = useSettings();

  const handleClose = () => {
    triggerHaptic('light');
    router.back();
  };

  const handleSelectTheme = (pref: ThemePreference) => {
    triggerHaptic('light');
    setThemePreference(pref);
  };

  const handleToggleNotifications = async (value: boolean) => {
    triggerHaptic('medium');
    await setNotificationsEnabled(value);
  };

  const handleToggleHaptics = (value: boolean) => {
    triggerHaptic('medium');
    setHapticsEnabled(value);
  };

  const handleTestNotification = async () => {
    triggerHaptic('success');
    await sendTestNotification();
  };

  return (
    <LinearGradient
      colors={theme.screenGradient as unknown as [string, string]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.screen}>
      {/* Barra superior del modal */}
      <View style={[styles.modalHeader, { paddingTop: insets.top + Spacing.two }]}>
        <View style={styles.headerTitleCol}>
          <ThemedText style={[styles.headerTitle, { color: theme.text }]}>
            Configuración
          </ThemedText>
          <ThemedText style={[styles.headerSubtitle, { color: theme.textSecondary }]}>
            Preferencias del sistema y nodo IoT
          </ThemedText>
        </View>

        <Pressable
          accessibilityLabel="Cerrar modal"
          onPress={handleClose}
          style={({ pressed }) => [
            styles.closeButton,
            {
              backgroundColor: theme.backgroundElement,
              borderColor: theme.border,
            },
            pressed && styles.pressed,
          ]}>
          <Ionicons name="close" size={20} color={theme.text} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + BottomTabInset },
        ]}>
        {/* SECCIÓN 1: APARIENCIA */}
        <View style={styles.section}>
          <ThemedText style={[styles.sectionTitle, { color: theme.textSecondary }]}>
            Apariencia
          </ThemedText>

          <GradientCard padding={Spacing.four}>
            <View style={styles.cardHeader}>
              <View
                style={[
                  styles.iconBox,
                  {
                    backgroundColor: isDark
                      ? 'rgba(52, 211, 153, 0.16)'
                      : 'rgba(5, 150, 105, 0.12)',
                  },
                ]}>
                <Ionicons
                  name="color-palette-outline"
                  size={20}
                  color={isDark ? Palette.green400 : Palette.green700}
                />
              </View>
              <View style={styles.cardHeaderTextCol}>
                <ThemedText style={[styles.cardTitle, { color: theme.text }]}>
                  Tema Visual
                </ThemedText>
                <ThemedText style={[styles.cardDescription, { color: theme.textSecondary }]}>
                  Elige cómo se presenta la interfaz en tu dispositivo
                </ThemedText>
              </View>
            </View>

            {/* Selector Segmentado de 3 opciones */}
            <View
              style={[
                styles.segmentedContainer,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.border,
                },
              ]}>
              {THEME_OPTIONS.map((opt) => {
                const isSelected = themePreference === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => handleSelectTheme(opt.key)}
                    style={[
                      styles.segmentButton,
                      isSelected && [
                        styles.segmentButtonActive,
                        {
                          backgroundColor: isDark ? Palette.ink700 : '#FFFFFF',
                          borderColor: isDark ? 'rgba(255,255,255,0.12)' : theme.border,
                        },
                      ],
                    ]}>
                    <Ionicons
                      name={opt.icon}
                      size={16}
                      color={isSelected ? theme.tint : theme.textSecondary}
                    />
                    <ThemedText
                      style={[
                        styles.segmentText,
                        {
                          color: isSelected ? theme.text : theme.textSecondary,
                          fontFamily: isSelected ? Fonts.sansBold : Fonts.sansSemiBold,
                        },
                      ]}>
                      {opt.label}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
          </GradientCard>
        </View>

        {/* SECCIÓN 2: ALERTAS Y NOTIFICACIONES */}
        <View style={styles.section}>
          <ThemedText style={[styles.sectionTitle, { color: theme.textSecondary }]}>
            Alertas y Notificaciones
          </ThemedText>

          <GradientCard padding={Spacing.four}>
            <View style={styles.settingRow}>
              <View style={styles.settingLeft}>
                <View
                  style={[
                    styles.iconBox,
                    {
                      backgroundColor: isDark
                        ? 'rgba(239, 68, 68, 0.16)'
                        : 'rgba(239, 68, 68, 0.12)',
                    },
                  ]}>
                  <Ionicons
                    name="notifications-outline"
                    size={20}
                    color={isDark ? Palette.red400 : Palette.red800}
                  />
                </View>
                <View style={styles.settingTextCol}>
                  <ThemedText style={[styles.settingTitle, { color: theme.text }]}>
                    Notificaciones Fitosanitarias
                  </ThemedText>
                  <ThemedText style={[styles.settingSubtitle, { color: theme.textSecondary }]}>
                    Avisos en el teléfono por riesgo de hongo o sequía
                  </ThemedText>
                </View>
              </View>

              <Switch
                value={notificationsEnabled}
                onValueChange={handleToggleNotifications}
                trackColor={{
                  false: isDark ? Palette.ink700 : Palette.snow300,
                  true: Palette.green600,
                }}
                thumbColor="#FFFFFF"
              />
            </View>

            {/* Botón para enviar notificación de prueba */}
            {notificationsEnabled && (
              <Pressable
                onPress={handleTestNotification}
                style={({ pressed }) => [
                  styles.testButton,
                  {
                    backgroundColor: theme.backgroundElement,
                    borderColor: theme.border,
                  },
                  pressed && styles.pressed,
                ]}>
                <Ionicons name="paper-plane-outline" size={15} color={theme.tint} />
                <ThemedText style={[styles.testButtonText, { color: theme.tint }]}>
                  Enviar notificación de prueba
                </ThemedText>
              </Pressable>
            )}
          </GradientCard>
        </View>

        {/* SECCIÓN 3: EXPERIENCIA TÁCTIL */}
        <View style={styles.section}>
          <ThemedText style={[styles.sectionTitle, { color: theme.textSecondary }]}>
            Experiencia Táctil
          </ThemedText>

          <GradientCard padding={Spacing.four}>
            <View style={styles.settingRow}>
              <View style={styles.settingLeft}>
                <View
                  style={[
                    styles.iconBox,
                    {
                      backgroundColor: isDark
                        ? 'rgba(14, 165, 233, 0.16)'
                        : 'rgba(14, 165, 233, 0.12)',
                    },
                  ]}>
                  <Ionicons
                    name="phone-portrait-outline"
                    size={20}
                    color={isDark ? Palette.sky400 : Palette.sky800}
                  />
                </View>
                <View style={styles.settingTextCol}>
                  <ThemedText style={[styles.settingTitle, { color: theme.text }]}>
                    Respuesta Háptica
                  </ThemedText>
                  <ThemedText style={[styles.settingSubtitle, { color: theme.textSecondary }]}>
                    Vibración física suave al pulsar botones y pestañas
                  </ThemedText>
                </View>
              </View>

              <Switch
                value={hapticsEnabled}
                onValueChange={handleToggleHaptics}
                trackColor={{
                  false: isDark ? Palette.ink700 : Palette.snow300,
                  true: Palette.green600,
                }}
                thumbColor="#FFFFFF"
              />
            </View>
          </GradientCard>
        </View>

        {/* SECCIÓN 4: INFORMACIÓN DEL NODO IOT */}
        <View style={styles.section}>
          <ThemedText style={[styles.sectionTitle, { color: theme.textSecondary }]}>
            Información del Nodo IoT
          </ThemedText>

          <GradientCard padding={Spacing.four}>
            <View style={styles.nodeHeaderRow}>
              <View
                style={[
                  styles.nodeDevicePill,
                  {
                    backgroundColor: isDark
                      ? 'rgba(16, 185, 129, 0.16)'
                      : 'rgba(5, 150, 105, 0.12)',
                    borderColor: isDark
                      ? 'rgba(16, 185, 129, 0.3)'
                      : 'rgba(5, 150, 105, 0.25)',
                  },
                ]}>
                <Ionicons
                  name="hardware-chip-outline"
                  size={14}
                  color={isDark ? Palette.green400 : Palette.green800}
                />
                <ThemedText
                  style={[
                    styles.nodeDeviceText,
                    { color: isDark ? Palette.green400 : Palette.green800 },
                  ]}>
                  esp32_platano_01
                </ThemedText>
              </View>
              <ThemedText
                style={[
                  styles.nodeStatusText,
                  { color: isDark ? Palette.green400 : Palette.green700 },
                ]}>
                Configurado y Activo
              </ThemedText>
            </View>

            <View style={styles.infoGrid}>
              <View
                style={[
                  styles.infoRow,
                  { borderBottomColor: theme.borderSubtle },
                ]}>
                <ThemedText style={[styles.infoLabel, { color: theme.textSecondary }]}>
                  Intervalo de Telemetría
                </ThemedText>
                <ThemedText style={[styles.infoValue, { color: theme.text }]}>
                  Cada 5 minutos
                </ThemedText>
              </View>

              <View
                style={[
                  styles.infoRow,
                  { borderBottomColor: theme.borderSubtle },
                ]}>
                <ThemedText style={[styles.infoLabel, { color: theme.textSecondary }]}>
                  Rango Humedad Óptima
                </ThemedText>
                <ThemedText
                  style={[
                    styles.infoValue,
                    { color: isDark ? Palette.green400 : Palette.green700 },
                  ]}>
                  35% — 65%
                </ThemedText>
              </View>

              <View
                style={[
                  styles.infoRow,
                  { borderBottomColor: theme.borderSubtle },
                ]}>
                <ThemedText style={[styles.infoLabel, { color: theme.textSecondary }]}>
                  Límite Estrés Térmico
                </ThemedText>
                <ThemedText
                  style={[
                    styles.infoValue,
                    { color: isDark ? Palette.red400 : Palette.red800 },
                  ]}>
                  {'> 26.0 °C'}
                </ThemedText>
              </View>

              <View style={styles.infoRow}>
                <ThemedText style={[styles.infoLabel, { color: theme.textSecondary }]}>
                  Plataforma Móvil
                </ThemedText>
                <ThemedText style={[styles.infoValue, { color: theme.textSecondary }]}>
                  lotPlatano v1.0.0 (Expo SDK 58)
                </ThemedText>
              </View>
            </View>
          </GradientCard>
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
  },
  headerTitleCol: {
    flex: 1,
    gap: 2,
  },
  headerTitle: {
    fontFamily: Fonts.sansExtraBold,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    lineHeight: 17,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: Spacing.four,
    gap: Spacing.five,
    paddingTop: Spacing.two,
  },
  section: {
    gap: Spacing.two,
  },
  sectionTitle: {
    fontFamily: Fonts.sansBold,
    fontSize: 13,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    paddingHorizontal: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    marginBottom: Spacing.three,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardHeaderTextCol: {
    flex: 1,
    gap: 2,
  },
  cardTitle: {
    fontFamily: Fonts.sansBold,
    fontSize: 15.5,
    lineHeight: 21,
  },
  cardDescription: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    lineHeight: 18,
  },
  segmentedContainer: {
    flexDirection: 'row',
    borderRadius: Radius.xl,
    padding: 4,
    borderWidth: 1,
    gap: 4,
  },
  segmentButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  segmentButtonActive: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 2,
  },
  segmentText: {
    fontSize: 13,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    flex: 1,
  },
  settingTextCol: {
    flex: 1,
    gap: 2,
  },
  settingTitle: {
    fontFamily: Fonts.sansBold,
    fontSize: 15,
    lineHeight: 20,
  },
  settingSubtitle: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    lineHeight: 18,
  },
  testButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
    marginTop: Spacing.three,
  },
  testButtonText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 13,
  },
  nodeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.three,
  },
  nodeDevicePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  nodeDeviceText: {
    fontFamily: Fonts.sansBold,
    fontSize: 12.5,
  },
  nodeStatusText: {
    fontFamily: Fonts.sansBold,
    fontSize: 12,
  },
  infoGrid: {
    gap: Spacing.two,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 7,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'transparent',
  },
  infoLabel: {
    fontFamily: Fonts.sans,
    fontSize: 13,
  },
  infoValue: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 13.5,
  },
  pressed: {
    opacity: 0.75,
  },
});
