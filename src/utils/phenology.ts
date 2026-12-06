/**
 * Modelo fenológico del Plátano Hartón (Musa AAB).
 * Ciclo estándar de 300 días (10 meses) dividido en 4 etapas agronómicas clave.
 */

export type EtapaFenologicaKey = 'establecimiento' | 'vegetativo' | 'floracion' | 'llenado';

export interface EtapaFenologicaInfo {
  key: EtapaFenologicaKey;
  nombre: string;
  descripcion: string;
  meses: string;
  diasRango: readonly [number, number];
  humedadMin: number;
  humedadMax: number;
  color: string;
  icono: string;
}

export const ETAPAS_FENOLOGICAS: Record<EtapaFenologicaKey, EtapaFenologicaInfo> = {
  establecimiento: {
    key: 'establecimiento',
    nombre: 'Brotación y Establecimiento',
    descripcion: 'Enraizamiento inicial, emisión del colino y primeras hojas.',
    meses: 'Meses 1–2',
    diasRango: [0, 60] as const,
    humedadMin: 40,
    humedadMax: 65,
    color: '#10B981',
    icono: 'sprout',
  },
  vegetativo: {
    key: 'vegetativo',
    nombre: 'Crecimiento Vegetativo',
    descripcion: 'Emisión activa de hojas funcionales y desarrollo robusto del pseudotallo.',
    meses: 'Meses 3–6',
    diasRango: [61, 180] as const,
    humedadMin: 45,
    humedadMax: 70,
    color: '#059669',
    icono: 'leaf',
  },
  floracion: {
    key: 'floracion',
    nombre: 'Floración y Bellota',
    descripcion: 'Diferenciación floral, emergencia de la bellota (inflorescencia) y apertura de brácteas.',
    meses: 'Mes 7–7.5',
    diasRango: [181, 225] as const,
    humedadMin: 50,
    humedadMax: 75,
    color: '#8B5CF6',
    icono: 'flower',
  },
  llenado: {
    key: 'llenado',
    nombre: 'Llenado de Racimo',
    descripcion: 'Engrose, calibración y maduración fisiológica de los dedos de plátano.',
    meses: 'Meses 8–10',
    diasRango: [226, 300] as const,
    humedadMin: 45,
    humedadMax: 70,
    color: '#F59E0B',
    icono: 'basket',
  },
};

export const CICLO_TOTAL_DIAS = 300;

export interface EstadoFenologico {
  diasTranscurridos: number;
  diasTotales: number;
  diasRestantes: number;
  porcentajeCiclo: number; // 0.0 - 100.0
  fechaCosechaEstimada: string;
  etapa: EtapaFenologicaInfo;
  humedadMin: number;
  humedadMax: number;
  esCosechaLista: boolean;
}

/**
 * Retorna la fecha de siembra por defecto (hace 115 días) en formato YYYY-MM-DD.
 */
export function getDefaultPlantingDate(): string {
  const d = new Date();
  d.setDate(d.getDate() - 115);
  return toLocalISODate(d);
}

/**
 * Formatea una fecha en `YYYY-MM-DD` usando la zona horaria local (evita el desfase UTC de toISOString).
 */
export function toLocalISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Convierte una fecha de siembra `YYYY-MM-DD` (o ISO) a milisegundos al inicio del día local.
 */
export function parsePlantingDateMs(fechaSiembraISO: string): number {
  if (/^\d{4}-\d{2}-\d{2}$/.test(fechaSiembraISO)) {
    const [year, month, day] = fechaSiembraISO.split('-').map(Number);
    return new Date(year, month - 1, day, 0, 0, 0, 0).getTime();
  }
  const ms = new Date(fechaSiembraISO).getTime();
  return Number.isNaN(ms) ? parsePlantingDateMs(getDefaultPlantingDate()) : ms;
}

/**
 * Calcula el estado fenológico actual del lote de plátano a partir de la fecha de siembra.
 *
 * @param fechaSiembraISO Fecha en formato 'YYYY-MM-DD' o ISO
 * @param fechaReferenciaMs Timestamp de referencia (por defecto Date.now())
 */
export function calcularEstadoFenologico(
  fechaSiembraISO: string,
  fechaReferenciaMs?: number
): EstadoFenologico {
  const now = fechaReferenciaMs ?? Date.now();
  
  const plantingMs = parsePlantingDateMs(fechaSiembraISO);

  const diffMs = now - plantingMs;
  const rawDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const diasTranscurridos = Math.max(0, rawDays);

  const diasRestantes = Math.max(0, CICLO_TOTAL_DIAS - diasTranscurridos);
  const rawPercent = (diasTranscurridos / CICLO_TOTAL_DIAS) * 100;
  const porcentajeCiclo = Math.min(100, Math.max(0, Math.round(rawPercent * 10) / 10));

  // Fecha estimada de cosecha (siembra + 300 días)
  const fechaCosecha = new Date(plantingMs);
  fechaCosecha.setDate(fechaCosecha.getDate() + CICLO_TOTAL_DIAS);
  const fechaCosechaEstimada = fechaCosecha.toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const esCosechaLista = diasTranscurridos >= CICLO_TOTAL_DIAS;

  // Determinar etapa según día
  let etapaKey: EtapaFenologicaKey = 'llenado';
  if (diasTranscurridos <= 60) {
    etapaKey = 'establecimiento';
  } else if (diasTranscurridos <= 180) {
    etapaKey = 'vegetativo';
  } else if (diasTranscurridos <= 225) {
    etapaKey = 'floracion';
  } else {
    etapaKey = 'llenado';
  }

  const etapaInfo = ETAPAS_FENOLOGICAS[etapaKey];

  return {
    diasTranscurridos,
    diasTotales: CICLO_TOTAL_DIAS,
    diasRestantes,
    porcentajeCiclo,
    fechaCosechaEstimada,
    etapa: etapaInfo,
    humedadMin: etapaInfo.humedadMin,
    humedadMax: etapaInfo.humedadMax,
    esCosechaLista,
  };
}
