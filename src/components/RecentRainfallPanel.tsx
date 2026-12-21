import React, { useMemo, useState } from 'react';
import { MunicipalityStatus } from '../types/satp';
import { Droplets, Search, ChevronRight, CheckCircle2, Clock, Eye, FileSpreadsheet, Radio } from 'lucide-react';

interface RecentRainfallPanelProps {
  statuses: MunicipalityStatus[];
  selectedStatus: MunicipalityStatus | null;
  onSelectMunicipality: (status: MunicipalityStatus) => void;
  onSwitchToObserved24hLayer: () => void;
  onSwitchToLiveNowLayer?: () => void;
  onOpenExcelModal?: () => void;
}

export const RecentRainfallPanel: React.FC<RecentRainfallPanelProps> = ({
  statuses,
  selectedStatus,
  onSelectMunicipality,
  onSwitchToObserved24hLayer,
  onSwitchToLiveNowLayer,
  onOpenExcelModal
}) => {
  const [filterMode, setFilterMode] = useState<'liveNow' | 'rain24h' | 'rain48h' | 'forecast24h'>('liveNow');
  const [searchQuery, setSearchQuery] = useState('');

  const localReportsCount = useMemo(
    () => statuses.filter((s) => Boolean(s.fieldReport)).length,
    [statuses]
  );

  // Municipios donde está lloviendo en este momento exacto
  const rainingNowList = useMemo(() => {
    return statuses
      .filter((s) => s.metrics.isRainingNow)
      .sort((a, b) => {
        if (b.metrics.currentPrecipitationMm !== a.metrics.currentPrecipitationMm) {
          return b.metrics.currentPrecipitationMm - a.metrics.currentPrecipitationMm;
        }
        return b.metrics.currentWeatherCode - a.metrics.currentWeatherCode;
      });
  }, [statuses]);

  // Municipios con lluvia en las últimas 24h (> 0 mm)
  const withRain24h = useMemo(() => {
    return statuses
      .filter((s) => s.metrics.rainPast24h > 0)
      .sort((a, b) => b.metrics.rainPast24h - a.metrics.rainPast24h);
  }, [statuses]);

  // Municipios con lluvia en las últimas 48h (> 0 mm)
  const withRain48h = useMemo(() => {
    return statuses
      .filter((s) => s.metrics.rainPast48h > 0)
      .sort((a, b) => b.metrics.rainPast48h - a.metrics.rainPast48h);
  }, [statuses]);

  // Municipios con pronóstico de lluvia en próximas 24h (> 0 mm)
  const withForecast24h = useMemo(() => {
    return statuses
      .filter((s) => s.metrics.rainForecast24h > 0)
      .sort((a, b) => b.metrics.rainForecast24h - a.metrics.rainForecast24h);
  }, [statuses]);

  const activeList = useMemo(() => {
    const base =
      filterMode === 'liveNow'
        ? rainingNowList
        : filterMode === 'rain24h'
        ? withRain24h
        : filterMode === 'rain48h'
        ? withRain48h
        : withForecast24h;

    if (!searchQuery.trim()) return base;
    const q = searchQuery.toLowerCase();
    return base.filter(
      (s) =>
        s.municipality.nombre.toLowerCase().includes(q) ||
        s.municipality.zona.toLowerCase().includes(q) ||
        s.municipality.cuenca.toLowerCase().includes(q)
    );
  }, [filterMode, rainingNowList, withRain24h, withRain48h, withForecast24h, searchQuery]);

  const maxRain24h = withRain24h.length > 0 ? withRain24h[0] : null;

  const handleMapButtonClick = () => {
    if (filterMode === 'liveNow' && onSwitchToLiveNowLayer) {
      onSwitchToLiveNowLayer();
    } else {
      onSwitchToObserved24hLayer();
    }
  };

  return (
    <div className="h-[560px] bg-slate-900 rounded-xl border border-slate-800 p-4 shadow-xl flex flex-col justify-between">
      {/* Encabezado Rápido */}
      <div className="flex flex-col gap-2.5 border-b border-slate-800 pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${
              rainingNowList.length > 0
                ? 'bg-cyan-950 border-cyan-500/80 text-cyan-300'
                : 'bg-sky-950 border-sky-700/70 text-sky-400'
            }`}>
              {filterMode === 'liveNow' ? <Radio className="w-4 h-4" /> : <Droplets className="w-4 h-4" />}
            </div>
            <div>
              <h3 className="text-sm font-bold text-white leading-tight">
                Detector de Lluvias (Ahora / 24h)
              </h3>
              <p className="text-[10px] text-slate-400">
                {localReportsCount} Reporte Local · {statuses.length - localReportsCount} Open-Meteo
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {onOpenExcelModal && (
              <button
                onClick={onOpenExcelModal}
                title="Subir Excel con reportes locales de las últimas 24h"
                className="px-2 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/50 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer shrink-0"
              >
                <FileSpreadsheet className="w-3 h-3" />
                <span>Excel</span>
              </button>
            )}
            <button
              onClick={handleMapButtonClick}
              title={
                filterMode === 'liveNow'
                  ? 'Ver en el mapa dónde está lloviendo ahora'
                  : 'Pintar el mapa con la lluvia de las últimas 24h'
              }
              className="px-2 py-1 bg-sky-600/20 hover:bg-sky-600/30 text-sky-300 border border-sky-600/40 rounded-lg text-[10px] font-semibold flex items-center gap-1 transition-colors cursor-pointer shrink-0"
            >
              <Eye className="w-3 h-3" />
              <span>Mapa</span>
            </button>
          </div>
        </div>

        {/* Resumen numérico instantáneo: Lloviendo Ahora + Últimas 24h */}
        <div className="grid grid-cols-2 gap-2 bg-slate-950/90 border border-slate-800/90 rounded-lg p-2.5">
          <div>
            <span className="text-[10px] text-cyan-300 uppercase flex items-center gap-1 font-semibold">
              {rainingNowList.length > 0 && (
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse inline-block" />
              )}
              <span>Lloviendo Ahora</span>
            </span>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className={`text-xl font-black font-mono ${rainingNowList.length > 0 ? 'text-cyan-300' : 'text-emerald-400'}`}>
                {rainingNowList.length}
              </span>
              <span className="text-[11px] text-slate-400">
                de {statuses.length} mun.
              </span>
            </div>
          </div>

          <div className="border-l border-slate-800 pl-2.5">
            <span className="text-[10px] text-slate-400 uppercase block">Últ. 24h ({withRain24h.length} mun.)</span>
            {maxRain24h ? (
              <div className="mt-0.5">
                <span className="text-sm font-bold font-mono text-amber-300 block">
                  Máx: {maxRain24h.metrics.rainPast24h} mm
                </span>
                <span className="text-[10px] text-slate-300 truncate block">
                  {maxRain24h.municipality.nombre}
                </span>
              </div>
            ) : (
              <div className="mt-1 text-xs font-mono text-emerald-400">
                0.0 mm (Sin lluvias)
              </div>
            )}
          </div>
        </div>

        {/* Selector rápido de ventana */}
        <div className="grid grid-cols-4 gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-[10px]">
          <button
            onClick={() => setFilterMode('liveNow')}
            className={`py-1 px-1 rounded font-bold transition-colors cursor-pointer text-center flex items-center justify-center gap-1 ${
              filterMode === 'liveNow'
                ? 'bg-cyan-500 text-slate-950'
                : 'text-cyan-300 hover:text-white'
            }`}
          >
            <span>Ahora</span>
            <span>({rainingNowList.length})</span>
          </button>
          <button
            onClick={() => setFilterMode('rain24h')}
            className={`py-1 px-1 rounded font-semibold transition-colors cursor-pointer text-center ${
              filterMode === 'rain24h'
                ? 'bg-sky-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            24h ({withRain24h.length})
          </button>
          <button
            onClick={() => setFilterMode('rain48h')}
            className={`py-1 px-1 rounded font-semibold transition-colors cursor-pointer text-center ${
              filterMode === 'rain48h'
                ? 'bg-sky-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            48h ({withRain48h.length})
          </button>
          <button
            onClick={() => setFilterMode('forecast24h')}
            className={`py-1 px-1 rounded font-semibold transition-colors cursor-pointer text-center ${
              filterMode === 'forecast24h'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Próx ({withForecast24h.length})
          </button>
        </div>

        {/* Buscador rápido dentro de la lista */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filtrar municipio o zona..."
            className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />
        </div>
      </div>

      {/* Listado Scrollable de Municipios con Lluvia */}
      <div className="flex-1 overflow-y-auto my-2 pr-1 space-y-1.5">
        {activeList.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-4 bg-slate-950/50 rounded-lg border border-slate-800/60">
            <CheckCircle2 className="w-8 h-8 text-emerald-400 mb-2 opacity-90" />
            <p className="text-xs font-semibold text-slate-200">
              {filterMode === 'liveNow'
                ? 'No está lloviendo en este momento en ninguno de los 135 municipios'
                : filterMode === 'rain24h'
                ? 'Sin precipitaciones en las últimas 24 horas'
                : filterMode === 'rain48h'
                ? 'Sin precipitaciones en las últimas 48 horas'
                : 'Sin lluvias previstas para las próximas 24 horas'}
            </p>
            <p className="text-[11px] text-slate-400 mt-1 max-w-[230px]">
              {filterMode === 'liveNow'
                ? withRain24h.length > 0
                  ? `Sin lluvia activa en este instante, pero ${withRain24h.length} municipios acumularon lluvia en las últimas 24h.`
                  : withForecast24h.length > 0
                  ? `Sin lluvia activa ahora, pero se prevén lluvias en ${withForecast24h.length} municipios en las próximas 24h.`
                  : 'Condiciones secas en toda la Provincia de Buenos Aires según tiempo actual Open-Meteo.'
                : filterMode === 'rain24h' && withRain48h.length > 0
                ? `No llovió en las últimas 24h, pero ${withRain48h.length} municipios registraron lluvia hace 24–48h.`
                : 'Los 135 municipios presentan 0.0 mm en esta ventana temporal según Open-Meteo.'}
            </p>
            {filterMode === 'liveNow' && (withRain24h.length > 0 || withForecast24h.length > 0) && (
              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                {withRain24h.length > 0 && (
                  <button
                    onClick={() => setFilterMode('rain24h')}
                    className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-sky-300 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer"
                  >
                    Ver Últ. 24h ({withRain24h.length})
                  </button>
                )}
                {withForecast24h.length > 0 && (
                  <button
                    onClick={() => setFilterMode('forecast24h')}
                    className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-cyan-300 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer"
                  >
                    Ver Próx. 24h ({withForecast24h.length})
                  </button>
                )}
              </div>
            )}
            {filterMode === 'rain24h' && withRain48h.length > 0 && (
              <button
                onClick={() => setFilterMode('rain48h')}
                className="mt-3 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-sky-300 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
              >
                Ver los {withRain48h.length} municipios con lluvia en 48h
              </button>
            )}
          </div>
        ) : (
          activeList.map((item, idx) => {
            const isSelected = selectedStatus?.municipality.id === item.municipality.id;
            const mmValue =
              filterMode === 'liveNow'
                ? item.metrics.currentPrecipitationMm
                : filterMode === 'rain24h'
                ? item.metrics.rainPast24h
                : filterMode === 'rain48h'
                ? item.metrics.rainPast48h
                : item.metrics.rainForecast24h;

            return (
              <button
                key={item.municipality.id}
                onClick={() => {
                  onSelectMunicipality(item);
                  if (filterMode === 'liveNow' && onSwitchToLiveNowLayer) {
                    onSwitchToLiveNowLayer();
                  }
                }}
                className={`w-full text-left p-2.5 rounded-lg border transition-all flex items-center justify-between gap-2 cursor-pointer ${
                  isSelected
                    ? 'bg-sky-950/60 border-sky-500 ring-1 ring-sky-500/40'
                    : filterMode === 'liveNow'
                    ? 'bg-cyan-950/25 hover:bg-cyan-950/45 border-cyan-800/70'
                    : 'bg-slate-950/75 hover:bg-slate-800/70 border-slate-800/90'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-mono text-slate-500 font-bold">
                      #{idx + 1}
                    </span>
                    <span className="text-xs font-bold text-white truncate">
                      {item.municipality.nombre}
                    </span>
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: item.risk.colorHex }}
                      title={`Alerta ${item.risk.level}`}
                    />
                    {item.metrics.isRainingNow && filterMode !== 'liveNow' && (
                      <span className="px-1.5 py-0.2 bg-cyan-500/20 text-cyan-300 border border-cyan-500/50 rounded text-[9px] font-mono font-bold flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                        AHORA
                      </span>
                    )}
                    {filterMode === 'liveNow' ? (
                      <span className="px-1.5 py-0.2 bg-cyan-500/20 text-cyan-200 border border-cyan-500/50 rounded text-[9px] font-mono font-bold">
                        EN VIVO
                      </span>
                    ) : item.fieldReport ? (
                      <span className="px-1.5 py-0.2 bg-amber-950/90 text-amber-300 border border-amber-700/70 rounded text-[9px] font-mono font-bold">
                        REPORTE LOCAL
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.2 bg-slate-900 text-sky-400/90 border border-slate-700 rounded text-[9px] font-mono">
                        OPEN-METEO
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mt-0.5 truncate">
                    {filterMode === 'liveNow' ? (
                      <>
                        <span className="text-cyan-300 font-semibold truncate">
                          {item.metrics.currentConditionLabel}
                        </span>
                        <span>·</span>
                        <span className="text-slate-300 font-mono">
                          Ráf. {item.metrics.currentWindGusts} km/h
                        </span>
                      </>
                    ) : (
                      <>
                        <span>{item.municipality.zona}</span>
                        {filterMode === 'rain24h' && item.metrics.maxWindPast24h >= 50 && (
                          <>
                            <span>·</span>
                            <span className="text-amber-300 font-mono font-semibold">
                              Ráf. {item.metrics.maxWindPast24h} km/h
                            </span>
                          </>
                        )}
                        {filterMode === 'rain24h' && item.metrics.peakPast24h > 0 && item.metrics.maxWindPast24h < 50 && (
                          <>
                            <span>·</span>
                            <span className="text-amber-300/90 flex items-center gap-0.5">
                              <Clock className="w-2.5 h-2.5" />
                              Pico: {item.metrics.peakPast24h} mm/h
                            </span>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div className="text-right shrink-0 flex items-center gap-1.5">
                  <div>
                    <span
                      className={`text-sm font-black font-mono block leading-none ${
                        filterMode === 'liveNow'
                          ? mmValue >= 5
                            ? 'text-orange-300'
                            : 'text-cyan-300'
                          : mmValue >= 40
                          ? 'text-orange-400'
                          : mmValue >= 15
                          ? 'text-yellow-300'
                          : 'text-sky-300'
                      }`}
                    >
                      {mmValue} mm
                    </span>
                    <span className="text-[9px] text-slate-500 font-mono uppercase">
                      {filterMode === 'liveNow'
                        ? 'ahora'
                        : filterMode === 'rain24h'
                        ? 'últ. 24h'
                        : filterMode === 'rain48h'
                        ? 'últ. 48h'
                        : 'próx. 24h'}
                    </span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Pie del listado */}
      <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[10px] text-slate-400">
        <span>Clic en un municipio para centrar mapa</span>
        <span className="font-mono text-sky-400">
          Total: {activeList.length} part.
        </span>
      </div>
    </div>
  );
};

