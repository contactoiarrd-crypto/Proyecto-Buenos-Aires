import { Municipality, MunicipalityStatus, HourlyPoint, WeatherMetrics, RiskEvaluation, RiskTriggerType, FieldReportOverride } from '../types/satp';

const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast';
const FIELD_REPORTS_STORAGE_KEY = 'satp_ba_field_reports_v4';

// Vigencia máxima estricta de cualquier reporte local: 24 horas exactas (en milisegundos)
export const FIELD_REPORT_TTL_MS = 24 * 60 * 60 * 1000;

// Calcula el texto legible del tiempo restante antes de que el reporte local caduque a las 24h
export function formatRemainingValidity(
  report?: FieldReportOverride,
  nowMs: number = Date.now()
): string {
  if (!report) return '';
  const created = report.createdAtMs || nowMs;
  const expires = report.expiresAtMs || created + FIELD_REPORT_TTL_MS;
  const diffMs = expires - nowMs;

  if (diffMs <= 0) return 'Expirado (>24h)';

  const totalMinutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;

  if (hours > 0) {
    return `${hours}h ${mins.toString().padStart(2, '0')}m restantes`;
  }
  return `${mins} min restantes`;
}

// Verifica si un reporte local ya superó las 24 horas de vigencia
export function isFieldReportExpired(
  report?: FieldReportOverride,
  nowMs: number = Date.now()
): boolean {
  if (!report) return true;
  const created = report.createdAtMs;
  const expires = report.expiresAtMs ?? (created ? created + FIELD_REPORT_TTL_MS : undefined);
  if (!expires) return false;
  return nowMs >= expires;
}

// Normaliza un reporte asignándole su ventana de caducidad de 24 horas si no la tuviera
function withExpirationTimestamps(report: FieldReportOverride, nowMs: number = Date.now()): FieldReportOverride {
  const createdAtMs = report.createdAtMs ?? nowMs;
  const expiresAtMs = report.expiresAtMs ?? createdAtMs + FIELD_REPORT_TTL_MS;
  return {
    ...report,
    createdAtMs,
    expiresAtMs
  };
}

// Obtiene los reportes locales vigentes y ELIMINA AUTOMÁTICAMENTE los que hayan cumplido 24 horas
export function getFieldReports(): Record<string, FieldReportOverride> {
  const nowMs = Date.now();
  try {
    // Limpieza automática de cualquier clave legada (v1, v2, v3 o semillas de prueba previas)
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith('satp_ba_') && k !== FIELD_REPORTS_STORAGE_KEY) {
        localStorage.removeItem(k);
      }
    }

    const raw = localStorage.getItem(FIELD_REPORTS_STORAGE_KEY);
    if (!raw) return {};

    const parsed: Record<string, FieldReportOverride> = JSON.parse(raw);
    const validReports: Record<string, FieldReportOverride> = {};
    let hadExpiredOrUpdated = false;

    Object.entries(parsed).forEach(([muniId, rep]) => {
      if (!rep) return;
      const normalized = withExpirationTimestamps(rep, nowMs);
      if (!isFieldReportExpired(normalized, nowMs)) {
        validReports[muniId] = normalized;
        if (!rep.expiresAtMs || !rep.createdAtMs) {
          hadExpiredOrUpdated = true;
        }
      } else {
        // Superó las 24 horas -> desaparece automáticamente por quedar fuera de ventana
        hadExpiredOrUpdated = true;
      }
    });

    if (hadExpiredOrUpdated) {
      localStorage.setItem(FIELD_REPORTS_STORAGE_KEY, JSON.stringify(validReports));
    }

    return validReports;
  } catch {
    return {};
  }
}

export function saveFieldReport(report: FieldReportOverride): Record<string, FieldReportOverride> {
  const nowMs = Date.now();
  const normalized = withExpirationTimestamps(report, nowMs);
  try {
    const current = getFieldReports();
    const updated: Record<string, FieldReportOverride> = { ...current };
    if (!isFieldReportExpired(normalized, nowMs)) {
      updated[normalized.municipalityId] = normalized;
    }
    localStorage.setItem(FIELD_REPORTS_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return { [normalized.municipalityId]: normalized };
  }
}

export function saveBulkFieldReports(
  reports: FieldReportOverride[],
  replaceExisting: boolean = false
): Record<string, FieldReportOverride> {
  const nowMs = Date.now();
  try {
    const current = replaceExisting ? {} : getFieldReports();
    const updated: Record<string, FieldReportOverride> = { ...current };
    reports.forEach((rep) => {
      const normalized = withExpirationTimestamps(rep, nowMs);
      if (!isFieldReportExpired(normalized, nowMs)) {
        updated[normalized.municipalityId] = normalized;
      }
    });
    localStorage.setItem(FIELD_REPORTS_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    const fallback: Record<string, FieldReportOverride> = {};
    reports.forEach((rep) => {
      const normalized = withExpirationTimestamps(rep, nowMs);
      if (!isFieldReportExpired(normalized, nowMs)) {
        fallback[normalized.municipalityId] = normalized;
      }
    });
    return fallback;
  }
}

export function removeFieldReport(municipalityId: string): Record<string, FieldReportOverride> {
  try {
    const current = getFieldReports();
    delete current[municipalityId];
    localStorage.setItem(FIELD_REPORTS_STORAGE_KEY, JSON.stringify(current));
    return current;
  } catch {
    return {};
  }
}

export function clearAllFieldReports(): Record<string, FieldReportOverride> {
  try {
    localStorage.setItem(FIELD_REPORTS_STORAGE_KEY, JSON.stringify({}));
    return {};
  } catch {
    return {};
  }
}

// Normaliza texto para emparejar nombres de municipios desde archivos Excel (sin tildes, abreviaturas comunes, etc.)
export function normalizeMunicipalityString(str: string): string {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\bgral\.?\b/g, 'general')
    .replace(/\bcnel\.?\b/g, 'coronel')
    .replace(/\bpte\.?\b/g, 'presidente')
    .replace(/\balte\.?\b/g, 'almirante')
    .replace(/\bsgd\.?\b/g, 'salliquel')
    .replace(/\b9 de julio\b/g, 'nueve de julio')
    .replace(/\b25 de mayo\b/g, 'veinticinco de mayo')
    .replace(/\b3 de febrero\b/g, 'tres de febrero')
    .replace(/[^a-z0-9]/g, '');
}

export function matchMunicipalityFromText(
  rawName: string,
  municipalities: Municipality[]
): Municipality | undefined {
  const norm = normalizeMunicipalityString(rawName);
  if (!norm) return undefined;

  // 1. Coincidencia exacta por nombre o ID normalizado
  const exact = municipalities.find(
    (m) =>
      normalizeMunicipalityString(m.nombre) === norm ||
      normalizeMunicipalityString(m.id) === norm ||
      normalizeMunicipalityString(m.cabecera) === norm
  );
  if (exact) return exact;

  // 2. Coincidencia parcial contenida
  return municipalities.find((m) => {
    const mNorm = normalizeMunicipalityString(m.nombre);
    return mNorm.includes(norm) || norm.includes(mNorm);
  });
}

// Evalúa la matriz integrada de umbrales hidrometeorológicos (Precipitación + Ráfagas de Viento)
export function evaluateRisk(metrics: WeatherMetrics): RiskEvaluation {
  const r24 = metrics.rainPast24h;
  const r72 = metrics.rainForecast72h;
  const peak = Math.max(metrics.peakHourlyForecast, metrics.peakPast24h);
  const windMax = Math.max(metrics.maxWindGusts, metrics.maxWindPast24h);

  // 1. Nivel de severidad por Lluvia (0=Verde, 1=Amarillo, 2=Naranja, 3=Rojo)
  let rainRank = 0;
  if (r24 >= 70 || r72 >= 100 || peak >= 50) {
    rainRank = 3;
  } else if ((r24 >= 40 && r24 < 70) || (r72 >= 60 && r72 < 100) || peak >= 35) {
    rainRank = 2;
  } else if ((r24 >= 15 && r24 < 40) || (r72 >= 20 && r72 < 60) || peak >= 20) {
    rainRank = 1;
  }

  // 2. Nivel de severidad por Viento / Ráfagas (0=Verde, 1=Amarillo, 2=Naranja, 3=Rojo)
  // Umbrales SMN / Defensa Civil PBA para ráfagas a 10m:
  // Amarillo: 50 a 69.9 km/h | Naranja: 70 a 89.9 km/h | Rojo: >= 90 km/h
  let windRank = 0;
  if (windMax >= 90) {
    windRank = 3;
  } else if (windMax >= 70) {
    windRank = 2;
  } else if (windMax >= 50) {
    windRank = 1;
  }

  const finalRank = Math.max(rainRank, windRank);

  let riskTrigger: RiskTriggerType = 'NORMAL';
  if (rainRank > 0 && windRank > 0) {
    riskTrigger = 'COMBINADO (LLUVIA + VIENTO)';
  } else if (rainRank > 0) {
    riskTrigger = 'PLUVIOMÉTRICO';
  } else if (windRank > 0) {
    riskTrigger = 'EÓLICO (VIENTO)';
  }

  // 1. Criterio ROJO (Peligro / Emergencia)
  if (finalRank === 3) {
    const impactDesc =
      riskTrigger === 'EÓLICO (VIENTO)'
        ? `Ráfagas destructivas superiores a 90 km/h (${windMax} km/h). Alto riesgo de voladura de techos, caída de árboles, postes y corte de suministro eléctrico.`
        : riskTrigger === 'COMBINADO (LLUVIA + VIENTO)'
        ? `Temporal severo combinado: lluvias críticas (${r24} mm en 24h) e intensas ráfagas (${windMax} km/h). Riesgo de inundación generalizada, caída de tendidos y anegamiento severo.`
        : 'Inundaciones generalizadas, colapso de sumideros urbanos y desborde inminente de arroyos. Evacuaciones preventivas necesarias.';

    return {
      level: 'ROJO',
      colorHex: '#DC2626',
      severityRank: 3,
      badge: 'Peligro / Emergencia',
      riskTrigger,
      impact: impactDesc,
      operationalAction: 'Activación inmediata del COE (Comité de Operaciones de Emergencia), alistamiento de centros de evacuados, cuadrillas eléctricas y rescate.'
    };
  }

  // 2. Criterio NARANJA (Preparación / Alerta)
  if (finalRank === 2) {
    const impactDesc =
      riskTrigger === 'EÓLICO (VIENTO)'
        ? `Ráfagas fuertes entre 70 y 90 km/h (máx. ${windMax} km/h). Posible caída de ramas de gran porte, cartelería, afectación de líneas de media tensión y oleaje/sudestada en costa.`
        : riskTrigger === 'COMBINADO (LLUVIA + VIENTO)'
        ? `Tormenta con lluvias fuertes (${r24} mm en 24h) y ráfagas severas (${windMax} km/h). Desborde pluvial, saturación del suelo y riesgo de caída de arbolado sobre calzada.`
        : 'Desborde pluvial de canales y zanjas, anegamientos severos en vías principales y saturación hídrica del suelo.';

    return {
      level: 'NARANJA',
      colorHex: '#EA580C',
      severityRank: 2,
      badge: 'Preparación / Alerta',
      riskTrigger,
      impact: impactDesc,
      operationalAction: 'Alistamiento de cuadrillas de Defensa Civil y Arbolado Urbano, inspección de compuertas/bombas pluviales y guardia activa.'
    };
  }

  // 3. Criterio AMARILLO (Atención / Vigilancia)
  if (finalRank === 1) {
    const impactDesc =
      riskTrigger === 'EÓLICO (VIENTO)'
        ? `Ráfagas intensas de ${windMax} km/h (umbral >= 50 km/h). Reducción de estabilidad vehicular en rutas, voladura de objetos sueltos y ramas menores.`
        : riskTrigger === 'COMBINADO (LLUVIA + VIENTO)'
        ? `Precipitaciones moderadas combinadas con ráfagas de ${windMax} km/h. Aniegos temporarios en zonas bajas y precaución por viento en vía pública.`
        : 'Aniegos temporarios en pasos bajo nivel y zonas bajas urbanas. Disminución de adherencia en calzadas.';

    return {
      level: 'AMARILLO',
      colorHex: '#EAB308',
      severityRank: 1,
      badge: 'Atención / Vigilancia',
      riskTrigger,
      impact: impactDesc,
      operationalAction: 'Vigilancia preventiva de ráfagas y radares meteorológicos, limpieza de bocas de tormenta y aseguramiento de objetos en altura.'
    };
  }

  // 4. Criterio VERDE (Sin riesgo / Normal)
  return {
    level: 'VERDE',
    colorHex: '#16A34A',
    severityRank: 0,
    badge: 'Normal / Sin Riesgo',
    riskTrigger: 'NORMAL',
    impact: 'Condiciones hidrometeorológicas y eólicas estables (lluvia < 15 mm y ráfagas < 50 km/h) sin riesgo operativo.',
    operationalAction: 'Régimen ordinario de vigilancia y mantenimiento regular de los sistemas de drenaje y arbolado.'
  };
}

// Decodifica el código meteorológico WMO de Open-Meteo para identificar lluvia/tormenta activa en el momento
export function decodeWeatherCode(code: number): { label: string; isPrecipitating: boolean } {
  if (code === 0) return { label: 'Despejado', isPrecipitating: false };
  if (code === 1) return { label: 'Mayormente despejado', isPrecipitating: false };
  if (code === 2) return { label: 'Parcialmente nublado', isPrecipitating: false };
  if (code === 3) return { label: 'Nublado', isPrecipitating: false };
  if (code === 45 || code === 48) return { label: 'Niebla / Neblina', isPrecipitating: false };
  if (code === 51) return { label: 'Llovizna débil', isPrecipitating: true };
  if (code === 53) return { label: 'Llovizna moderada', isPrecipitating: true };
  if (code === 55 || code === 56 || code === 57) return { label: 'Llovizna intensa', isPrecipitating: true };
  if (code === 61) return { label: 'Lluvia débil', isPrecipitating: true };
  if (code === 63) return { label: 'Lluvia moderada', isPrecipitating: true };
  if (code === 65 || code === 66 || code === 67) return { label: 'Lluvia fuerte', isPrecipitating: true };
  if (code === 71 || code === 73 || code === 75 || code === 77) return { label: 'Nieve / Aguanieve', isPrecipitating: true };
  if (code === 80) return { label: 'Chaparrones débiles', isPrecipitating: true };
  if (code === 81) return { label: 'Chaparrones moderados', isPrecipitating: true };
  if (code === 82) return { label: 'Chaparrones intensos', isPrecipitating: true };
  if (code === 95) return { label: 'Tormenta eléctrica', isPrecipitating: true };
  if (code === 96 || code === 99) return { label: 'Tormenta severa / Granizo', isPrecipitating: true };
  return { label: 'Sin precipitaciones', isPrecipitating: false };
}

// Procesa respuesta cruda de Open-Meteo
export function processOpenMeteoResponse(municipality: Municipality, raw: any): MunicipalityStatus {
  const hourly = raw?.hourly;
  const current = raw?.current;
  const times: string[] = hourly?.time || [];
  const precip: number[] = hourly?.precipitation || [];
  const probs: number[] = hourly?.precipitation_probability || [];
  const gusts: number[] = hourly?.wind_gusts_10m || [];

  const hourlyPoints: HourlyPoint[] = [];

  for (let i = 0; i < times.length; i++) {
    // Las primeras 48 horas corresponden a past_hours=48
    const isPast = i < 48;
    hourlyPoints.push({
      time: times[i],
      precipitation: Number(precip[i] || 0),
      precipitationProbability: Number(probs[i] || 0),
      windGusts: Number(gusts[i] || 0),
      isPast
    });
  }

  const pastSlice = hourlyPoints.slice(0, 48);
  const futureSlice = hourlyPoints.slice(48, 48 + 72);

  // --- ANÁLISIS HISTÓRICO OBSERVADO (Últimas 24h y 48h) ---
  const past24Slice = pastSlice.slice(-24);
  const rainPast24h = Math.round(past24Slice.reduce((acc, curr) => acc + curr.precipitation, 0) * 10) / 10;
  const rainPast48h = Math.round(pastSlice.reduce((acc, curr) => acc + curr.precipitation, 0) * 10) / 10;

  // Pico máximo de lluvia y de viento ocurrido en las últimas 24 horas
  let peakPast24h = 0;
  let peakPast24hTime = 'Sin registros de lluvia';
  let maxWindPast24h = 0;
  let maxWindPast24hTime = 'S/D';

  past24Slice.forEach((pt) => {
    if (pt.precipitation > peakPast24h) {
      peakPast24h = pt.precipitation;
      try {
        const d = new Date(pt.time);
        peakPast24hTime = `${d.getHours().toString().padStart(2, '0')}:00 hs`;
      } catch {
        peakPast24hTime = pt.time;
      }
    }
    if (pt.windGusts > maxWindPast24h) {
      maxWindPast24h = pt.windGusts;
      try {
        const d = new Date(pt.time);
        maxWindPast24hTime = `${d.getHours().toString().padStart(2, '0')}:00 hs`;
      } catch {
        maxWindPast24hTime = pt.time;
      }
    }
  });

  // Nivel de Saturación del Suelo
  let soilSaturationLevel: 'Seco / Infiltración plena' | 'Humedad moderada' | 'Saturado / Riesgo de anegamiento';
  if (rainPast48h < 15) {
    soilSaturationLevel = 'Seco / Infiltración plena';
  } else if (rainPast48h < 40) {
    soilSaturationLevel = 'Humedad moderada';
  } else {
    soilSaturationLevel = 'Saturado / Riesgo de anegamiento';
  }

  const windPastNote =
    maxWindPast24h >= 50
      ? ` Se registraron ráfagas intensas de hasta ${Math.round(maxWindPast24h * 10) / 10} km/h (${maxWindPast24hTime}).`
      : ` Viento máximo observado en 24h: ${Math.round(maxWindPast24h * 10) / 10} km/h.`;

  // Narrativa técnica clara y comprensible sobre lo que sucedió en las últimas 24 horas
  let past24hNarrative = '';
  if (rainPast24h === 0) {
    past24hNarrative = `Sin precipitaciones en las últimas 24 horas. El perfil del suelo mantiene óptima capacidad de absorción e infiltración.${windPastNote}`;
  } else if (rainPast24h < 15) {
    past24hNarrative = `Precipitaciones leves acumuladas de ${rainPast24h} mm (pico de ${peakPast24h} mm/h a las ${peakPast24hTime}). El terreno absorbió el volumen sin escurrimiento crítico.${windPastNote}`;
  } else if (rainPast24h < 40) {
    past24hNarrative = `Lluvias moderadas acumuladas de ${rainPast24h} mm con intensidad máxima de ${peakPast24h} mm/h a las ${peakPast24hTime}. Suelo con humedad antecedente.${windPastNote}`;
  } else {
    past24hNarrative = `Precipitaciones intensas con ${rainPast24h} mm acumulados y pico de ${peakPast24h} mm/h a las ${peakPast24hTime}. Suelo en saturación hídrica crítica.${windPastNote}`;
  }

  // --- VENTANAS DE PRONÓSTICO PREDICTIVO (24h, 48h y 72h) ---
  const future24Slice = futureSlice.slice(0, 24);
  const future48Slice = futureSlice.slice(0, 48);
  const future72Slice = futureSlice.slice(0, 72);

  const rainForecast24h = Math.round(future24Slice.reduce((acc, curr) => acc + curr.precipitation, 0) * 10) / 10;
  const rainForecast48h = Math.round(future48Slice.reduce((acc, curr) => acc + curr.precipitation, 0) * 10) / 10;
  const rainForecast72h = Math.round(future72Slice.reduce((acc, curr) => acc + curr.precipitation, 0) * 10) / 10;

  // Pico previsto en las 72h y ráfagas máximas asociadas
  let peakVal = 0;
  let peakTimeStr = 'Sin picos previstos';
  let maxGust = 0;
  let maxGustTimeStr = 'S/D';
  let maxProb = 0;

  future72Slice.forEach((pt) => {
    if (pt.precipitation > peakVal) {
      peakVal = pt.precipitation;
      try {
        const d = new Date(pt.time);
        peakTimeStr = `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')} ${d.getHours().toString().padStart(2, '0')}:00 hs`;
      } catch {
        peakTimeStr = pt.time;
      }
    }
    if (pt.windGusts > maxGust) {
      maxGust = pt.windGusts;
      try {
        const d = new Date(pt.time);
        maxGustTimeStr = `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')} ${d.getHours().toString().padStart(2, '0')}:00 hs`;
      } catch {
        maxGustTimeStr = pt.time;
      }
    }
    if (pt.precipitationProbability > maxProb) maxProb = pt.precipitationProbability;
  });

  // --- CONDICIÓN EN TIEMPO REAL (MOMENTO ACTUAL) ---
  const currentCode = Number(current?.weather_code ?? 0);
  const decodedCurrent = decodeWeatherCode(currentCode);
  const currentPrecipRaw = Number(
    current?.precipitation ??
      Math.max(Number(current?.rain ?? 0), Number(current?.showers ?? 0)) ??
      hourlyPoints[47]?.precipitation ??
      0
  );
  const currentPrecipitationMm = Math.round(currentPrecipRaw * 10) / 10;
  const isRainingNow =
    currentPrecipitationMm > 0 ||
    Number(current?.rain ?? 0) > 0 ||
    Number(current?.showers ?? 0) > 0 ||
    decodedCurrent.isPrecipitating;

  const currentConditionLabel = isRainingNow
    ? decodedCurrent.isPrecipitating
      ? decodedCurrent.label
      : currentPrecipitationMm >= 5
      ? 'Lluvia fuerte'
      : currentPrecipitationMm >= 1.5
      ? 'Lluvia moderada'
      : 'Lluvia débil'
    : decodedCurrent.label;

  const currentWindGusts = Math.round(Number(current?.wind_gusts_10m ?? hourlyPoints[47]?.windGusts ?? 0) * 10) / 10;
  const currentTempC =
    current?.temperature_2m !== undefined && current?.temperature_2m !== null
      ? Math.round(Number(current.temperature_2m) * 10) / 10
      : undefined;

  let currentObservedTime = new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
  if (current?.time) {
    try {
      const cd = new Date(current.time);
      currentObservedTime = `${cd.getHours().toString().padStart(2, '0')}:${cd.getMinutes().toString().padStart(2, '0')} hs`;
    } catch {
      currentObservedTime = String(current.time);
    }
  }

  const metrics: WeatherMetrics = {
    isRainingNow,
    currentPrecipitationMm,
    currentWeatherCode: currentCode,
    currentConditionLabel,
    currentWindGusts,
    currentTempC,
    currentObservedTime,
    rainPast24h,
    rainPast48h,
    peakPast24h: Math.round(peakPast24h * 10) / 10,
    peakPast24hTime,
    maxWindPast24h: Math.round(maxWindPast24h * 10) / 10,
    maxWindPast24hTime,
    past24hNarrative,
    soilSaturationLevel,
    rainForecast24h,
    rainForecast48h,
    rainForecast72h,
    peakHourlyForecast: Math.round(peakVal * 10) / 10,
    peakHourlyTime: peakTimeStr,
    maxWindGusts: Math.round(maxGust * 10) / 10,
    maxWindTime: maxGustTimeStr,
    maxProbPct: Math.round(maxProb)
  };

  const risk = evaluateRisk(metrics);

  return {
    municipality,
    metrics,
    risk,
    hourlySeries: hourlyPoints,
    updatedAt: new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    isSimulated: false
  };
}

// Aplica un reporte oficial en terreno (Pluviómetro Municipal / Defensa Civil) sobre el estado del municipio
export function applyFieldReportToStatus(
  status: MunicipalityStatus,
  report?: FieldReportOverride
): MunicipalityStatus {
  if (!report || isFieldReportExpired(report)) return status;

  const normalizedReport = withExpirationTimestamps(report);
  const openMeteoRain24h = status.fieldReport?.openMeteoRain24h ?? status.metrics.rainPast24h;
  const openMeteoWind24h = status.fieldReport?.openMeteoWind24h ?? status.metrics.maxWindPast24h;

  const rainPast24h = normalizedReport.rainPast24h;
  const rainPast48h = Math.round(Math.max(status.metrics.rainPast48h, rainPast24h) * 10) / 10;
  const peakPast24h = normalizedReport.peakPast24h ?? Math.round(Math.max(status.metrics.peakPast24h, rainPast24h * 0.45) * 10) / 10;
  const maxWindPast24h = normalizedReport.maxWindPast24h;

  let soilSaturationLevel: 'Seco / Infiltración plena' | 'Humedad moderada' | 'Saturado / Riesgo de anegamiento';
  if (rainPast48h < 15) {
    soilSaturationLevel = 'Seco / Infiltración plena';
  } else if (rainPast48h < 40) {
    soilSaturationLevel = 'Humedad moderada';
  } else {
    soilSaturationLevel = 'Saturado / Riesgo de anegamiento';
  }

  const past24hNarrative = `[REPORTE OFICIAL EN TERRENO - ${normalizedReport.source}]: Se registraron ${rainPast24h} mm en las últimas 24h (pico estimado de ${peakPast24h} mm/h) y ráfagas de hasta ${maxWindPast24h} km/h. ${
    normalizedReport.notes || ''
  } (Vigencia automática de 24h; la grilla satelital Open-Meteo estimaba ${openMeteoRain24h} mm).`;

  const updatedMetrics: WeatherMetrics = {
    ...status.metrics,
    rainPast24h,
    rainPast48h,
    peakPast24h,
    peakPast24hTime: 'Pluviómetro Local',
    maxWindPast24h,
    maxWindPast24hTime: 'Anemómetro Local',
    soilSaturationLevel,
    past24hNarrative
  };

  // Ajustar las últimas horas de la serie temporal para que el gráfico refleje el núcleo convectivo real medido en tierra
  const updatedSeries = status.hourlySeries.map((pt, idx) => {
    if (idx === 45) {
      return { ...pt, precipitation: Math.round(rainPast24h * 0.25 * 10) / 10, windGusts: Math.max(pt.windGusts, Math.round(maxWindPast24h * 0.85)) };
    }
    if (idx === 46) {
      return { ...pt, precipitation: peakPast24h, windGusts: Math.max(pt.windGusts, maxWindPast24h) };
    }
    if (idx === 47) {
      const rem = Math.max(0, rainPast24h - Math.round(rainPast24h * 0.25 * 10) / 10 - peakPast24h);
      return { ...pt, precipitation: Math.round(rem * 10) / 10, windGusts: Math.max(pt.windGusts, Math.round(maxWindPast24h * 0.75)) };
    }
    return pt;
  });

  const updatedRisk = evaluateRisk(updatedMetrics);

  return {
    ...status,
    metrics: updatedMetrics,
    risk: updatedRisk,
    hourlySeries: updatedSeries,
    fieldReport: {
      ...normalizedReport,
      openMeteoRain24h,
      openMeteoWind24h
    }
  };
}

// Consulta multicoordenada a Open-Meteo en tiempo real para los 135 municipios + fusión con Reportes de Campo
export async function fetchAll135LiveMunicipalities(
  municipalities: Municipality[]
): Promise<{ statuses: MunicipalityStatus[]; responseTimeMs: number }> {
  const t0 = performance.now();
  const batchSize = 45; // 3 lotes de 45 cubren la totalidad de los 135 municipios
  const allResults: MunicipalityStatus[] = [];
  const fieldReports = getFieldReports();

  const batchPromises: Promise<MunicipalityStatus[]>[] = [];

  for (let i = 0; i < municipalities.length; i += batchSize) {
    const chunk = municipalities.slice(i, i + batchSize);
    const lats = chunk.map(m => m.lat).join(',');
    const lons = chunk.map(m => m.lon).join(',');
    const url = `${OPEN_METEO_URL}?latitude=${lats}&longitude=${lons}&current=precipitation,rain,showers,weather_code,wind_gusts_10m,temperature_2m&hourly=precipitation,precipitation_probability,wind_gusts_10m&past_hours=48&forecast_hours=72&timezone=America%2FArgentina%2FBuenos_Aires`;

    const promise = fetch(url)
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const data = await r.json();
        const arrayData = Array.isArray(data) ? data : [data];
        return chunk.map((m, idx) => {
          const baseStatus = processOpenMeteoResponse(m, arrayData[idx]);
          return applyFieldReportToStatus(baseStatus, fieldReports[m.id]);
        });
      })
      .catch((err) => {
        console.warn(`Error en lote Open-Meteo (${i} a ${i + batchSize}):`, err);
        return chunk.map(m => {
          const baseStatus = processOpenMeteoResponse(m, {});
          return applyFieldReportToStatus(baseStatus, fieldReports[m.id]);
        });
      });

    batchPromises.push(promise);
  }

  const settledBatches = await Promise.all(batchPromises);
  settledBatches.forEach(batch => {
    allResults.push(...batch);
  });

  const responseTimeMs = Math.round(performance.now() - t0);
  return { statuses: allResults, responseTimeMs };
}

// Consulta directa individual
export async function fetchMunicipalityWeather(municipality: Municipality): Promise<MunicipalityStatus> {
  const url = `${OPEN_METEO_URL}?latitude=${municipality.lat}&longitude=${municipality.lon}&current=precipitation,rain,showers,weather_code,wind_gusts_10m,temperature_2m&hourly=precipitation,precipitation_probability,wind_gusts_10m&past_hours=48&forecast_hours=72&timezone=America%2FArgentina%2FBuenos_Aires`;

  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`Error en API Open-Meteo HTTP ${resp.status}`);
  }
  const data = await resp.json();
  return processOpenMeteoResponse(municipality, data);
}

// Formateador oficial de comunicados para redes y mensajería
export function generateCommunicationText(
  status: MunicipalityStatus,
  channel: 'whatsapp' | 'telegram'
): string {
  const { municipality, metrics, risk } = status;
  const level = risk.level;

  const headerEmoji = {
    ROJO: '🚨🔴 [ALERTA ROJA - MÁXIMA GRAVEDAD] 🔴🚨',
    NARANJA: '⚠️🟠 [ALERTA NARANJA - PREPARACIÓN] 🟠⚠️',
    AMARILLO: '🟡 [ALERTA AMARILLA - ATENCIÓN] 🟡',
    VERDE: '🟢 [CONDICIÓN VERDE - NORMALIDAD] 🟢'
  }[level];

  const nowStr = new Date().toLocaleString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  let recs: string[] = [];
  if (level === 'ROJO') {
    recs = [
      '⛔ PERMANEZCA EN LUGAR SEGURO. Prohibido transitar en vehículos o a pie.',
      '🚫 NO cruzar arroyos crecidos, pasos bajo nivel ni calles anegadas.',
      '🔌 Corte el suministro eléctrico y gas si el agua ingresa a la vivienda.',
      '📦 Prepare mochila de emergencia (documentación, linterna, radio, botiquín).',
      '📞 Respete estrictamente las indicaciones de evacuación de Defensa Civil.'
    ];
  } else if (level === 'NARANJA') {
    recs = [
      '🏠 Evite salir a la vía pública durante el pico de precipitación.',
      '🗑️ NO sacar residuos ni depositar ramas sobre conductos pluviales.',
      '🚗 Desplace vehículos de áreas bajas a zonas altas y seguras.',
      '🪟 Asegure chapas, macetas, toldos y elementos sueltos en balcones/techos.',
      '⚠️ Mantenga distancia prudencial de frenado si debe circular obligatoriamente.'
    ];
  } else if (level === 'AMARILLO') {
    recs = [
      '👀 Manténgase informado a través de los canales oficiales de Defensa Civil.',
      '🧹 Verifique y limpie canaletas, bajantes y rejillas de patios.',
      '⚡ Evite transitar por sectores con antecedentes de aniegos menores.',
      '🌳 No guarecerse bajo árboles añosos o tendido eléctrico durante tormentas.'
    ];
  } else {
    recs = [
      '✅ Sistema pluvial funcionando normalmente.',
      '♻️ Respete los horarios reglamentarios de recolección de residuos.'
    ];
  }

  const recsFormatted = recs.map(r => `• ${r}`).join('\n');

  const sourceLabel = status.fieldReport
    ? `REPORTE LOCAL (${status.fieldReport.source})`
    : 'OPEN-METEO (Telemetría Satelital + Pronóstico)';

  if (channel === 'telegram') {
    return `<b>${headerEmoji}</b>
<b>SISTEMA DE ALERTA TEMPRANA PLUVIOMÉTRICA Y EÓLICA (SATP-BA)</b>
<i>Provincia de Buenos Aires · Reporte Oficial en Tiempo Real</i>
━━━━━━━━━━━━━━━━━━━━━
📍 <b>Municipio:</b> ${municipality.nombre} (${municipality.zona})
💧 <b>Cuenca Hidrológica:</b> ${municipality.cuenca}
📡 <b>Fuente Datos 24h:</b> ${sourceLabel}
⚡ <b>Factor de Riesgo:</b> ${risk.riskTrigger}
🕒 <b>Emisión:</b> ${nowStr} hs

📊 <b>HISTORIAL OBSERVADO (Últimas 24h):</b>
• Lluvia caída en 24h: <b>${metrics.rainPast24h} mm</b> (Acumulado 48h: ${metrics.rainPast48h} mm)
• Pico máximo de lluvia: <b>${metrics.peakPast24h} mm/h</b> (${metrics.peakPast24hTime})
• Ráfaga máxima registrada (24h): <b>${metrics.maxWindPast24h} km/h</b> (${metrics.maxWindPast24hTime})
• Estado del suelo: <b>${metrics.soilSaturationLevel}</b>
ℹ️ <i>${metrics.past24hNarrative}</i>

🔮 <b>VENTANAS DE PRONÓSTICO PREDICTIVO (Open-Meteo):</b>
• Pronóstico próximas 24 horas: <b>${metrics.rainForecast24h} mm</b>
• Pronóstico acumulado a 48 horas: <b>${metrics.rainForecast48h} mm</b>
• Pronóstico acumulado a 72 horas: <b>${metrics.rainForecast72h} mm</b>
• Pico horario máximo previsto: <b>${metrics.peakHourlyForecast} mm/h</b> (${metrics.peakHourlyTime})
• Ráfagas máximas previstas (72h): <b>${metrics.maxWindGusts} km/h</b> (${metrics.maxWindTime})
• Probabilidad de lluvias: <b>${metrics.maxProbPct}%</b>

⚠️ <b>IMPACTO ESTIMADO EN TERRITORIO:</b>
${risk.impact}

📋 <b>RECOMENDACIONES OFICIALES A LA POBLACIÓN:</b>
${recsFormatted}

🚨 <b>LÍNEAS DE ASISTENCIA Y CONTACTO DIRECTO:</b>
☎️ <b>Defensa Civil:</b> 103
🚑 <b>SAME:</b> 107
🚒 <b>Bomberos:</b> 100
👮 <b>Policía:</b> 911
━━━━━━━━━━━━━━━━━━━━━
<i>Dirección Provincial de Defensa Civil · SATP-BA</i>`;
  }

  return `*${headerEmoji}*
*SISTEMA DE ALERTA TEMPRANA PLUVIOMÉTRICA Y EÓLICA (SATP-BA)*
_Provincia de Buenos Aires · Reporte Oficial en Tiempo Real_
─────────────────────
📍 *Municipio:* ${municipality.nombre} (${municipality.zona})
💧 *Cuenca:* ${municipality.cuenca}
📡 *Fuente Datos 24h:* *${sourceLabel}*
⚡ *Factor Disparador:* *${risk.riskTrigger}*
🕒 *Fecha/Hora:* ${nowStr} hs

📊 *DIAGNÓSTICO OBSERVADO (ÚLTIMAS 24 HORAS):*
• Lluvia caída (24h): *${metrics.rainPast24h} mm* (Acumulado 48h: ${metrics.rainPast48h} mm)
• Pico de lluvia observado: *${metrics.peakPast24h} mm/h* (${metrics.peakPast24hTime})
• Ráfagas registradas (24h): *${metrics.maxWindPast24h} km/h* (${metrics.maxWindPast24hTime})
• Saturación del suelo: *${metrics.soilSaturationLevel}*
ℹ️ _${metrics.past24hNarrative}_

🔮 *VENTANAS DE PRONÓSTICO PREDICTIVO (Open-Meteo):*
• Pronóstico próximas 24 horas: *${metrics.rainForecast24h} mm*
• Pronóstico acumulado a 48 horas: *${metrics.rainForecast48h} mm*
• Pronóstico acumulado a 72 horas: *${metrics.rainForecast72h} mm*
• Pico horario previsto: *${metrics.peakHourlyForecast} mm/h* (${metrics.peakHourlyTime})
• Ráfagas máximas previstas (72h): *${metrics.maxWindGusts} km/h* (${metrics.maxWindTime})
• Probabilidad: *${metrics.maxProbPct}%*

⚠️ *IMPACTO ESPERADO:*
${risk.impact}

🛡️ *ACCIÓN OPERATIVA RECOMENDADA:*
${risk.operationalAction}

📋 *MEDIDAS DE AUTOPROTECCIÓN A LA POBLACIÓN:*
${recsFormatted}

🚨 *LÍNEAS DE EMERGENCIA (Gratuitas):*
📞 Defensa Civil: *103*
🚑 SAME: *107*
🚒 Bomberos: *100*
👮 Policía: *911*
─────────────────────
_Difundir exclusivamente por canales oficiales de Protección Civil._`;
}
