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
