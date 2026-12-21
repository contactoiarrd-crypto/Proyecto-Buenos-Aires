import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { MunicipalityStatus, MapLayerMode, FieldReportOverride } from './types/satp';
import { MUNICIPIOS_PBA } from './data/municipalities';
import { 
  fetchAll135LiveMunicipalities,
  saveFieldReport,
  saveBulkFieldReports,
  removeFieldReport,
  clearAllFieldReports,
  applyFieldReportToStatus,
  isFieldReportExpired,
  getFieldReports
} from './services/satpEngine';
import { SATPHeader } from './components/SATPHeader';
import { SATPMap } from './components/SATPMap';
import { TimeSeriesChart } from './components/TimeSeriesChart';
import { MunicipalityDetail } from './components/MunicipalityDetail';
import { RiskRankingTable } from './components/RiskRankingTable';
import { RiskCommunicationRoom } from './components/RiskCommunicationRoom';
import { RiskMatrixModal } from './components/RiskMatrixModal';
import { RecentRainfallPanel } from './components/RecentRainfallPanel';
import { ProvincialExecutiveReportModal } from './components/ProvincialExecutiveReportModal';
import { ExcelLocalReportsModal } from './components/ExcelLocalReportsModal';
import { 
  AlertOctagon, 
  CloudRain, 
  ShieldCheck, 
  Loader2, 
  CheckCircle2, 
  Code2, 
  X,
  ExternalLink,
  History,
  TrendingUp,
  Droplets,
  Wind,
  FileText,
  FileSpreadsheet,
  Radio
} from 'lucide-react';

export default function App() {
  const [statuses, setStatuses] = useState<MunicipalityStatus[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<MunicipalityStatus | null>(null);
  const [activeTab, setActiveTab] = useState<'tablero' | 'ranking' | 'comunicacion' | 'matriz'>('tablero');
  const [mapLayer, setMapLayer] = useState<MapLayerMode>('observed_24h');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isMatrixOpen, setIsMatrixOpen] = useState<boolean>(false);
  const [isExecutiveReportOpen, setIsExecutiveReportOpen] = useState<boolean>(false);
  const [isExcelModalOpen, setIsExcelModalOpen] = useState<boolean>(false);
  const [liveLatencyMs, setLiveLatencyMs] = useState<number>(0);
  const [lastFetchTime, setLastFetchTime] = useState<string>('');
  const [isApiInspectorOpen, setIsApiInspectorOpen] = useState<boolean>(false);
  const [rawApiSample, setRawApiSample] = useState<any>(null);

  // Carga de datos 100% REALES de Open-Meteo para los 135 municipios + Validación Pluviométrica Local
  const loadData = useCallback(async () => {
    setIsLoading(true);

    try {
      // Consulta directa multicoordenada a Open-Meteo API
      const { statuses: liveStatuses, responseTimeMs } = await fetchAll135LiveMunicipalities(MUNICIPIOS_PBA);
      
      setStatuses(liveStatuses);
      setLiveLatencyMs(responseTimeMs);
      setLastFetchTime(new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));

      setSelectedStatus(prev => {
        if (prev) {
          const found = liveStatuses.find(s => s.municipality.id === prev.municipality.id);
          return found || liveStatuses[0];
        }
        // Priorizar el municipio con mayor lluvia registrada en las últimas 24h
        const sortedByPast24h = [...liveStatuses].sort((a, b) => b.metrics.rainPast24h - a.metrics.rainPast24h);
        if (sortedByPast24h[0] && sortedByPast24h[0].metrics.rainPast24h > 0) {
          return sortedByPast24h[0];
        }
        const withRain = liveStatuses.find(s => s.metrics.rainForecast72h > 0 || s.metrics.rainPast24h > 0);
        return withRain || liveStatuses.find(s => s.municipality.nombre === 'La Plata') || liveStatuses[0];
      });
    } catch (err: any) {
      console.error('Error cargando Open-Meteo:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Vigilancia automática de caducidad de 24 horas:
  // Si algún reporte local supera las 24 horas de antigüedad, desaparece automáticamente y vuelve a Open-Meteo.
  useEffect(() => {
    const timer = setInterval(() => {
      const nowMs = Date.now();
      const hasAnyExpired = statuses.some(
        (s) => s.fieldReport && isFieldReportExpired(s.fieldReport, nowMs)
      );
      if (hasAnyExpired) {
        getFieldReports(); // Limpia de localStorage los reportes vencidos (>24h)
        loadData();
      }
    }, 30000);
    return () => clearInterval(timer);
  }, [statuses, loadData]);

  // Guardar reporte oficial de pluviómetro / anemómetro municipal en terreno
  const handleSaveFieldReport = (report: FieldReportOverride) => {
    saveFieldReport(report);
    setStatuses(prev => {
      const updated = prev.map(s =>
        s.municipality.id === report.municipalityId
          ? applyFieldReportToStatus(s, report)
          : s
      );
      const target = updated.find(s => s.municipality.id === report.municipalityId);
      if (target) setSelectedStatus(target);
      return updated;
    });
  };

  // Aplicar lote de reportes desde archivo Excel (.xlsx / .csv)
  const handleApplyBulkReports = (reports: FieldReportOverride[], replaceExisting: boolean) => {
    saveBulkFieldReports(reports, replaceExisting);
    loadData();
  };

  // Quitar reporte local y volver al valor crudo satelital de Open-Meteo
  const handleRemoveFieldReport = (municipalityId: string) => {
    removeFieldReport(municipalityId);
    loadData();
  };

  // Limpiar todos los reportes locales y volver los 135 municipios a Open-Meteo
  const handleClearAllReports = () => {
    clearAllFieldReports();
    loadData();
  };

  // Si el usuario inspecciona el API crudo
  const handleInspectRawApi = async () => {
    if (!selectedStatus) return;
    setIsApiInspectorOpen(true);
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${selectedStatus.municipality.lat}&longitude=${selectedStatus.municipality.lon}&current=precipitation,rain,showers,weather_code,wind_gusts_10m,temperature_2m&hourly=precipitation,precipitation_probability,wind_gusts_10m&past_hours=48&forecast_hours=72&timezone=America%2FArgentina%2FBuenos_Aires`;
      const res = await fetch(url);
      const data = await res.json();
      setRawApiSample(data);
    } catch (e: any) {
      setRawApiSample({ error: e.message });
    }
  };

  const handleSelectMunicipality = (status: MunicipalityStatus) => {
    setSelectedStatus(status);
  };

  const handleOpenCommunication = (status?: MunicipalityStatus) => {
    if (status) setSelectedStatus(status);
    setActiveTab('comunicacion');
  };

  // Conteos de alertas y origen de datos en los 135 municipios
  const alertCount = useMemo(() => {
    const localCount = statuses.filter(s => Boolean(s.fieldReport)).length;
    const rainingNowCount = statuses.filter(s => s.metrics.isRainingNow).length;
    return {
      rojo: statuses.filter(s => s.risk.level === 'ROJO').length,
      naranja: statuses.filter(s => s.risk.level === 'NARANJA').length,
      amarillo: statuses.filter(s => s.risk.level === 'AMARILLO').length,
      verde: statuses.filter(s => s.risk.level === 'VERDE').length,
      porLluvia: statuses.filter(s => s.risk.riskTrigger === 'PLUVIOMÉTRICO').length,
      porViento: statuses.filter(s => s.risk.riskTrigger === 'EÓLICO (VIENTO)').length,
      combinado: statuses.filter(s => s.risk.riskTrigger === 'COMBINADO (LLUVIA + VIENTO)').length,
      localCount,
      openMeteoCount: statuses.length - localCount,
      rainingNowCount
    };
  }, [statuses]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-cyan-500/30 selection:text-white">
      {/* Barra de Navegación Principal */}
      <SATPHeader
        activeTab={activeTab}
        setActiveTab={(tab) => {
          if (tab === 'matriz') {
            setIsMatrixOpen(true);
          } else {
            setActiveTab(tab);
          }
        }}
        onRefresh={loadData}
        onOpenExecutiveReport={() => setIsExecutiveReportOpen(true)}
        onOpenExcelModal={() => setIsExcelModalOpen(true)}
        isLoading={isLoading}
        alertCount={alertCount}
      />

      {/* Contenido Principal */}
      <main className="flex-1 w-full max-w-[1600px] mx-auto p-4 sm:p-6 flex flex-col gap-5">
        {/* Banner Operativo de Monitoreo en Tiempo Real */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center gap-2">
                  <span>Monitoreo Hidrometeorológico y Eólico · 135 Municipios</span>
                </h1>
                <span className="flex items-center gap-1.5 px-2.5 py-0.5 bg-amber-950/90 text-amber-300 border border-amber-700/80 rounded-full text-[11px] font-mono font-bold shadow-sm">
                  <span>📍 {alertCount.localCount} REPORTE LOCAL</span>
                  {alertCount.localCount > 0 && (
                    <button
                      onClick={handleClearAllReports}
                      title="Quitar todos los reportes locales y volver los 135 municipios a Open-Meteo"
                      className="ml-1 px-1.5 py-0.2 bg-amber-500/20 hover:bg-red-600 text-amber-200 hover:text-white rounded-full text-[10px] transition-colors cursor-pointer"
                    >
                      × Limpiar
                    </button>
                  )}
                </span>
                <span className="flex items-center gap-1.5 px-2.5 py-0.5 bg-sky-950/90 text-sky-300 border border-sky-700/80 rounded-full text-[11px] font-mono font-bold shadow-sm">
                  🛰️ {alertCount.openMeteoCount} OPEN-METEO
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1 flex flex-wrap items-center gap-2">
                <span>
                  Fusión híbrida en tiempo real: <strong>Reporte Local (Pluviómetros / Planilla Excel)</strong> en municipios con datos propios y <strong>Open-Meteo</strong> en el resto de los 135 partidos.
                </span>
                {lastFetchTime && (
                  <>
                    <span>·</span>
                    <span className="text-slate-300 font-mono">
                      Open-Meteo: <strong>{lastFetchTime}</strong> ({liveLatencyMs} ms)
                    </span>
                    <span>·</span>
                    <button
                      onClick={handleInspectRawApi}
                      className="text-cyan-400 hover:text-cyan-300 underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Code2 className="w-3 h-3" />
                      <span>Verificar telemetría</span>
                    </button>
                  </>
                )}
              </p>
            </div>

            {/* Accesos directos a ventanas de tiempo + Subir Excel + Informe Ejecutivo Provincial */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                onClick={() => setIsExcelModalOpen(true)}
                className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold rounded-lg flex items-center gap-2 shadow-lg transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Subir Excel Local (Últ. 24h)</span>
              </button>

              <button
                onClick={() => setIsExecutiveReportOpen(true)}
                className="px-3.5 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold rounded-lg flex items-center gap-2 shadow-lg transition-colors cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                <span>Exportar Informe Ejecutivo (24h + 72h)</span>
              </button>

              <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
                <div className="flex items-center gap-1 px-2 text-slate-400 text-[11px]">
                  <TrendingUp className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Pronósticos:</span>
                </div>
                <button
                  onClick={() => setMapLayer('forecast_24h')}
                  className={`px-2 py-1 rounded text-xs font-semibold cursor-pointer transition-colors ${
                    mapLayer === 'forecast_24h' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  24h
                </button>
                <button
                  onClick={() => setMapLayer('forecast_48h')}
                  className={`px-2 py-1 rounded text-xs font-semibold cursor-pointer transition-colors ${
                    mapLayer === 'forecast_48h' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  48h
                </button>
                <button
                  onClick={() => setMapLayer('forecast_72h')}
                  className={`px-2 py-1 rounded text-xs font-semibold cursor-pointer transition-colors ${
                    mapLayer === 'forecast_72h' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  72h
                </button>
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
                <button
                  onClick={() => setMapLayer('live_now')}
                  className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer transition-colors flex items-center gap-1.5 ${
                    mapLayer === 'live_now'
                      ? 'bg-cyan-400 text-slate-950'
                      : 'text-cyan-300 hover:text-white bg-cyan-950/60 border border-cyan-800/70'
                  }`}
                >
                  {alertCount.rainingNowCount > 0 && (
                    <span className={`w-2 h-2 rounded-full animate-pulse ${mapLayer === 'live_now' ? 'bg-slate-950' : 'bg-cyan-400'}`} />
                  )}
                  <Radio className="w-3 h-3" />
                  <span>Lloviendo Ahora ({alertCount.rainingNowCount})</span>
                </button>
                <div className="flex items-center gap-1 px-1.5 text-slate-400 text-[11px]">
                  <History className="w-3.5 h-3.5 text-sky-400" />
                  <span>Obs:</span>
                </div>
                <button
                  onClick={() => setMapLayer('observed_24h')}
                  className={`px-2 py-1 rounded text-xs font-semibold cursor-pointer transition-colors ${
                    mapLayer === 'observed_24h' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Últ. 24h
                </button>
                <button
                  onClick={() => setMapLayer('observed_48h')}
                  className={`px-2 py-1 rounded text-xs font-semibold cursor-pointer transition-colors ${
                    mapLayer === 'observed_48h' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  48h
                </button>
                <button
                  onClick={() => setMapLayer('wind_gusts')}
                  className={`px-2 py-1 rounded text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1 ${
                    mapLayer === 'wind_gusts' ? 'bg-amber-500 text-slate-950' : 'text-amber-300 hover:text-white'
                  }`}
                >
                  <Wind className="w-3 h-3" />
                  <span>Viento</span>
                </button>
              </div>
            </div>
          </div>

          {/* KPI Strip Superior de Alertas Activas (Lluvia + Viento) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex items-center justify-between">
              <div>
                <span className="text-[11px] text-red-400 font-semibold block uppercase">Alerta Roja</span>
                <span className="text-2xl font-bold font-mono text-red-400">{alertCount.rojo}</span>
                <span className="text-[10px] text-slate-500 block">&gt;70mm/24h, &gt;100mm/72h o Viento &ge;90km/h</span>
              </div>
              <div className="w-8 h-8 rounded-full bg-red-950 border border-red-800 flex items-center justify-center text-red-400">
                <AlertOctagon className="w-4 h-4" />
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex items-center justify-between">
              <div>
                <span className="text-[11px] text-orange-400 font-semibold block uppercase">Alerta Naranja</span>
                <span className="text-2xl font-bold font-mono text-orange-400">{alertCount.naranja}</span>
                <span className="text-[10px] text-slate-500 block">40-70mm/24h o Viento 70-89km/h</span>
              </div>
              <div className="w-8 h-8 rounded-full bg-orange-950 border border-orange-800 flex items-center justify-center text-orange-400">
                <CloudRain className="w-4 h-4" />
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex items-center justify-between">
              <div>
                <span className="text-[11px] text-yellow-400 font-semibold block uppercase">Alerta Amarilla</span>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold font-mono text-yellow-400">{alertCount.amarillo}</span>
                  {(alertCount.porViento > 0 || alertCount.porLluvia > 0) && (
                    <span className="text-[10px] font-mono text-amber-300">
                      ({alertCount.porLluvia} lluvia · {alertCount.porViento} viento)
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-slate-500 block">15-40mm/24h o Viento 50-69km/h</span>
              </div>
              <div className="w-8 h-8 rounded-full bg-yellow-950 border border-yellow-800 flex items-center justify-center text-yellow-400">
                <Wind className="w-4 h-4" />
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex items-center justify-between">
              <div>
                <span className="text-[11px] text-emerald-400 font-semibold block uppercase">Condición Verde</span>
                <span className="text-2xl font-bold font-mono text-emerald-400">{alertCount.verde}</span>
                <span className="text-[10px] text-slate-500 block">Lluvia &lt;15mm y Viento &lt;50km/h</span>
              </div>
              <div className="w-8 h-8 rounded-full bg-emerald-950 border border-emerald-800 flex items-center justify-center text-emerald-400">
                <ShieldCheck className="w-4 h-4" />
              </div>
            </div>
          </div>
        </div>

        {/* Visualización según Pestaña Activa */}
        {isLoading && statuses.length === 0 ? (
          <div className="h-96 flex flex-col items-center justify-center gap-3 bg-slate-900/60 rounded-xl border border-slate-800">
            <Loader2 className="w-8 h-8 text-cyan-400 animate-spin" />
            <span className="text-sm text-slate-300 font-medium">
              Consultando en tiempo real Open-Meteo para los 135 municipios de PBA...
            </span>
          </div>
        ) : (
          <>
            {activeTab === 'tablero' && (
              <div className="flex flex-col gap-4">
                {/* Resumen en Tiempo Real: ¿Dónde está lloviendo EN ESTE MOMENTO ACTUAL? */}
                {(() => {
                  const rainingNow = statuses
                    .filter((s) => s.metrics.isRainingNow)
                    .sort((a, b) => {
                      if (b.metrics.currentPrecipitationMm !== a.metrics.currentPrecipitationMm) {
                        return b.metrics.currentPrecipitationMm - a.metrics.currentPrecipitationMm;
                      }
                      return b.metrics.currentWeatherCode - a.metrics.currentWeatherCode;
                    });
                  const sampleTime = statuses[0]?.metrics.currentObservedTime || lastFetchTime;

                  return (
                    <div
                      className={`rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-lg border ${
                        rainingNow.length > 0
                          ? 'bg-cyan-950/45 border-cyan-500/70'
                          : 'bg-slate-900/95 border-emerald-800/50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                            rainingNow.length > 0
                              ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300'
                              : 'bg-emerald-950 border-emerald-700 text-emerald-400'
                          }`}
                        >
                          <Radio className={`w-4 h-4 ${rainingNow.length > 0 ? 'animate-pulse' : ''}`} />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-extrabold text-white uppercase tracking-wide flex items-center gap-1.5">
                              {rainingNow.length > 0 && (
                                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse inline-block" />
                              )}
                              <span>¿Dónde está lloviendo en este momento?</span>
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded font-mono text-xs font-bold border ${
                                rainingNow.length > 0
                                  ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                                  : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                              }`}
                            >
                              {rainingNow.length} de {statuses.length} municipios
                            </span>
                            {sampleTime && (
                              <span className="text-[10px] font-mono text-slate-400">
                                Tiempo actual Open-Meteo ({sampleTime})
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-300 mt-0.5">
                            {rainingNow.length > 0
                              ? `Precipitación activa ahora en ${rainingNow
                                  .slice(0, 4)
                                  .map((r) => `${r.municipality.nombre} (${r.metrics.currentConditionLabel})`)
                                  .join(', ')}${rainingNow.length > 4 ? ` y ${rainingNow.length - 4} más.` : '.'}`
                              : 'Sin precipitaciones activas en este momento en ninguno de los 135 municipios de la Provincia de Buenos Aires.'}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {rainingNow.slice(0, 6).map((item) => (
                          <button
                            key={item.municipality.id}
                            onClick={() => {
                              handleSelectMunicipality(item);
                              setMapLayer('live_now');
                            }}
                            className={`px-2.5 py-1 rounded-lg border text-xs font-mono flex items-center gap-1.5 transition-all cursor-pointer ${
                              selectedStatus?.municipality.id === item.municipality.id
                                ? 'bg-cyan-500 text-slate-950 border-cyan-300 font-bold'
                                : 'bg-slate-950/90 hover:bg-cyan-950 text-cyan-100 border-cyan-700/70'
                            }`}
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                            <span>{item.municipality.nombre}</span>
                            <span className={selectedStatus?.municipality.id === item.municipality.id ? 'text-slate-900 font-bold' : 'text-cyan-300 font-bold'}>
                              {item.metrics.currentPrecipitationMm} mm
                            </span>
                            <span className="text-[10px] opacity-80 hidden sm:inline">
                              · {item.metrics.currentConditionLabel}
                            </span>
                          </button>
                        ))}
                        <button
                          onClick={() => setMapLayer('live_now')}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                            mapLayer === 'live_now'
                              ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                              : 'bg-slate-950 hover:bg-slate-800 text-cyan-300 border-cyan-700/60'
                          }`}
                        >
                          Ver en Mapa
                        </button>
                      </div>
                    </div>
                  );
                })()}

                {/* Resumen Rápido Instantáneo: ¿Dónde hay lluvia en las últimas 24 hs? */}
                {(() => {
                  const rainy24h = statuses
                    .filter((s) => s.metrics.rainPast24h > 0)
                    .sort((a, b) => b.metrics.rainPast24h - a.metrics.rainPast24h);
                  const rainy48h = statuses
                    .filter((s) => s.metrics.rainPast48h > 0)
                    .sort((a, b) => b.metrics.rainPast48h - a.metrics.rainPast48h);

                  return (
                    <div className="bg-slate-900/95 border border-sky-800/60 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-lg">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-sky-950 border border-sky-700 flex items-center justify-center text-sky-400 shrink-0">
                          <Droplets className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-white uppercase tracking-wide">
                              Lluvia Registrada en Últimas 24 Horas:
                            </span>
                            <span className="px-2 py-0.5 bg-sky-500/20 border border-sky-500/40 text-sky-300 rounded font-mono text-xs font-bold">
                              {rainy24h.length} de {statuses.length} municipios
                            </span>
                            <span className="text-[11px] text-slate-400 font-mono">
                              ({alertCount.localCount} con <strong className="text-amber-300">Reporte Local</strong> · {alertCount.openMeteoCount} con <strong className="text-sky-300">Open-Meteo</strong>)
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {rainy24h.length > 0
                              ? `Mayor acumulado 24h en ${rainy24h[0].municipality.nombre} (${rainy24h[0].metrics.rainPast24h} mm — ${rainy24h[0].fieldReport ? 'REPORTE LOCAL' : 'OPEN-METEO'}).`
                              : rainy48h.length > 0
                              ? `0 municipios con lluvia en las últimas 24h (${rainy48h.length} municipios registraron lluvia en la ventana de 48h).`
                              : '0 municipios registraron precipitaciones en las últimas 24 horas en la Provincia de Buenos Aires.'}
                          </p>
                        </div>
                      </div>

                      {rainy24h.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] text-slate-400 uppercase font-mono mr-1">
                            Top 24h:
                          </span>
                          {rainy24h.slice(0, 6).map((item) => (
                            <button
                              key={item.municipality.id}
                              onClick={() => {
                                handleSelectMunicipality(item);
                                setMapLayer('observed_24h');
                              }}
                              className={`px-2.5 py-1 rounded-lg border text-xs font-mono flex items-center gap-1.5 transition-all cursor-pointer ${
                                selectedStatus?.municipality.id === item.municipality.id
                                  ? 'bg-sky-600 text-white border-sky-400 font-bold'
                                  : 'bg-slate-950 hover:bg-slate-800 text-slate-200 border-slate-800'
                              }`}
                            >
                              <span>{item.municipality.nombre}</span>
                              <span className="text-sky-300 font-bold">{item.metrics.rainPast24h} mm</span>
                              <span
                                className={`px-1 py-0.2 rounded text-[9px] font-bold ${
                                  item.fieldReport
                                    ? 'bg-amber-950 text-amber-300 border border-amber-700/70'
                                    : 'bg-slate-900 text-sky-400 border border-slate-700'
                                }`}
                              >
                                {item.fieldReport ? 'LOCAL' : 'OPEN-METEO'}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Grid 3 Columnas: Mapa Vectorial (Izq) + Listado Rápido Lluvia Ahora/24h (Centro) + Diagnóstico Municipio (Der) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                  <div className="lg:col-span-5 h-[560px]">
                    <SATPMap
                      statuses={statuses}
                      selectedStatus={selectedStatus}
                      onSelectMunicipality={handleSelectMunicipality}
                      mapLayer={mapLayer}
                      setMapLayer={setMapLayer}
                    />
                  </div>

                  <div className="lg:col-span-3 h-[560px]">
                    <RecentRainfallPanel
                      statuses={statuses}
                      selectedStatus={selectedStatus}
                      onSelectMunicipality={handleSelectMunicipality}
                      onSwitchToObserved24hLayer={() => setMapLayer('observed_24h')}
                      onSwitchToLiveNowLayer={() => setMapLayer('live_now')}
                      onOpenExcelModal={() => setIsExcelModalOpen(true)}
                    />
                  </div>

                  <div className="lg:col-span-4 flex flex-col justify-between">
                    {selectedStatus ? (
                      <MunicipalityDetail
                        status={selectedStatus}
                        onOpenCommunication={() => handleOpenCommunication(selectedStatus)}
                        onSaveFieldReport={handleSaveFieldReport}
                        onRemoveFieldReport={handleRemoveFieldReport}
                      />
                    ) : (
                      <div className="h-full flex items-center justify-center bg-slate-900 rounded-xl border border-slate-800 p-6 text-slate-400 text-sm">
                        Seleccione un municipio en el mapa para inspeccionar.
                      </div>
                    )}
                  </div>
                </div>

                {/* Serie Temporal Pluviométrica Expandida (48h pasadas + 72h futuras) */}
                {selectedStatus && (
                  <TimeSeriesChart
                    hourlyPoints={selectedStatus.hourlySeries}
                    municipalityName={selectedStatus.municipality.nombre}
                    peakHourlyForecast={selectedStatus.metrics.peakHourlyForecast}
                    peakHourlyTime={selectedStatus.metrics.peakHourlyTime}
                  />
                )}
              </div>
            )}

            {activeTab === 'ranking' && (
              <RiskRankingTable
                statuses={statuses}
                selectedStatus={selectedStatus}
                onSelectMunicipality={(s) => {
                  handleSelectMunicipality(s);
                  setActiveTab('tablero');
                }}
                onOpenCommunication={(s) => handleOpenCommunication(s)}
              />
            )}

            {activeTab === 'comunicacion' && selectedStatus && (
              <RiskCommunicationRoom
                status={selectedStatus}
                allStatuses={statuses}
                onSelectMunicipality={handleSelectMunicipality}
              />
            )}
          </>
        )}
      </main>

      {/* Modal de Matriz de Umbrales */}
      <RiskMatrixModal
        isOpen={isMatrixOpen}
        onClose={() => setIsMatrixOpen(false)}
      />

      {/* Modal de Carga Masiva Excel de Reportes Locales (Fusión con Open-Meteo) */}
      <ExcelLocalReportsModal
        isOpen={isExcelModalOpen}
        onClose={() => setIsExcelModalOpen(false)}
        municipalities={MUNICIPIOS_PBA}
        statuses={statuses}
        onApplyBulkReports={handleApplyBulkReports}
        onRemoveSingleReport={handleRemoveFieldReport}
        onClearAllReports={handleClearAllReports}
      />

      {/* Modal de Informe Ejecutivo Provincial (135 Municipios) */}
      <ProvincialExecutiveReportModal
        isOpen={isExecutiveReportOpen}
        onClose={() => setIsExecutiveReportOpen(false)}
        statuses={statuses}
        lastFetchTime={lastFetchTime}
      />

      {/* Modal de Inspección del API Open-Meteo en Vivo */}
      {isApiInspectorOpen && (
        <div className="fixed inset-0 z-[3000] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-4xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-6 relative">
            <button
              onClick={() => setIsApiInspectorOpen(false)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="border-b border-slate-800 pb-3 mb-4">
              <div className="flex items-center gap-2 text-xs font-mono text-emerald-400 font-bold uppercase">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Verificación de Integración en Tiempo Real · Open-Meteo API</span>
              </div>
              <h3 className="text-lg font-bold text-white mt-1">
                Respuesta Cruda Oficial · {selectedStatus?.municipality.nombre}
              </h3>
              <p className="text-xs text-slate-400 mt-1 font-mono break-all">
                URL consultada: <a href={`https://api.open-meteo.com/v1/forecast?latitude=${selectedStatus?.municipality.lat}&longitude=${selectedStatus?.municipality.lon}&current=precipitation,rain,showers,weather_code,wind_gusts_10m,temperature_2m&hourly=precipitation,precipitation_probability,wind_gusts_10m&past_hours=48&forecast_hours=72&timezone=America%2FArgentina%2FBuenos_Aires`} target="_blank" rel="noreferrer" className="text-cyan-400 hover:underline inline-flex items-center gap-1">
                  https://api.open-meteo.com/v1/forecast?latitude={selectedStatus?.municipality.lat}&longitude={selectedStatus?.municipality.lon}...
                  <ExternalLink className="w-3 h-3" />
                </a>
              </p>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 max-h-96 overflow-y-auto text-xs font-mono text-slate-300">
              {rawApiSample ? (
                <pre>{JSON.stringify(rawApiSample, null, 2)}</pre>
              ) : (
                <div className="flex items-center justify-center py-12 text-slate-400">
                  <Loader2 className="w-6 h-6 animate-spin text-cyan-400 mr-2" />
                  <span>Obteniendo telemetría en vivo...</span>
                </div>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
              <span>Coordenadas: ({selectedStatus?.municipality.lat}, {selectedStatus?.municipality.lon}) · Zona Horaria: America/Argentina/Buenos_Aires</span>
              <button
                onClick={() => setIsApiInspectorOpen(false)}
                className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg font-medium cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pie de Página */}
      <footer className="mt-8 border-t border-slate-900 bg-slate-950 px-6 py-4 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span>SATP-BA · Sistema de Alerta Temprana Pluviométrica · Cobertura 135 Municipios de PBA</span>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={() => setIsMatrixOpen(true)}
            className="hover:text-cyan-400 transition-colors cursor-pointer"
          >
            Matriz de Umbrales Oficial
          </button>
          <span>·</span>
          <span>Defensa Civil PBA: 103</span>
          <span>·</span>
          <span>100% Datos en Vivo de Open-Meteo</span>
        </div>
      </footer>
    </div>
  );
}
