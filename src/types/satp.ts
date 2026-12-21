export type RiskLevel = 'VERDE' | 'AMARILLO' | 'NARANJA' | 'ROJO';

export interface Municipality {
  id: string;
  nombre: string;
  lat: number;
  lon: number;
  zona: 'AMBA / Capital' | 'AMBA Sur' | 'AMBA Oeste' | 'AMBA Norte' | 'Cuenca del Salado' | 'Zona Norte' | 'Centro' | 'Costa Atlántica' | 'Sur';
  cuenca: string;
  cabecera: string;
  habitantesAprox?: string;
}

export interface HourlyPoint {
  time: string; // ISO string or format
  precipitation: number;
  precipitationProbability: number;
  windGusts: number;
  isPast: boolean;
}

export interface WeatherMetrics {
  // Condición en tiempo real (Momento actual)
  isRainingNow: boolean;
  currentPrecipitationMm: number;
  currentWeatherCode: number;
  currentConditionLabel: string;
  currentWindGusts: number;
  currentTempC?: number;
  currentObservedTime: string;

  // Observación retrospectiva (Historial)
  rainPast24h: number;
  rainPast48h: number;
  peakPast24h: number;
  peakPast24hTime: string;
  maxWindPast24h: number;
  maxWindPast24hTime: string;
  past24hNarrative: string;
  soilSaturationLevel: 'Seco / Infiltración plena' | 'Humedad moderada' | 'Saturado / Riesgo de anegamiento';

  // Ventanas de Pronóstico Predictivo
  rainForecast24h: number;
  rainForecast48h: number;
  rainForecast72h: number;
  peakHourlyForecast: number;
  peakHourlyTime: string;
  maxWindGusts: number;
  maxWindTime: string;
  maxProbPct: number;
}

export type RiskTriggerType =
  | 'PLUVIOMÉTRICO'
  | 'EÓLICO (VIENTO)'
  | 'COMBINADO (LLUVIA + VIENTO)'
  | 'NORMAL';

export interface RiskEvaluation {
  level: RiskLevel;
  colorHex: string;
  severityRank: number; // 0=Verde, 1=Amarillo, 2=Naranja, 3=Rojo
  badge: string;
  riskTrigger: RiskTriggerType;
  impact: string;
  operationalAction: string;
}

export interface FieldReportOverride {
  municipalityId: string;
  rainPast24h: number;
  peakPast24h?: number;
  maxWindPast24h: number;
  source: string; // ej. "Defensa Civil Municipal / Pluviómetro Local"
  notes?: string;
  reportedAt: string;
  createdAtMs?: number; // Timestamp en ms de carga/medición
  expiresAtMs?: number; // Timestamp en ms de caducidad automática (createdAtMs + 24 hs)
  openMeteoRain24h?: number; // valor original del modelo satelital para contraste
  openMeteoWind24h?: number;
}

export interface MunicipalityStatus {
  municipality: Municipality;
  metrics: WeatherMetrics;
  risk: RiskEvaluation;
  hourlySeries: HourlyPoint[];
  updatedAt: string;
  isSimulated?: boolean;
  fieldReport?: FieldReportOverride;
}

export type MapLayerMode = 
  | 'live_now'
  | 'forecast_24h' 
  | 'forecast_48h' 
  | 'forecast_72h' 
  | 'observed_24h' 
  | 'observed_48h'
  | 'wind_gusts';


