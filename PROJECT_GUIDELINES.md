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