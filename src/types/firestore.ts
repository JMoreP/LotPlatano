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
