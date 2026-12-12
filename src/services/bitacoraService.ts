import type Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ComponentProps } from 'react';

import {
  obtenerHistorialDiagnosticos,
  type RegistroDiagnostico,
} from '@/services/plantDiagnosticsService';

const LABORES_STORAGE_KEY = '@lotplatano:bitacora_labores';
const MAX_LABORES_ITEMS = 120;

type IoniconName = ComponentProps<typeof Ionicons>['name'];

export type TipoLaborBitacora =
  | 'riego'
  | 'fertilizacion'
  | 'deshoje'
  | 'deshije'
  | 'fumigacion'
  | 'maleza'
  | 'embolse'
  | 'cosecha';

export type FiltroBitacora = 'todas' | 'labores' | 'fitosanitario' | 'cosecha';

export interface MetaLaborBitacora {
  tipo: TipoLaborBitacora;
  etiqueta: string;
  descripcionCorta: string;
  icono: IoniconName;
  color: string;
  grupoFiltro: Exclude<FiltroBitacora, 'todas'>;
}

export const CATALOGO_LABORES: readonly MetaLaborBitacora[] = [
  {
    tipo: 'riego',
    etiqueta: 'Riego',
    descripcionCorta: 'Reposición hídrica del lote',
    icono: 'water-outline',
    color: '#0EA5E9',
    grupoFiltro: 'labores',
  },
  {
    tipo: 'fertilizacion',
    etiqueta: 'Fertilización',
    descripcionCorta: 'Abonado edáfico o foliar',
    icono: 'nutrition-outline',
    color: '#10B981',
    grupoFiltro: 'labores',
  },
  {
    tipo: 'deshoje',
    etiqueta: 'Deshoje sanitario',
    descripcionCorta: 'Poda de hojas enfermas o dobladas',
    icono: 'cut-outline',
    color: '#F59E0B',
    grupoFiltro: 'fitosanitario',
  },
  {
    tipo: 'fumigacion',
    etiqueta: 'Fumigación',
    descripcionCorta: 'Aplicación fitosanitaria / control',
    icono: 'flask-outline',
    color: '#EF4444',
    grupoFiltro: 'fitosanitario',
  },
  {
    tipo: 'deshije',
    etiqueta: 'Deshije',
    descripcionCorta: 'Selección de colino sucesor',
    icono: 'git-branch-outline',
    color: '#14B8A6',
    grupoFiltro: 'labores',
  },
  {
    tipo: 'maleza',
    etiqueta: 'Control de maleza',
    descripcionCorta: 'Plateo o guadaña del lote',
    icono: 'leaf-outline',
    color: '#84CC16',
    grupoFiltro: 'labores',
  },
  {
    tipo: 'embolse',
    etiqueta: 'Embolse / Encinte',
    descripcionCorta: 'Protección y marcado de racimo',
    icono: 'shield-checkmark-outline',
    color: '#8B5CF6',
    grupoFiltro: 'cosecha',
  },
  {
    tipo: 'cosecha',
    etiqueta: 'Cosecha',
    descripcionCorta: 'Corte y pesaje de racimos',
    icono: 'basket-outline',
    color: '#D97706',
    grupoFiltro: 'cosecha',
  },
] as const;

export function obtenerMetaLabor(tipo: TipoLaborBitacora): MetaLaborBitacora {
  return CATALOGO_LABORES.find((item) => item.tipo === tipo) ?? CATALOGO_LABORES[0];
}

export interface EntradaLaborBitacora {
  id: string;
  fechaISO: string;
  tipoLabor: TipoLaborBitacora;
  responsable?: string;
  productoDosis?: string;
  observacion?: string;
  diaCiclo: number;
  etapaCultivo: string;
  temperaturaActual: number | null;
  humedadActual: number | null;
}

export interface NuevaLaborInput {
  tipoLabor: TipoLaborBitacora;
  responsable?: string;
  productoDosis?: string;
  observacion?: string;
  diaCiclo: number;
  etapaCultivo: string;
  temperaturaActual: number | null;
  humedadActual: number | null;
}

export type EventoBitacora =
  | {
      kind: 'labor';
      id: string;
      fechaISO: string;
      labor: EntradaLaborBitacora;
    }
  | {
      kind: 'diagnostico';
      id: string;
      fechaISO: string;
      diagnostico: RegistroDiagnostico;
    };

function esEntradaLaborValida(valor: unknown): valor is EntradaLaborBitacora {
  if (!valor || typeof valor !== 'object') return false;
  const obj = valor as Record<string, unknown>;
  return (
    typeof obj.id === 'string' &&
    typeof obj.fechaISO === 'string' &&
    typeof obj.tipoLabor === 'string' &&
    typeof obj.diaCiclo === 'number' &&
    typeof obj.etapaCultivo === 'string'
  );
}

export async function obtenerLaboresBitacora(): Promise<EntradaLaborBitacora[]> {
  try {
    const raw = await AsyncStorage.getItem(LABORES_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(esEntradaLaborValida);
  } catch {
    return [];
  }
}

export async function guardarLaborBitacora(
  entrada: NuevaLaborInput
): Promise<EntradaLaborBitacora> {
  const ahora = new Date();
  const nuevoRegistro: EntradaLaborBitacora = {
    id: `labor_${ahora.getTime()}_${Math.random().toString(36).slice(2, 7)}`,
    fechaISO: ahora.toISOString(),
    tipoLabor: entrada.tipoLabor,
    responsable: entrada.responsable?.trim() || undefined,
    productoDosis: entrada.productoDosis?.trim() || undefined,
    observacion: entrada.observacion?.trim() || undefined,
    diaCiclo: entrada.diaCiclo,
    etapaCultivo: entrada.etapaCultivo,
    temperaturaActual: entrada.temperaturaActual,
    humedadActual: entrada.humedadActual,
  };

  const existentes = await obtenerLaboresBitacora();
  const actualizados = [nuevoRegistro, ...existentes].slice(0, MAX_LABORES_ITEMS);
  await AsyncStorage.setItem(LABORES_STORAGE_KEY, JSON.stringify(actualizados));
  return nuevoRegistro;
}

export async function eliminarLaborBitacora(id: string): Promise<void> {
  const existentes = await obtenerLaboresBitacora();
  const filtrados = existentes.filter((item) => item.id !== id);
  await AsyncStorage.setItem(LABORES_STORAGE_KEY, JSON.stringify(filtrados));
}

export async function obtenerLineaTiempoUnificada(): Promise<EventoBitacora[]> {
  const [labores, diagnosticos] = await Promise.all([
    obtenerLaboresBitacora(),
    obtenerHistorialDiagnosticos(),
  ]);

  const eventosLabores: EventoBitacora[] = labores.map((labor) => ({
    kind: 'labor',
    id: labor.id,
    fechaISO: labor.fechaISO,
    labor,
  }));

  const eventosDiagnosticos: EventoBitacora[] = diagnosticos.map((diagnostico) => ({
    kind: 'diagnostico',
    id: `diag_${diagnostico.id}`,
    fechaISO: diagnostico.fechaISO,
    diagnostico,
  }));

  return [...eventosLabores, ...eventosDiagnosticos].sort((a, b) => {
    const timeA = Date.parse(a.fechaISO) || 0;
    const timeB = Date.parse(b.fechaISO) || 0;
    return timeB - timeA;
  });
}

export function cumpleFiltroBitacora(
  evento: EventoBitacora,
  filtro: FiltroBitacora
): boolean {
  if (filtro === 'todas') return true;
  if (evento.kind === 'diagnostico') {
    return filtro === 'fitosanitario';
  }
  const meta = obtenerMetaLabor(evento.labor.tipoLabor);
  return meta.grupoFiltro === filtro;
}

export function formatearFechaCortaBitacora(fechaISO: string): string {
  const date = new Date(fechaISO);
  if (Number.isNaN(date.getTime())) return 'Fecha no disponible';

  const meses = [
    'ene',
    'feb',
    'mar',
    'abr',
    'may',
    'jun',
    'jul',
    'ago',
    'sep',
    'oct',
    'nov',
    'dic',
  ];
  const dia = String(date.getDate()).padStart(2, '0');
  const mes = meses[date.getMonth()] ?? 'ene';
  const horas = String(date.getHours()).padStart(2, '0');
  const mins = String(date.getMinutes()).padStart(2, '0');

  return `${dia} ${mes} · ${horas}:${mins}`;
}

export function generarResumenTextoBitacora(
  eventos: EventoBitacora[],
  etapaActual: string,
  diaCiclo: number
): string {
  const encabezado = [
    '🌱 *Bitácora del Lote — lotPlatano*',
    `Etapa actual: ${etapaActual} (Día ${diaCiclo}/300)`,
    `Total de registros: ${eventos.length}`,
    '',
  ];

  const ultimos = eventos.slice(0, 10);
  if (ultimos.length === 0) {
    return [...encabezado, 'Sin registros aún en la bitácora.'].join('\n');
  }

  const lineas = ultimos.map((evento) => {
    const fecha = formatearFechaCortaBitacora(evento.fechaISO);
    if (evento.kind === 'labor') {
      const meta = obtenerMetaLabor(evento.labor.tipoLabor);
      const detalles: string[] = [];
      if (evento.labor.productoDosis) detalles.push(evento.labor.productoDosis);
      if (evento.labor.responsable) detalles.push(`Resp: ${evento.labor.responsable}`);
      const extra = detalles.length > 0 ? ` (${detalles.join(' · ')})` : '';
      return `• [${fecha}] ${meta.etiqueta}${extra} — Día ${evento.labor.diaCiclo}`;
    }
    const diag = evento.diagnostico;
    return `• [${fecha}] 🔬 Diagnóstico IA: ${diag.resultado.patologia} (${diag.resultado.confianza}% · Sev. ${diag.resultado.severidad})`;
  });

  return [...encabezado, 'Últimos eventos:', ...lineas].join('\n');
}
