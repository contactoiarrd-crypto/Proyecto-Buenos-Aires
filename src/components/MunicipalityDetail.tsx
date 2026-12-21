import React, { useState, useEffect } from 'react';
import { MunicipalityStatus, FieldReportOverride } from '../types/satp';
import { formatRemainingValidity, FIELD_REPORT_TTL_MS } from '../services/satpEngine';
import { 
  Wind, 
  Clock, 
  AlertTriangle, 
  Shield, 
  Compass, 
  Send,
  History,
  TrendingUp,
  Edit3,
  Check,
  RotateCcw,
  Radio,
  CloudRain
} from 'lucide-react';

interface MunicipalityDetailProps {
  status: MunicipalityStatus;
  onOpenCommunication: () => void;
  onSaveFieldReport?: (report: FieldReportOverride) => void;
  onRemoveFieldReport?: (municipalityId: string) => void;
}

export const MunicipalityDetail: React.FC<MunicipalityDetailProps> = ({
  status,
  onOpenCommunication,
  onSaveFieldReport,
  onRemoveFieldReport
}) => {
  const { municipality, metrics, risk, fieldReport } = status;

  const [isEditingField, setIsEditingField] = useState(false);
  const [rainInput, setRainInput] = useState<string>(String(metrics.rainPast24h));
  const [windInput, setWindInput] = useState<string>(String(metrics.maxWindPast24h));
  const [notesInput, setNotesInput] = useState<string>(fieldReport?.notes || '');

  useEffect(() => {
    setRainInput(String(metrics.rainPast24h));
    setWindInput(String(metrics.maxWindPast24h));
    setNotesInput(fieldReport?.notes || '');
    setIsEditingField(false);
  }, [municipality.id, metrics.rainPast24h, metrics.maxWindPast24h, fieldReport]);

  const levelStyles = {
    ROJO: {
      border: 'border-red-600',
      bg: 'bg-red-950/30',
      badgeBg: 'bg-red-600 text-white',
      badgeBorder: 'border-red-500'
    },
    NARANJA: {
      border: 'border-orange-600',
      bg: 'bg-orange-950/30',
      badgeBg: 'bg-orange-600 text-white',
      badgeBorder: 'border-orange-500'
    },
    AMARILLO: {
      border: 'border-yellow-600',
      bg: 'bg-yellow-950/30',
      badgeBg: 'bg-yellow-500 text-slate-950 font-bold',
      badgeBorder: 'border-yellow-400'
    },
    VERDE: {
      border: 'border-emerald-600',
      bg: 'bg-emerald-950/20',
      badgeBg: 'bg-emerald-600 text-white',
      badgeBorder: 'border-emerald-500'
    }
  }[risk.level];

  const handleSubmitFieldReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveFieldReport) return;
    const rainVal = Math.max(0, parseFloat(rainInput) || 0);
    const windVal = Math.max(0, parseFloat(windInput) || 0);
    const nowMs = Date.now();

    onSaveFieldReport({
      municipalityId: municipality.id,
      rainPast24h: rainVal,
      peakPast24h: Math.round(rainVal * 0.55 * 10) / 10,
      maxWindPast24h: windVal,
      source: `Reporte Oficial Municipio de ${municipality.nombre} / Pluviómetro Local`,
      notes:
        notesInput.trim() ||
        `Medición terrestre validada por Defensa Civil de ${municipality.nombre}.`,
      reportedAt: new Date(nowMs).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }),
      createdAtMs: nowMs,
      expiresAtMs: nowMs + FIELD_REPORT_TTL_MS
    });
    setIsEditingField(false);
  };

  return (
    <div className={`w-full rounded-xl border ${levelStyles.border} ${levelStyles.bg} p-4 shadow-xl flex flex-col gap-3.5 backdrop-blur-sm transition-all`}>
      {/* Header del Municipio */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-800 pb-2.5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-xl font-bold text-white tracking-tight">
              {municipality.nombre}
            </h3>
            <span className={`px-2.5 py-0.5 text-xs uppercase font-extrabold rounded ${levelStyles.badgeBg}`}>
              ALERTA {risk.level}
            </span>
            {risk.riskTrigger !== 'NORMAL' && (
              <span className="px-2 py-0.5 text-[10px] font-mono uppercase font-bold rounded bg-slate-900 border border-slate-700 text-amber-300">
                Factor: {risk.riskTrigger}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-1">
            <span>Zona: <strong className="text-slate-200">{municipality.zona}</strong></span>
            <span>·</span>
            <span>Cabecera: <strong className="text-slate-200">{municipality.cabecera}</strong></span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-cyan-400/90 mt-1">
            <Compass className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate max-w-[260px]" title={municipality.cuenca}>Cuenca: {municipality.cuenca}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setIsEditingField(!isEditingField)}
            title="Cargar o corregir mm y viento reportados por el Municipio / Pluviómetro en tierra"
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 border transition-colors cursor-pointer ${
              fieldReport
                ? 'bg-amber-500/20 border-amber-500/60 text-amber-300 hover:bg-amber-500/30'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>{fieldReport ? 'Reporte Local Activo' : 'Reporte Local'}</span>
          </button>

          <button
            onClick={onOpenCommunication}
            className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow transition-colors cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Comunicado</span>
          </button>
        </div>
      </div>

      {/* Formulario rápido de Carga / Validación en Terreno (Pluviómetro Municipal) */}
      {isEditingField && (
        <form
          onSubmit={handleSubmitFieldReport}
          className="bg-slate-950 border border-amber-500/60 rounded-xl p-3 space-y-2.5 text-xs shadow-lg"
        >
          <div className="flex items-center justify-between">
            <span className="font-bold text-amber-300 uppercase flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5" />
              <span>Validación en Terreno · Pluviómetro Municipal ({municipality.nombre})</span>
            </span>
            {fieldReport && onRemoveFieldReport && (
              <button
                type="button"
                onClick={() => {
                  onRemoveFieldReport(municipality.id);
                  setIsEditingField(false);
                }}
                className="text-[11px] text-slate-400 hover:text-red-400 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Restaurar grilla satelital</span>
              </button>
            )}
          </div>
          <p className="text-[11px] text-slate-400">
            Los modelos satelitales (grilla de 11–25 km) pueden subestimar núcleos convectivos puntuales. Ingrese el dato oficial reportado por Defensa Civil local:
          </p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-slate-300 uppercase font-semibold block mb-1">
                Lluvia Medida 24h (mm)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={rainInput}
                onChange={(e) => setRainInput(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono text-xs focus:outline-none focus:border-amber-400"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-300 uppercase font-semibold block mb-1">
                Ráfagas Estimadas/Medidas (km/h)
              </label>
              <input
                type="number"
                step="1"
                min="0"
                value={windInput}
                onChange={(e) => setWindInput(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono text-xs focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>
          <div>
            <label className="text-[10px] text-slate-300 uppercase font-semibold block mb-1">
              Observación de Campo / Daños reportados
            </label>
            <input
              type="text"
              placeholder="Ej: 70 mm en planta urbana, anegamientos y caída de ramas por ráfagas..."
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white text-xs focus:outline-none focus:border-amber-400"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsEditingField(false)}
              className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-3 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg flex items-center gap-1 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Aplicar Reporte Oficial</span>
            </button>
          </div>
        </form>
      )}

      {/* ESTADO EN TIEMPO REAL (MOMENTO ACTUAL) */}
      <div
        className={`rounded-xl border px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs ${
          metrics.isRainingNow
            ? 'bg-cyan-950/60 border-cyan-500/70 text-cyan-100 shadow-md'
            : 'bg-slate-900/90 border-slate-800 text-slate-300'
        }`}
      >
        <div className="flex items-center gap-2">
          {metrics.isRainingNow ? (
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse shrink-0" />
          ) : (
            <CloudRain className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          )}
          <div>
            <span
              className={`font-bold uppercase tracking-wide text-[11px] ${
                metrics.isRainingNow ? 'text-cyan-300' : 'text-slate-300'
              }`}
            >
              {metrics.isRainingNow ? 'Lloviendo en este momento' : 'Momento Actual (Tiempo Real)'}
            </span>
            <div className="text-[11px] text-slate-200 flex flex-wrap items-center gap-1.5 mt-0.5">
              <strong className={metrics.isRainingNow ? 'text-white' : 'text-emerald-300'}>
                {metrics.currentConditionLabel}
              </strong>
              <span>·</span>
              <span className="font-mono">
                {metrics.isRainingNow ? `${metrics.currentPrecipitationMm} mm ahora` : 'Sin lluvia ahora'}
              </span>
              <span>·</span>
              <span className="font-mono text-slate-300">Ráf. {metrics.currentWindGusts} km/h</span>
              {metrics.currentTempC !== undefined && (
                <>
                  <span>·</span>
                  <span className="font-mono text-slate-300">{metrics.currentTempC}°C</span>
                </>
              )}
            </div>
          </div>
        </div>
        <span className="text-[10px] font-mono text-slate-400 shrink-0">
          Act. {metrics.currentObservedTime} · Open-Meteo
        </span>
      </div>

      {/* BLOQUE 1: DIAGNÓSTICO CLARO DE LO QUE SUCEDIÓ EN LAS ÚLTIMAS 24 HORAS */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
          <div className="flex items-center gap-2 text-xs font-bold text-sky-400 uppercase tracking-wide">
            <History className="w-4 h-4 text-sky-400" />
            <span>¿Qué sucedió en las últimas 24 horas?</span>
          </div>
          {fieldReport ? (
            <div className="flex items-center gap-1.5">
              <span className="px-2 py-0.5 bg-amber-500/20 border border-amber-500/50 text-amber-300 rounded text-[10px] font-mono font-bold">
                REPORTE LOCAL
              </span>
              <span
                className="px-2 py-0.5 bg-slate-950 border border-slate-700 text-slate-300 rounded text-[10px] font-mono flex items-center gap-1"
                title="Pasadas las 24 horas desde la carga/medición, el reporte local desaparece automáticamente y vuelve a Open-Meteo"
              >
                <Clock className="w-3 h-3 text-amber-400" />
                <span>{formatRemainingValidity(fieldReport)}</span>
              </span>
            </div>
          ) : (
            <span className="px-2 py-0.5 bg-slate-950 border border-slate-800 text-sky-400 rounded text-[10px] font-mono">
              OPEN-METEO (Satelital)
            </span>
          )}
        </div>

        {/* Narrativa Explicativa */}
        <p className="text-xs text-slate-200 leading-relaxed bg-slate-950/60 p-2.5 rounded-lg border border-slate-800/80">
          {metrics.past24hNarrative}
        </p>

        {/* Métricas clave del pasado (Lluvia 24h, Pico 24h, Viento 24h) */}
        <div className="grid grid-cols-3 gap-2 text-xs pt-0.5">
          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2">
            <span className="text-[10px] text-slate-400 uppercase block">Lluvia caída 24h</span>
            <div className="text-base font-bold font-mono text-sky-300">
              {metrics.rainPast24h} <span className="text-[10px] font-sans text-slate-400">mm</span>
            </div>
            <span className="text-[10px] text-slate-500 block">
              {fieldReport && fieldReport.openMeteoRain24h !== undefined
                ? `Satélite: ${fieldReport.openMeteoRain24h} mm`
                : `48h: ${metrics.rainPast48h} mm`}
            </span>
          </div>

          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2">
            <span className="text-[10px] text-slate-400 uppercase block">Pico lluvia 24h</span>
            <div className="text-base font-bold font-mono text-amber-300">
              {metrics.peakPast24h} <span className="text-[10px] font-sans text-slate-400">mm/h</span>
            </div>
            <span className="text-[10px] text-slate-400 truncate block">{metrics.peakPast24hTime}</span>
          </div>

          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2">
            <span className="text-[10px] text-slate-400 uppercase block">Viento máx. 24h</span>
            <div className={`text-base font-bold font-mono ${metrics.maxWindPast24h >= 50 ? 'text-orange-400' : 'text-slate-200'}`}>
              {metrics.maxWindPast24h} <span className="text-[10px] font-sans text-slate-400">km/h</span>
            </div>
            <span className="text-[10px] text-slate-500 truncate block">Hora: {metrics.maxWindPast24hTime}</span>
          </div>
        </div>
      </div>

      {/* BLOQUE 2: VENTANAS DE PRONÓSTICO PREDICTIVO A 24h, 48h Y 72h */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 flex flex-col gap-2.5">
        <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
          <div className="flex items-center gap-2 text-xs font-bold text-cyan-400 uppercase tracking-wide">
            <TrendingUp className="w-4 h-4 text-cyan-400" />
            <span>Pronóstico 24h / 48h / 72h + Ráfagas</span>
          </div>
          <span className="text-[10px] font-mono text-cyan-400">
            Open-Meteo
          </span>
        </div>

        {/* Las 3 Ventanas Temporales Solicitadas: 24h, 48h y 72h */}
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-slate-950/90 border border-cyan-900/40 rounded-lg p-2.5 text-center">
            <span className="text-[10px] text-cyan-400 font-semibold uppercase block">Próximas 24h</span>
            <div className="text-xl font-bold font-mono text-white mt-0.5">
              {metrics.rainForecast24h} <span className="text-[10px] font-sans text-slate-400">mm</span>
            </div>
          </div>

          <div className="bg-slate-950/90 border border-cyan-800/50 rounded-lg p-2.5 text-center">
            <span className="text-[10px] text-cyan-300 font-semibold uppercase block">Próximas 48h</span>
            <div className="text-xl font-bold font-mono text-cyan-300 mt-0.5">
              {metrics.rainForecast48h} <span className="text-[10px] font-sans text-slate-400">mm</span>
            </div>
          </div>

          <div className="bg-slate-950/90 border border-cyan-700/60 rounded-lg p-2.5 text-center">
            <span className="text-[10px] text-cyan-200 font-semibold uppercase block">Próximas 72h</span>
            <div className="text-xl font-bold font-mono text-cyan-400 mt-0.5">
              {metrics.rainForecast72h} <span className="text-[10px] font-sans text-slate-400">mm</span>
            </div>
          </div>
        </div>

        {/* Parámetros de Severidad Prevista (Pico Lluvia + Ráfagas de Viento) */}
        <div className="grid grid-cols-2 gap-2 text-xs pt-0.5">
          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5 flex items-center justify-between">
            <div>
              <span className="text-[10px] text-slate-400 uppercase block">Pico Lluvia Previsto</span>
              <div className="text-sm font-bold font-mono text-amber-300">
                {metrics.peakHourlyForecast} mm/h
              </div>
              <span className="text-[10px] text-slate-400 truncate block">{metrics.peakHourlyTime}</span>
            </div>
            <Clock className="w-4 h-4 text-amber-400/80 shrink-0" />
          </div>

          <div className={`bg-slate-950/80 border rounded-lg p-2.5 flex items-center justify-between ${
            metrics.maxWindGusts >= 70
              ? 'border-orange-500/80 bg-orange-950/20'
              : metrics.maxWindGusts >= 50
              ? 'border-yellow-500/70 bg-yellow-950/20'
              : 'border-slate-800'
          }`}>
            <div>
              <span className="text-[10px] text-slate-400 uppercase block">Ráfagas Previstas (72h)</span>
              <div className={`text-sm font-bold font-mono ${
                metrics.maxWindGusts >= 70 ? 'text-orange-400' : metrics.maxWindGusts >= 50 ? 'text-yellow-300' : 'text-orange-300'
              }`}>
                {metrics.maxWindGusts} km/h
              </div>
              <span className="text-[10px] text-slate-400 truncate block">Pico: {metrics.maxWindTime}</span>
            </div>
            <Wind className="w-4 h-4 text-orange-400 shrink-0" />
          </div>
        </div>
      </div>

      {/* Diagnóstico de Impacto y Protocolo Operativo */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 mb-1">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            <span>Impacto Territorial:</span>
          </div>
          <p className="text-[11px] text-slate-300 leading-relaxed">
            {risk.impact}
          </p>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 mb-1">
            <Shield className="w-3.5 h-3.5 text-cyan-400" />
            <span>Acción Protección Civil:</span>
          </div>
          <p className="text-[11px] text-slate-300 leading-relaxed">
            {risk.operationalAction}
          </p>
        </div>
      </div>
    </div>
  );
};
