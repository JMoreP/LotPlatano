import AsyncStorage from '@react-native-async-storage/async-storage';

const HISTORIAL_STORAGE_KEY = '@lotplatano:historial_diagnosticos';
const COLA_PENDIENTE_STORAGE_KEY = '@lotplatano:diagnosticos_pendientes';
const MAX_HISTORIAL_ITEMS = 30;
const MAX_COLA_ITEMS = 10;

export type CategoriaDiagnostico =
  | 'hongo'
  | 'bacteria'
  | 'plaga'
  | 'nutricional'
  | 'hidrico_termico'
  | 'sana'
  | 'no_concluyente';

export type SeveridadDiagnostico = 'baja' | 'media' | 'alta';

export interface EntradaDiagnosticoCampo {
  imagenBase64?: string;
  imagenMimeType?: string;
  imagenUriLocal?: string;
  sintomasSeleccionados: string[];
  observacionLibre?: string;
  temperaturaActual: number | null;
  humedadActual: number | null;
  etapaCultivo: string;
}

export interface ResultadoDiagnosticoIA {
  esValidaParaDiagnostico: boolean;
  categoria: CategoriaDiagnostico;
  patologia: string;
  nombreCientifico: string;
  severidad: SeveridadDiagnostico;
  confianza: number;
  explicacion: string;
  accionesRecomendadas: string[];
  requiereAgronomo: boolean;
}

export interface RegistroDiagnostico {
  id: string;
  fechaISO: string;
  etapaCultivo: string;
  temperaturaActual: number | null;
  humedadActual: number | null;
  sintomasSeleccionados: string[];
  observacionLibre?: string;
  imagenUriLocal?: string;
  origen: 'gemini_vision' | 'heuristica_offline';
  estadoSincronizacion: 'completado' | 'pendiente_ia';
  resultado: ResultadoDiagnosticoIA;
}

export interface DiagnosticoPendienteCola {
  id: string;
  creadoEnISO: string;
  entrada: EntradaDiagnosticoCampo;
}

export interface ResultadoAnalisisServicio {
  registro: RegistroDiagnostico;
  sincronizadoConIA: boolean;
  pendientesEnCola: number;
}

const CATEGORIAS_VALIDAS: readonly CategoriaDiagnostico[] = [
  'hongo',
  'bacteria',
  'plaga',
  'nutricional',
  'hidrico_termico',
  'sana',
  'no_concluyente',
];

const SEVERIDADES_VALIDAS: readonly SeveridadDiagnostico[] = [
  'baja',
  'media',
  'alta',
];

function generarIdUnico(): string {
  return `diag_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function verificarConectividad(): Promise<boolean> {
  try {
    const Network = await import('expo-network');
    const estado = await Network.getNetworkStateAsync();
    return Boolean(estado.isConnected && estado.isInternetReachable !== false);
  } catch {
    // Si el módulo nativo ExpoNetwork no está en el binario actual, permitimos intentar fetch
    // y el try/catch del análisis caerá limpiamente al modo offline si no hay internet.
    return true;
  }
}

export async function obtenerHistorialDiagnosticos(): Promise<
  RegistroDiagnostico[]
> {
  try {
    const raw = await AsyncStorage.getItem(HISTORIAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as RegistroDiagnostico[];
  } catch {
    return [];
  }
}

export async function limpiarHistorialDiagnosticos(): Promise<void> {
  try {
    await AsyncStorage.removeItem(HISTORIAL_STORAGE_KEY);
  } catch {
    // Ignorar error de limpieza local
  }
}

export async function obtenerCantidadPendientes(): Promise<number> {
  try {
    const raw = await AsyncStorage.getItem(COLA_PENDIENTE_STORAGE_KEY);
    if (!raw) return 0;
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

async function guardarRegistroEnHistorial(
  registro: RegistroDiagnostico
): Promise<void> {
  const actual = await obtenerHistorialDiagnosticos();
  const filtrado = actual.filter((item) => item.id !== registro.id);
  const actualizado = [registro, ...filtrado].slice(0, MAX_HISTORIAL_ITEMS);
  await AsyncStorage.setItem(
    HISTORIAL_STORAGE_KEY,
    JSON.stringify(actualizado)
  );
}

async function encolarDiagnosticoPendiente(
  item: DiagnosticoPendienteCola
): Promise<number> {
  try {
    const raw = await AsyncStorage.getItem(COLA_PENDIENTE_STORAGE_KEY);
    const actual: DiagnosticoPendienteCola[] = raw
      ? (JSON.parse(raw) as DiagnosticoPendienteCola[])
      : [];
    const actualizado = [item, ...actual].slice(0, MAX_COLA_ITEMS);
    await AsyncStorage.setItem(
      COLA_PENDIENTE_STORAGE_KEY,
      JSON.stringify(actualizado)
    );
    return actualizado.length;
  } catch {
    return 0;
  }
}

function normalizarRespuestaIA(rawObj: unknown): ResultadoDiagnosticoIA | null {
  if (!rawObj || typeof rawObj !== 'object') return null;
  const data = rawObj as Record<string, unknown>;

  const esValida = Boolean(data.esValidaParaDiagnostico);
  const categoriaRaw =
    typeof data.categoria === 'string' ? data.categoria : 'no_concluyente';
  const categoria: CategoriaDiagnostico = CATEGORIAS_VALIDAS.includes(
    categoriaRaw as CategoriaDiagnostico
  )
    ? (categoriaRaw as CategoriaDiagnostico)
    : 'no_concluyente';

  const severidadRaw =
    typeof data.severidad === 'string' ? data.severidad : 'media';
  const severidad: SeveridadDiagnostico = SEVERIDADES_VALIDAS.includes(
    severidadRaw as SeveridadDiagnostico
  )
    ? (severidadRaw as SeveridadDiagnostico)
    : 'media';

  const confianzaRaw =
    typeof data.confianza === 'number' && !Number.isNaN(data.confianza)
      ? data.confianza > 0 && data.confianza <= 1
        ? data.confianza * 100
        : data.confianza
      : 50;
  const confianzaNum = Math.max(0, Math.min(100, Math.round(confianzaRaw)));

  const patologia =
    typeof data.patologia === 'string' && data.patologia.trim().length > 0
      ? data.patologia.trim()
      : 'Diagnóstico no concluyente';

  const nombreCientifico =
    typeof data.nombreCientifico === 'string'
      ? data.nombreCientifico.trim()
      : 'No determinado';

  const explicacion =
    typeof data.explicacion === 'string' && data.explicacion.trim().length > 0
      ? data.explicacion.trim()
      : 'No se pudo obtener una explicación detallada.';

  const acciones = Array.isArray(data.accionesRecomendadas)
    ? data.accionesRecomendadas
        .filter((a): a is string => typeof a === 'string' && a.trim().length > 0)
        .map((a) => a.trim())
    : [];

  const requiereAgronomo =
    Boolean(data.requiereAgronomo) ||
    confianzaNum < 65 ||
    /moko|ralstonia|fusarium|panamá|erwinia|cuarentena/i.test(
      `${patologia} ${nombreCientifico}`
    );

  return {
    esValidaParaDiagnostico: esValida,
    categoria: esValida ? categoria : 'no_concluyente',
    patologia,
    nombreCientifico,
    severidad,
    confianza: confianzaNum,
    explicacion,
    accionesRecomendadas:
      acciones.length > 0
        ? acciones
        : [
            'Inspeccionar otras plantas vecinas del lote para verificar si el síntoma se repite.',
          ],
    requiereAgronomo,
  };
}

async function consultarGeminiVision(
  entrada: EntradaDiagnosticoCampo,
  apiKey: string
): Promise<ResultadoDiagnosticoIA> {
  const tempTexto =
    entrada.temperaturaActual !== null
      ? `${entrada.temperaturaActual.toFixed(1)} °C`
      : 'No disponible';
  const humTexto =
    entrada.humedadActual !== null
      ? `${entrada.humedadActual.toFixed(1)}%`
      : 'No disponible';
  const sintomasTexto =
    entrada.sintomasSeleccionados.length > 0
      ? entrada.sintomasSeleccionados.join(', ')
      : 'Ninguno seleccionado en los atajos';
  const obsTexto = entrada.observacionLibre?.trim() || 'Sin observaciones adicionales';

  const promptSistema = `Eres un ingeniero agrónomo especialista en fitopatología del cultivo de Plátano Hartón (Musa AAB).
Analiza toda la evidencia disponible (imagen si se adjunta, síntomas marcados, observación libre de campo y telemetría del suelo/ambiente del ESP32).

REGLAS ESTRICTAS:
1. Diagnóstico abierto: los síntomas marcados son solo atajos opcionales. Identifica CUALQUIER patología, plaga, deficiencia nutricional o estrés real de Musa AAB (Sigatoka Negra Mycosphaerella fijiensis, Sigatoka Amarilla Mycosphaerella musicola, Picudo Negro Cosmopolites sordidus, Bacteriosis/Erwinia, Moko Ralstonia solanacearum, Mal de Panamá Fusarium oxysporum, Nematodos, deficiencias de Potasio K, Magnesio Mg, Boro B o Zinc Zn, estrés hídrico/térmico o planta sana).
2. Escudo anti-alucinaciones: si se adjunta una imagen y está muy borrosa, muy oscura, sobreexpuesta o NO muestra tejido vegetal / cultivo agrícola, DEBES responder con esValidaParaDiagnostico: false, categoria: "no_concluyente", confianza menor a 45 y explicar por qué se necesita una nueva foto.
3. Si patología es cuarentenaria o grave (Moko, Fusarium, Bacteriosis severa) o confianza < 65, establece requiereAgronomo: true.
4. Responde ÚNICAMENTE con un objeto JSON válido con esta estructura exacta:
{
  "esValidaParaDiagnostico": boolean,
  "categoria": "hongo" | "bacteria" | "plaga" | "nutricional" | "hidrico_termico" | "sana" | "no_concluyente",
  "patologia": string,
  "nombreCientifico": string,
  "severidad": "baja" | "media" | "alta",
  "confianza": number (porcentaje entero de 0 a 100, por ejemplo 92),
  "explicacion": string,
  "accionesRecomendadas": string[],
  "requiereAgronomo": boolean
}

CONTEXTO DEL LOTE:
- Etapa fenológica: ${entrada.etapaCultivo}
- Temperatura ambiental (ESP32): ${tempTexto}
- Humedad del suelo (ESP32): ${humTexto}
- Atajos de síntomas marcados: ${sintomasTexto}
- Observación libre del productor: ${obsTexto}`;

  interface GeminiPart {
    text?: string;
    inlineData?: { mimeType: string; data: string };
  }

  const parts: GeminiPart[] = [{ text: promptSistema }];
  if (entrada.imagenBase64) {
    parts.push({
      inlineData: {
        mimeType: entrada.imagenMimeType ?? 'image/jpeg',
        data: entrada.imagenBase64,
      },
    });
  }

  const modelosCandidatos = [
    'gemini-flash-lite-latest',
    'gemini-3.5-flash-lite',
    'gemini-flash-latest',
  ] as const;

  interface GeminiApiResponse {
    candidates?: {
      content?: {
        parts?: { text?: string }[];
      };
    }[];
  }

  let ultimoError: Error = new Error('No se pudo contactar a Gemini Vision');

  for (const modelo of modelosCandidatos) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 18000);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.2,
          },
        }),
      });

      if (!response.ok) {
        ultimoError = new Error(`Error Gemini API (${response.status}) en ${modelo}`);
        continue;
      }

      const json = (await response.json()) as GeminiApiResponse;
      const textContent = json.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!textContent) {
        ultimoError = new Error(`Respuesta vacía de ${modelo}`);
        continue;
      }

      const cleaned = textContent
        .replace(/^```json\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim();
      const parsed: unknown = JSON.parse(cleaned);
      const normalizado = normalizarRespuestaIA(parsed);
      if (!normalizado) {
        ultimoError = new Error(`Formato JSON inválido devuelto por ${modelo}`);
        continue;
      }
      return normalizado;
    } catch (err) {
      ultimoError =
        err instanceof Error ? err : new Error(`Fallo consultando ${modelo}`);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  throw ultimoError;
}

/**
 * Motor heurístico offline que cruza síntomas, palabras clave de observación libre
 * y telemetría actual del ESP32 para entregar un pre-diagnóstico agronómico inmediato sin internet.
 */
export function ejecutarMotorHeuristicoOffline(
  entrada: EntradaDiagnosticoCampo
): ResultadoDiagnosticoIA {
  const textoCombinado = `${entrada.sintomasSeleccionados.join(' ')} ${
    entrada.observacionLibre ?? ''
  }`.toLowerCase();

  const temp = entrada.temperaturaActual;
  const hum = entrada.humedadActual;
  const hayAltaHumedad = hum !== null && hum >= 68;
  const hayDeficitHidrico = hum !== null && hum < 35;
  const hayEstresTermico = temp !== null && temp >= 29;

  if (
    /cormo|galer[ií]a|picudo|taladr|larva|gorgojo/.test(textoCombinado)
  ) {
    return {
      esValidaParaDiagnostico: true,
      categoria: 'plaga',
      patologia: 'Sospecha de Picudo Negro del Plátano',
      nombreCientifico: 'Cosmopolites sordidus',
      severidad: 'alta',
      confianza: 74,
      explicacion:
        'Las observaciones de galerías o daños en la zona del cormo coinciden con ataque de Picudo Negro, plaga que debilita el anclaje de la planta y reduce el peso del racimo.',
      accionesRecomendadas: [
        'Instalar trampas tipo disco de cepa o cuña en la base de las plantas afectadas.',
        'Realizar deshoje sanitario y picado fino de pseudotallos recién cosechados para eliminar criaderos.',
        'Consultar con el agrónomo para definir control biológico con Beauveria bassiana.',
      ],
      requiereAgronomo: true,
    };
  }

  if (
    /acuosa|pudrici[oó]n|mal olor|moko|exudado|bacteri/.test(textoCombinado)
  ) {
    return {
      esValidaParaDiagnostico: true,
      categoria: 'bacteria',
      patologia: 'Posible Bacteriosis / Moko en estudio',
      nombreCientifico: 'Dickeya spp. / Ralstonia solanacearum',
      severidad: 'alta',
      confianza: 62,
      explicacion:
        'Los síntomas de pudrición acuosa o marchitez vascular requieren descarte inmediato de enfermedades cuarentenarias bacterianas antes de manipular herramientas.',
      accionesRecomendadas: [
        'Aislar la planta y evitar cortes con machete sin desinfección previa.',
        'Desinfectar herramientas con amonio cuaternario o hipoclorito entre cada cepa.',
        'Solicitar visita prioritaria de un ingeniero agrónomo para toma de muestra.',
      ],
      requiereAgronomo: true,
    };
  }

  if (
    /fungicas|puntos negros|manchas f[uú]ngicas|sigatoka|mota/.test(
      textoCombinado
    )
  ) {
    return {
      esValidaParaDiagnostico: true,
      categoria: 'hongo',
      patologia: 'Sigatoka Negra (Pre-diagnóstico)',
      nombreCientifico: 'Mycosphaerella fijiensis',
      severidad: hayAltaHumedad ? 'alta' : 'media',
      confianza: hayAltaHumedad ? 82 : 73,
      explicacion: `Las manchas necróticas/punteado oscuro en lámina foliar son características de Sigatoka Negra.${
        hum !== null
          ? ` La humedad actual del suelo (${hum.toFixed(1)}%) ${
              hayAltaHumedad
                ? 'favorece la germinación de esporas.'
                : 'sugiere mantener vigilancia de rocío foliar.'
            }`
          : ''
      }`,
      accionesRecomendadas: [
        'Ejecutar deshoje sanitario (cirugía) eliminando únicamente las hojas o puntas con más del 50% de área afectada.',
        'Mejorar la ventilación del lote mediante control oportuno de malezas y deshije.',
        'Evaluar aplicación rotativa de fungicida sistémico o protector bajo criterio técnico.',
      ],
      requiereAgronomo: hayAltaHumedad,
    };
  }

  if (/necrosis|borde seco|punta seca/.test(textoCombinado)) {
    return {
      esValidaParaDiagnostico: true,
      categoria: 'nutricional',
      patologia: 'Deficiencia de Potasio o Necrosis Marginal',
      nombreCientifico: 'Desbalance nutricional (K) / Estrés foliar',
      severidad: 'media',
      confianza: 70,
      explicacion: `El secamiento perimetral con halo amarillento suele asociarse a deficiencia de Potasio (K) en etapa de ${entrada.etapaCultivo.toLowerCase()} o a toxicidad/estrés hídrico.`,
      accionesRecomendadas: [
        'Verificar el plan de fertilización potásica acorde a la etapa fenológica actual.',
        'Comprobar drenaje y humedad radicular para asegurar absorción eficiente de nutrientes.',
      ],
      requiereAgronomo: false,
    };
  }

  if (/turgencia|hojas ca[ií]das|marchit|dobladas/.test(textoCombinado)) {
    return {
      esValidaParaDiagnostico: true,
      categoria: 'hidrico_termico',
      patologia: hayDeficitHidrico
        ? 'Estrés Hídrico por Déficit de Humedad'
        : 'Pérdida de Turgencia / Estrés Vascular',
      nombreCientifico: 'Estrés fisiológico (Musa AAB)',
      severidad: hayDeficitHidrico || hayEstresTermico ? 'alta' : 'media',
      confianza: 72,
      explicacion: `El doblamiento de hojas inferiores indica déficit hídrico o compromiso radicular.${
        hum !== null
          ? ` El sensor ESP32 reporta ${hum.toFixed(1)}% de humedad y ${
              temp !== null ? `${temp.toFixed(1)} °C` : 'temperatura sin lectura'
            }.`
          : ''
      }`,
      accionesRecomendadas: [
        hayDeficitHidrico
          ? 'Programar riego suplementario inmediato en la zona de goteo de la cepa.'
          : 'Revisar raíces superficiales y base del cormo en busca de pudrición o nematodos.',
        'Aplicar cobertura vegetal (mulch) para reducir la evaporación del suelo.',
      ],
      requiereAgronomo: !hayDeficitHidrico,
    };
  }

  if (/clorosis|manchas amarillas|amarill/.test(textoCombinado)) {
    return {
      esValidaParaDiagnostico: true,
      categoria: 'nutricional',
      patologia: 'Clorosis Foliar (Posible deficiencia de Mg / N)',
      nombreCientifico: 'Desbalance nutricional / Estrés clorofílico',
      severidad: 'media',
      confianza: 68,
      explicacion:
        'Las estrías y manchas amarillas paralelas a las nervaduras suelen corresponder a deficiencia de Magnesio o Nitrógeno, o bien a etapas iniciales de Sigatoka Amarilla.',
      accionesRecomendadas: [
        'Revisar si el amarillamiento ocurre en hojas viejas (Mg/K) o en hojas jóvenes.',
        'Complementar con análisis foliar o inspección fotográfica cuando haya conexión a internet.',
      ],
      requiereAgronomo: false,
    };
  }

  // Si solo se adjuntó foto sin conexión ni síntomas marcados
  if (entrada.imagenBase64 && entrada.sintomasSeleccionados.length === 0) {
    return {
      esValidaParaDiagnostico: true,
      categoria: 'no_concluyente',
      patologia: 'Foto en Cola Offline (Pendiente de IA)',
      nombreCientifico: 'Sincronización pendiente con Gemini Vision',
      severidad: 'baja',
      confianza: 55,
      explicacion:
        'Sin conexión a internet en el lote no es posible inspeccionar la fotografía con Gemini Vision. La evidencia quedó guardada y se analizará automáticamente al recuperar señal.',
      accionesRecomendadas: [
        'Mantener la aplicación o regresar más tarde cuando disponga de Wi-Fi o datos móviles.',
        'Si observa síntomas urgentes, marque los atajos visuales para un pre-diagnóstico heurístico inmediato.',
      ],
      requiereAgronomo: false,
    };
  }

  return {
    esValidaParaDiagnostico: true,
    categoria: 'hidrico_termico',
    patologia: 'Observación Registrada (Pre-diagnóstico Local)',
    nombreCientifico: 'Evaluación preliminar offline',
    severidad: 'baja',
    confianza: 60,
    explicacion:
      'Se registró la observación en campo sin conexión a internet. Al sincronizarse con Gemini Vision se emitirá la evaluación fitopatológica completa.',
    accionesRecomendadas: [
      'Monitorear la evolución de la planta durante las próximas 48 horas.',
      'Sincronizar el análisis al recuperar conexión a internet.',
    ],
    requiereAgronomo: true,
  };
}

/**
 * Analiza el diagnóstico de campo usando Gemini Vision (si hay conexión y API key)
 * o mediante el motor heurístico offline con cola de sincronización automática.
 */
export async function analizarDiagnosticoCampo(
  entrada: EntradaDiagnosticoCampo
): Promise<ResultadoAnalisisServicio> {
  const id = generarIdUnico();
  const fechaISO = new Date().toISOString();
  const apiKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY?.trim() ?? '';
  const enLinea = await verificarConectividad();

  if (enLinea && apiKey.length > 0) {
    try {
      const resultadoIA = await consultarGeminiVision(entrada, apiKey);
      const registro: RegistroDiagnostico = {
        id,
        fechaISO,
        etapaCultivo: entrada.etapaCultivo,
        temperaturaActual: entrada.temperaturaActual,
        humedadActual: entrada.humedadActual,
        sintomasSeleccionados: entrada.sintomasSeleccionados,
        observacionLibre: entrada.observacionLibre,
        imagenUriLocal: entrada.imagenUriLocal,
        origen: 'gemini_vision',
        estadoSincronizacion: 'completado',
        resultado: resultadoIA,
      };
      await guardarRegistroEnHistorial(registro);
      const pendientes = await obtenerCantidadPendientes();
      return {
        registro,
        sincronizadoConIA: true,
        pendientesEnCola: pendientes,
      };
    } catch {
      // Si la llamada a Gemini falla por red inestable, caer limpiamente al motor offline y encolar
    }
  }

  const resultadoOffline = ejecutarMotorHeuristicoOffline(entrada);
  const registroOffline: RegistroDiagnostico = {
    id,
    fechaISO,
    etapaCultivo: entrada.etapaCultivo,
    temperaturaActual: entrada.temperaturaActual,
    humedadActual: entrada.humedadActual,
    sintomasSeleccionados: entrada.sintomasSeleccionados,
    observacionLibre: entrada.observacionLibre,
    imagenUriLocal: entrada.imagenUriLocal,
    origen: 'heuristica_offline',
    estadoSincronizacion: 'pendiente_ia',
    resultado: resultadoOffline,
  };

  await guardarRegistroEnHistorial(registroOffline);
  const pendientesEnCola = await encolarDiagnosticoPendiente({
    id,
    creadoEnISO: fechaISO,
    entrada,
  });

  return {
    registro: registroOffline,
    sincronizadoConIA: false,
    pendientesEnCola,
  };
}

/**
 * Procesa la cola pendiente de diagnósticos offline con Gemini Vision apenas regresa la conectividad.
 */
export async function sincronizarDiagnosticosPendientes(): Promise<{
  sincronizados: number;
  pendientes: number;
}> {
  const apiKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY?.trim() ?? '';
  if (apiKey.length === 0) {
    return {
      sincronizados: 0,
      pendientes: await obtenerCantidadPendientes(),
    };
  }

  const enLinea = await verificarConectividad();
  if (!enLinea) {
    return {
      sincronizados: 0,
      pendientes: await obtenerCantidadPendientes(),
    };
  }

  try {
    const raw = await AsyncStorage.getItem(COLA_PENDIENTE_STORAGE_KEY);
    if (!raw) return { sincronizados: 0, pendientes: 0 };
    const cola = JSON.parse(raw) as DiagnosticoPendienteCola[];
    if (!Array.isArray(cola) || cola.length === 0) {
      return { sincronizados: 0, pendientes: 0 };
    }

    const historial = await obtenerHistorialDiagnosticos();
    const restantes: DiagnosticoPendienteCola[] = [];
    let sincronizados = 0;

    for (const item of cola) {
      try {
        const resultadoIA = await consultarGeminiVision(item.entrada, apiKey);
        const idx = historial.findIndex((h) => h.id === item.id);
        if (idx >= 0) {
          historial[idx] = {
            ...historial[idx],
            origen: 'gemini_vision',
            estadoSincronizacion: 'completado',
            resultado: resultadoIA,
          };
        }
        sincronizados += 1;
      } catch {
        restantes.push(item);
      }
    }

    await AsyncStorage.setItem(
      HISTORIAL_STORAGE_KEY,
      JSON.stringify(historial.slice(0, MAX_HISTORIAL_ITEMS))
    );
    await AsyncStorage.setItem(
      COLA_PENDIENTE_STORAGE_KEY,
      JSON.stringify(restantes)
    );

    return {
      sincronizados,
      pendientes: restantes.length,
    };
  } catch {
    return {
      sincronizados: 0,
      pendientes: await obtenerCantidadPendientes(),
    };
  }
}
