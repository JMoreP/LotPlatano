# EXPORT COMPLETO DEL PROYECTO lotPlatano (Mobile App & Hardware Contract)

> **Objetivo**: Este archivo contiene el código completo y la especificación de datos de la aplicación móvil Expo React Native y el backend Firestore para coordinar con el firmware del ESP32/Arduino.

## 📑 RESUMEN DE CONTRATOS PARA EL ESP32 / ARDUINO

El microcontrolador ESP32/Arduino debe comunicarse con Firebase Firestore (mediante REST API o librería `Firebase-ESP-Client` / `FirebaseESP32`) según estos esquemas:

### 1. Colección `devices` (Heartbeat / Estado de conexión)
- **Documento ID**: `esp32_platano_01`
- **Campos**:
  - `id`: `"esp32_platano_01"` (string)
  - `name`: `"Sensor Principal Lote 1"` (string)
  - `lastSeen`: Timestamp Firestore (`serverTimestamp()` o valor ISO timestamp actual)
- **Comportamiento en la App**:
  - Si `(Date.now() - lastSeen) <= 10 minutos` (600,000 ms) -> Muestra `🟢 En Línea` (con punto pulsante verde).
  - Si supera 10 minutos o no existe -> Muestra `🔴 Desconectado` (con punto pulsante rojo).

### 2. Colección `readings` (Telemetría de Sensores)
- **Documentos**: Documentos generados con ID único (push ID / auto-ID) en la colección `readings`.
- **Frecuencia recomendada**: Cada 5 a 15 minutos.
- **Campos**:
  - `deviceId`: `"esp32_platano_01"` (string)
  - `humidity`: número (float/int, rango 0 a 100, humedad relativa o del suelo en %)
  - `temperature`: número (float/int, temperatura en °C)
  - `timestamp`: Timestamp Firestore
- **Semáforos y Umbrales Agrícolas en la App**:
  - **Humedad**:
    - `< 35%`: 🟡 Seco (Acción: Activar riego programado)
    - `35% - 65%`: 🟢 Óptimo (Humedad ideal para plátano)
    - `> 65%`: 🔵 Saturado (Riesgo de anegamiento radicular)
  - **Temperatura**:
    - `<= 26°C`: 🟢 Estable
    - `> 26°C`: 🔴 Elevada (Estrés térmico)

### 3. Colección `alerts` (Alertas Automáticas)
Generadas cuando los sensores detectan condiciones de riesgo:
- **Campos**:
  - `deviceId`: `"esp32_platano_01"` (string)
  - `tipo`: `"preventiva"` | `"critica"`
  - `titulo`: string (ej. `"Baja Humedad en Suelo"`, `"Condición Crítica: Riesgo Fúngico"`)
  - `descripcion`: string detallado
  - `recomendacion`: string con indicación técnica para el operador de campo
  - `leida`: boolean (`false` al crearse; la App móvil permite marcarla como `true`)
  - `timestamp`: Timestamp Firestore
- **Reglas de activación**:
  - **Alerta Preventiva**: Si `humidity < 35%` -> Titulo: *"Baja Humedad en Suelo"*, Recomendación: *"Activar sector de riego 1 por 45 minutos."*
  - **Alerta Crítica**: Si `temperature > 26°C` Y `humidity > 65%` -> Titulo: *"Condición Crítica: Riesgo Fúngico"*, Recomendación: *"Programar inspección preventiva para Sigatoka negra y ventilar lote."*

### 4. Colección `logs` (Cuaderno de Trazabilidad de Campo)
Registrado por los operadores desde la App móvil:
- `actividad`: `"Riego"` | `"Fertilización"` | `"Control fitosanitario"` | `"Cosecha/Mantenimiento"`
- `cantidadObreros`: number
- `nombresObreros`: string
- `observaciones`: string
- `timestamp`: Timestamp Firestore

---

## 📂 ARCHIVOS DE CÓDIGO FUENTE DEL PROYECTO

### `PROJECT_GUIDELINES.md`

```markdown
# 📄 PROJECT_GUIDELINES.md
## Sistema de Monitoreo Agroclimático y Cuaderno de Campo (Plátano)

---

## 1. Contexto del Proyecto
**Objetivo:** Desarrollar una aplicación móvil Android que consuma datos de un ESP32 (humedad y temperatura del suelo) para monitorear el cultivo de plátano, generar alertas fitosanitarias y registrar labores de campo (trazabilidad).
**Estado Actual:** Fase de desarrollo de software. El hardware está en tránsito, por lo que se usará un script simulador en Node.js para poblar la base de datos y probar la app en tiempo real.

---

## 2. Stack Tecnológico (Obligatorio)
*   **Framework Móvil:** React Native + Expo (SDK 52+).
*   **Lenguaje:** TypeScript (Modo Estricto).
*   **Navegación:** Expo Router (File-based routing).
*   **Backend / Base de Datos:** Firebase Firestore (Plan Spark, sin Cloud Functions por ahora).
*   **Gráficos:** `react-native-gifted-charts`.
*   **Iconos:** `@expo/vector-icons` (Ionicons o MaterialCommunityIcons).
*   **Estado Global:** Context API o Zustand (No usar Redux).
*   **Simulador de Hardware:** Node.js + `firebase-admin`.

---

## 3. Arquitectura de Datos (Firestore)
No se usarán arrays gigantes dentro de un solo documento. Se usarán colecciones con documentos individuales para permitir escalabilidad y consultas eficientes.

### 3.1. Colecciones y Esquemas

| Colección | ID del Documento | Campos Clave | Tipos |
| :--- | :--- | :--- | :--- |
| **`devices`** | `esp32_platano_01` | `lastSeen`<br>`online`<br>`nombre` | Timestamp<br>Boolean<br>String |
| **`readings`** | Auto-ID | `deviceId`<br>`timestamp`<br>`humedad`<br>`temperatura` | String<br>Timestamp<br>Number (0-100)<br>Number |
| **`alerts`** | Auto-ID | `tipo`<br>`severidad`<br>`timestamp`<br>`descripcion`<br>`leida`<br>`recomendacion` | String ('hongo', 'estres_hidrico')<br>String ('critica', 'preventiva')<br>Timestamp<br>String<br>Boolean<br>String |
| **`logs`** | Auto-ID | `timestamp`<br>`tipoLabor`<br>`cantidadObreros`<br>`nombresObreros`<br>`observaciones` | Timestamp<br>String<br>Number<br>String<br>String |

### 3.2. Índices Compuestos Requeridos
Firestore solicitará crear estos índices en la consola al ejecutar las consultas:
1.  **`readings`**: `deviceId` (Ascendente) + `timestamp` (Descendente).
2.  **`alerts`**: `leida` (Ascendente) + `timestamp` (Descendente).

---

## 4. Estructura de Carpetas (Expo Router)
```text
/ (raíz)
├── app/                    # Rutas de Expo Router
│   ├── (tabs)/             # Navegación por pestañas
│   │   ├── _layout.tsx     # Configuración de la barra inferior (Tabs)
│   │   ├── index.tsx       # Dashboard (Inicio)
│   │   ├── historial.tsx   # Gráficos
│   │   ├── alertas.tsx     # Alertas fitosanitarias
│   │   └── trazabilidad.tsx# Diario de campo
│   └── _layout.tsx         # Layout raíz (Providers)
├── components/             # Componentes UI reutilizables (Tarjetas, Botones)
├── hooks/                  # Custom hooks (useDeviceStatus, useLatestReading, etc.)
├── lib/                    # Configuración (firebase.ts)
├── types/                  # Interfaces de TypeScript (firestore.ts)
└── simulator/              # Script Node.js para simular el ESP32

Reglas de Desarrollo para la IA

Manejo de Estados: Toda pantalla que consuma Firebase DEBE tener estado de loading (ActivityIndicator), error (Mensaje + Botón Reintentar) y success.

Custom Hooks: La lógica de Firestore (onSnapshot, queries) debe estar abstraída en la carpeta hooks/. Las pantallas en app/(tabs)/ solo deben renderizar UI.

Código Modular: Si un componente tiene un exceso de lineas, divídelo en subcomponentes.

Seguridad: Usar variables de entorno (EXPO_PUBLIC_FIREBASE_...) para las credenciales. Nunca hardcodear llaves en el código.
```

---

### `AGENTS.md`

```markdown
This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
```

---

### `package.json`

```json
{
  "name": "lotplatano",
  "version": "1.0.0",
  "main": "expo-router/entry",
  "dependencies": {
    "@expo-google-fonts/manrope": "^0.4.3",
    "@expo/ui": "~58.0.28",
    "@expo/vector-icons": "^15.1.1",
    "@react-native-async-storage/async-storage": "2.2.0",
    "@react-native-community/datetimepicker": "9.2.1",
    "expo": "~58.0.24",
    "expo-blur": "~58.0.6",
    "expo-constants": "~58.0.16",
    "expo-device": "~58.0.5",
    "expo-font": "~58.0.12",
    "expo-glass-effect": "~58.0.5",
    "expo-haptics": "~58.0.8",
    "expo-image": "~58.0.18",
    "expo-linear-gradient": "~58.0.4",
    "expo-linking": "~58.0.17",
    "expo-notifications": "~58.1.9",
    "expo-router": "~58.0.31",
    "expo-splash-screen": "~58.0.14",
    "expo-status-bar": "~58.0.5",
    "expo-symbols": "~58.0.5",
    "expo-system-ui": "~58.0.7",
    "expo-web-browser": "~58.0.8",
    "firebase": "^13.2.0",
    "react": "19.3.0",
    "react-dom": "19.3.0",
    "react-native": "0.88.1",
    "react-native-gesture-handler": "~3.3.0",
    "react-native-gifted-charts": "^1.4.81",
    "react-native-reanimated": "4.7.1",
    "react-native-safe-area-context": "~5.11.1",
    "react-native-screens": "~4.30.1",
    "react-native-svg": "15.16.0",
    "react-native-web": "~0.21.4",
    "react-native-worklets": "0.13.0"
  },
  "devDependencies": {
    "@types/react": "~19.3.0",
    "eslint": "^9.39.5",
    "eslint-config-expo": "~58.0.4",
    "typescript": "~6.0.3"
  },
  "scripts": {
    "start": "expo start",
    "reset-project": "node ./scripts/reset-project.js",
    "android": "expo start --android",
    "ios": "expo start --ios",
    "web": "expo start --web",
    "lint": "expo lint"
  },
  "private": true
}
```

---

### `app.json`

```json
{
  "expo": {
    "name": "lotPlatano",
    "slug": "lotPlatano",
    "version": "1.0.0",
    "orientation": "portrait",
    "icon": "./assets/images/icon.png",
    "scheme": "lotplatano",
    "userInterfaceStyle": "automatic",
    "ios": {
      "icon": "./assets/expo.icon"
    },
    "android": {
      "package": "com.lotplatano.app",
      "adaptiveIcon": {
        "backgroundColor": "#E6F4FE",
        "foregroundImage": "./assets/images/android-icon-foreground.png",
        "backgroundImage": "./assets/images/android-icon-background.png",
        "monochromeImage": "./assets/images/android-icon-monochrome.png"
      },
      "predictiveBackGestureEnabled": false
    },
    "web": {
      "output": "server",
      "favicon": "./assets/images/favicon.png"
    },
    "plugins": [
      "expo-router",
      [
        "expo-splash-screen",
        {
          "backgroundColor": "#208AEF",
          "image": "./assets/images/splash-icon.png",
          "imageWidth": 76
        }
      ],
      "@react-native-community/datetimepicker"
    ],
    "experiments": {
      "typedRoutes": true,
      "reactCompiler": true
    },
    "extra": {
      "router": {
        "asyncRoutes": {
          "web": true
        }
      },
      "eas": {
        "projectId": "5e1f777d-50b9-448f-9674-d66fb66ab6e4"
      }
    },
    "owner": "jmorep"
  }
}
```

---

### `eas.json`

```json
{
  "cli": {
    "appVersionSource": "remote"
  },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal"
    },
    "preview": {
      "distribution": "internal",
      "android": {
        "buildType": "apk"
      }
    },
    "production": {
      "autoIncrement": true
    }
  },
  "submit": {
    "production": {}
  }
}
```

---

### `metro.config.js`

```javascript
const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Exclude the standalone Node.js simulator directory from Metro file watching
const existingBlockList = Array.isArray(config.resolver.blockList)
  ? config.resolver.blockList
  : config.resolver.blockList
    ? [config.resolver.blockList]
    : [];

config.resolver.blockList = [...existingBlockList, /^simulator(?:[/\\].*)?$/];

module.exports = config;
```

---

### `tsconfig.json`

```json
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "strict": true,
    "paths": {
      "@/*": [
        "./src/*"
      ],
      "@/assets/*": [
        "./assets/*"
      ]
    }
  },
  "include": [
    "**/*.ts",
    "**/*.tsx",
    ".expo/types/**/*.ts",
    "expo-env.d.ts"
  ]
}
```

---

### `eslint.config.js`

```javascript
// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
]);
```

---

### `.env.example`

```
EXPO_PUBLIC_FIREBASE_API_KEY=
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=
EXPO_PUBLIC_FIREBASE_PROJECT_ID=
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
EXPO_PUBLIC_FIREBASE_APP_ID=
EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID=
```

---

### `pnpm-workspace.yaml`

```
allowBuilds:
  '@firebase/util': false
  protobufjs: false
minimumReleaseAgeExclude:
  - '@expo/cli@58.1.20'
  - '@expo/config-plugins@58.0.13'
  - '@expo/config@58.0.12'
  - '@expo/env@2.6.0'
  - '@expo/fingerprint@0.21.10'
  - '@expo/image-utils@0.12.7'
  - '@expo/inline-modules@0.2.10'
  - '@expo/local-build-cache-provider@58.0.12'
  - '@expo/metro-config@58.0.22'
  - '@expo/metro-file-map@58.0.6'
  - '@expo/plist@0.10.2'
  - '@expo/prebuild-config@58.0.20'
  - '@expo/require-utils@58.0.6'
  - '@expo/router-server@58.0.22'
  - '@expo/ui@58.0.28'
  - babel-preset-expo@58.0.25
  - expo-asset@58.0.21
  - expo-constants@58.0.16
  - expo-font@58.0.12
  - expo-keep-awake@58.0.4
  - expo-linking@58.0.17
  - expo-modules-autolinking@58.1.0
  - expo-modules-cli@0.5.0
  - expo-modules-core@58.1.0
  - expo-modules-jsi@58.0.23
  - expo-router@58.0.31
  - expo-server@58.1.0
  - expo-splash-screen@58.0.14
  - expo-status-bar@58.0.5
  - expo-symbols@58.0.5
  - expo-web-browser@58.0.8
  - expo@58.0.24
  - expo-linear-gradient@58.0.4
```

---

### `src/types/firestore.ts`

```tsx
import type { Timestamp } from 'firebase/firestore';

/**
 * Documento de la colección `devices` (ej. `devices/esp32_platano_01`).
 */
export interface Device {
  id?: string;
  lastSeen: Timestamp;
  online: boolean;
  nombre: string;
}

/**
 * Documento de la colección `readings` (lecturas agroclimáticas del ESP32).
 */
export interface Reading {
  id?: string;
  deviceId: string;
  timestamp: Timestamp;
  /** Porcentaje de humedad del suelo (0-100). */
  humedad: number;
  /** Temperatura del suelo/ambiente en grados Celsius. */
  temperatura: number;
}

export type AlertType = 'hongo' | 'estres_hidrico';
export type AlertSeverity = 'critica' | 'preventiva';

/**
 * Documento de la colección `alerts` (alertas fitosanitarias).
 */
export interface Alert {
  id?: string;
  tipo: AlertType;
  severidad: AlertSeverity;
  timestamp: Timestamp;
  descripcion: string;
  leida: boolean;
  recomendacion: string;
}

/**
 * Documento de la colección `logs` (cuaderno de campo / trazabilidad).
 */
export interface Log {
  id?: string;
  timestamp: Timestamp;
  tipoLabor: string;
  cantidadObreros: number;
  nombresObreros: string;
  observaciones: string;
}
```

---

### `src/lib/firebase.ts`

```tsx
import { FirebaseApp, FirebaseOptions, getApp, getApps, initializeApp } from 'firebase/app';
import { Firestore, getFirestore } from 'firebase/firestore';

const firebaseConfig: FirebaseOptions = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

if (!firebaseConfig.apiKey || !firebaseConfig.projectId || !firebaseConfig.appId) {
  console.warn(
    'Faltan variables de entorno EXPO_PUBLIC_FIREBASE_*. Verifica tu archivo .env.local.'
  );
}

/**
 * Instancia única de Firebase App (evita reinicialización con Fast Refresh).
 */
export const app: FirebaseApp =
  getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

/**
 * Instancia de Cloud Firestore (SDK web modular v9+).
 */
export const db: Firestore = getFirestore(app);
```

---

### `src/constants/theme.ts`

```tsx
import { Platform } from 'react-native';

/**
 * Design tokens del sistema "Agri-Tech Premium 2026".
 * Dark mode first, paleta verde-agro con acentos cálidos.
 */

export const Palette = {
  // Marca
  green900: '#052E16',
  green800: '#064E3B',
  green700: '#065F46',
  green600: '#059669',
  green500: '#10B981',
  green400: '#34D399',
  green300: '#6EE7B7',

  // Estados semáforo
  amber500: '#F59E0B',
  amber400: '#FBBF24',
  amber100: '#FEF3C7',
  amber800: '#92400E',

  red500: '#EF4444',
  red400: '#F87171',
  red100: '#FEE2E2',
  red800: '#991B1B',

  sky500: '#0EA5E9',
  sky400: '#38BDF8',
  sky100: '#E0F2FE',
  sky800: '#075985',

  // Neutrales (dark)
  ink950: '#0A0A0B',
  ink900: '#111113',
  ink800: '#18181B',
  ink700: '#27272A',
  ink600: '#3F3F46',
  ink500: '#52525B',
  ink400: '#71717A',
  ink300: '#A1A1AA',
  ink200: '#D4D4D8',
  ink100: '#F4F4F5',
  ink50: '#FAFAFA',

  // Neutrales (light)
  snow50: '#F8FAF9',
  snow100: '#F0F4F2',
  snow200: '#E4EAE7',
  snow300: '#D1D9D4',
  snow400: '#9CA8A1',
  snow500: '#6B7A72',
  snow600: '#4A554F',
  snow700: '#323A36',
  snow900: '#0F1412',
} as const;

export const Colors = {
  light: {
    text: '#0F172A',
    textSecondary: '#334155',
    textTertiary: '#475569',
    background: '#F5F6F8',
    backgroundElevated: '#FFFFFF',
    backgroundElement: '#ECEEF2',
    backgroundSelected: Palette.snow200,
    border: '#E2E5EB',
    borderSubtle: 'rgba(15, 23, 42, 0.08)',
    tint: Palette.green600,
    tintSoft: Palette.green300,
    tabIconDefault: '#475569',
    tabBarBackground: 'rgba(255, 255, 255, 0.92)',
    // Gradiente decorativo del fondo
    screenGradient: ['#F7F8FA', '#EEF0F4'] as const,
    // Gradiente primario para botones/headers
    primaryGradient: [Palette.green600, Palette.green500] as const,
    // Sombras
    shadowColor: 'rgba(15, 23, 42, 0.08)',
    cardShadow: {
      shadowColor: 'rgba(15, 23, 42, 0.06)',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 1,
      shadowRadius: 12,
      elevation: 2,
    },
  },
  dark: {
    text: Palette.ink50,
    textSecondary: Palette.ink400,
    textTertiary: Palette.ink500,
    background: Palette.ink950,
    backgroundElevated: Palette.ink900,
    backgroundElement: Palette.ink800,
    backgroundSelected: Palette.ink700,
    border: 'rgba(255, 255, 255, 0.06)',
    borderSubtle: 'rgba(255, 255, 255, 0.04)',
    tint: Palette.green400,
    tintSoft: Palette.green700,
    tabIconDefault: Palette.ink500,
    tabBarBackground: 'rgba(17, 17, 19, 0.85)',
    screenGradient: [Palette.ink950, '#0D1512'] as const,
    primaryGradient: [Palette.green600, Palette.green400] as const,
    shadowColor: 'rgba(0, 0, 0, 0.5)',
    cardShadow: {
      shadowColor: 'rgba(0, 0, 0, 0.4)',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 1,
      shadowRadius: 20,
      elevation: 4,
    },
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = {
  sans: 'Manrope_500Medium',
  sansSemiBold: 'Manrope_600SemiBold',
  sansBold: 'Manrope_700Bold',
  sansExtraBold: 'Manrope_800ExtraBold',
  regular: 'Manrope_500Medium',
  medium: 'Manrope_500Medium',
  semiBold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  extraBold: 'Manrope_800ExtraBold',
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 28,
  full: 999,
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 12,
  four: 16,
  five: 24,
  six: 32,
  seven: 48,
} as const;

export const BottomTabInset = Platform.select({ ios: 88, android: 76 }) ?? 76;
export const MaxContentWidth = 720;
```

---

### `src/context/SettingsContext.tsx`

```tsx
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AndroidImportance, getPermissionsAsync, requestPermissionsAsync, scheduleNotificationAsync, setNotificationChannelAsync, setNotificationHandler } from 'expo-notifications';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Platform, useColorScheme as useRNColorScheme } from 'react-native';

import { db } from '@/lib/firebase';
import { setHapticsEnabled as setGlobalHapticsEnabled } from '@/utils/haptics';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface SettingsState {
  themePreference: ThemePreference;
  notificationsEnabled: boolean;
  hapticsEnabled: boolean;
  effectiveColorScheme: 'light' | 'dark';
  isLoaded: boolean;
  setThemePreference: (pref: ThemePreference) => Promise<void>;
  setNotificationsEnabled: (enabled: boolean) => Promise<boolean>;
  setHapticsEnabled: (enabled: boolean) => Promise<void>;
  sendTestNotification: () => Promise<void>;
}

const STORAGE_KEY = '@lotplatano/settings';

// Configuración global del handler de notificaciones en primer plano
setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const SettingsContext = createContext<SettingsState | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useRNColorScheme() ?? 'light';

  const [themePreference, setThemePreferenceState] = useState<ThemePreference>('system');
  const [notificationsEnabled, setNotificationsEnabledState] = useState<boolean>(false);
  const [hapticsEnabled, setHapticsEnabledState] = useState<boolean>(true);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);

  // Cargar preferencias iniciales de AsyncStorage
  useEffect(() => {
    async function loadSettings() {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed.themePreference) setThemePreferenceState(parsed.themePreference);
          if (typeof parsed.notificationsEnabled === 'boolean') {
            setNotificationsEnabledState(parsed.notificationsEnabled);
          }
          if (typeof parsed.hapticsEnabled === 'boolean') {
            setHapticsEnabledState(parsed.hapticsEnabled);
            setGlobalHapticsEnabled(parsed.hapticsEnabled);
          }
        }
      } catch (err) {
        console.warn('Error al cargar configuración local:', err);
      } finally {
        setIsLoaded(true);
      }
    }
    loadSettings();
  }, []);

  // Canal de notificaciones en Android
  useEffect(() => {
    if (Platform.OS === 'android') {
      setNotificationChannelAsync('alerts-channel', {
        name: 'Alertas Fitosanitarias',
        importance: AndroidImportance.HIGH,
        sound: 'default',
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#EF4444',
      }).catch(() => {});
    }
  }, []);

  // Guardar en AsyncStorage
  const persistSettings = useCallback(
    async (next: {
      themePreference?: ThemePreference;
      notificationsEnabled?: boolean;
      hapticsEnabled?: boolean;
    }) => {
      try {
        const current = {
          themePreference: next.themePreference ?? themePreference,
          notificationsEnabled: next.notificationsEnabled ?? notificationsEnabled,
          hapticsEnabled: next.hapticsEnabled ?? hapticsEnabled,
        };
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(current));
      } catch (err) {
        console.warn('Error al guardar configuración local:', err);
      }
    },
    [themePreference, notificationsEnabled, hapticsEnabled]
  );

  const setThemePreference = useCallback(
    async (pref: ThemePreference) => {
      setThemePreferenceState(pref);
      await persistSettings({ themePreference: pref });
    },
    [persistSettings]
  );

  const setHapticsEnabled = useCallback(
    async (enabled: boolean) => {
      setHapticsEnabledState(enabled);
      setGlobalHapticsEnabled(enabled);
      await persistSettings({ hapticsEnabled: enabled });
    },
    [persistSettings]
  );

  const setNotificationsEnabled = useCallback(
    async (enabled: boolean): Promise<boolean> => {
      if (!enabled) {
        setNotificationsEnabledState(false);
        await persistSettings({ notificationsEnabled: false });
        return true;
      }

      try {
        const { status: existingStatus } = await getPermissionsAsync();
        let finalStatus = existingStatus;

        if (existingStatus !== 'granted') {
          const { status } = await requestPermissionsAsync();
          finalStatus = status;
        }

        if (finalStatus !== 'granted') {
          Alert.alert(
            'Permisos requeridos',
            'Para recibir alertas del lote en tu teléfono, por favor habilita los permisos de notificaciones en los ajustes del sistema.'
          );
          setNotificationsEnabledState(false);
          await persistSettings({ notificationsEnabled: false });
          return false;
        }

        setNotificationsEnabledState(true);
        await persistSettings({ notificationsEnabled: true });
        return true;
      } catch (err) {
        console.warn('Error al solicitar permisos de notificación:', err);
        setNotificationsEnabledState(false);
        await persistSettings({ notificationsEnabled: false });
        return false;
      }
    },
    [persistSettings]
  );

  const sendTestNotification = useCallback(async () => {
    try {
      await scheduleNotificationAsync({
        content: {
          title: '🌱 Alerta de Prueba — lotPlatano',
          body: 'Notificaciones activas. Recibirás alertas agronómicas automáticas del ESP32.',
          sound: true,
          data: { test: true },
        },
        trigger: null,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al enviar notificación';
      Alert.alert('Aviso', msg);
    }
  }, []);

  // Listener en tiempo real para alertas fitosanitarias entrantes
  const isFirstSnapshotRef = useRef<boolean>(true);
  const lastNotifiedIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!notificationsEnabled) return;

    isFirstSnapshotRef.current = true;

    const alertsQuery = query(
      collection(db, 'alerts'),
      where('leida', '==', false),
      orderBy('timestamp', 'desc'),
      limit(1)
    );

    const unsubscribe = onSnapshot(
      alertsQuery,
      (snapshot) => {
        if (snapshot.empty) {
          isFirstSnapshotRef.current = false;
          return;
        }

        const latestDoc = snapshot.docs[0];
        const alertId = latestDoc.id;
        const data = latestDoc.data();

        // Ignorar la primera carga inicial para no repetir alertas existentes
        if (isFirstSnapshotRef.current) {
          isFirstSnapshotRef.current = false;
          lastNotifiedIdRef.current = alertId;
          return;
        }

        if (alertId !== lastNotifiedIdRef.current) {
          lastNotifiedIdRef.current = alertId;
          const isCritica = data.severidad === 'critica';
          const title = isCritica
            ? `🚨 Alerta Crítica: ${data.tipo === 'hongo' ? 'Riesgo Fúngico' : 'Estrés Hídrico'}`
            : `⚠️ Alerta Preventiva: ${data.tipo === 'hongo' ? 'Riesgo Fúngico' : 'Estrés Hídrico'}`;
          const body = data.descripcion || data.recomendacion || 'Se detectaron anomalías en el lote de plátano.';

          scheduleNotificationAsync({
            content: {
              title,
              body,
              sound: true,
              data: { alertId, tipo: data.tipo, severidad: data.severidad },
            },
            trigger: null,
          }).catch(() => {});
        }
      },
      (error) => {
        console.warn('Error en listener de notificaciones de alertas:', error);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [notificationsEnabled]);

  // Esquema efectivo de color
  const effectiveColorScheme = useMemo<'light' | 'dark'>(() => {
    if (themePreference === 'light') return 'light';
    if (themePreference === 'dark') return 'dark';
    return systemScheme === 'dark' ? 'dark' : 'light';
  }, [themePreference, systemScheme]);

  const value = useMemo<SettingsState>(
    () => ({
      themePreference,
      notificationsEnabled,
      hapticsEnabled,
      effectiveColorScheme,
      isLoaded,
      setThemePreference,
      setNotificationsEnabled,
      setHapticsEnabled,
      sendTestNotification,
    }),
    [
      themePreference,
      notificationsEnabled,
      hapticsEnabled,
      effectiveColorScheme,
      isLoaded,
      setThemePreference,
      setNotificationsEnabled,
      setHapticsEnabled,
      sendTestNotification,
    ]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsState {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings debe ser utilizado dentro de un SettingsProvider');
  }
  return context;
}

export function useSettingsOptional(): SettingsState | null {
  return useContext(SettingsContext);
}
```

---

### `src/utils/sensorStatus.ts`

```tsx
import Ionicons from '@expo/vector-icons/Ionicons';
import type { Timestamp } from 'firebase/firestore';
import type { ComponentProps } from 'react';

import { Palette } from '@/constants/theme';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const TEN_MINUTES_MS = 10 * 60 * 1000;

export interface SensorBadgeStatus {
  iconName: IoniconName;
  label: string;
  fg: string;
  bg: string;
}

/**
 * Determina si el dispositivo está en línea verificando que `lastSeen` tenga menos de 10 minutos.
 */
export function isDeviceOnline(
  lastSeen: Timestamp | null | undefined,
  nowMs: number
): boolean {
  if (!lastSeen || typeof lastSeen.toMillis !== 'function') {
    return false;
  }
  return nowMs - lastSeen.toMillis() < TEN_MINUTES_MS;
}

/**
 * Calcula los minutos transcurridos desde un Timestamp de Firestore hasta `nowMs`.
 */
export function getMinutesAgo(
  timestamp: Timestamp | null | undefined,
  nowMs: number
): number | null {
  if (!timestamp || typeof timestamp.toMillis !== 'function') {
    return null;
  }
  return Math.max(0, Math.floor((nowMs - timestamp.toMillis()) / 60000));
}

/**
 * Formatea un Timestamp en formato `HH:mm`.
 */
export function formatTimeHHmm(timestamp: Timestamp | null | undefined): string {
  if (!timestamp || typeof timestamp.toDate !== 'function') {
    return '--:--';
  }
  const date = timestamp.toDate();
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

/**
 * Clasifica la humedad del suelo según los umbrales agronómicos del cultivo de plátano.
 */
export function getHumidityStatus(humedad: number, isDark = false): SensorBadgeStatus {
  if (humedad < 35) {
    return {
      iconName: 'warning-outline',
      label: 'Seco',
      fg: isDark ? Palette.amber400 : Palette.amber800,
      bg: isDark ? 'rgba(245, 158, 11, 0.16)' : Palette.amber100,
    };
  }
  if (humedad <= 65) {
    return {
      iconName: 'leaf-outline',
      label: 'Óptimo',
      fg: isDark ? Palette.green400 : Palette.green800,
      bg: isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(5, 150, 105, 0.12)',
    };
  }
  return {
    iconName: 'water-outline',
    label: 'Saturado',
    fg: isDark ? Palette.sky400 : Palette.sky800,
    bg: isDark ? 'rgba(14, 165, 233, 0.16)' : Palette.sky100,
  };
}

/**
 * Clasifica la temperatura según el umbral de estabilidad térmica.
 */
export function getTemperatureStatus(temperatura: number, isDark = false): SensorBadgeStatus {
  if (temperatura <= 26) {
    return {
      iconName: 'leaf-outline',
      label: 'Estable',
      fg: isDark ? Palette.green400 : Palette.green800,
      bg: isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(5, 150, 105, 0.12)',
    };
  }
  return {
    iconName: 'warning-outline',
    label: 'Elevada',
    fg: isDark ? Palette.red400 : Palette.red800,
    bg: isDark ? 'rgba(239, 68, 68, 0.16)' : Palette.red100,
  };
}
```

---

### `src/utils/readingsAggregation.ts`

```tsx
import type { TimeRange } from '@/hooks/useReadingsRange';
import type { Reading } from '@/types/firestore';

export interface ChartDataPoint {
  value: number;
  label: string;
}

export interface AggregatedReadings {
  humidityData: ChartDataPoint[];
  temperatureData: ChartDataPoint[];
}

interface BucketAccumulator {
  label: string;
  humiditySum: number;
  temperatureSum: number;
  count: number;
}

function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

function getBucketMeta(date: Date, range: TimeRange): { key: string; label: string } {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();

  if (range === 'hoy') {
    const hour = date.getHours();
    const hourStr = String(hour).padStart(2, '0');
    return {
      key: `${year}-${month}-${day}-${hour}`,
      label: `${hourStr}h`,
    };
  }

  const dayStr = String(day).padStart(2, '0');
  const monthStr = String(month).padStart(2, '0');
  return {
    key: `${year}-${month}-${day}`,
    label: `${dayStr}/${monthStr}`,
  };
}

/**
 * Agrupa las lecturas por hora (`hoy`) o por día (`semana` / `mes`) calculando promedios
 * para evitar saturar los gráficos de `react-native-gifted-charts`.
 */
export function aggregateReadingsForCharts(
  readings: Reading[],
  range: TimeRange
): AggregatedReadings {
  if (readings.length === 0) {
    return { humidityData: [], temperatureData: [] };
  }

  const buckets = new Map<string, BucketAccumulator>();

  for (const reading of readings) {
    if (!reading.timestamp || typeof reading.timestamp.toDate !== 'function') {
      continue;
    }

    const { key, label } = getBucketMeta(reading.timestamp.toDate(), range);
    const existing = buckets.get(key);

    if (existing) {
      existing.humiditySum += reading.humedad;
      existing.temperatureSum += reading.temperatura;
      existing.count += 1;
    } else {
      buckets.set(key, {
        label,
        humiditySum: reading.humedad,
        temperatureSum: reading.temperatura,
        count: 1,
      });
    }
  }

  const humidityData: ChartDataPoint[] = [];
  const temperatureData: ChartDataPoint[] = [];

  for (const bucket of buckets.values()) {
    humidityData.push({
      value: roundToOneDecimal(bucket.humiditySum / bucket.count),
      label: bucket.label,
    });
    temperatureData.push({
      value: roundToOneDecimal(bucket.temperatureSum / bucket.count),
      label: bucket.label,
    });
  }

  return { humidityData, temperatureData };
}
```

---

### `src/utils/haptics.ts`

```tsx
import * as Haptics from 'expo-haptics';

export type HapticType = 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error';

let _hapticsEnabled = true;

/**
 * Permite activar o desactivar la respuesta háptica globalmente según las preferencias del usuario.
 */
export function setHapticsEnabled(enabled: boolean): void {
  _hapticsEnabled = enabled;
}

export function isHapticsEnabled(): boolean {
  return _hapticsEnabled;
}

/**
 * Dispara retroalimentación háptica segura tolerante a entornos sin motor háptico (web/emulador).
 */
export async function triggerHaptic(type: HapticType = 'light'): Promise<void> {
  if (!_hapticsEnabled) return;

  try {
    switch (type) {
      case 'light':
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        break;
      case 'medium':
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        break;
      case 'heavy':
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        break;
      case 'success':
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        break;
      case 'warning':
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        break;
      case 'error':
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        break;
    }
  } catch {
    // Si la plataforma no soporta hápticos o está en web/simulador, no interrumpir ejecución
  }
}
```

---

### `src/hooks/use-color-scheme.ts`

```tsx
import { useColorScheme as useRNColorScheme } from 'react-native';
import { useSettingsOptional } from '@/context/SettingsContext';

export function useColorScheme(): 'light' | 'dark' {
  const settings = useSettingsOptional();
  const system = useRNColorScheme() ?? 'light';
  if (settings) {
    return settings.effectiveColorScheme;
  }
  return system === 'dark' ? 'dark' : 'light';
}
```

---

### `src/hooks/use-color-scheme.web.ts`

```tsx
import { useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';
import { useSettingsOptional } from '@/context/SettingsContext';

const emptySubscribe = () => () => {};

/**
 * To support static rendering, this value needs to be re-calculated on the client side for web
 */
export function useColorScheme(): 'light' | 'dark' {
  const hasHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const settings = useSettingsOptional();
  const system = useRNColorScheme() ?? 'light';

  if (!hasHydrated) {
    return 'light';
  }

  if (settings) {
    return settings.effectiveColorScheme;
  }

  return system === 'dark' ? 'dark' : 'light';
}
```

---

### `src/hooks/use-theme.ts`

```tsx
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

export function useTheme() {
  const scheme = useColorScheme();
  return Colors[scheme === 'dark' ? 'dark' : 'light'];
}

export function useIsDark() {
  const scheme = useColorScheme();
  return scheme === 'dark';
}
```

---

### `src/hooks/useDeviceStatus.ts`

```tsx
import { useCallback, useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';

import { db } from '@/lib/firebase';
import type { Device } from '@/types/firestore';

const DEFAULT_DEVICE_ID = 'esp32_platano_01';

export interface UseDeviceStatusResult {
  data: Device | null;
  loading: boolean;
  error: Error | null;
  retry: () => void;
}

interface DeviceStatusState {
  subscriptionKey: string | null;
  data: Device | null;
  error: Error | null;
}

/**
 * Escucha en tiempo real mediante `onSnapshot` el documento de estado de un dispositivo en Firestore.
 * Devuelve `data: null` cuando el documento aún no existe.
 */
export function useDeviceStatus(deviceId: string = DEFAULT_DEVICE_ID): UseDeviceStatusResult {
  const [retryCount, setRetryCount] = useState<number>(0);
  const subscriptionKey = `${deviceId}:${retryCount}`;

  const [state, setState] = useState<DeviceStatusState>({
    subscriptionKey: null,
    data: null,
    error: null,
  });

  const retry = useCallback(() => {
    setRetryCount((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const deviceRef = doc(db, 'devices', deviceId);

    const unsubscribe = onSnapshot(
      deviceRef,
      (snapshot) => {
        setState({
          subscriptionKey,
          data: snapshot.exists()
            ? {
                id: snapshot.id,
                ...(snapshot.data() as Omit<Device, 'id'>),
              }
            : null,
          error: null,
        });
      },
      (snapshotError) => {
        setState({
          subscriptionKey,
          data: null,
          error: snapshotError,
        });
      }
    );

    return () => {
      unsubscribe();
    };
  }, [deviceId, subscriptionKey]);

  const isLoading = state.subscriptionKey !== subscriptionKey;

  return {
    data: isLoading ? null : state.data,
    loading: isLoading,
    error: isLoading ? null : state.error,
    retry,
  };
}
```

---

### `src/hooks/useLatestReading.ts`

```tsx
import { useCallback, useEffect, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';

import { db } from '@/lib/firebase';
import type { Reading } from '@/types/firestore';

const DEFAULT_DEVICE_ID = 'esp32_platano_01';

export interface UseLatestReadingResult {
  data: Reading | null;
  loading: boolean;
  error: Error | null;
  retry: () => void;
}

interface LatestReadingState {
  subscriptionKey: string | null;
  data: Reading | null;
  error: Error | null;
}

/**
 * Escucha en tiempo real la última lectura de un dispositivo en la colección `readings`
 * usando `where` + `orderBy('timestamp', 'desc')` + `limit(1)`.
 */
export function useLatestReading(deviceId: string = DEFAULT_DEVICE_ID): UseLatestReadingResult {
  const [retryCount, setRetryCount] = useState<number>(0);
  const subscriptionKey = `${deviceId}:${retryCount}`;

  const [state, setState] = useState<LatestReadingState>({
    subscriptionKey: null,
    data: null,
    error: null,
  });

  const retry = useCallback(() => {
    setRetryCount((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const latestQuery = query(
      collection(db, 'readings'),
      where('deviceId', '==', deviceId),
      orderBy('timestamp', 'desc'),
      limit(1)
    );

    const unsubscribe = onSnapshot(
      latestQuery,
      (snapshot) => {
        const docSnap = snapshot.docs[0];
        setState({
          subscriptionKey,
          data: docSnap
            ? {
                id: docSnap.id,
                ...(docSnap.data() as Omit<Reading, 'id'>),
              }
            : null,
          error: null,
        });
      },
      (snapshotError) => {
        setState({
          subscriptionKey,
          data: null,
          error: snapshotError,
        });
      }
    );

    return () => {
      unsubscribe();
    };
  }, [deviceId, subscriptionKey]);

  const isLoading = state.subscriptionKey !== subscriptionKey;

  return {
    data: isLoading ? null : state.data,
    loading: isLoading,
    error: isLoading ? null : state.error,
    retry,
  };
}
```

---

### `src/hooks/useReadingsRange.ts`

```tsx
import { useCallback, useEffect, useState } from 'react';
import { collection, onSnapshot, orderBy, query, Timestamp, where } from 'firebase/firestore';

import { db } from '@/lib/firebase';
import type { Reading } from '@/types/firestore';

export type TimeRange = 'hoy' | 'semana' | 'mes';

const RANGE_DURATION_MS: Record<TimeRange, number> = {
  hoy: 24 * 60 * 60 * 1000,
  semana: 7 * 24 * 60 * 60 * 1000,
  mes: 30 * 24 * 60 * 60 * 1000,
};

export interface UseReadingsRangeResult {
  data: Reading[];
  loading: boolean;
  error: Error | null;
  retry: () => void;
}

interface ReadingsRangeState {
  subscriptionKey: string | null;
  data: Reading[];
  error: Error | null;
}

/**
 * Escucha en tiempo real las lecturas de `readings` dentro de un rango temporal (`hoy`, `semana`, `mes`)
 * ordenadas de forma ascendente por `timestamp`.
 */
export function useReadingsRange(range: TimeRange): UseReadingsRangeResult {
  const [retryCount, setRetryCount] = useState<number>(0);
  const subscriptionKey = `${range}:${retryCount}`;

  const [state, setState] = useState<ReadingsRangeState>({
    subscriptionKey: null,
    data: [],
    error: null,
  });

  const retry = useCallback(() => {
    setRetryCount((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const startTimestamp = Timestamp.fromMillis(Date.now() - RANGE_DURATION_MS[range]);

    const readingsQuery = query(
      collection(db, 'readings'),
      where('timestamp', '>=', startTimestamp),
      orderBy('timestamp', 'asc')
    );

    const unsubscribe = onSnapshot(
      readingsQuery,
      (snapshot) => {
        const readings: Reading[] = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...(docSnap.data() as Omit<Reading, 'id'>),
        }));

        setState({
          subscriptionKey,
          data: readings,
          error: null,
        });
      },
      (snapshotError) => {
        setState({
          subscriptionKey,
          data: [],
          error: snapshotError,
        });
      }
    );

    return () => {
      unsubscribe();
    };
  }, [range, subscriptionKey]);

  const isLoading = state.subscriptionKey !== subscriptionKey;

  return {
    data: isLoading ? [] : state.data,
    loading: isLoading,
    error: isLoading ? null : state.error,
    retry,
  };
}
```

---

### `src/hooks/useAlerts.ts`

```tsx
import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

import { db } from '@/lib/firebase';
import type { Alert } from '@/types/firestore';

export interface UseAlertsResult {
  data: Alert[];
  loading: boolean;
  error: Error | null;
  hasMore: boolean;
  retry: () => void;
  markAsRead: (alertId: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  loadMore: () => void;
  clearOldHistory: () => Promise<number>;
}

interface AlertsState {
  subscriptionKey: string | null;
  data: Alert[];
  hasMore: boolean;
  error: Error | null;
}

const DEFAULT_ACTIVE_LIMIT = 10;
const DEFAULT_HISTORY_LIMIT = 15;
const PAGE_INCREMENT = 15;
const PURGE_BATCH_LIMIT = 50;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Escucha en tiempo real las alertas filtradas por estado `leida` ordenadas cronológicamente,
 * con paginación controlada mediante limit(), marcado en lote y purga de historial antiguo.
 */
export function useAlerts(leida: boolean, initialLimit?: number): UseAlertsResult {
  const defaultLimit = initialLimit ?? (leida ? DEFAULT_HISTORY_LIMIT : DEFAULT_ACTIVE_LIMIT);
  const [currentLimit, setCurrentLimit] = useState<number>(defaultLimit);
  const [retryCount, setRetryCount] = useState<number>(0);

  const subscriptionKey = `${String(leida)}:${currentLimit}:${retryCount}`;

  const [state, setState] = useState<AlertsState>({
    subscriptionKey: null,
    data: [],
    hasMore: false,
    error: null,
  });

  const retry = useCallback(() => {
    setRetryCount((prev) => prev + 1);
  }, []);

  const loadMore = useCallback(() => {
    setCurrentLimit((prev) => prev + PAGE_INCREMENT);
  }, []);

  const markAsRead = useCallback(async (alertId: string) => {
    const alertRef = doc(db, 'alerts', alertId);
    await updateDoc(alertRef, { leida: true });
  }, []);

  const markAllAsRead = useCallback(async () => {
    if (state.data.length === 0) return;

    const batch = writeBatch(db);
    for (const alert of state.data) {
      if (alert.id) {
        const alertRef = doc(db, 'alerts', alert.id);
        batch.update(alertRef, { leida: true });
      }
    }
    await batch.commit();
  }, [state.data]);

  const clearOldHistory = useCallback(async (): Promise<number> => {
    const thirtyDaysAgoTimestamp = Timestamp.fromMillis(Date.now() - THIRTY_DAYS_MS);
    const oldAlertsQuery = query(
      collection(db, 'alerts'),
      where('leida', '==', true),
      where('timestamp', '<', thirtyDaysAgoTimestamp),
      limit(PURGE_BATCH_LIMIT)
    );

    const snapshot = await getDocs(oldAlertsQuery);
    if (snapshot.empty) return 0;

    const batch = writeBatch(db);
    snapshot.docs.forEach((docSnap) => {
      batch.delete(docSnap.ref);
    });

    await batch.commit();
    return snapshot.docs.length;
  }, []);

  useEffect(() => {
    const alertsQuery = query(
      collection(db, 'alerts'),
      where('leida', '==', leida),
      orderBy('timestamp', 'desc'),
      limit(currentLimit)
    );

    const unsubscribe = onSnapshot(
      alertsQuery,
      (snapshot) => {
        const alerts: Alert[] = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...(docSnap.data() as Omit<Alert, 'id'>),
        }));

        setState({
          subscriptionKey,
          data: alerts,
          hasMore: snapshot.docs.length >= currentLimit,
          error: null,
        });
      },
      (snapshotError) => {
        setState({
          subscriptionKey,
          data: [],
          hasMore: false,
          error: snapshotError,
        });
      }
    );

    return () => {
      unsubscribe();
    };
  }, [currentLimit, leida, subscriptionKey]);

  const isLoading = state.subscriptionKey !== subscriptionKey;

  return {
    data: isLoading ? [] : state.data,
    loading: isLoading,
    error: isLoading ? null : state.error,
    hasMore: isLoading ? false : state.hasMore,
    retry,
    markAsRead,
    markAllAsRead,
    loadMore,
    clearOldHistory,
  };
}
```

---

### `src/hooks/useLogs.ts`

```tsx
import { useCallback, useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  where,
} from 'firebase/firestore';

import { db } from '@/lib/firebase';
import type { Log } from '@/types/firestore';

export interface CreateLogInput {
  tipoLabor: string;
  cantidadObreros: number;
  nombresObreros: string;
  observaciones: string;
}

export interface UseLogsResult {
  data: Log[];
  loading: boolean;
  error: Error | null;
  retry: () => void;
  addLog: (input: CreateLogInput) => Promise<void>;
}

interface LogsState {
  subscriptionKey: string | null;
  data: Log[];
  error: Error | null;
}

function getDateKey(date: Date | null): string {
  if (!date) return 'all';
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

/**
 * Crea un nuevo registro en la colección `logs` usando `serverTimestamp()`.
 */
export async function createFieldLog(input: CreateLogInput): Promise<void> {
  await addDoc(collection(db, 'logs'), {
    tipoLabor: input.tipoLabor,
    cantidadObreros: input.cantidadObreros,
    nombresObreros: input.nombresObreros,
    observaciones: input.observaciones,
    timestamp: serverTimestamp(),
  });
}

/**
 * Escucha en tiempo real los registros de la colección `logs` ordenados cronológicamente
 * (opcionalmente filtrados por una fecha específica).
 */
export function useLogs(selectedDate: Date | null): UseLogsResult {
  const [retryCount, setRetryCount] = useState<number>(0);
  const dateKey = getDateKey(selectedDate);
  const subscriptionKey = `${dateKey}:${retryCount}`;

  const [state, setState] = useState<LogsState>({
    subscriptionKey: null,
    data: [],
    error: null,
  });

  const retry = useCallback(() => {
    setRetryCount((prev) => prev + 1);
  }, []);

  const addLog = useCallback(async (input: CreateLogInput) => {
    await createFieldLog(input);
  }, []);

  useEffect(() => {
    const logsRef = collection(db, 'logs');

    const logsQuery = selectedDate
      ? (() => {
          const year = selectedDate.getFullYear();
          const month = selectedDate.getMonth();
          const day = selectedDate.getDate();
          const startOfDay = Timestamp.fromDate(new Date(year, month, day, 0, 0, 0, 0));
          const endOfDay = Timestamp.fromDate(new Date(year, month, day, 23, 59, 59, 999));
          return query(
            logsRef,
            where('timestamp', '>=', startOfDay),
            where('timestamp', '<=', endOfDay),
            orderBy('timestamp', 'desc')
          );
        })()
      : query(logsRef, orderBy('timestamp', 'desc'));

    const unsubscribe = onSnapshot(
      logsQuery,
      (snapshot) => {
        const logs: Log[] = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...(docSnap.data() as Omit<Log, 'id'>),
        }));

        setState({
          subscriptionKey,
          data: logs,
          error: null,
        });
      },
      (snapshotError) => {
        setState({
          subscriptionKey,
          data: [],
          error: snapshotError,
        });
      }
    );

    return () => {
      unsubscribe();
    };
  }, [selectedDate, subscriptionKey]);

  const isLoading = state.subscriptionKey !== subscriptionKey;

  return {
    data: isLoading ? [] : state.data,
    loading: isLoading,
    error: isLoading ? null : state.error,
    retry,
    addLog,
  };
}
```

---

### `src/components/ui/GradientCard.tsx`

```tsx
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View, type ViewProps } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';

interface GradientCardProps extends ViewProps {
  gradient?: readonly [string, string];
  padding?: number;
}

export function GradientCard({
  children,
  style,
  gradient,
  padding = Spacing.four,
  ...rest
}: GradientCardProps) {
  const theme = useTheme();
  const isDark = useIsDark();
  const colors =
    gradient ??
    (isDark
      ? (['rgba(24,24,27,0.95)', 'rgba(24,24,27,0.75)'] as const)
      : (['#FFFFFF', '#FFFFFF'] as const));

  return (
    <View style={[styles.wrapper, theme.cardShadow, style]} {...rest}>
      <LinearGradient
        colors={colors as unknown as [string, string]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.card, { padding, borderColor: theme.border, borderWidth: 1 }]}>
        {children}
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { borderRadius: Radius['2xl'] },
  card: {
    borderRadius: Radius['2xl'],
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
});
```

---

### `src/components/ui/PulseDot.tsx`

```tsx
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

interface PulseDotProps {
  color: string;
  size?: number;
}

export function PulseDot({ color, size = 10 }: PulseDotProps) {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(0.6);

  useEffect(() => {
    scale.value = withRepeat(
      withTiming(2.2, { duration: 1600, easing: Easing.out(Easing.ease) }),
      -1,
      false
    );
    opacity.value = withRepeat(
      withTiming(0, { duration: 1600, easing: Easing.out(Easing.ease) }),
      -1,
      false
    );
  }, [scale, opacity]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <View style={[styles.wrap, { width: size * 2.4, height: size * 2.4 }]}>
      <Animated.View
        style={[
          styles.ring,
          { backgroundColor: color, width: size, height: size, borderRadius: size / 2 },
          animStyle,
        ]}
      />
      <View
        style={[
          styles.dot,
          { backgroundColor: color, width: size, height: size, borderRadius: size / 2 },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute' },
  dot: {},
});
```

---

### `src/components/ui/StatusPill.tsx`

```tsx
import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Fonts, Radius, Spacing } from '@/constants/theme';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface StatusPillProps {
  label: string;
  iconName: IoniconName;
  fg: string;
  bg: string;
}

export function StatusPill({ label, iconName, fg, bg }: StatusPillProps) {
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Ionicons name={iconName} size={13} color={fg} />
      <ThemedText style={[styles.label, { color: fg }]}>{label}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingVertical: 4,
    borderRadius: Radius.full,
    alignSelf: 'flex-start',
  },
  label: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 12,
    lineHeight: 16,
  },
});
```

---

### `src/components/ui/AnimatedNumber.tsx`

```tsx
import { useEffect } from 'react';
import { type StyleProp, StyleSheet, TextInput, type TextInputProps, type TextStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  suffix?: string;
  style?: StyleProp<TextStyle>;
  duration?: number;
}

export function AnimatedNumber({
  value,
  decimals = 1,
  suffix = '',
  style,
  duration = 800,
}: AnimatedNumberProps) {
  const animatedValue = useSharedValue(0);

  useEffect(() => {
    animatedValue.value = withTiming(value, {
      duration,
      easing: Easing.out(Easing.cubic),
    });
  }, [value, duration, animatedValue]);

  const animatedProps = useAnimatedProps(() => {
    const text = `${animatedValue.value.toFixed(decimals)}${suffix}`;
    return { text } as Partial<TextInputProps>;
  });

  return (
    <AnimatedTextInput
      underlineColorAndroid="transparent"
      editable={false}
      defaultValue={`${value.toFixed(decimals)}${suffix}`}
      animatedProps={animatedProps}
      style={[styles.text, style]}
    />
  );
}

const styles = StyleSheet.create({
  text: { padding: 0, margin: 0 },
});
```

---

### `src/components/ui/Skeleton.tsx`

```tsx
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface SkeletonProps {
  width?: ViewStyle['width'];
  height?: number;
  radius?: number;
}

export function Skeleton({ width = '100%', height = 16, radius = Radius.sm }: SkeletonProps) {
  const theme = useTheme();
  const translateX = useSharedValue(-200);

  useEffect(() => {
    translateX.value = withRepeat(
      withTiming(400, { duration: 1400, easing: Easing.inOut(Easing.ease) }),
      -1,
      false
    );
  }, [translateX]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <View
      style={[
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: theme.backgroundElement,
          overflow: 'hidden',
        },
      ]}>
      <Animated.View style={[StyleSheet.absoluteFill, animStyle]}>
        <LinearGradient
          colors={['transparent', 'rgba(255,255,255,0.15)', 'transparent']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
}
```

---

### `src/components/themed-text.tsx`

```tsx
import { StyleSheet, Text, type TextProps } from 'react-native';

import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type TextColorKey = 'text' | 'textSecondary' | 'textTertiary' | 'tint';

export type ThemedTextProps = TextProps & {
  type?: 'default' | 'title' | 'small' | 'smallBold' | 'subtitle' | 'link' | 'linkPrimary' | 'code';
  themeColor?: TextColorKey;
};

export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();

  return <Text style={[{ color: theme[themeColor ?? 'text'] }, styles[type], style]} {...rest} />;
}

const styles = StyleSheet.create({
  small: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    lineHeight: 20,
  },
  smallBold: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 14,
    lineHeight: 20,
  },
  default: {
    fontFamily: Fonts.sans,
    fontSize: 16,
    lineHeight: 24,
  },
  title: {
    fontFamily: Fonts.sansExtraBold,
    fontSize: 32,
    lineHeight: 38,
  },
  subtitle: {
    fontFamily: Fonts.sansBold,
    fontSize: 22,
    lineHeight: 28,
  },
  link: {
    fontFamily: Fonts.sansSemiBold,
    lineHeight: 24,
    fontSize: 14,
  },
  linkPrimary: {
    fontFamily: Fonts.sansSemiBold,
    lineHeight: 24,
    fontSize: 14,
  },
  code: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    lineHeight: 18,
  },
});
```

---

### `src/components/themed-view.tsx`

```tsx
import { View, type ViewProps } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

type BackgroundColorKey =
  | 'background'
  | 'backgroundElevated'
  | 'backgroundElement'
  | 'backgroundSelected';

export type ThemedViewProps = ViewProps & {
  type?: BackgroundColorKey;
};

export function ThemedView({ style, type, ...otherProps }: ThemedViewProps) {
  const theme = useTheme();

  return (
    <View style={[{ backgroundColor: theme[type ?? 'background'] }, style]} {...otherProps} />
  );
}
```

---

### `src/components/DeviceStatusHeader.tsx`

```tsx
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import type { Timestamp } from 'firebase/firestore';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { GradientCard } from '@/components/ui/GradientCard';
import { PulseDot } from '@/components/ui/PulseDot';
import { Skeleton } from '@/components/ui/Skeleton';
import { Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import type { Device } from '@/types/firestore';
import { triggerHaptic } from '@/utils/haptics';
import { formatTimeHHmm, isDeviceOnline } from '@/utils/sensorStatus';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const TELEMETRY_INTERVAL_MS = 5 * 60 * 1000; // 5 minutos (300,000 ms)
const RING_SIZE = 16;
const STROKE_WIDTH = 2;
const RADIUS = (RING_SIZE - STROKE_WIDTH) / 2; // 7
const CIRCUMFERENCE = 2 * Math.PI * RADIUS; // ~43.98

interface DeviceStatusHeaderProps {
  title: string;
  device: Device | null;
  loading: boolean;
  error: Error | null;
  nowMs: number;
  onRetry: () => void;
  lastReadingTimestamp?: Timestamp | null;
}

function getTimestampMillis(ts: Timestamp | null | undefined): number | null {
  if (!ts) return null;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts.toDate === 'function') return ts.toDate().getTime();
  return null;
}

interface TelemetryCountdownPillProps {
  lastReadingTimestamp?: Timestamp | null;
  online: boolean;
  lastSeenHHmm: string;
}

/**
 * Píldora de cuenta regresiva estilo Dynamic Island / Live Activity.
 * Maneja internamente su propio tick de 1 segundo para no re-renderizar pantallas completas.
 */
function TelemetryCountdownPill({
  lastReadingTimestamp,
  online,
  lastSeenHHmm,
}: TelemetryCountdownPillProps) {
  const theme = useTheme();
  const isDark = useIsDark();
  const [currentMs, setCurrentMs] = useState<number>(() => Date.now());

  const lastMs = getTimestampMillis(lastReadingTimestamp);
  const prevLastMsRef = useRef<number | null>(null);

  const pillScale = useSharedValue(1);
  const progressShared = useSharedValue(1);

  // Tick local de 1 segundo
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentMs(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Cálculo del tiempo restante y progreso normalizado (1.0 -> 0.0)
  const remainingMs =
    lastMs !== null
      ? Math.max(0, lastMs + TELEMETRY_INTERVAL_MS - currentMs)
      : null;

  const rawProgress =
    remainingMs !== null ? Math.min(1, Math.max(0, remainingMs / TELEMETRY_INTERVAL_MS)) : 0;

  // Actualizar animación fluida del anillo
  useEffect(() => {
    progressShared.set(
      withTiming(rawProgress, {
        duration: 900,
        easing: Easing.linear,
      })
    );
  }, [rawProgress, progressShared]);

  // Animación de destello / resorte cuando llega un nuevo paquete de Firestore
  useEffect(() => {
    if (lastMs !== null && prevLastMsRef.current !== null && lastMs !== prevLastMsRef.current) {
      pillScale.set(
        withSequence(
          withSpring(1.08, { damping: 10, stiffness: 280 }),
          withSpring(1, { damping: 14, stiffness: 200 })
        )
      );
    }
    prevLastMsRef.current = lastMs;
  }, [lastMs, pillScale]);

  const animatedCircleProps = useAnimatedProps(() => ({
    strokeDashoffset: CIRCUMFERENCE * (1 - progressShared.value),
  }));

  const pillAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pillScale.value }],
  }));

  // Formateo de MM:SS
  const totalSeconds = remainingMs !== null ? Math.ceil(remainingMs / 1000) : 0;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const formattedCountdown = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const ringBg = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.08)';

  return (
    <Animated.View
      style={[
        styles.countdownPill,
        {
          backgroundColor: theme.backgroundElement,
          borderColor: theme.borderSubtle,
        },
        pillAnimStyle,
      ]}>
      {online && remainingMs !== null ? (
        remainingMs > 0 ? (
          <>
            {/* Anillo circular de progreso de 16x16 */}
            <View style={styles.ringWrapper}>
              <Svg width={RING_SIZE} height={RING_SIZE} viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}>
                <Circle
                  cx={RING_SIZE / 2}
                  cy={RING_SIZE / 2}
                  r={RADIUS}
                  stroke={ringBg}
                  strokeWidth={STROKE_WIDTH}
                  fill="none"
                />
                <AnimatedCircle
                  cx={RING_SIZE / 2}
                  cy={RING_SIZE / 2}
                  r={RADIUS}
                  stroke={theme.tint}
                  strokeWidth={STROKE_WIDTH}
                  strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
                  animatedProps={animatedCircleProps}
                  strokeLinecap="round"
                  fill="none"
                  transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
                />
              </Svg>
            </View>

            {/* Texto tabular de cuenta regresiva */}
            <ThemedText style={[styles.countdownText, { color: theme.textSecondary }]}>
              {formattedCountdown}
            </ThemedText>
          </>
        ) : (
          /* Estado sincronizando al llegar a 00:00 */
          <View style={styles.syncingRow}>
            <PulseDot color={theme.tint} size={6} />
            <ThemedText style={[styles.syncingText, { color: theme.tint }]}>
              Sincronizando...
            </ThemedText>
          </View>
        )
      ) : (
        /* Estado desconectado o sin telemetría */
        <View style={styles.offlineRow}>
          <Ionicons name="time-outline" size={13} color={theme.textTertiary} />
          <ThemedText style={[styles.offlineText, { color: theme.textTertiary }]}>
            {lastSeenHHmm !== '--:--' ? `Última: ${lastSeenHHmm}` : 'Sin datos'}
          </ThemedText>
        </View>
      )}
    </Animated.View>
  );
}

/**
 * Cabecera del panel principal con título, chip, estado de conexión y cuenta regresiva Dynamic Island.
 */
export function DeviceStatusHeader({
  title,
  device,
  loading,
  error,
  nowMs,
  onRetry,
  lastReadingTimestamp,
}: DeviceStatusHeaderProps) {
  const router = useRouter();
  const theme = useTheme();
  const isDark = useIsDark();
  const online = device ? isDeviceOnline(device.lastSeen, nowMs) : false;
  const lastSeenHHmm = device ? formatTimeHHmm(device.lastSeen) : '--:--';

  const gearScale = useSharedValue(1);
  const gearRotate = useSharedValue(0);

  const gearAnimStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: gearScale.value },
      { rotate: `${gearRotate.value}deg` },
    ],
  }));

  const handleGearPressIn = () => {
    gearScale.set(withSpring(0.92, { damping: 14, stiffness: 260 }));
    gearRotate.set(withSpring(45, { damping: 14, stiffness: 260 }));
  };

  const handleGearPressOut = () => {
    gearScale.set(withSpring(1, { damping: 14, stiffness: 260 }));
    gearRotate.set(withSpring(0, { damping: 14, stiffness: 260 }));
  };

  const handleGearPress = () => {
    triggerHaptic('light');
    router.push('/configuracion');
  };

  const glassGradient = isDark
    ? (['rgba(24, 24, 27, 0.72)', 'rgba(17, 17, 19, 0.56)'] as const)
    : (['rgba(255, 255, 255, 0.82)', 'rgba(248, 250, 249, 0.65)'] as const);

  return (
    <GradientCard gradient={glassGradient} padding={Spacing.four}>
      <View style={styles.topRow}>
        <View style={styles.titleBlock}>
          <View style={styles.badgeRow}>
            <LinearGradient
              colors={theme.primaryGradient as unknown as [string, string]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.innerBadge}>
              <Ionicons name="hardware-chip-outline" size={12} color="#FFFFFF" />
              <ThemedText style={styles.innerBadgeText}>
                {device?.nombre ?? 'esp32_platano_01'}
              </ThemedText>
            </LinearGradient>
          </View>

          <ThemedText style={[styles.title, { color: theme.text }]}>{title}</ThemedText>
        </View>

        {/* Botón de Configuración con micro-interacción */}
        <Animated.View style={gearAnimStyle}>
          <Pressable
            accessibilityLabel="Configuración"
            onPressIn={handleGearPressIn}
            onPressOut={handleGearPressOut}
            onPress={handleGearPress}
            style={({ pressed }) => [
              styles.settingsButton,
              {
                backgroundColor: theme.backgroundElement,
                borderColor: theme.borderSubtle,
              },
              pressed && styles.pressed,
            ]}>
            <Ionicons name="settings-outline" size={20} color={theme.textSecondary} />
          </Pressable>
        </Animated.View>
      </View>

      {loading ? (
        <View style={styles.skeletonRow}>
          <Skeleton width={110} height={18} radius={Radius.full} />
          <Skeleton width={90} height={14} radius={Radius.sm} />
        </View>
      ) : (
        <View style={styles.statusRow}>
          {/* Indicador de conexión */}
          <View style={styles.statusIndicator}>
            <PulseDot color={online ? Palette.green500 : Palette.red500} size={9} />
            <ThemedText
              style={[
                styles.statusText,
                { color: online ? theme.tint : isDark ? Palette.red400 : Palette.red800 },
              ]}>
              {online ? 'En Línea' : 'Desconectado'}
            </ThemedText>
          </View>

          {/* Cápsula de cuenta regresiva en vivo estilo Live Activity */}
          <TelemetryCountdownPill
            lastReadingTimestamp={lastReadingTimestamp}
            online={online}
            lastSeenHHmm={lastSeenHHmm}
          />
        </View>
      )}

      {!loading && error && (
        <View style={styles.errorRow}>
          <ThemedText
            style={[styles.errorText, { color: isDark ? Palette.red400 : Palette.red800 }]}>
            Error de conexión: {error.message}
          </ThemedText>
          <Pressable
            onPress={onRetry}
            style={({ pressed }) => [styles.retryShadow, pressed && styles.pressed]}>
            <LinearGradient
              colors={theme.primaryGradient as unknown as [string, string]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.retryPill}>
              <Ionicons name="refresh-outline" size={14} color="#FFFFFF" />
              <ThemedText style={styles.retryText}>Reintentar</ThemedText>
            </LinearGradient>
          </Pressable>
        </View>
      )}
    </GradientCard>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  settingsButton: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
    gap: Spacing.two,
  },
  badgeRow: {
    flexDirection: 'row',
  },
  innerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  innerBadgeText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 11,
    lineHeight: 14,
    color: '#FFFFFF',
  },
  title: {
    fontFamily: Fonts.sansExtraBold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.4,
  },
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.three,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    marginTop: Spacing.three,
  },
  statusIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  statusText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 14,
    lineHeight: 18,
  },
  countdownPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.two,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  ringWrapper: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countdownText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.3,
    lineHeight: 16,
  },
  syncingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 2,
  },
  syncingText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 11.5,
    lineHeight: 16,
  },
  offlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 2,
  },
  offlineText: {
    fontFamily: Fonts.sans,
    fontSize: 11.5,
    lineHeight: 16,
  },
  errorRow: {
    marginTop: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    flexWrap: 'wrap',
  },
  errorText: {
    flex: 1,
    fontFamily: Fonts.sans,
    fontSize: 13,
    lineHeight: 18,
  },
  retryShadow: {
    borderRadius: Radius.full,
    shadowColor: Palette.green600,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  retryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.full,
  },
  retryText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 13,
    lineHeight: 16,
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.85,
  },
});
```

---

### `src/components/SensorCard.tsx`

```tsx
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { GradientCard } from '@/components/ui/GradientCard';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatusPill } from '@/components/ui/StatusPill';
import { Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import type { SensorBadgeStatus } from '@/utils/sensorStatus';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface SensorCardProps {
  title: string;
  iconName: IoniconName;
  iconColor: string;
  iconTintBg: string;
  value: number | null;
  unit: string;
  decimals?: number;
  status: SensorBadgeStatus | null;
  subtitle?: string | null;
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
}

/**
 * Tarjeta premium para mostrar una métrica agroclimática con AnimatedNumber, StatusPill y Skeleton.
 */
export function SensorCard({
  title,
  iconName,
  iconColor,
  iconTintBg,
  value,
  unit,
  decimals = 1,
  status,
  subtitle,
  loading,
  error,
  onRetry,
}: SensorCardProps) {
  const theme = useTheme();
  const isDark = useIsDark();

  const cardGradient = isDark
    ? ([Palette.ink800, Palette.ink900] as const)
    : (['#FFFFFF', Palette.snow100] as const);

  return (
    <GradientCard gradient={cardGradient} padding={Spacing.four}>
      <View style={styles.header}>
        <View style={[styles.iconCircle, { backgroundColor: iconTintBg }]}>
          <Ionicons name={iconName} size={24} color={iconColor} />
        </View>
        <ThemedText style={[styles.title, { color: theme.textSecondary }]}>{title}</ThemedText>
      </View>

      {loading && (
        <View style={styles.skeletonBlock}>
          <Skeleton width="45%" height={14} radius={Radius.sm} />
          <Skeleton width="60%" height={52} radius={Radius.md} />
          <Skeleton width="35%" height={14} radius={Radius.full} />
        </View>
      )}

      {!loading && error && (
        <View style={styles.stateContainer}>
          <ThemedText
            style={[styles.errorText, { color: isDark ? Palette.red400 : Palette.red800 }]}>
            No se pudo cargar: {error.message}
          </ThemedText>
          <Pressable
            onPress={onRetry}
            style={({ pressed }) => [styles.retryShadow, pressed && styles.pressed]}>
            <LinearGradient
              colors={theme.primaryGradient as unknown as [string, string]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.retryButton}>
              <Ionicons name="refresh-outline" size={14} color="#FFFFFF" />
              <ThemedText style={styles.retryButtonText}>Reintentar</ThemedText>
            </LinearGradient>
          </Pressable>
        </View>
      )}

      {!loading && !error && value === null && (
        <View style={styles.stateContainer}>
          <ThemedText style={[styles.emptyTitle, { color: theme.text }]}>
            Sin lecturas disponibles
          </ThemedText>
          <ThemedText style={[styles.emptySubtitle, { color: theme.textTertiary }]}>
            Esperando datos en la colección readings.
          </ThemedText>
        </View>
      )}

      {!loading && !error && value !== null && (
        <View style={styles.valueSection}>
          <View style={styles.numberRow}>
            <AnimatedNumber
              value={value}
              decimals={decimals}
              style={{
                fontFamily: Fonts.sansExtraBold,
                fontSize: 56,
                lineHeight: 62,
                letterSpacing: -1.5,
                color: theme.text,
              }}
            />
            <ThemedText style={[styles.unitText, { color: theme.textSecondary }]}>{unit}</ThemedText>
          </View>

          {status && (
            <StatusPill
              label={status.label}
              iconName={status.iconName}
              fg={status.fg}
              bg={status.bg}
            />
          )}

          {subtitle ? (
            <ThemedText style={[styles.subtitle, { color: theme.textTertiary }]}>
              {subtitle}
            </ThemedText>
          ) : null}
        </View>
      )}
    </GradientCard>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 14,
    lineHeight: 18,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  skeletonBlock: {
    marginTop: Spacing.three,
    gap: Spacing.three,
  },
  stateContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.four,
    gap: Spacing.two,
  },
  errorText: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  retryShadow: {
    borderRadius: Radius.full,
    shadowColor: Palette.green600,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    borderRadius: Radius.full,
  },
  retryButtonText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 14,
    lineHeight: 18,
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.85,
  },
  emptyTitle: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 16,
    lineHeight: 22,
  },
  emptySubtitle: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
  },
  valueSection: {
    marginTop: Spacing.three,
    gap: Spacing.two,
  },
  numberRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.one,
  },
  unitText: {
    fontFamily: Fonts.sansBold,
    fontSize: 32,
    lineHeight: 38,
  },
  subtitle: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    lineHeight: 16,
  },
});
```

---

### `src/components/SoilMoistureWaveCard.tsx`

```tsx
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { GradientCard } from '@/components/ui/GradientCard';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatusPill } from '@/components/ui/StatusPill';
import { Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import { triggerHaptic } from '@/utils/haptics';
import type { SensorBadgeStatus } from '@/utils/sensorStatus';

interface SoilMoistureWaveCardProps {
  value: number | null;
  status: SensorBadgeStatus | null;
  subtitle?: string | null;
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
}

const SPHERE_SIZE = 176;
const WAVE_WIDTH = 360;
const WAVE_HEIGHT = 260;
const WAVE_CYCLE_PX = 180;

/**
 * Obtiene los tonos de fluido líquido según los umbrales agronómicos del plátano.
 */
function getFluidTheme(humidity: number, isDark: boolean) {
  if (humidity < 35) {
    return {
      name: 'seco',
      label: '< 35% Seco',
      frontTop: '#F59E0B',
      frontBottom: '#B45309',
      backTop: '#FBBF24',
      backBottom: '#D97706',
      glow: 'rgba(245, 158, 11, 0.22)',
      sphereBorder: isDark ? 'rgba(245, 158, 11, 0.40)' : 'rgba(245, 158, 11, 0.35)',
      badgeBg: isDark ? 'rgba(245, 158, 11, 0.16)' : Palette.amber100,
      badgeText: isDark ? Palette.amber400 : Palette.amber800,
    };
  }

  if (humidity <= 65) {
    return {
      name: 'optimo',
      label: '35–65% Óptimo',
      frontTop: '#10B981',
      frontBottom: '#047857',
      backTop: '#34D399',
      backBottom: '#059669',
      glow: 'rgba(16, 185, 129, 0.22)',
      sphereBorder: isDark ? 'rgba(52, 211, 153, 0.40)' : 'rgba(16, 185, 129, 0.35)',
      badgeBg: isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.12)',
      badgeText: isDark ? Palette.green400 : Palette.green700,
    };
  }

  return {
    name: 'saturado',
    label: '> 65% Saturado',
    frontTop: '#0EA5E9',
    frontBottom: '#0369A1',
    backTop: '#38BDF8',
    backBottom: '#0284C7',
    glow: 'rgba(14, 165, 233, 0.24)',
    sphereBorder: isDark ? 'rgba(56, 189, 248, 0.40)' : 'rgba(14, 165, 233, 0.35)',
    badgeBg: isDark ? 'rgba(14, 165, 233, 0.16)' : Palette.sky100,
    badgeText: isDark ? Palette.sky400 : Palette.sky800,
  };
}

export function SoilMoistureWaveCard({
  value,
  status,
  subtitle,
  loading,
  error,
  onRetry,
}: SoilMoistureWaveCardProps) {
  const theme = useTheme();
  const isDark = useIsDark();

  const safeValue = value !== null ? Math.max(0, Math.min(100, value)) : 0;
  const fluid = getFluidTheme(safeValue, isDark);

  // Animaciones de ola en Reanimated
  const wave1TranslateX = useSharedValue(0);
  const wave2TranslateX = useSharedValue(-WAVE_CYCLE_PX);
  const waveTranslateY = useSharedValue(SPHERE_SIZE);
  const cardScale = useSharedValue(1);

  useEffect(() => {
    // Onda 1: bucle continuo a la izquierda
    wave1TranslateX.value = withRepeat(
      withTiming(-WAVE_CYCLE_PX, {
        duration: 2600,
        easing: Easing.linear,
      }),
      -1,
      false
    );

    // Onda 2: bucle continuo a velocidad diferente para efecto desfasado orgánico
    wave2TranslateX.value = withRepeat(
      withTiming(0, {
        duration: 3400,
        easing: Easing.linear,
      }),
      -1,
      false
    );
  }, [wave1TranslateX, wave2TranslateX]);

  // Actualizar altura de agua con física de resorte (spring)
  useEffect(() => {
    if (value === null) {
      waveTranslateY.value = withSpring(SPHERE_SIZE, { damping: 16, stiffness: 100 });
      return;
    }
    // Mapeo: 0% -> fondo (SPHERE_SIZE), 100% -> cima (-12)
    const targetY = SPHERE_SIZE - (safeValue / 100) * SPHERE_SIZE - 12;
    waveTranslateY.value = withSpring(targetY, {
      damping: 17,
      stiffness: 90,
    });
  }, [safeValue, value, waveTranslateY]);

  const wave1AnimStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: wave1TranslateX.value },
      { translateY: waveTranslateY.value },
    ],
  }));

  const wave2AnimStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: wave2TranslateX.value },
      { translateY: waveTranslateY.value + 4 },
    ],
  }));

  const cardAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: cardScale.value }],
  }));

  const handlePressIn = () => {
    cardScale.set(withSpring(0.985, { damping: 18, stiffness: 240 }));
    triggerHaptic('light');
  };

  const handlePressOut = () => {
    cardScale.set(withSpring(1, { damping: 18, stiffness: 240 }));
  };

  const cardGradient = isDark
    ? ([Palette.ink800, Palette.ink900] as const)
    : (['#FFFFFF', Palette.snow100] as const);

  return (
    <Animated.View style={cardAnimStyle}>
      <Pressable onPressIn={handlePressIn} onPressOut={handlePressOut}>
        <GradientCard gradient={cardGradient} padding={Spacing.four}>
          {/* Cabecera */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View
                style={[
                  styles.iconCircle,
                  {
                    backgroundColor: isDark
                      ? 'rgba(14, 165, 233, 0.16)'
                      : 'rgba(14, 165, 233, 0.10)',
                  },
                ]}>
                <Ionicons
                  name="water"
                  size={20}
                  color={isDark ? Palette.sky400 : Palette.sky500}
                />
              </View>
              <View>
                <ThemedText style={[styles.title, { color: theme.textSecondary }]}>
                  Humedad del Suelo
                </ThemedText>
                {subtitle && (
                  <ThemedText style={[styles.subtitle, { color: theme.textTertiary }]}>
                    {subtitle}
                  </ThemedText>
                )}
              </View>
            </View>

            {status && (
              <StatusPill
                label={status.label}
                iconName={status.iconName}
                fg={status.fg}
                bg={status.bg}
              />
            )}
          </View>

          {/* Estado de carga */}
          {loading && (
            <View style={styles.skeletonBlock}>
              <Skeleton width={SPHERE_SIZE} height={SPHERE_SIZE} radius={SPHERE_SIZE / 2} />
              <View style={styles.skeletonTextRow}>
                <Skeleton width="40%" height={16} radius={Radius.sm} />
                <Skeleton width="60%" height={12} radius={Radius.sm} />
              </View>
            </View>
          )}

          {/* Estado de error */}
          {!loading && error && (
            <View style={styles.stateContainer}>
              <ThemedText
                style={[styles.errorText, { color: isDark ? Palette.red400 : Palette.red800 }]}>
                No se pudo cargar la humedad: {error.message}
              </ThemedText>
              <Pressable
                onPress={onRetry}
                style={({ pressed }) => [styles.retryShadow, pressed && styles.pressed]}>
                <LinearGradient
                  colors={theme.primaryGradient as unknown as [string, string]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.retryButton}>
                  <Ionicons name="refresh-outline" size={14} color="#FFFFFF" />
                  <ThemedText style={styles.retryButtonText}>Reintentar</ThemedText>
                </LinearGradient>
              </Pressable>
            </View>
          )}

          {/* Estado vacío */}
          {!loading && !error && value === null && (
            <View style={styles.stateContainer}>
              <ThemedText style={[styles.emptyTitle, { color: theme.text }]}>
                Sin lecturas de humedad
              </ThemedText>
              <ThemedText style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
                Esperando telemetría del sensor en la colección readings.
              </ThemedText>
            </View>
          )}

          {/* Medidor visual inmersivo: Esfera líquida con doble ola */}
          {!loading && !error && value !== null && (
            <View style={styles.gaugeContainer}>
              {/* Esfera Frosted Glass */}
              <View
                style={[
                  styles.sphereContainer,
                  {
                    borderColor: fluid.sphereBorder,
                    backgroundColor: isDark
                      ? 'rgba(10, 10, 11, 0.45)'
                      : 'rgba(255, 255, 255, 0.55)',
                    shadowColor: fluid.frontTop,
                  },
                ]}>
                {/* ONDA TRASERA (Wave 2) */}
                <Animated.View style={[styles.waveAbsolute, wave2AnimStyle, { opacity: 0.45 }]}>
                  <Svg width={WAVE_WIDTH} height={WAVE_HEIGHT} viewBox={`0 0 ${WAVE_WIDTH} ${WAVE_HEIGHT}`}>
                    <Defs>
                      <SvgGradient id="waveBackGrad" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0" stopColor={fluid.backTop} stopOpacity="0.8" />
                        <Stop offset="1" stopColor={fluid.backBottom} stopOpacity="1" />
                      </SvgGradient>
                    </Defs>
                    {/* Curva sinusoidal desfasada */}
                    <Path
                      d={`M 0 16 C 45 0, 45 32, 90 16 C 135 0, 135 32, 180 16 C 225 0, 225 32, 270 16 C 315 0, 315 32, 360 16 L 360 ${WAVE_HEIGHT} L 0 ${WAVE_HEIGHT} Z`}
                      fill="url(#waveBackGrad)"
                    />
                  </Svg>
                </Animated.View>

                {/* ONDA DELANTERA (Wave 1) */}
                <Animated.View style={[styles.waveAbsolute, wave1AnimStyle, { opacity: 0.88 }]}>
                  <Svg width={WAVE_WIDTH} height={WAVE_HEIGHT} viewBox={`0 0 ${WAVE_WIDTH} ${WAVE_HEIGHT}`}>
                    <Defs>
                      <SvgGradient id="waveFrontGrad" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0" stopColor={fluid.frontTop} stopOpacity="0.92" />
                        <Stop offset="1" stopColor={fluid.frontBottom} stopOpacity="1" />
                      </SvgGradient>
                    </Defs>
                    {/* Curva sinusoidal principal */}
                    <Path
                      d={`M 0 16 C 45 32, 45 0, 90 16 C 135 32, 135 0, 180 16 C 225 32, 225 0, 270 16 C 315 32, 315 0, 360 16 L 360 ${WAVE_HEIGHT} L 0 ${WAVE_HEIGHT} Z`}
                      fill="url(#waveFrontGrad)"
                    />
                  </Svg>
                </Animated.View>

                {/* Reflejo glassmorphism superior */}
                <LinearGradient
                  colors={
                    isDark
                      ? ['rgba(255, 255, 255, 0.18)', 'rgba(255, 255, 255, 0.0)']
                      : ['rgba(255, 255, 255, 0.65)', 'rgba(255, 255, 255, 0.0)']
                  }
                  start={{ x: 0.2, y: 0 }}
                  end={{ x: 0.8, y: 0.8 }}
                  style={styles.glassReflection}
                  pointerEvents="none"
                />

                {/* Centro de lectura flotante con cápsula de alto contraste */}
                <View
                  style={[
                    styles.readingOverlay,
                    {
                      backgroundColor: isDark
                        ? 'rgba(17, 17, 19, 0.82)'
                        : 'rgba(255, 255, 255, 0.94)',
                      borderColor: isDark
                        ? 'rgba(255, 255, 255, 0.12)'
                        : theme.border,
                      shadowColor: '#000',
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: isDark ? 0.4 : 0.12,
                      shadowRadius: 6,
                      elevation: 3,
                    },
                  ]}>
                  <View style={styles.numberRow}>
                    <AnimatedNumber
                      value={safeValue}
                      decimals={1}
                      style={[
                        styles.numberText,
                        {
                          color: isDark ? Palette.ink50 : theme.text,
                        },
                      ]}
                    />
                    <ThemedText
                      style={[
                        styles.unitText,
                        { color: theme.textSecondary },
                      ]}>
                      %
                    </ThemedText>
                  </View>
                  <ThemedText style={[styles.captionText, { color: theme.textSecondary }]}>
                    Nivel Hídrico
                  </ThemedText>
                </View>
              </View>

              {/* Barra de umbrales agronómicos tipo semáforo */}
              <View style={styles.thresholdsRow}>
                <View
                  style={[
                    styles.thresholdChip,
                    fluid.name === 'seco' && [
                      styles.thresholdChipActive,
                      {
                        backgroundColor: isDark
                          ? 'rgba(245, 158, 11, 0.18)'
                          : Palette.amber100,
                        borderColor: Palette.amber500,
                      },
                    ],
                  ]}>
                  <ThemedText
                    style={[
                      styles.thresholdText,
                      {
                        color:
                          fluid.name === 'seco'
                            ? isDark
                              ? Palette.amber400
                              : Palette.amber800
                            : theme.textTertiary,
                        fontFamily: fluid.name === 'seco' ? Fonts.semiBold : Fonts.regular,
                      },
                    ]}>
                    {'< 35% Seco'}
                  </ThemedText>
                </View>

                <View
                  style={[
                    styles.thresholdChip,
                    fluid.name === 'optimo' && [
                      styles.thresholdChipActive,
                      {
                        backgroundColor: isDark
                          ? 'rgba(16, 185, 129, 0.18)'
                          : 'rgba(16, 185, 129, 0.12)',
                        borderColor: Palette.green500,
                      },
                    ],
                  ]}>
                  <ThemedText
                    style={[
                      styles.thresholdText,
                      {
                        color:
                          fluid.name === 'optimo'
                            ? isDark
                              ? Palette.green400
                              : Palette.green700
                            : theme.textTertiary,
                        fontFamily: fluid.name === 'optimo' ? Fonts.semiBold : Fonts.regular,
                      },
                    ]}>
                    35–65% Óptimo
                  </ThemedText>
                </View>

                <View
                  style={[
                    styles.thresholdChip,
                    fluid.name === 'saturado' && [
                      styles.thresholdChipActive,
                      {
                        backgroundColor: isDark
                          ? 'rgba(14, 165, 233, 0.18)'
                          : Palette.sky100,
                        borderColor: Palette.sky500,
                      },
                    ],
                  ]}>
                  <ThemedText
                    style={[
                      styles.thresholdText,
                      {
                        color:
                          fluid.name === 'saturado'
                            ? isDark
                              ? Palette.sky400
                              : Palette.sky800
                            : theme.textTertiary,
                        fontFamily: fluid.name === 'saturado' ? Fonts.semiBold : Fonts.regular,
                      },
                    ]}>
                    {'> 65% Saturado'}
                  </ThemedText>
                </View>
              </View>
            </View>
          )}
        </GradientCard>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.three,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 14.5,
  },
  subtitle: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    marginTop: 1,
  },
  gaugeContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.two,
  },
  sphereContainer: {
    width: SPHERE_SIZE,
    height: SPHERE_SIZE,
    borderRadius: SPHERE_SIZE / 2,
    borderWidth: 2,
    overflow: 'hidden',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 18,
    elevation: 6,
  },
  waveAbsolute: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: WAVE_WIDTH,
    height: WAVE_HEIGHT,
  },
  glassReflection: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: SPHERE_SIZE * 0.55,
    borderRadius: SPHERE_SIZE / 2,
  },
  readingOverlay: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    zIndex: 10,
  },
  numberRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
  },
  numberText: {
    fontFamily: Fonts.bold,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.5,
  },
  unitText: {
    fontFamily: Fonts.semiBold,
    fontSize: 18,
    lineHeight: 24,
  },
  captionText: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    letterSpacing: 0.2,
  },
  thresholdsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: Spacing.four,
    gap: Spacing.one,
  },
  thresholdChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  thresholdChipActive: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  thresholdText: {
    fontSize: 10.5,
    textAlign: 'center',
  },
  skeletonBlock: {
    alignItems: 'center',
    paddingVertical: Spacing.four,
    gap: Spacing.three,
  },
  skeletonTextRow: {
    width: '100%',
    alignItems: 'center',
    gap: Spacing.one,
  },
  stateContainer: {
    paddingVertical: Spacing.four,
    alignItems: 'center',
    gap: Spacing.two,
  },
  errorText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    textAlign: 'center',
  },
  retryShadow: {
    borderRadius: Radius.full,
    marginTop: Spacing.one,
  },
  pressed: {
    opacity: 0.85,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.full,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontFamily: Fonts.semiBold,
    fontSize: 12,
  },
  emptyTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
  },
  emptySubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    textAlign: 'center',
  },
});
```

---

### `src/components/ThermometerCard.tsx`

```tsx
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { GradientCard } from '@/components/ui/GradientCard';
import { PulseDot } from '@/components/ui/PulseDot';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatusPill } from '@/components/ui/StatusPill';
import { Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import { triggerHaptic } from '@/utils/haptics';
import type { SensorBadgeStatus } from '@/utils/sensorStatus';

interface ThermometerCardProps {
  value: number | null;
  status: SensorBadgeStatus | null;
  subtitle?: string | null;
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
}

const MIN_TEMP = 16;
const MAX_TEMP = 36;
const THRESHOLD_TEMP = 26;

export function ThermometerCard({
  value,
  status,
  subtitle,
  loading,
  error,
  onRetry,
}: ThermometerCardProps) {
  const theme = useTheme();
  const isDark = useIsDark();
  const [trackWidth, setTrackWidth] = useState(0);

  const safeTemp = value !== null ? Math.max(MIN_TEMP, Math.min(MAX_TEMP, value)) : 24;
  const isElevated = (value ?? 0) > THRESHOLD_TEMP;

  // Porcentaje dentro del rango (0 a 1)
  const tempRatio = (safeTemp - MIN_TEMP) / (MAX_TEMP - MIN_TEMP);

  const indicatorPos = useSharedValue(0.5);
  const cardScale = useSharedValue(1);

  useEffect(() => {
    indicatorPos.value = withSpring(tempRatio, {
      damping: 18,
      stiffness: 110,
    });
  }, [indicatorPos, tempRatio]);

  const indicatorAnimStyle = useAnimatedStyle(() => {
    const px = indicatorPos.value * Math.max(0, trackWidth - 24);
    return {
      transform: [{ translateX: px }],
    };
  });

  const cardAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: cardScale.value }],
  }));

  const handlePressIn = () => {
    cardScale.set(withSpring(0.985, { damping: 18, stiffness: 240 }));
    triggerHaptic('light');
  };

  const handlePressOut = () => {
    cardScale.set(withSpring(1, { damping: 18, stiffness: 240 }));
  };

  const handleTrackLayout = (e: LayoutChangeEvent) => {
    setTrackWidth(e.nativeEvent.layout.width);
  };

  const cardGradient = isDark
    ? ([Palette.ink800, Palette.ink900] as const)
    : (['#FFFFFF', Palette.snow100] as const);

  const activeColor = isElevated ? Palette.red500 : Palette.green500;

  return (
    <Animated.View style={cardAnimStyle}>
      <Pressable onPressIn={handlePressIn} onPressOut={handlePressOut}>
        <GradientCard gradient={cardGradient} padding={Spacing.four}>
          {/* Cabecera */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View
                style={[
                  styles.iconCircle,
                  {
                    backgroundColor: isElevated
                      ? isDark
                        ? 'rgba(239, 68, 68, 0.16)'
                        : 'rgba(239, 68, 68, 0.12)'
                      : isDark
                        ? 'rgba(16, 185, 129, 0.16)'
                        : 'rgba(16, 185, 129, 0.12)',
                  },
                ]}>
                <Ionicons
                  name={isElevated ? 'thermometer' : 'thermometer-outline'}
                  size={20}
                  color={isElevated ? Palette.red500 : isDark ? Palette.green400 : Palette.green600}
                />
              </View>
              <View>
                <ThemedText style={[styles.title, { color: theme.textSecondary }]}>
                  Temperatura Ambiental
                </ThemedText>
                {subtitle && (
                  <ThemedText style={[styles.subtitle, { color: theme.textTertiary }]}>
                    {subtitle}
                  </ThemedText>
                )}
              </View>
            </View>

            {status && (
              <StatusPill
                label={status.label}
                iconName={status.iconName}
                fg={status.fg}
                bg={status.bg}
              />
            )}
          </View>

          {/* Skeleton de carga */}
          {loading && (
            <View style={styles.skeletonBlock}>
              <Skeleton width="45%" height={48} radius={Radius.md} />
              <Skeleton width="100%" height={16} radius={Radius.full} />
              <Skeleton width="80%" height={12} radius={Radius.sm} />
            </View>
          )}

          {/* Error */}
          {!loading && error && (
            <View style={styles.stateContainer}>
              <ThemedText
                style={[styles.errorText, { color: isDark ? Palette.red400 : Palette.red800 }]}>
                No se pudo cargar la temperatura: {error.message}
              </ThemedText>
              <Pressable
                onPress={onRetry}
                style={({ pressed }) => [styles.retryShadow, pressed && styles.pressed]}>
                <LinearGradient
                  colors={theme.primaryGradient as unknown as [string, string]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.retryButton}>
                  <Ionicons name="refresh-outline" size={14} color="#FFFFFF" />
                  <ThemedText style={styles.retryButtonText}>Reintentar</ThemedText>
                </LinearGradient>
              </Pressable>
            </View>
          )}

          {/* Vacío */}
          {!loading && !error && value === null && (
            <View style={styles.stateContainer}>
              <ThemedText style={[styles.emptyTitle, { color: theme.text }]}>
                Sin lecturas de temperatura
              </ThemedText>
              <ThemedText style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
                Esperando datos del microcontrolador en readings.
              </ThemedText>
            </View>
          )}

          {/* Contenido con Termómetro Gradiente Dinámico */}
          {!loading && !error && value !== null && (
            <View style={styles.content}>
              {/* Valor grande */}
              <View style={styles.valueRow}>
                <View style={styles.numberRow}>
                  <AnimatedNumber
                    value={value}
                    decimals={1}
                    style={[
                      styles.valueNumber,
                      { color: isElevated ? (isDark ? Palette.red400 : Palette.red800) : theme.text },
                    ]}
                  />
                  <ThemedText style={[styles.valueUnit, { color: theme.textSecondary }]}>
                    °C
                  </ThemedText>
                </View>

                <View
                  style={[
                    styles.adviceBadge,
                    {
                      backgroundColor: isElevated
                        ? isDark
                          ? 'rgba(239, 68, 68, 0.15)'
                          : 'rgba(239, 68, 68, 0.10)'
                        : isDark
                          ? 'rgba(16, 185, 129, 0.14)'
                          : 'rgba(16, 185, 129, 0.08)',
                      borderColor: isElevated
                        ? isDark
                          ? 'rgba(239, 68, 68, 0.3)'
                          : 'rgba(239, 68, 68, 0.2)'
                        : isDark
                          ? 'rgba(16, 185, 129, 0.3)'
                          : 'rgba(16, 185, 129, 0.2)',
                    },
                  ]}>
                  <ThemedText
                    style={[
                      styles.adviceText,
                      {
                        color: isElevated
                          ? isDark
                            ? Palette.red400
                            : Palette.red800
                          : isDark
                            ? Palette.green400
                            : Palette.green700,
                      },
                    ]}>
                    {isElevated ? 'Estrés Térmico Activo' : 'Rango Fisiológico Estable'}
                  </ThemedText>
                </View>
              </View>

              {/* Barra de Gradiente Térmico */}
              <View style={styles.trackWrapper} onLayout={handleTrackLayout}>
                {/* Fondo Gradiente: Verde -> Ámbar -> Rojo */}
                <LinearGradient
                  colors={[
                    '#10B981', // 16°C
                    '#34D399', // 20°C
                    '#FBBF24', // 24°C
                    '#F59E0B', // 26°C (umbral)
                    '#EF4444', // 30°C
                    '#B91C1C', // 36°C
                  ]}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={styles.gradientTrack}
                />

                {/* Línea del umbral crítico en 26°C (50% de la barra) */}
                <View style={styles.thresholdMarkerLine} pointerEvents="none" />

                {/* Indicador pulsante deslizante */}
                {trackWidth > 0 && (
                  <Animated.View style={[styles.indicatorWrapper, indicatorAnimStyle]}>
                    <View
                      style={[
                        styles.indicatorThumb,
                        {
                          borderColor: activeColor,
                          backgroundColor: isDark ? Palette.ink900 : '#FFFFFF',
                          shadowColor: activeColor,
                        },
                      ]}>
                      <PulseDot color={activeColor} size={8} />
                    </View>
                  </Animated.View>
                )}
              </View>

              {/* Escala y Etiquetas de Referencia */}
              <View style={styles.scaleRow}>
                <ThemedText style={[styles.scaleLabel, { color: theme.textTertiary }]}>
                  {MIN_TEMP}°C
                </ThemedText>
                <ThemedText style={[styles.scaleLabel, { color: theme.textTertiary }]}>
                  22°C
                </ThemedText>
                <View style={styles.thresholdLabelBlock}>
                  <ThemedText
                    style={[
                      styles.scaleLabelBold,
                      { color: isDark ? Palette.red400 : Palette.red800 },
                    ]}>
                    26°C Límite
                  </ThemedText>
                </View>
                <ThemedText style={[styles.scaleLabel, { color: theme.textTertiary }]}>
                  {MAX_TEMP}°C
                </ThemedText>
              </View>
            </View>
          )}
        </GradientCard>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.three,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 14.5,
  },
  subtitle: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    marginTop: 1,
  },
  content: {
    gap: Spacing.three,
    marginTop: Spacing.one,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  numberRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  valueNumber: {
    fontFamily: Fonts.bold,
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -0.5,
  },
  valueUnit: {
    fontFamily: Fonts.semiBold,
    fontSize: 22,
    lineHeight: 28,
  },
  adviceBadge: {
    paddingHorizontal: Spacing.two,
    paddingVertical: 5,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  adviceText: {
    fontFamily: Fonts.medium,
    fontSize: 11.5,
  },
  trackWrapper: {
    height: 26,
    justifyContent: 'center',
    position: 'relative',
    marginVertical: Spacing.one,
  },
  gradientTrack: {
    height: 12,
    borderRadius: 6,
    width: '100%',
  },
  thresholdMarkerLine: {
    position: 'absolute',
    left: '50%',
    top: 4,
    bottom: 4,
    width: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderRadius: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 2,
  },
  indicatorWrapper: {
    position: 'absolute',
    left: 0,
    top: 1,
    zIndex: 10,
  },
  indicatorThumb: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 5,
    elevation: 4,
  },
  scaleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  scaleLabel: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 11.5,
  },
  thresholdLabelBlock: {
    alignItems: 'center',
  },
  scaleLabelBold: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
  },
  skeletonBlock: {
    gap: Spacing.three,
    paddingVertical: Spacing.two,
  },
  stateContainer: {
    paddingVertical: Spacing.four,
    alignItems: 'center',
    gap: Spacing.two,
  },
  errorText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    textAlign: 'center',
  },
  retryShadow: {
    borderRadius: Radius.full,
    marginTop: Spacing.one,
  },
  pressed: {
    opacity: 0.85,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.full,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontFamily: Fonts.semiBold,
    fontSize: 12,
  },
  emptyTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
  },
  emptySubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    textAlign: 'center',
  },
});
```

---

### `src/components/RangeSelector.tsx`

```tsx
import { useEffect, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import type { TimeRange } from '@/hooks/useReadingsRange';
import { useTheme } from '@/hooks/use-theme';

interface RangeOption {
  value: TimeRange;
  label: string;
}

const RANGE_OPTIONS: RangeOption[] = [
  { value: 'hoy', label: 'Hoy' },
  { value: 'semana', label: 'Semana' },
  { value: 'mes', label: 'Mes' },
];

interface RangeSelectorProps {
  selectedRange: TimeRange;
  onSelectRange: (range: TimeRange) => void;
}

/**
 * Selector segmentado con indicador animado deslizante (`withSpring`).
 */
export function RangeSelector({ selectedRange, onSelectRange }: RangeSelectorProps) {
  const theme = useTheme();
  const [containerWidth, setContainerWidth] = useState(0);

  const selectedIndex = Math.max(
    0,
    RANGE_OPTIONS.findIndex((option) => option.value === selectedRange)
  );
  const innerWidth = Math.max(0, containerWidth - Spacing.one * 2);
  const tabWidth = innerWidth / RANGE_OPTIONS.length;

  const translateX = useSharedValue(0);

  useEffect(() => {
    if (tabWidth > 0) {
      translateX.value = withSpring(selectedIndex * tabWidth, {
        damping: 18,
        stiffness: 180,
      });
    }
  }, [selectedIndex, tabWidth, translateX]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const handleLayout = (event: LayoutChangeEvent) => {
    setContainerWidth(event.nativeEvent.layout.width);
  };

  return (
    <View
      onLayout={handleLayout}
      style={[
        styles.container,
        {
          backgroundColor: theme.backgroundElement,
          borderColor: theme.borderSubtle,
        },
      ]}>
      {tabWidth > 0 && (
        <Animated.View
          style={[
            styles.indicator,
            {
              width: tabWidth,
              backgroundColor: theme.tint,
            },
            indicatorStyle,
          ]}
        />
      )}

      <View style={styles.row}>
        {RANGE_OPTIONS.map((option) => {
          const isSelected = option.value === selectedRange;
          return (
            <Pressable
              key={option.value}
              onPress={() => onSelectRange(option.value)}
              style={styles.button}>
              <ThemedText
                style={[
                  styles.label,
                  { color: isSelected ? '#FFFFFF' : theme.textSecondary },
                ]}>
                {option.label}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.one,
    borderRadius: Radius.full,
    borderWidth: 1,
    position: 'relative',
  },
  indicator: {
    position: 'absolute',
    top: Spacing.one,
    bottom: Spacing.one,
    left: Spacing.one,
    borderRadius: Radius.full,
  },
  row: {
    flexDirection: 'row',
  },
  button: {
    flex: 1,
    paddingVertical: Spacing.two,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 14,
    lineHeight: 18,
  },
});
```

---

### `src/components/MetricChartCard.tsx`

```tsx
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';

import { ThemedText } from '@/components/themed-text';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { GradientCard } from '@/components/ui/GradientCard';
import { Skeleton } from '@/components/ui/Skeleton';
import { Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import type { ChartDataPoint } from '@/utils/readingsAggregation';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface MetricChartCardProps {
  title: string;
  unit: string;
  iconName: IoniconName;
  accentColor: string;
  iconTintBg: string;
  data: ChartDataPoint[];
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
  maxValue?: number;
}

/**
 * Tarjeta con gráfico de área/línea (`react-native-gifted-charts`), AnimatedNumber y Skeleton.
 */
export function MetricChartCard({
  title,
  unit,
  iconName,
  accentColor,
  iconTintBg,
  data,
  loading,
  error,
  onRetry,
  maxValue,
}: MetricChartCardProps) {
  const theme = useTheme();
  const isDark = useIsDark();
  const { width: windowWidth } = useWindowDimensions();
  const chartWidth = Math.max(200, windowWidth - 116);
  const latestPoint = data.length > 0 ? data[data.length - 1] : null;

  return (
    <GradientCard padding={Spacing.four}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={[styles.iconCircle, { backgroundColor: iconTintBg }]}>
            <Ionicons name={iconName} size={20} color={accentColor} />
          </View>
          <ThemedText style={[styles.title, { color: theme.text }]}>{title}</ThemedText>
        </View>

        {!loading && !error && latestPoint && (
          <View style={styles.currentValueRow}>
            <AnimatedNumber
              value={latestPoint.value}
              decimals={1}
              suffix={unit}
              style={{
                fontFamily: Fonts.sansExtraBold,
                fontSize: 22,
                lineHeight: 26,
                color: accentColor,
              }}
            />
          </View>
        )}
      </View>

      {loading && (
        <View style={styles.skeletonContainer}>
          <Skeleton width="40%" height={14} radius={Radius.sm} />
          <Skeleton width="100%" height={190} radius={Radius.lg} />
        </View>
      )}

      {!loading && error && (
        <View style={styles.stateContainer}>
          <ThemedText
            style={[styles.errorText, { color: isDark ? Palette.red400 : Palette.red800 }]}>
            Error al consultar historial: {error.message}
          </ThemedText>
          <Pressable
            onPress={onRetry}
            style={({ pressed }) => [styles.retryShadow, pressed && styles.pressed]}>
            <LinearGradient
              colors={theme.primaryGradient as unknown as [string, string]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.retryButton}>
              <Ionicons name="refresh-outline" size={14} color="#FFFFFF" />
              <ThemedText style={styles.retryText}>Reintentar</ThemedText>
            </LinearGradient>
          </Pressable>
        </View>
      )}

      {!loading && !error && data.length === 0 && (
        <View style={styles.stateContainer}>
          <ThemedText style={[styles.emptyTitle, { color: theme.text }]}>Sin datos</ThemedText>
          <ThemedText style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
            No hay lecturas registradas para el rango seleccionado.
          </ThemedText>
        </View>
      )}

      {!loading && !error && data.length > 0 && (
        <View style={styles.chartWrapper}>
          <LineChart
            data={data}
            width={chartWidth}
            height={190}
            areaChart
            curved
            isAnimated
            color={accentColor}
            thickness={3}
            dataPointsColor={accentColor}
            dataPointsRadius={4}
            startFillColor={accentColor}
            endFillColor={accentColor}
            startOpacity={0.25}
            endOpacity={0.02}
            spacing={44}
            initialSpacing={16}
            endSpacing={16}
            maxValue={maxValue}
            noOfSections={4}
            yAxisLabelWidth={44}
            yAxisLabelSuffix={unit}
            yAxisTextStyle={{
              fontFamily: Fonts.sansSemiBold,
              color: theme.textSecondary,
              fontSize: 11,
            }}
            xAxisLabelTextStyle={{
              fontFamily: Fonts.sansSemiBold,
              color: theme.textSecondary,
              fontSize: 11,
            }}
            rulesColor={theme.border}
            xAxisColor="transparent"
            yAxisColor="transparent"
            showFractionalValues={false}
          />
        </View>
      )}
    </GradientCard>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    flexShrink: 1,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 16,
    lineHeight: 22,
  },
  currentValueRow: {
    alignItems: 'flex-end',
  },
  skeletonContainer: {
    marginTop: Spacing.three,
    gap: Spacing.two,
  },
  stateContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.four,
    gap: Spacing.two,
  },
  emptyTitle: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 16,
    lineHeight: 22,
  },
  emptySubtitle: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
  },
  errorText: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  retryShadow: {
    borderRadius: Radius.full,
    shadowColor: Palette.green600,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    borderRadius: Radius.full,
  },
  retryText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 14,
    lineHeight: 18,
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.85,
  },
  chartWrapper: {
    marginTop: Spacing.three,
    overflow: 'hidden',
  },
});
```

---

### `src/components/AlertCard.tsx`

```tsx
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import type { Timestamp } from 'firebase/firestore';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  FadeInDown,
  FadeOutRight,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { PulseDot } from '@/components/ui/PulseDot';
import { StatusPill } from '@/components/ui/StatusPill';
import { Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import type { Alert, AlertSeverity, AlertType } from '@/types/firestore';
import { triggerHaptic } from '@/utils/haptics';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const ALERT_TYPE_TITLES: Record<AlertType, string> = {
  hongo: 'Riesgo de Hongo',
  estres_hidrico: 'Estrés Hídrico',
};

function getAlertIcon(tipo: AlertType): IoniconName {
  switch (tipo) {
    case 'estres_hidrico':
      return 'water-outline';
    case 'hongo':
      return 'bug-outline';
    default:
      return 'warning-outline';
  }
}

function formatAlertTime(timestamp?: Timestamp | null): string {
  if (!timestamp || typeof timestamp.toDate !== 'function') return 'Sin fecha';
  const date = timestamp.toDate();
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return 'Hace un momento';
  if (diffMins < 60) return `Hace ${diffMins} min`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `Hace ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Ayer';
  if (diffDays < 7) return `Hace ${diffDays} d`;
  return date.toLocaleDateString(undefined, { day: '2-digit', month: 'short' });
}

interface SeverityStyle {
  label: string;
  accentColor: string;
  titleColor: string;
  cardGradient: readonly [string, string];
  cardBorder: string;
  iconBg: string;
  pillBg: string;
  pillFg: string;
  recommendationBg: string;
  recommendationBorder: string;
  buttonGradient: readonly [string, string];
}

function getSeverityStyle(severidad: AlertSeverity, isDark: boolean, isLeida: boolean): SeverityStyle {
  if (severidad === 'critica') {
    return {
      label: 'Crítica',
      accentColor: Palette.red500,
      titleColor: isDark ? Palette.red400 : Palette.red800,
      cardGradient: isLeida
        ? isDark
          ? [Palette.ink800, Palette.ink900] as const
          : (['#FFFFFF', Palette.snow100] as const)
        : isDark
          ? (['rgba(35, 14, 18, 0.92)', 'rgba(22, 10, 12, 0.95)'] as const)
          : (['#FFF5F5', '#FEE2E2'] as const),
      cardBorder: isLeida
        ? isDark
          ? 'rgba(255, 255, 255, 0.06)'
          : 'rgba(0, 0, 0, 0.06)'
        : isDark
          ? 'rgba(239, 68, 68, 0.32)'
          : 'rgba(239, 68, 68, 0.25)',
      iconBg: isDark ? 'rgba(239, 68, 68, 0.20)' : 'rgba(239, 68, 68, 0.15)',
      pillBg: isDark ? 'rgba(239, 68, 68, 0.22)' : Palette.red100,
      pillFg: isDark ? Palette.red400 : Palette.red800,
      recommendationBg: isDark ? 'rgba(0, 0, 0, 0.35)' : 'rgba(255, 255, 255, 0.75)',
      recommendationBorder: isDark ? 'rgba(239, 68, 68, 0.25)' : 'rgba(239, 68, 68, 0.18)',
      buttonGradient: ['#EF4444', '#DC2626'] as const,
    };
  }

  return {
    label: 'Preventiva',
    accentColor: Palette.amber500,
    titleColor: isDark ? Palette.amber400 : Palette.amber800,
    cardGradient: isLeida
      ? isDark
        ? [Palette.ink800, Palette.ink900] as const
        : (['#FFFFFF', Palette.snow100] as const)
      : isDark
        ? (['rgba(34, 24, 12, 0.92)', 'rgba(22, 16, 10, 0.95)'] as const)
        : (['#FFFDF5', '#FEF3C7'] as const),
    cardBorder: isLeida
      ? isDark
        ? 'rgba(255, 255, 255, 0.06)'
        : 'rgba(0, 0, 0, 0.06)'
      : isDark
        ? 'rgba(245, 158, 11, 0.32)'
        : 'rgba(245, 158, 11, 0.25)',
    iconBg: isDark ? 'rgba(245, 158, 11, 0.20)' : 'rgba(245, 158, 11, 0.15)',
    pillBg: isDark ? 'rgba(245, 158, 11, 0.22)' : Palette.amber100,
    pillFg: isDark ? Palette.amber400 : Palette.amber800,
    recommendationBg: isDark ? 'rgba(0, 0, 0, 0.35)' : 'rgba(255, 255, 255, 0.75)',
    recommendationBorder: isDark ? 'rgba(245, 158, 11, 0.25)' : 'rgba(245, 158, 11, 0.18)',
    buttonGradient: ['#F59E0B', '#D97706'] as const,
  };
}

interface AlertCardProps {
  alert: Alert;
  onMarkAsRead?: (alertId: string) => void;
  isUpdating?: boolean;
}

/**
 * Tarjeta premium de alerta fitosanitaria con glassmorphism, micro-interacciones,
 * barra lateral de acento y transiciones fluidas de entrada/salida.
 */
export function AlertCard({ alert, onMarkAsRead, isUpdating = false }: AlertCardProps) {
  const theme = useTheme();
  const isDark = useIsDark();
  const palette = getSeverityStyle(alert.severidad, isDark, alert.leida);

  const title = ALERT_TYPE_TITLES[alert.tipo] ?? alert.tipo;
  const iconName = getAlertIcon(alert.tipo);
  const timeLabel = formatAlertTime(alert.timestamp);

  const buttonScale = useSharedValue(1);

  const buttonAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: buttonScale.value }],
  }));

  const handlePressIn = () => {
    buttonScale.set(withSpring(0.96, { damping: 14, stiffness: 260 }));
  };

  const handlePressOut = () => {
    buttonScale.set(withSpring(1, { damping: 14, stiffness: 260 }));
  };

  const handleMarkRead = () => {
    if (alert.id && onMarkAsRead) {
      triggerHaptic('success');
      onMarkAsRead(alert.id);
    }
  };

  return (
    <Animated.View
      entering={FadeInDown.duration(280)}
      exiting={FadeOutRight.duration(260)}
      layout={LinearTransition.springify().damping(18).stiffness(160)}
      style={[
        styles.wrapper,
        theme.cardShadow,
        alert.leida && styles.archivedWrapper,
      ]}>
      <LinearGradient
        colors={palette.cardGradient as unknown as [string, string]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.card,
          {
            borderColor: palette.cardBorder,
          },
        ]}>
        {/* Barra lateral izquierda de acento de 4px */}
        <View style={[styles.leftAccentBar, { backgroundColor: palette.accentColor }]} />

        {/* Fila superior: Icono contextual + Título + StatusPill + PulseDot */}
        <View style={styles.headerRow}>
          <View style={styles.titleBlock}>
            <View style={[styles.iconCircle, { backgroundColor: palette.iconBg }]}>
              <Ionicons name={iconName} size={20} color={palette.accentColor} />
            </View>

            <View style={styles.titleMeta}>
              <View style={styles.titleWithPulse}>
                <ThemedText style={[styles.title, { color: palette.titleColor }]}>
                  {title}
                </ThemedText>
                {!alert.leida && (
                  <PulseDot color={palette.accentColor} size={7} />
                )}
              </View>
              <ThemedText style={[styles.dateText, { color: theme.textTertiary }]}>
                {timeLabel}
              </ThemedText>
            </View>
          </View>

          <StatusPill
            label={palette.label}
            iconName={alert.severidad === 'critica' ? 'alert-circle' : 'warning'}
            fg={palette.pillFg}
            bg={palette.pillBg}
          />
        </View>

        {/* Descripción técnica */}
        <ThemedText style={[styles.description, { color: theme.text }]}>
          {alert.descripcion}
        </ThemedText>

        {/* Contenedor tipo "Protocolo Sugerido / Acción Recomendada" */}
        <View
          style={[
            styles.protocolBox,
            {
              backgroundColor: palette.recommendationBg,
              borderColor: palette.recommendationBorder,
            },
          ]}>
          <View style={styles.protocolHeader}>
            <Ionicons
              name="checkmark-done-circle-outline"
              size={15}
              color={palette.accentColor}
            />
            <ThemedText style={[styles.protocolTitle, { color: palette.titleColor }]}>
              Acción recomendada
            </ThemedText>
          </View>
          <ThemedText style={[styles.protocolText, { color: theme.textSecondary }]}>
            {alert.recomendacion}
          </ThemedText>
        </View>

        {/* Botón de acción con gradiente y escala elástica */}
        {!alert.leida && alert.id && onMarkAsRead && (
          <Animated.View style={buttonAnimStyle}>
            <Pressable
              disabled={isUpdating}
              onPressIn={handlePressIn}
              onPressOut={handlePressOut}
              onPress={handleMarkRead}
              style={({ pressed }) => [
                styles.actionPressable,
                (pressed || isUpdating) && styles.actionDisabled,
              ]}>
              <LinearGradient
                colors={palette.buttonGradient as unknown as [string, string]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={[
                  styles.actionGradientButton,
                  { shadowColor: palette.accentColor },
                ]}>
                <Ionicons name="checkmark-circle-outline" size={17} color="#FFFFFF" />
                <ThemedText style={styles.actionButtonText}>
                  {isUpdating ? 'Actualizando...' : 'Marcar como leída'}
                </ThemedText>
              </LinearGradient>
            </Pressable>
          </Animated.View>
        )}
      </LinearGradient>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: Radius['2xl'],
    position: 'relative',
  },
  archivedWrapper: {
    opacity: 0.86,
  },
  card: {
    padding: Spacing.four,
    paddingLeft: Spacing.four + 4,
    borderRadius: Radius['2xl'],
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
    gap: Spacing.three,
  },
  leftAccentBar: {
    position: 'absolute',
    left: 0,
    top: 14,
    bottom: 14,
    width: 4,
    borderRadius: Radius.full,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  titleBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    flex: 1,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleMeta: {
    flex: 1,
    gap: 2,
  },
  titleWithPulse: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontFamily: Fonts.sansBold,
    fontSize: 15,
    lineHeight: 20,
  },
  dateText: {
    fontFamily: Fonts.sans,
    fontSize: 11.5,
    lineHeight: 15,
  },
  description: {
    fontFamily: Fonts.sans,
    fontSize: 13.5,
    lineHeight: 20,
  },
  protocolBox: {
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
    gap: 5,
  },
  protocolHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  protocolTitle: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 12,
    lineHeight: 16,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  protocolText: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    lineHeight: 19,
  },
  actionPressable: {
    borderRadius: Radius.full,
  },
  actionDisabled: {
    opacity: 0.75,
  },
  actionGradientButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.full,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 3,
  },
  actionButtonText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 13,
    lineHeight: 18,
    color: '#FFFFFF',
  },
});
```

---

### `src/components/AlertsPanel.tsx`

```tsx
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AlertCard } from '@/components/AlertCard';
import { ThemedText } from '@/components/themed-text';
import { GradientCard } from '@/components/ui/GradientCard';
import { Skeleton } from '@/components/ui/Skeleton';
import { Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import type { Alert } from '@/types/firestore';
import { triggerHaptic } from '@/utils/haptics';

interface AlertsPanelProps {
  title: string;
  alerts: Alert[];
  loading: boolean;
  error: Error | null;
  emptyMessage: string;
  onRetry: () => void;
  onMarkAsRead?: (alertId: string) => void;
  updatingId?: string | null;
  onMarkAllAsRead?: () => void;
  isMarkingAll?: boolean;
  collapsible?: boolean;
  defaultExpanded?: boolean;
  hasMore?: boolean;
  onLoadMore?: () => void;
  onClearOldHistory?: () => void;
  isClearingOld?: boolean;
}

/**
 * Panel modular para alertas activas o historial paginado y colapsable.
 */
export function AlertsPanel({
  title,
  alerts,
  loading,
  error,
  emptyMessage,
  onRetry,
  onMarkAsRead,
  updatingId = null,
  onMarkAllAsRead,
  isMarkingAll = false,
  collapsible = false,
  defaultExpanded = false,
  hasMore = false,
  onLoadMore,
  onClearOldHistory,
  isClearingOld = false,
}: AlertsPanelProps) {
  const theme = useTheme();
  const isDark = useIsDark();
  const [isExpanded, setIsExpanded] = useState<boolean>(defaultExpanded);

  const toggleCollapse = () => {
    triggerHaptic('light');
    setIsExpanded((prev) => !prev);
  };

  const showCleanAll = !collapsible && onMarkAllAsRead && alerts.length >= 2;

  return (
    <View style={styles.section}>
      {/* Cabecera del Panel */}
      <View style={styles.sectionHeader}>
        <View style={styles.titleWithBadge}>
          <ThemedText style={[styles.sectionTitle, { color: theme.text }]}>{title}</ThemedText>
          <View style={[styles.countBadge, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText style={[styles.countText, { color: theme.text }]}>
              {alerts.length}
            </ThemedText>
          </View>
        </View>

        {/* Botón "Limpiar todas" para alertas activas */}
        {showCleanAll && (
          <Pressable
            disabled={isMarkingAll}
            onPress={onMarkAllAsRead}
            style={({ pressed }) => [
              styles.cleanAllButton,
              {
                backgroundColor: isDark
                  ? 'rgba(52, 211, 153, 0.15)'
                  : 'rgba(5, 150, 105, 0.12)',
                borderColor: isDark ? 'rgba(52, 211, 153, 0.3)' : 'rgba(5, 150, 105, 0.25)',
              },
              (pressed || isMarkingAll) && styles.pressed,
            ]}>
            <Ionicons
              name="checkmark-done-outline"
              size={14}
              color={isDark ? Palette.green400 : Palette.green700}
            />
            <ThemedText
              style={[
                styles.cleanAllText,
                { color: isDark ? Palette.green400 : Palette.green700 },
              ]}>
              {isMarkingAll ? 'Limpiando...' : 'Limpiar todas'}
            </ThemedText>
          </Pressable>
        )}

        {/* Toggle para sección colapsable */}
        {collapsible && (
          <Pressable
            onPress={toggleCollapse}
            style={({ pressed }) => [
              styles.collapseToggle,
              {
                backgroundColor: theme.backgroundElement,
                borderColor: theme.borderSubtle,
              },
              pressed && styles.pressed,
            ]}>
            <ThemedText style={[styles.collapseToggleText, { color: theme.textSecondary }]}>
              {isExpanded ? 'Ocultar' : 'Ver recientes'}
            </ThemedText>
            <Ionicons
              name={isExpanded ? 'chevron-up' : 'chevron-down'}
              size={14}
              color={theme.textSecondary}
            />
          </Pressable>
        )}
      </View>

      {/* Resumen colapsado para historial */}
      {collapsible && !isExpanded && (
        <Pressable onPress={toggleCollapse} style={({ pressed }) => [pressed && styles.pressed]}>
          <GradientCard padding={Spacing.four}>
            <View style={styles.collapsedCardContent}>
              <View
                style={[
                  styles.collapsedIconCircle,
                  { backgroundColor: theme.backgroundElement },
                ]}>
                <Ionicons name="archive-outline" size={20} color={theme.tint} />
              </View>
              <View style={styles.collapsedTextCol}>
                <ThemedText style={[styles.collapsedTitle, { color: theme.text }]}>
                  {alerts.length > 0
                    ? `Ver historial reciente (últimas ${alerts.length})`
                    : 'Ver historial de alertas'}
                </ThemedText>
                <ThemedText style={[styles.collapsedSubtitle, { color: theme.textTertiary }]}>
                  Toca para expandir el registro de alertas archivadas
                </ThemedText>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.textTertiary} />
            </View>
          </GradientCard>
        </Pressable>
      )}

      {/* Contenido expandido o no colapsable */}
      {(!collapsible || isExpanded) && (
        <>
          {loading && (
            <GradientCard padding={Spacing.four}>
              <View style={styles.skeletonBlock}>
                <Skeleton width="55%" height={18} radius={Radius.sm} />
                <Skeleton width="90%" height={14} radius={Radius.sm} />
                <Skeleton width="100%" height={48} radius={Radius.md} />
              </View>
            </GradientCard>
          )}

          {!loading && error && (
            <GradientCard padding={Spacing.four}>
              <View style={styles.stateContent}>
                <ThemedText
                  style={[styles.errorText, { color: isDark ? Palette.red400 : Palette.red800 }]}>
                  Error al consultar alertas: {error.message}
                </ThemedText>
                <Pressable
                  onPress={onRetry}
                  style={({ pressed }) => [styles.retryShadow, pressed && styles.pressed]}>
                  <LinearGradient
                    colors={theme.primaryGradient as unknown as [string, string]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.retryButton}>
                    <Ionicons name="refresh-outline" size={14} color="#FFFFFF" />
                    <ThemedText style={styles.retryButtonText}>Reintentar</ThemedText>
                  </LinearGradient>
                </Pressable>
              </View>
            </GradientCard>
          )}

          {!loading && !error && alerts.length === 0 && (
            <GradientCard padding={Spacing.four}>
              <ThemedText style={[styles.emptyText, { color: theme.textTertiary }]}>
                {emptyMessage}
              </ThemedText>
            </GradientCard>
          )}

          {!loading &&
            !error &&
            alerts.map((alert) => (
              <AlertCard
                key={alert.id ?? `${alert.tipo}-${alert.descripcion}`}
                alert={alert}
                onMarkAsRead={onMarkAsRead}
                isUpdating={alert.id !== undefined && updatingId === alert.id}
              />
            ))}

          {/* Barra de acciones al pie del Historial: Cargar más y Purgar */}
          {collapsible && !loading && !error && (
            <View style={styles.historyActionsRow}>
              {hasMore && onLoadMore && (
                <Pressable
                  onPress={() => {
                    triggerHaptic('light');
                    onLoadMore();
                  }}
                  style={({ pressed }) => [
                    styles.loadMoreButton,
                    {
                      backgroundColor: theme.backgroundElement,
                      borderColor: theme.borderSubtle,
                    },
                    pressed && styles.pressed,
                  ]}>
                  <Ionicons name="arrow-down-circle-outline" size={16} color={theme.tint} />
                  <ThemedText style={[styles.loadMoreText, { color: theme.tint }]}>
                    Cargar más (+15)
                  </ThemedText>
                </Pressable>
              )}

              {onClearOldHistory && (
                <Pressable
                  disabled={isClearingOld}
                  onPress={() => {
                    triggerHaptic('warning');
                    onClearOldHistory();
                  }}
                  style={({ pressed }) => [
                    styles.purgeButton,
                    {
                      backgroundColor: isDark
                        ? 'rgba(239, 68, 68, 0.10)'
                        : 'rgba(239, 68, 68, 0.06)',
                      borderColor: isDark
                        ? 'rgba(239, 68, 68, 0.25)'
                        : 'rgba(239, 68, 68, 0.20)',
                    },
                    (pressed || isClearingOld) && styles.pressed,
                  ]}>
                  <Ionicons
                    name="trash-outline"
                    size={14}
                    color={isDark ? Palette.red400 : Palette.red800}
                  />
                  <ThemedText
                    style={[
                      styles.purgeText,
                      { color: isDark ? Palette.red400 : Palette.red800 },
                    ]}>
                    {isClearingOld ? 'Purgando...' : 'Purgar >30 días'}
                  </ThemedText>
                </Pressable>
              )}
            </View>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.three,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  titleWithBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  sectionTitle: {
    fontFamily: Fonts.sansBold,
    fontSize: 20,
    lineHeight: 26,
  },
  countBadge: {
    paddingHorizontal: Spacing.two,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  countText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 12,
    lineHeight: 16,
  },
  cleanAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.two,
    paddingVertical: 5,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  cleanAllText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 11.5,
    lineHeight: 16,
  },
  collapseToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.two,
    paddingVertical: 5,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  collapseToggleText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 11.5,
    lineHeight: 16,
  },
  collapsedCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  collapsedIconCircle: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  collapsedTextCol: {
    flex: 1,
    gap: 2,
  },
  collapsedTitle: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 13.5,
    lineHeight: 18,
  },
  collapsedSubtitle: {
    fontFamily: Fonts.sans,
    fontSize: 11,
    lineHeight: 15,
  },
  historyActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  loadMoreButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: Spacing.two,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  loadMoreText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 12.5,
  },
  purgeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  purgeText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 12,
  },
  skeletonBlock: {
    gap: Spacing.two,
  },
  stateContent: {
    alignItems: 'center',
    gap: Spacing.two,
  },
  errorText: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  retryShadow: {
    borderRadius: Radius.full,
    shadowColor: Palette.green600,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    borderRadius: Radius.full,
  },
  retryButtonText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 14,
    lineHeight: 18,
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.82,
  },
  emptyText: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
});
```

---

### `src/components/LogCard.tsx`

```tsx
import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Log } from '@/types/firestore';

interface LogCardProps {
  log: Log;
}

/**
 * Tarjeta estilo timeline para una labor de campo registrada en `logs`.
 */
export function LogCard({ log }: LogCardProps) {
  const theme = useTheme();

  const formattedDate =
    log.timestamp && typeof log.timestamp.toDate === 'function'
      ? log.timestamp.toDate().toLocaleString()
      : 'Guardando fecha...';

  return (
    <View style={styles.timelineRow}>
      <View style={styles.timelineTrack}>
        <View style={[styles.verticalLine, { backgroundColor: theme.border }]} />
        <View
          style={[
            styles.dot,
            {
              backgroundColor: theme.tint,
              borderColor: theme.backgroundElevated,
            },
          ]}
        />
      </View>

      <View
        style={[
          styles.card,
          theme.cardShadow,
          {
            backgroundColor: theme.backgroundElevated,
            borderColor: theme.borderSubtle,
          },
        ]}>
        <View style={styles.headerRow}>
          <View style={[styles.laborBadge, { backgroundColor: theme.tint }]}>
            <ThemedText style={styles.laborBadgeText}>{log.tipoLabor}</ThemedText>
          </View>
          <ThemedText style={[styles.dateText, { color: theme.textTertiary }]}>
            {formattedDate}
          </ThemedText>
        </View>

        <View style={styles.metaRow}>
          <Ionicons name="people-outline" size={16} color={theme.textSecondary} />
          <ThemedText style={[styles.workersCount, { color: theme.text }]}>
            {log.cantidadObreros} {log.cantidadObreros === 1 ? 'obrero' : 'obreros'}:
          </ThemedText>
          <ThemedText style={[styles.workersNames, { color: theme.text }]}>
            {log.nombresObreros}
          </ThemedText>
        </View>

        {log.observaciones.trim().length > 0 && (
          <View style={[styles.notesBox, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText style={[styles.notesText, { color: theme.textSecondary }]}>
              {log.observaciones}
            </ThemedText>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: Spacing.two,
  },
  timelineTrack: {
    width: 18,
    alignItems: 'center',
    position: 'relative',
  },
  verticalLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: Radius.full,
    borderWidth: 2,
    marginTop: Spacing.four,
    zIndex: 1,
  },
  card: {
    flex: 1,
    padding: Spacing.three,
    borderRadius: Radius.xl,
    borderWidth: 1,
    gap: Spacing.two,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    flexWrap: 'wrap',
  },
  laborBadge: {
    paddingHorizontal: Spacing.two,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  laborBadgeText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 11,
    lineHeight: 14,
    color: '#FFFFFF',
  },
  dateText: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    lineHeight: 16,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    flexWrap: 'wrap',
  },
  workersCount: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 14,
    lineHeight: 20,
  },
  workersNames: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    lineHeight: 20,
    flexShrink: 1,
  },
  notesBox: {
    padding: Spacing.two,
    borderRadius: Radius.md,
  },
  notesText: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    lineHeight: 18,
  },
});
```

---

### `src/components/DateFilterBar.tsx`

```tsx
import Ionicons from '@expo/vector-icons/Ionicons';
import DateTimePicker, { type DateTimePickerChangeEvent } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface DateFilterBarProps {
  selectedDate: Date | null;
  onSelectDate: (date: Date | null) => void;
}

/**
 * Barra de filtrado por fecha específica usando `DateTimePicker`.
 */
export function DateFilterBar({ selectedDate, onSelectDate }: DateFilterBarProps) {
  const theme = useTheme();
  const [showPicker, setShowPicker] = useState(false);

  const handleValueChange = (_event: DateTimePickerChangeEvent, date: Date) => {
    if (Platform.OS === 'android') {
      setShowPicker(false);
    }
    if (date) {
      onSelectDate(date);
    }
  };

  const handleOpenPicker = () => {
    if (Platform.OS === 'web') {
      onSelectDate(selectedDate ? null : new Date());
      return;
    }
    setShowPicker((prev) => !prev);
  };

  return (
    <View style={styles.wrapper}>
      <View
        style={[
          styles.bar,
          theme.cardShadow,
          {
            backgroundColor: theme.backgroundElevated,
            borderColor: theme.borderSubtle,
          },
        ]}>
        <Pressable
          onPress={handleOpenPicker}
          style={({ pressed }) => [styles.filterButton, pressed && styles.pressed]}>
          <Ionicons name="calendar-outline" size={18} color={theme.tint} />
          <ThemedText style={[styles.filterText, { color: theme.text }]}>
            {selectedDate ? `Fecha: ${selectedDate.toLocaleDateString()}` : 'Filtrar por fecha'}
          </ThemedText>
        </Pressable>

        {selectedDate && (
          <Pressable
            onPress={() => {
              setShowPicker(false);
              onSelectDate(null);
            }}
            style={({ pressed }) => [styles.clearButton, pressed && styles.pressed]}>
            <Ionicons name="close-circle" size={18} color={theme.textSecondary} />
            <ThemedText style={[styles.clearText, { color: theme.textSecondary }]}>
              Todas
            </ThemedText>
          </Pressable>
        )}
      </View>

      {showPicker && Platform.OS === 'android' && (
        <DateTimePicker
          value={selectedDate ?? new Date()}
          mode="date"
          onValueChange={handleValueChange}
          onDismiss={() => setShowPicker(false)}
        />
      )}

      {showPicker && Platform.OS === 'ios' && (
        <View
          style={[
            styles.iosPickerContainer,
            theme.cardShadow,
            {
              backgroundColor: theme.backgroundElevated,
              borderColor: theme.borderSubtle,
            },
          ]}>
          <DateTimePicker
            value={selectedDate ?? new Date()}
            mode="date"
            display="inline"
            onValueChange={handleValueChange}
          />
          <Pressable
            onPress={() => setShowPicker(false)}
            style={[styles.iosDoneButton, { backgroundColor: theme.tint }]}>
            <ThemedText style={styles.iosDoneText}>Listo</ThemedText>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: Spacing.two,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    flex: 1,
  },
  filterText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 14,
    lineHeight: 18,
  },
  clearButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.half,
    paddingLeft: Spacing.two,
  },
  clearText: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    lineHeight: 18,
  },
  pressed: {
    opacity: 0.75,
  },
  iosPickerContainer: {
    padding: Spacing.three,
    borderRadius: Radius.xl,
    borderWidth: 1,
    gap: Spacing.two,
  },
  iosDoneButton: {
    alignSelf: 'flex-end',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Radius.full,
  },
  iosDoneText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 13,
    lineHeight: 18,
    color: '#FFFFFF',
  },
});
```

---

### `src/app/_layout.tsx`

```tsx
import {
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/manrope';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { SettingsProvider, useSettings } from '@/context/SettingsContext';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { effectiveColorScheme } = useSettings();

  return (
    <ThemeProvider value={effectiveColorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="nuevo-log"
          options={{
            presentation: 'modal',
            title: 'Registrar Labor',
          }}
        />
        <Stack.Screen
          name="configuracion"
          options={{
            presentation: 'modal',
            title: 'Configuración',
            headerShown: false,
          }}
        />
      </Stack>
      <StatusBar style={effectiveColorScheme === 'dark' ? 'light' : 'dark'} />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <SettingsProvider>
      <RootNavigator />
    </SettingsProvider>
  );
}
```

---

### `src/app/nuevo-log.tsx`

```tsx
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import { createFieldLog } from '@/hooks/useLogs';

const LABOR_OPTIONS = [
  'Riego',
  'Fertilización',
  'Control fitosanitario',
  'Cosecha/Mantenimiento',
] as const;

type LaborType = (typeof LABOR_OPTIONS)[number];

export default function NuevoLogModal() {
  const router = useRouter();
  const theme = useTheme();
  const isDark = useIsDark();

  const [tipoLabor, setTipoLabor] = useState<LaborType>('Riego');
  const [cantidadObreros, setCantidadObreros] = useState<string>('');
  const [nombresObreros, setNombresObreros] = useState<string>('');
  const [observaciones, setObservaciones] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSave = async () => {
    const parsedWorkers = Number.parseInt(cantidadObreros.trim(), 10);

    if (!Number.isFinite(parsedWorkers) || parsedWorkers <= 0) {
      setErrorMsg('Ingresa una cantidad válida de obreros (mayor a 0).');
      return;
    }

    if (nombresObreros.trim().length === 0) {
      setErrorMsg('Ingresa los nombres de los obreros.');
      return;
    }

    setErrorMsg(null);
    setSaving(true);

    try {
      await createFieldLog({
        tipoLabor,
        cantidadObreros: parsedWorkers,
        nombresObreros: nombresObreros.trim(),
        observaciones: observaciones.trim(),
      });
      router.back();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo guardar el registro.';
      setErrorMsg(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <LinearGradient
      colors={theme.screenGradient as unknown as [string, string]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.screen}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.fieldGroup}>
            <ThemedText style={[styles.fieldLabel, { color: theme.text }]}>
              Tipo de Labor
            </ThemedText>
            <View style={styles.chipsContainer}>
              {LABOR_OPTIONS.map((option) => {
                const isSelected = option === tipoLabor;
                return (
                  <Pressable
                    key={option}
                    onPress={() => setTipoLabor(option)}
                    style={({ pressed }) => [
                      styles.chip,
                      {
                        backgroundColor: isSelected ? theme.tint : theme.backgroundElement,
                        borderColor: isSelected ? theme.tint : theme.borderSubtle,
                      },
                      pressed && styles.pressed,
                    ]}>
                    <ThemedText
                      style={[
                        styles.chipText,
                        { color: isSelected ? '#FFFFFF' : theme.text },
                      ]}>
                      {option}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <ThemedText style={[styles.fieldLabel, { color: theme.text }]}>
              Cantidad de obreros
            </ThemedText>
            <TextInput
              value={cantidadObreros}
              onChangeText={setCantidadObreros}
              placeholder="Ej. 4"
              placeholderTextColor={theme.textTertiary}
              keyboardType="number-pad"
              style={[
                styles.input,
                {
                  color: theme.text,
                  backgroundColor: theme.backgroundElevated,
                  borderColor: theme.borderSubtle,
                },
              ]}
            />
          </View>

          <View style={styles.fieldGroup}>
            <ThemedText style={[styles.fieldLabel, { color: theme.text }]}>
              Nombres de obreros
            </ThemedText>
            <TextInput
              value={nombresObreros}
              onChangeText={setNombresObreros}
              placeholder="Ej. Carlos Ruiz, Ana Gómez"
              placeholderTextColor={theme.textTertiary}
              style={[
                styles.input,
                {
                  color: theme.text,
                  backgroundColor: theme.backgroundElevated,
                  borderColor: theme.borderSubtle,
                },
              ]}
            />
          </View>

          <View style={styles.fieldGroup}>
            <ThemedText style={[styles.fieldLabel, { color: theme.text }]}>
              Observaciones
            </ThemedText>
            <TextInput
              value={observaciones}
              onChangeText={setObservaciones}
              placeholder="Detalles de la labor, insumos aplicados o novedades del lote..."
              placeholderTextColor={theme.textTertiary}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              style={[
                styles.input,
                styles.textArea,
                {
                  color: theme.text,
                  backgroundColor: theme.backgroundElevated,
                  borderColor: theme.borderSubtle,
                },
              ]}
            />
          </View>

          {errorMsg && (
            <ThemedText
              style={[styles.errorText, { color: isDark ? Palette.red400 : Palette.red800 }]}>
              {errorMsg}
            </ThemedText>
          )}

          <View style={styles.actionsRow}>
            <Pressable
              disabled={saving}
              onPress={() => router.back()}
              style={({ pressed }) => [
                styles.cancelButton,
                { borderColor: theme.borderSubtle, backgroundColor: theme.backgroundElevated },
                pressed && styles.pressed,
              ]}>
              <ThemedText style={[styles.cancelText, { color: theme.text }]}>Cancelar</ThemedText>
            </Pressable>

            <Pressable
              disabled={saving}
              onPress={handleSave}
              style={({ pressed }) => [
                styles.saveShadow,
                (pressed || saving) && styles.pressed,
              ]}>
              <LinearGradient
                colors={theme.primaryGradient as unknown as [string, string]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.saveButton}>
                <ThemedText style={styles.saveButtonText}>
                  {saving ? 'Guardando...' : 'Guardar Labor'}
                </ThemedText>
              </LinearGradient>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  content: {
    padding: Spacing.four,
    gap: Spacing.four,
  },
  fieldGroup: {
    gap: Spacing.one,
  },
  fieldLabel: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 14,
    lineHeight: 20,
  },
  chipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    marginTop: Spacing.half,
  },
  chip: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  chipText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 13,
    lineHeight: 18,
  },
  input: {
    fontFamily: Fonts.sans,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    fontSize: 15,
  },
  textArea: {
    minHeight: 110,
  },
  errorText: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    lineHeight: 18,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: Spacing.three,
    borderRadius: Radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 14,
    lineHeight: 18,
  },
  saveShadow: {
    flex: 2,
    borderRadius: Radius.full,
    shadowColor: Palette.green600,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  saveButton: {
    paddingVertical: Spacing.three,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 14,
    lineHeight: 18,
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.8,
  },
});
```

---

### `src/app/configuracion.tsx`

```tsx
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
```

---

### `src/app/(tabs)/_layout.tsx`

```tsx
import Ionicons from '@expo/vector-icons/Ionicons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router';
import { type ComponentProps, useEffect, useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Fonts, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import { triggerHaptic } from '@/utils/haptics';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface TabMeta {
  name: string;
  title: string;
  activeIcon: IoniconName;
  inactiveIcon: IoniconName;
}

const TAB_CONFIG: TabMeta[] = [
  { name: 'index', title: 'Inicio', activeIcon: 'leaf', inactiveIcon: 'leaf-outline' },
  {
    name: 'historial',
    title: 'Historial',
    activeIcon: 'stats-chart',
    inactiveIcon: 'stats-chart-outline',
  },
  { name: 'alertas', title: 'Alertas', activeIcon: 'warning', inactiveIcon: 'warning-outline' },
  {
    name: 'trazabilidad',
    title: 'Trazabilidad',
    activeIcon: 'journal',
    inactiveIcon: 'journal-outline',
  },
];

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

function FloatingTabBar({ state, emitter, navigateToTab }: TabBarProps) {
  const theme = useTheme();
  const isDark = useIsDark();
  const [barWidth, setBarWidth] = useState(0);

  const tabCount = state.routes.length;
  const tabWidth = tabCount > 0 ? barWidth / tabCount : 0;

  const translateX = useSharedValue(0);

  useEffect(() => {
    if (tabWidth > 0) {
      translateX.value = withSpring(state.index * tabWidth, {
        damping: 18,
        stiffness: 190,
      });
    }
  }, [state.index, tabWidth, translateX]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const handleLayout = (event: LayoutChangeEvent) => {
    setBarWidth(event.nativeEvent.layout.width);
  };

  return (
    <View
      onLayout={handleLayout}
      style={[
        styles.tabBarContainer,
        theme.cardShadow,
        {
          borderColor: theme.borderSubtle,
          backgroundColor: theme.tabBarBackground,
        },
      ]}>
      <BlurView
        intensity={80}
        tint={isDark ? 'dark' : 'light'}
        style={StyleSheet.absoluteFill}
      />

      {tabWidth > 0 && (
        <Animated.View
          style={[
            styles.activeIndicatorWrapper,
            { width: tabWidth },
            indicatorStyle,
          ]}>
          <View
            style={[
              styles.activeIndicatorPill,
              { backgroundColor: isDark ? 'rgba(52, 211, 153, 0.16)' : 'rgba(5, 150, 105, 0.12)' },
            ]}
          />
        </Animated.View>
      )}

      <View style={styles.tabRow}>
        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const meta = TAB_CONFIG.find((item) => item.name === route.name) ?? TAB_CONFIG[0];

          const onPress = () => {
            triggerHaptic('light');
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          return (
            <Pressable key={route.key} onPress={onPress} style={styles.tabButton}>
              <Ionicons
                name={isFocused ? meta.activeIcon : meta.inactiveIcon}
                size={22}
                color={isFocused ? theme.tint : theme.textTertiary}
              />
              <ThemedText
                numberOfLines={1}
                style={[
                  styles.tabLabel,
                  { color: isFocused ? theme.tint : theme.textTertiary },
                ]}>
                {meta.title}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabLayout() {
  const theme = useTheme();

  return (
    <LinearGradient
      colors={theme.screenGradient as unknown as [string, string]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.screenGradient}>
      <Tabs
        tabBar={(props) => <FloatingTabBar {...props} />}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: 'transparent' },
          tabBarStyle: {
            position: 'absolute',
            bottom: 16,
            left: 16,
            right: 16,
            height: 72,
            borderRadius: 28,
            backgroundColor: 'transparent',
          },
        }}>
        <Tabs.Screen name="index" options={{ title: 'Inicio' }} />
        <Tabs.Screen name="historial" options={{ title: 'Historial' }} />
        <Tabs.Screen name="alertas" options={{ title: 'Alertas' }} />
        <Tabs.Screen name="trazabilidad" options={{ title: 'Trazabilidad' }} />
      </Tabs>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screenGradient: {
    flex: 1,
  },
  tabBarContainer: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    right: 16,
    height: 72,
    borderRadius: 28,
    borderWidth: 1,
    overflow: 'hidden',
  },
  tabRow: {
    flex: 1,
    flexDirection: 'row',
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  tabLabel: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 11,
    lineHeight: 14,
  },
  activeIndicatorWrapper: {
    position: 'absolute',
    top: Spacing.two,
    bottom: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeIndicatorPill: {
    width: '74%',
    height: '100%',
    borderRadius: 20,
  },
});
```

---

### `src/app/(tabs)/index.tsx`

```tsx
import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DeviceStatusHeader } from '@/components/DeviceStatusHeader';
import { SoilMoistureWaveCard } from '@/components/SoilMoistureWaveCard';
import { ThemedText } from '@/components/themed-text';
import { ThermometerCard } from '@/components/ThermometerCard';
import { BottomTabInset, Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import { useDeviceStatus } from '@/hooks/useDeviceStatus';
import { useLatestReading } from '@/hooks/useLatestReading';
import { triggerHaptic } from '@/utils/haptics';
import {
  getHumidityStatus,
  getMinutesAgo,
  getTemperatureStatus,
} from '@/utils/sensorStatus';

type DemoPreset = 'live' | 'dry' | 'optimal' | 'saturated';

interface DemoValues {
  humedad: number;
  temperatura: number;
  label: string;
}

const DEMO_PRESETS: Record<Exclude<DemoPreset, 'live'>, DemoValues> = {
  dry: {
    humedad: 20.0,
    temperatura: 28.5,
    label: '20% Seco',
  },
  optimal: {
    humedad: 52.0,
    temperatura: 24.2,
    label: '52% Óptimo',
  },
  saturated: {
    humedad: 80.0,
    temperatura: 27.8,
    label: '80% Saturado',
  },
};

export default function InicioScreen() {
  const theme = useTheme();
  const isDark = useIsDark();
  const insets = useSafeAreaInsets();

  const {
    data: device,
    loading: deviceLoading,
    error: deviceError,
    retry: retryDevice,
  } = useDeviceStatus();

  const {
    data: reading,
    loading: readingLoading,
    error: readingError,
    retry: retryReading,
  } = useLatestReading();

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [showDemoToolbar, setShowDemoToolbar] = useState(false);
  const [activePreset, setActivePreset] = useState<DemoPreset>('live');

  useEffect(() => {
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleToggleDemoBar = () => {
    triggerHaptic('light');
    setShowDemoToolbar((prev) => !prev);
  };

  const handleSelectPreset = (preset: DemoPreset) => {
    triggerHaptic('medium');
    setActivePreset(preset);
  };

  // Determinar valores a renderizar: datos simulados o datos reales de Firestore
  const isDemoActive = activePreset !== 'live';
  const effectiveHumidity = isDemoActive
    ? DEMO_PRESETS[activePreset].humedad
    : reading?.humedad ?? null;

  const effectiveTemperature = isDemoActive
    ? DEMO_PRESETS[activePreset].temperatura
    : reading?.temperatura ?? null;

  const minutesAgo = reading ? getMinutesAgo(reading.timestamp, nowMs) : null;
  const timeSubtitle = isDemoActive
    ? 'Modo Simulación Demo'
    : minutesAgo !== null
      ? `Hace ${minutesAgo} min`
      : null;

  const humidityStatus =
    effectiveHumidity !== null ? getHumidityStatus(effectiveHumidity, isDark) : null;
  const temperatureStatus =
    effectiveTemperature !== null
      ? getTemperatureStatus(effectiveTemperature, isDark)
      : null;

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.three },
        ]}>
        {/* Cabecera con estado de conexión del ESP32 */}
        <DeviceStatusHeader
          title="Monitoreo Plátano"
          device={device}
          loading={deviceLoading}
          error={deviceError}
          nowMs={nowMs}
          onRetry={retryDevice}
          lastReadingTimestamp={reading?.timestamp ?? null}
        />

        {/* Barra de control para Modo Demo / Vista Previa Animada */}
        <View style={styles.sectionHeader}>
          <ThemedText style={[styles.sectionTitle, { color: theme.textSecondary }]}>
            Telemetría en Vivo
          </ThemedText>

          <Pressable
            onPress={handleToggleDemoBar}
            style={({ pressed }) => [
              styles.demoToggleBtn,
              {
                backgroundColor: showDemoToolbar
                  ? isDark
                    ? 'rgba(52, 211, 153, 0.18)'
                    : 'rgba(5, 150, 105, 0.12)'
                  : isDark
                    ? 'rgba(255, 255, 255, 0.06)'
                    : 'rgba(0, 0, 0, 0.05)',
                borderColor: showDemoToolbar
                  ? isDark
                    ? Palette.green400
                    : Palette.green600
                  : theme.borderSubtle,
              },
              pressed && styles.pressed,
            ]}>
            <Ionicons
              name={showDemoToolbar ? 'sparkles' : 'sparkles-outline'}
              size={13}
              color={
                showDemoToolbar
                  ? isDark
                    ? Palette.green400
                    : Palette.green600
                  : theme.textSecondary
              }
            />
            <ThemedText
              style={[
                styles.demoToggleText,
                {
                  color: showDemoToolbar
                    ? isDark
                      ? Palette.green400
                      : Palette.green600
                    : theme.textSecondary,
                },
              ]}>
              Vista Previa Animada
            </ThemedText>
          </Pressable>
        </View>

        {/* Panel selector interactivo de Demo */}
        {showDemoToolbar && (
          <View
            style={[
              styles.demoToolbarCard,
              {
                backgroundColor: isDark
                  ? 'rgba(24, 24, 27, 0.75)'
                  : 'rgba(255, 255, 255, 0.85)',
                borderColor: theme.borderSubtle,
              },
            ]}>
            <ThemedText style={[styles.demoToolbarNotice, { color: theme.textTertiary }]}>
              Prueba la dinámica de fluidos y termómetro en tiempo real:
            </ThemedText>

            <View style={styles.demoChipsRow}>
              {/* Opción En Vivo */}
              <Pressable
                onPress={() => handleSelectPreset('live')}
                style={[
                  styles.demoChip,
                  activePreset === 'live' && styles.demoChipActive,
                  {
                    backgroundColor:
                      activePreset === 'live'
                        ? isDark
                          ? 'rgba(52, 211, 153, 0.22)'
                          : 'rgba(16, 185, 129, 0.15)'
                        : isDark
                          ? 'rgba(255, 255, 255, 0.05)'
                          : 'rgba(0, 0, 0, 0.04)',
                    borderColor:
                      activePreset === 'live'
                        ? Palette.green500
                        : 'transparent',
                  },
                ]}>
                <Ionicons
                  name="radio"
                  size={12}
                  color={
                    activePreset === 'live'
                      ? Palette.green500
                      : theme.textTertiary
                  }
                />
                <ThemedText
                  style={[
                    styles.demoChipText,
                    {
                      color:
                        activePreset === 'live'
                          ? isDark
                            ? Palette.green400
                            : Palette.green700
                          : theme.textSecondary,
                      fontFamily:
                        activePreset === 'live' ? Fonts.semiBold : Fonts.regular,
                    },
                  ]}>
                  En Vivo
                </ThemedText>
              </Pressable>

              {/* Opción 20% Seco */}
              <Pressable
                onPress={() => handleSelectPreset('dry')}
                style={[
                  styles.demoChip,
                  activePreset === 'dry' && styles.demoChipActive,
                  {
                    backgroundColor:
                      activePreset === 'dry'
                        ? isDark
                          ? 'rgba(245, 158, 11, 0.22)'
                          : Palette.amber100
                        : isDark
                          ? 'rgba(255, 255, 255, 0.05)'
                          : 'rgba(0, 0, 0, 0.04)',
                    borderColor:
                      activePreset === 'dry'
                        ? Palette.amber500
                        : 'transparent',
                  },
                ]}>
                <Ionicons
                  name="water"
                  size={12}
                  color={
                    activePreset === 'dry'
                      ? Palette.amber500
                      : theme.textTertiary
                  }
                />
                <ThemedText
                  style={[
                    styles.demoChipText,
                    {
                      color:
                        activePreset === 'dry'
                          ? isDark
                            ? Palette.amber400
                            : Palette.amber800
                          : theme.textSecondary,
                      fontFamily:
                        activePreset === 'dry' ? Fonts.semiBold : Fonts.regular,
                    },
                  ]}>
                  20% Seco
                </ThemedText>
              </Pressable>

              {/* Opción 52% Óptimo */}
              <Pressable
                onPress={() => handleSelectPreset('optimal')}
                style={[
                  styles.demoChip,
                  activePreset === 'optimal' && styles.demoChipActive,
                  {
                    backgroundColor:
                      activePreset === 'optimal'
                        ? isDark
                          ? 'rgba(16, 185, 129, 0.22)'
                          : 'rgba(16, 185, 129, 0.12)'
                        : isDark
                          ? 'rgba(255, 255, 255, 0.05)'
                          : 'rgba(0, 0, 0, 0.04)',
                    borderColor:
                      activePreset === 'optimal'
                        ? Palette.green500
                        : 'transparent',
                  },
                ]}>
                <Ionicons
                  name="leaf"
                  size={12}
                  color={
                    activePreset === 'optimal'
                      ? Palette.green500
                      : theme.textTertiary
                  }
                />
                <ThemedText
                  style={[
                    styles.demoChipText,
                    {
                      color:
                        activePreset === 'optimal'
                          ? isDark
                            ? Palette.green400
                            : Palette.green700
                          : theme.textSecondary,
                      fontFamily:
                        activePreset === 'optimal'
                          ? Fonts.semiBold
                          : Fonts.regular,
                    },
                  ]}>
                  52% Óptimo
                </ThemedText>
              </Pressable>

              {/* Opción 80% Saturado */}
              <Pressable
                onPress={() => handleSelectPreset('saturated')}
                style={[
                  styles.demoChip,
                  activePreset === 'saturated' && styles.demoChipActive,
                  {
                    backgroundColor:
                      activePreset === 'saturated'
                        ? isDark
                          ? 'rgba(14, 165, 233, 0.22)'
                          : Palette.sky100
                        : isDark
                          ? 'rgba(255, 255, 255, 0.05)'
                          : 'rgba(0, 0, 0, 0.04)',
                    borderColor:
                      activePreset === 'saturated'
                        ? Palette.sky500
                        : 'transparent',
                  },
                ]}>
                <Ionicons
                  name="rainy"
                  size={12}
                  color={
                    activePreset === 'saturated'
                      ? Palette.sky500
                      : theme.textTertiary
                  }
                />
                <ThemedText
                  style={[
                    styles.demoChipText,
                    {
                      color:
                        activePreset === 'saturated'
                          ? isDark
                            ? Palette.sky400
                            : Palette.sky800
                          : theme.textSecondary,
                      fontFamily:
                        activePreset === 'saturated'
                          ? Fonts.semiBold
                          : Fonts.regular,
                    },
                  ]}>
                  80% Sat.
                </ThemedText>
              </Pressable>
            </View>
          </View>
        )}

        {/* 1. Medidor inmersivo: Ola Líquida de Humedad */}
        <SoilMoistureWaveCard
          value={effectiveHumidity}
          status={humidityStatus}
          subtitle={timeSubtitle}
          loading={isDemoActive ? false : readingLoading}
          error={isDemoActive ? null : readingError}
          onRetry={retryReading}
        />

        {/* 2. Medidor inmersivo: Termómetro con Gradiente Continuo y Cursor Pulsante */}
        <ThermometerCard
          value={effectiveTemperature}
          status={temperatureStatus}
          subtitle={timeSubtitle}
          loading={isDemoActive ? false : readingLoading}
          error={isDemoActive ? null : readingError}
          onRetry={retryReading}
        />
      </ScrollView>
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
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    marginTop: Spacing.one,
  },
  sectionTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  demoToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.two,
    paddingVertical: 5,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  demoToggleText: {
    fontFamily: Fonts.medium,
    fontSize: 11.5,
  },
  pressed: {
    opacity: 0.75,
  },
  demoToolbarCard: {
    padding: Spacing.three,
    borderRadius: Radius.xl,
    borderWidth: 1,
    gap: Spacing.two,
  },
  demoToolbarNotice: {
    fontFamily: Fonts.regular,
    fontSize: 11,
  },
  demoChipsRow: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
  demoChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 4,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  demoChipActive: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  demoChipText: {
    fontSize: 10.5,
  },
});
```

---

### `src/app/(tabs)/historial.tsx`

```tsx
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MetricChartCard } from '@/components/MetricChartCard';
import { RangeSelector } from '@/components/RangeSelector';
import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, Fonts, Palette, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import { type TimeRange, useReadingsRange } from '@/hooks/useReadingsRange';
import { aggregateReadingsForCharts } from '@/utils/readingsAggregation';

export default function HistorialScreen() {
  const theme = useTheme();
  const isDark = useIsDark();
  const insets = useSafeAreaInsets();
  const [selectedRange, setSelectedRange] = useState<TimeRange>('hoy');
  const { data: readings, loading, error, retry } = useReadingsRange(selectedRange);

  const { humidityData, temperatureData } = useMemo(
    () => aggregateReadingsForCharts(readings, selectedRange),
    [readings, selectedRange]
  );

  const humidityAccent = isDark ? Palette.sky400 : Palette.sky500;
  const temperatureAccent = isDark ? Palette.amber400 : Palette.amber500;

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.three },
        ]}>
        {/* Cabecera Editorial */}
        <View style={styles.editorialHeader}>
          <ThemedText style={[styles.editorialTitle, { color: theme.text }]}>
            Analítica del Lote
          </ThemedText>
          <ThemedText style={[styles.editorialSubtitle, { color: theme.textSecondary }]}>
            Tendencias de humedad y temperatura
          </ThemedText>
        </View>

        <RangeSelector selectedRange={selectedRange} onSelectRange={setSelectedRange} />

        <ThemedText style={[styles.rangeHint, { color: theme.textSecondary }]}>
          {selectedRange === 'hoy'
            ? 'Agrupado por hora (últimas 24 horas)'
            : selectedRange === 'semana'
              ? 'Agrupado por día (últimos 7 días)'
              : 'Agrupado por día (últimos 30 días)'}
        </ThemedText>

        <MetricChartCard
          title="Humedad del Suelo"
          unit="%"
          iconName="water-outline"
          accentColor={humidityAccent}
          iconTintBg="rgba(14, 165, 233, 0.12)"
          data={humidityData}
          loading={loading}
          error={error}
          onRetry={retry}
          maxValue={100}
        />

        <MetricChartCard
          title="Temperatura"
          unit="°C"
          iconName="thermometer-outline"
          accentColor={temperatureAccent}
          iconTintBg="rgba(245, 158, 11, 0.12)"
          data={temperatureData}
          loading={loading}
          error={error}
          onRetry={retry}
        />
      </ScrollView>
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
  rangeHint: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    lineHeight: 18,
  },
  editorialHeader: {
    gap: 4,
    marginBottom: Spacing.one,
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
});
```

---

### `src/app/(tabs)/alertas.tsx`

```tsx
import { useCallback, useState } from 'react';
import { Alert as RNAlert, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AlertsPanel } from '@/components/AlertsPanel';
import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAlerts } from '@/hooks/useAlerts';
import { triggerHaptic } from '@/utils/haptics';

export default function AlertasScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const {
    data: activeAlerts,
    loading: activeLoading,
    error: activeError,
    retry: retryActive,
    markAsRead,
    markAllAsRead,
  } = useAlerts(false);

  const {
    data: historyAlerts,
    loading: historyLoading,
    error: historyError,
    hasMore: historyHasMore,
    retry: retryHistory,
    loadMore: loadMoreHistory,
    clearOldHistory,
  } = useAlerts(true);

  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [isMarkingAll, setIsMarkingAll] = useState<boolean>(false);
  const [isClearingOld, setIsClearingOld] = useState<boolean>(false);

  const handleMarkAsRead = useCallback(
    async (alertId: string) => {
      setUpdatingId(alertId);
      try {
        await markAsRead(alertId);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'No se pudo actualizar la alerta.';
        RNAlert.alert('Error', message);
      } finally {
        setUpdatingId(null);
      }
    },
    [markAsRead]
  );

  const handleMarkAllAsRead = useCallback(() => {
    RNAlert.alert(
      'Limpiar alertas activas',
      '¿Deseas marcar todas las alertas visibles como leídas?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Marcar todas',
          onPress: async () => {
            setIsMarkingAll(true);
            try {
              await markAllAsRead();
              triggerHaptic('success');
            } catch (err) {
              const message =
                err instanceof Error ? err.message : 'No se pudieron actualizar las alertas.';
              RNAlert.alert('Error', message);
            } finally {
              setIsMarkingAll(false);
            }
          },
        },
      ]
    );
  }, [markAllAsRead]);

  const handleClearOldHistory = useCallback(() => {
    RNAlert.alert(
      'Purgar historial antiguo',
      '¿Deseas eliminar del servidor las alertas leídas anteriores a 30 días para ahorrar cuota en Firebase?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Purgar',
          style: 'destructive',
          onPress: async () => {
            setIsClearingOld(true);
            try {
              const deletedCount = await clearOldHistory();
              triggerHaptic('medium');
              RNAlert.alert(
                'Purga finalizada',
                deletedCount > 0
                  ? `Se han eliminado ${deletedCount} alertas antiguas del servidor.`
                  : 'No se encontraron alertas leídas anteriores a 30 días.'
              );
            } catch (err) {
              const message =
                err instanceof Error ? err.message : 'No se pudo purgar el historial.';
              RNAlert.alert('Error', message);
            } finally {
              setIsClearingOld(false);
            }
          },
        },
      ]
    );
  }, [clearOldHistory]);

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.three },
        ]}>
        {/* Cabecera Editorial */}
        <View style={styles.editorialHeader}>
          <ThemedText style={[styles.editorialTitle, { color: theme.text }]}>
            Centro Fitosanitario
          </ThemedText>
          <ThemedText style={[styles.editorialSubtitle, { color: theme.textSecondary }]}>
            Monitoreo preventivo y riesgos del cultivo
          </ThemedText>
        </View>

        {/* Panel 1: Alertas Activas (con botón Limpiar todas si >= 2) */}
        <AlertsPanel
          title="Alertas Activas"
          alerts={activeAlerts}
          loading={activeLoading}
          error={activeError}
          emptyMessage="No hay alertas activas en este momento."
          onRetry={retryActive}
          onMarkAsRead={handleMarkAsRead}
          updatingId={updatingId}
          onMarkAllAsRead={handleMarkAllAsRead}
          isMarkingAll={isMarkingAll}
        />

        {/* Panel 2: Historial Colapsable (paginado + botón purga) */}
        <AlertsPanel
          title="Historial"
          alerts={historyAlerts}
          loading={historyLoading}
          error={historyError}
          emptyMessage="Aún no hay alertas archivadas."
          onRetry={retryHistory}
          collapsible
          defaultExpanded={false}
          hasMore={historyHasMore}
          onLoadMore={loadMoreHistory}
          onClearOldHistory={handleClearOldHistory}
          isClearingOld={isClearingOld}
        />
      </ScrollView>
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
    gap: Spacing.five,
  },
  editorialHeader: {
    gap: 4,
    marginBottom: Spacing.one,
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
});
```

---

### `src/app/(tabs)/trazabilidad.tsx`

```tsx
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DateFilterBar } from '@/components/DateFilterBar';
import { LogCard } from '@/components/LogCard';
import { ThemedText } from '@/components/themed-text';
import { GradientCard } from '@/components/ui/GradientCard';
import { Skeleton } from '@/components/ui/Skeleton';
import { BottomTabInset, Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { useIsDark, useTheme } from '@/hooks/use-theme';
import { useLogs } from '@/hooks/useLogs';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function TrazabilidadScreen() {
  const router = useRouter();
  const theme = useTheme();
  const isDark = useIsDark();
  const insets = useSafeAreaInsets();
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  const { data: logs, loading, error, retry } = useLogs(selectedDate);

  const fabScale = useSharedValue(1);
  const fabAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: fabScale.value }],
  }));

  return (
    <View style={styles.screen}>
      <View style={[styles.topSection, { paddingTop: insets.top + Spacing.three }]}>
        <View style={styles.editorialHeader}>
          <ThemedText style={[styles.editorialTitle, { color: theme.text }]}>
            Cuaderno de Campo
          </ThemedText>
          <ThemedText style={[styles.editorialSubtitle, { color: theme.textSecondary }]}>
            Registro de labores y cuadrillas
          </ThemedText>
        </View>

        <View style={styles.filterContainer}>
          <DateFilterBar selectedDate={selectedDate} onSelectDate={setSelectedDate} />
        </View>
      </View>

      {loading && (
        <View style={styles.skeletonList}>
          {[0, 1, 2].map((item) => (
            <GradientCard key={item} padding={Spacing.three}>
              <View style={styles.skeletonCard}>
                <Skeleton width="40%" height={18} radius={Radius.full} />
                <Skeleton width="80%" height={14} radius={Radius.sm} />
                <Skeleton width="100%" height={36} radius={Radius.md} />
              </View>
            </GradientCard>
          ))}
        </View>
      )}

      {!loading && error && (
        <View style={styles.centeredState}>
          <GradientCard padding={Spacing.four}>
            <View style={styles.errorContent}>
              <ThemedText
                style={[styles.errorText, { color: isDark ? Palette.red400 : Palette.red800 }]}>
                Error al consultar registros: {error.message}
              </ThemedText>
              <Pressable
                onPress={retry}
                style={({ pressed }) => [styles.retryShadow, pressed && styles.pressed]}>
                <LinearGradient
                  colors={theme.primaryGradient as unknown as [string, string]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.retryButton}>
                  <Ionicons name="refresh-outline" size={14} color="#FFFFFF" />
                  <ThemedText style={styles.retryButtonText}>Reintentar</ThemedText>
                </LinearGradient>
              </Pressable>
            </View>
          </GradientCard>
        </View>
      )}

      {!loading && !error && (
        <FlatList
          data={logs}
          keyExtractor={(item, index) => item.id ?? `log-${index}`}
          renderItem={({ item }) => <LogCard log={item} />}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <GradientCard padding={Spacing.four}>
              <View style={styles.emptyContent}>
                <ThemedText style={[styles.emptyTitle, { color: theme.text }]}>
                  Sin registros
                </ThemedText>
                <ThemedText style={[styles.emptySubtitle, { color: theme.textTertiary }]}>
                  {selectedDate
                    ? 'No hay labores registradas para la fecha seleccionada.'
                    : 'Presiona el botón "+" para registrar la primera labor de campo.'}
                </ThemedText>
              </View>
            </GradientCard>
          }
        />
      )}

      <AnimatedPressable
        accessibilityLabel="Registrar nueva labor"
        onPressIn={() => {
          fabScale.set(withSpring(0.92, { damping: 14, stiffness: 260 }));
        }}
        onPressOut={() => {
          fabScale.set(withSpring(1, { damping: 14, stiffness: 260 }));
        }}
        onPress={() => router.push('/nuevo-log')}
        style={[styles.fabWrapper, fabAnimStyle]}>
        <LinearGradient
          colors={theme.primaryGradient as unknown as [string, string]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.fab}>
          <Ionicons name="add" size={32} color="#FFFFFF" />
        </LinearGradient>
      </AnimatedPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  topSection: {
    paddingHorizontal: Spacing.four,
    gap: Spacing.two,
  },
  editorialHeader: {
    gap: 4,
    marginBottom: Spacing.one,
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
  filterContainer: {
    paddingBottom: Spacing.two,
  },
  skeletonList: {
    paddingHorizontal: Spacing.four,
    gap: Spacing.three,
  },
  skeletonCard: {
    gap: Spacing.two,
  },
  listContent: {
    paddingHorizontal: Spacing.four,
    paddingBottom: BottomTabInset + Spacing.seven,
    gap: Spacing.three,
  },
  centeredState: {
    padding: Spacing.four,
  },
  errorContent: {
    alignItems: 'center',
    gap: Spacing.two,
  },
  errorText: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  retryShadow: {
    borderRadius: Radius.full,
    shadowColor: Palette.green600,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    borderRadius: Radius.full,
  },
  retryButtonText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 14,
    lineHeight: 18,
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.85,
  },
  emptyContent: {
    alignItems: 'center',
    gap: Spacing.one,
  },
  emptyTitle: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 16,
    lineHeight: 22,
  },
  emptySubtitle: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
  fabWrapper: {
    position: 'absolute',
    right: Spacing.four,
    bottom: BottomTabInset + Spacing.three,
    width: 60,
    height: 60,
    borderRadius: 30,
    shadowColor: Palette.green600,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  fab: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
```

---

### `simulator/package.json`

```json
{
  "name": "lotplatano-simulator",
  "version": "1.0.0",
  "private": true,
  "description": "Simulador Node.js de lecturas ESP32 y alertas fitosanitarias para lotPlatano",
  "main": "index.js",
  "scripts": {
    "start": "node index.js"
  },
  "dependencies": {
    "firebase-admin": "^13.0.0"
  }
}
```

---

### `simulator/index.js`

```javascript
const fs = require('node:fs');
const path = require('node:path');
const { applicationDefault, cert, initializeApp } = require('firebase-admin/app');
const { FieldValue, Timestamp, getFirestore } = require('firebase-admin/firestore');

const DEVICE_ID = 'esp32_platano_01';
const DEVICE_NAME = 'ESP32 Lote Plátano 01';
const INTERVAL_MS = 5 * 60 * 1000; // 5 minutos

const HUMIDITY_MIN = 25;
const HUMIDITY_MAX = 80;
const TEMPERATURE_MIN = 22;
const TEMPERATURE_MAX = 30;

function initFirebaseAdmin() {
  const localKeyPath = path.join(__dirname, 'serviceAccountKey.json');

  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    initializeApp({
      credential: applicationDefault(),
    });
    return getFirestore();
  }

  if (fs.existsSync(localKeyPath)) {
    const serviceAccount = JSON.parse(fs.readFileSync(localKeyPath, 'utf8'));
    initializeApp({
      credential: cert(serviceAccount),
    });
    return getFirestore();
  }

  console.error(
    '❌ No se encontró credencial de Firebase Admin.\n' +
      'Coloca tu archivo de cuenta de servicio en simulator/serviceAccountKey.json\n' +
      'o define la variable de entorno GOOGLE_APPLICATION_CREDENTIALS.'
  );
  process.exit(1);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function roundOneDecimal(value) {
  return Math.round(value * 10) / 10;
}

function nextRandomWalkValue(current, min, max, maxDelta) {
  const delta = (Math.random() * 2 - 1) * maxDelta;
  return roundOneDecimal(clamp(current + delta, min, max));
}

function getCurrentHourStart() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), 0, 0, 0);
}

async function hasAlertInCurrentHour(db, tipo) {
  const hourStart = Timestamp.fromDate(getCurrentHourStart());
  const snapshot = await db.collection('alerts').where('timestamp', '>=', hourStart).get();
  return snapshot.docs.some((docSnap) => docSnap.data().tipo === tipo);
}

async function createAlertIfNotDuplicated(db, alertPayload) {
  const alreadyExists = await hasAlertInCurrentHour(db, alertPayload.tipo);
  if (alreadyExists) {
    console.log(
      `⏭️ Alerta "${alertPayload.tipo}" omitida: ya existe una alerta de este tipo en la hora actual.`
    );
    return;
  }

  await db.collection('alerts').add({
    ...alertPayload,
    timestamp: FieldValue.serverTimestamp(),
  });

  console.log(
    `🚨 Alerta creada [${alertPayload.severidad.toUpperCase()}] (${alertPayload.tipo}): ${alertPayload.descripcion}`
  );
}

const db = initFirebaseAdmin();

let currentHumidity = 55.0;
let currentTemperature = 24.5;
let isRunning = false;

async function simulateCycle() {
  if (isRunning) {
    return;
  }
  isRunning = true;

  try {
    currentHumidity = nextRandomWalkValue(currentHumidity, HUMIDITY_MIN, HUMIDITY_MAX, 4.0);
    currentTemperature = nextRandomWalkValue(
      currentTemperature,
      TEMPERATURE_MIN,
      TEMPERATURE_MAX,
      0.8
    );

    const readingRef = await db.collection('readings').add({
      deviceId: DEVICE_ID,
      timestamp: FieldValue.serverTimestamp(),
      humedad: currentHumidity,
      temperatura: currentTemperature,
    });

    await db.collection('devices').doc(DEVICE_ID).set(
      {
        lastSeen: FieldValue.serverTimestamp(),
        online: true,
        nombre: DEVICE_NAME,
      },
      { merge: true }
    );

    console.log(
      `📡 [${new Date().toLocaleTimeString()}] Lectura ${readingRef.id} -> Humedad: ${currentHumidity}% | Temperatura: ${currentTemperature}°C`
    );

    if (currentHumidity < 35) {
      await createAlertIfNotDuplicated(db, {
        tipo: 'estres_hidrico',
        severidad: 'preventiva',
        descripcion: `Humedad del suelo baja (${currentHumidity}%). Posible inicio de estrés hídrico.`,
        leida: false,
        recomendacion: 'Programar riego suplementario y revisar la humedad en la zona radicular.',
      });
    }

    if (currentTemperature > 26 && currentHumidity > 65) {
      await createAlertIfNotDuplicated(db, {
        tipo: 'hongo',
        severidad: 'critica',
        descripcion: `Condiciones críticas para hongos (${currentTemperature}°C y ${currentHumidity}% de humedad).`,
        leida: false,
        recomendacion:
          'Inspeccionar hojas por síntomas de Sigatoka negra y verificar drenaje del lote.',
      });
    }
  } catch (error) {
    console.error('❌ Error durante el ciclo del simulador:', error);
  } finally {
    isRunning = false;
  }
}

console.log(`🌱 Simulador ESP32 (${DEVICE_ID}) iniciado. Intervalo: cada 5 minutos.`);
simulateCycle();
const intervalId = setInterval(simulateCycle, INTERVAL_MS);

function shutdown() {
  clearInterval(intervalId);
  console.log('\n🛑 Simulador detenido.');
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
```

---

### `simulator/README.md`

```markdown
# Simulador ESP32 (`lotPlatano`)

Script en Node.js con `firebase-admin` que simula lecturas cada 5 minutos para `esp32_platano_01`, actualiza `devices/esp32_platano_01.lastSeen` y genera alertas fitosanitarias evitando duplicados en la misma hora.

## Configuración

1. Instala las dependencias del simulador:
   ```bash
   cd simulator
   npm install
   ```
2. En Firebase Console (`Configuración del proyecto -> Cuentas de servicio`), genera una clave privada JSON y guárdala como `simulator/serviceAccountKey.json` (archivo ignorado por Git), o define `GOOGLE_APPLICATION_CREDENTIALS`.
3. Ejecuta el simulador:
   ```bash
   npm start
   ```
```

---

