import React, { useState, useMemo } from 'react';
import { MunicipalityStatus, RiskLevel } from '../types/satp';
import { Search, Filter, ArrowUpDown, ChevronRight, AlertCircle, Send } from 'lucide-react';

interface RiskRankingTableProps {
  statuses: MunicipalityStatus[];
  selectedStatus: MunicipalityStatus | null;
  onSelectMunicipality: (status: MunicipalityStatus) => void;
  onOpenCommunication: (status: MunicipalityStatus) => void;
}

export const RiskRankingTable: React.FC<RiskRankingTableProps> = ({
  statuses,
  selectedStatus,
  onSelectMunicipality,
  onOpenCommunication
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedZone, setSelectedZone] = useState<string>('all');
  const [selectedLevel, setSelectedLevel] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'severity' | 'forecast24' | 'forecast48' | 'forecast72' | 'observed24' | 'wind'>('severity');

  // Zonas únicas
  const zones = useMemo(() => {
    const set = new Set<string>();
    statuses.forEach(s => set.add(s.municipality.zona));
    return Array.from(set).sort();
  }, [statuses]);

  // Filtrado y Ordenamiento
  const filteredStatuses = useMemo(() => {
    return statuses
      .filter((s) => {
        const matchesSearch =
          s.municipality.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
          s.municipality.cuenca.toLowerCase().includes(searchTerm.toLowerCase()) ||
          s.municipality.cabecera.toLowerCase().includes(searchTerm.toLowerCase());

        const matchesZone = selectedZone === 'all' || s.municipality.zona === selectedZone;
        const matchesLevel = selectedLevel === 'all' || s.risk.level === selectedLevel;

        return matchesSearch && matchesZone && matchesLevel;
      })
      .sort((a, b) => {
        if (sortBy === 'severity') {
          if (b.risk.severityRank !== a.risk.severityRank) {
            return b.risk.severityRank - a.risk.severityRank;
          }
          if (b.metrics.rainForecast72h !== a.metrics.rainForecast72h) {
            return b.metrics.rainForecast72h - a.metrics.rainForecast72h;
          }
          return b.metrics.maxWindGusts - a.metrics.maxWindGusts;
        } else if (sortBy === 'forecast24') {
          return b.metrics.rainForecast24h - a.metrics.rainForecast24h;
        } else if (sortBy === 'forecast48') {
          return b.metrics.rainForecast48h - a.metrics.rainForecast48h;
        } else if (sortBy === 'forecast72') {
          return b.metrics.rainForecast72h - a.metrics.rainForecast72h;
        } else if (sortBy === 'wind') {
          return b.metrics.maxWindGusts - a.metrics.maxWindGusts;
        } else {
          return b.metrics.rainPast24h - a.metrics.rainPast24h;
        }
      });
  }, [statuses, searchTerm, selectedZone, selectedLevel, sortBy]);

  // Conteos
  const counts = useMemo(() => {
    const localCount = statuses.filter(s => Boolean(s.fieldReport)).length;
    return {
      total: statuses.length,
      rojo: statuses.filter(s => s.risk.level === 'ROJO').length,
      naranja: statuses.filter(s => s.risk.level === 'NARANJA').length,
      amarillo: statuses.filter(s => s.risk.level === 'AMARILLO').length,
      verde: statuses.filter(s => s.risk.level === 'VERDE').length,
      localCount,
      openMeteoCount: statuses.length - localCount
    };
  }, [statuses]);

  return (
    <div className="w-full bg-slate-900 rounded-xl border border-slate-800 p-5 shadow-xl flex flex-col gap-4">
      {/* Encabezado y Métricas de Resumen */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-bold text-white tracking-tight">
            Ranking de Severidad Hidrometeorológica y Eólica (135 Municipios)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Origen de datos 24h: <strong className="text-amber-300">{counts.localCount} con Reporte Local (Pluviómetro/Excel)</strong> y <strong className="text-sky-300">{counts.openMeteoCount} con Open-Meteo (Satelital)</strong>.
          </p>
        </div>

        {/* Badges de Conteo Rápido */}
        <div className="flex items-center gap-2 text-xs">
          <div className="px-2.5 py-1 bg-red-950/80 border border-red-800 text-red-200 rounded font-mono">
            Rojo: <strong>{counts.rojo}</strong>
          </div>
          <div className="px-2.5 py-1 bg-orange-950/80 border border-orange-800 text-orange-200 rounded font-mono">
            Naranja: <strong>{counts.naranja}</strong>
          </div>
          <div className="px-2.5 py-1 bg-yellow-950/80 border border-yellow-800 text-yellow-200 rounded font-mono">
            Amarillo: <strong>{counts.amarillo}</strong>
          </div>
          <div className="px-2.5 py-1 bg-emerald-950/80 border border-emerald-800 text-emerald-200 rounded font-mono">
            Verde: <strong>{counts.verde}</strong>
          </div>
        </div>
      </div>

      {/* Barra de Filtros y Búsqueda */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Buscador */}
        <div className="relative min-w-[240px] flex-1 max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por municipio, cuenca..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 text-slate-200 text-xs rounded-lg pl-9 pr-3 py-2 focus:outline-none focus:border-cyan-500 placeholder-slate-500"
          />
        </div>

        {/* Filtro por Zona */}
        <div className="flex items-center gap-2 text-xs">
          <Filter className="w-3.5 h-3.5 text-slate-400" />
          <select
            value={selectedZone}
            onChange={(e) => setSelectedZone(e.target.value)}
            className="bg-slate-950 border border-slate-800 text-slate-200 text-xs rounded-lg px-2.5 py-2 focus:outline-none focus:border-cyan-500"
          >
            <option value="all">Todas las Zonas</option>
            {zones.map((z) => (
              <option key={z} value={z}>{z}</option>
            ))}
          </select>
        </div>

        {/* Filtro por Alerta */}
        <div className="flex items-center gap-2 text-xs">
          <select
            value={selectedLevel}
            onChange={(e) => setSelectedLevel(e.target.value)}
            className="bg-slate-950 border border-slate-800 text-slate-200 text-xs rounded-lg px-2.5 py-2 focus:outline-none focus:border-cyan-500"
          >
            <option value="all">Todos los Niveles</option>
            <option value="ROJO">Solo Rojo (Emergencia)</option>
            <option value="NARANJA">Solo Naranja (Alerta)</option>
            <option value="AMARILLO">Solo Amarillo (Vigilancia)</option>
            <option value="VERDE">Solo Verde (Normal)</option>
          </select>
        </div>

        {/* Criterio de Orden */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
          <ArrowUpDown className="w-3.5 h-3.5" />
          <span className="text-[11px] text-slate-500">Ordenar por:</span>
          <button
            onClick={() => setSortBy('severity')}
            className={`px-2 py-1 rounded text-xs transition-colors cursor-pointer ${
              sortBy === 'severity' ? 'bg-cyan-600 text-white font-medium' : 'hover:bg-slate-800 text-slate-300'
            }`}
          >
            Severidad
          </button>
          <button
            onClick={() => setSortBy('observed24')}
            className={`px-2 py-1 rounded text-xs transition-colors cursor-pointer ${
              sortBy === 'observed24' ? 'bg-cyan-600 text-white font-medium' : 'hover:bg-slate-800 text-slate-300'
            }`}
          >
            Obs. 24h
          </button>
          <button
            onClick={() => setSortBy('forecast24')}
            className={`px-2 py-1 rounded text-xs transition-colors cursor-pointer ${
              sortBy === 'forecast24' ? 'bg-cyan-600 text-white font-medium' : 'hover:bg-slate-800 text-slate-300'
            }`}
          >
            Pron. 24h
          </button>
          <button
            onClick={() => setSortBy('forecast48')}
            className={`px-2 py-1 rounded text-xs transition-colors cursor-pointer ${
              sortBy === 'forecast48' ? 'bg-cyan-600 text-white font-medium' : 'hover:bg-slate-800 text-slate-300'
            }`}
          >
            Pron. 48h
          </button>
          <button
            onClick={() => setSortBy('forecast72')}
            className={`px-2 py-1 rounded text-xs transition-colors cursor-pointer ${
              sortBy === 'forecast72' ? 'bg-cyan-600 text-white font-medium' : 'hover:bg-slate-800 text-slate-300'
            }`}
          >
            Pron. 72h
          </button>
          <button
            onClick={() => setSortBy('wind')}
            className={`px-2 py-1 rounded text-xs transition-colors cursor-pointer ${
              sortBy === 'wind' ? 'bg-amber-500 text-slate-950 font-bold' : 'hover:bg-slate-800 text-slate-300'
            }`}
          >
            Ráfagas Viento
          </button>
        </div>
      </div>

      {/* Tabla de Datos */}
      <div className="w-full overflow-x-auto rounded-lg border border-slate-800">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-950 text-slate-400 uppercase font-semibold text-[11px] border-b border-slate-800">
            <tr>
              <th className="py-3 px-3 w-12 text-center">#</th>
              <th className="py-3 px-3">Municipio / Cuenca</th>
              <th className="py-3 px-3">Zona</th>
              <th className="py-3 px-3">Nivel de Alerta</th>
              <th className="py-3 px-3 text-right">Pasadas 24h</th>
              <th className="py-3 px-3 text-right">Pron. 24h</th>
              <th className="py-3 px-3 text-right">Pron. 48h</th>
              <th className="py-3 px-3 text-right">Pron. 72h</th>
              <th className="py-3 px-3 text-right">Pico Horario</th>
              <th className="py-3 px-3 text-right">Ráfagas</th>
              <th className="py-3 px-3 text-center">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {filteredStatuses.length === 0 ? (
              <tr>
                <td colSpan={11} className="py-8 text-center text-slate-400">
                  No se encontraron municipios con los filtros seleccionados.
                </td>
              </tr>
            ) : (
              filteredStatuses.map((status, index) => {
                const { municipality, metrics, risk } = status;
                const isSelected = selectedStatus?.municipality.id === municipality.id;

                const badgeBg = {
                  ROJO: 'bg-red-600 text-white',
                  NARANJA: 'bg-orange-600 text-white',
                  AMARILLO: 'bg-yellow-500 text-slate-950 font-bold',
                  VERDE: 'bg-emerald-600 text-white'
                }[risk.level];

                return (
                  <tr
                    key={municipality.id}
                    onClick={() => onSelectMunicipality(status)}
                    className={`hover:bg-slate-800/60 transition-colors cursor-pointer ${
                      isSelected ? 'bg-cyan-950/40 ring-1 ring-cyan-500' : ''
                    }`}
                  >
                    {/* Prioridad */}
                    <td className="py-3 px-3 text-center font-mono text-slate-500 font-bold">
                      {index + 1}
                    </td>

                    {/* Municipio */}
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-white text-sm">
                          {municipality.nombre}
                        </span>
                        {status.fieldReport ? (
                          <span className="px-1.5 py-0.5 bg-amber-950 text-amber-300 border border-amber-700/80 rounded text-[9px] font-mono font-bold">
                            REPORTE LOCAL
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 bg-slate-950 text-sky-400/90 border border-slate-800 rounded text-[9px] font-mono">
                            OPEN-METEO
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate max-w-[220px]" title={municipality.cuenca}>
                        {status.fieldReport ? status.fieldReport.source : municipality.cuenca}
                      </div>
                    </td>

                    {/* Zona */}
                    <td className="py-3 px-3 text-slate-300">
                      {municipality.zona}
                    </td>

                    {/* Nivel y Factor Disparador */}
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded text-[11px] uppercase tracking-wide font-extrabold inline-block ${badgeBg}`}>
                        {risk.level}
                      </span>
                      {risk.riskTrigger !== 'NORMAL' && (
                        <div className="text-[10px] text-amber-300 font-mono mt-0.5">
                          {risk.riskTrigger}
                        </div>
                      )}
                    </td>

                    {/* Lluvia 24h pasada con indicador de fuente y pico */}
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-200">
                      <div className={metrics.rainPast24h >= 40 ? 'text-orange-400 font-bold' : ''}>
                        {metrics.rainPast24h} mm
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {status.fieldReport
                          ? `Local (Sat: ${status.fieldReport.openMeteoRain24h ?? 0}mm)`
                          : metrics.peakPast24h > 0
                          ? `pico ${metrics.peakPast24h} mm/h`
                          : 'Open-Meteo'}
                      </div>
                    </td>

                    {/* Pronóstico 24h */}
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-300">
                      <span className={metrics.rainForecast24h >= 40 ? 'text-amber-400 font-bold' : ''}>
                        {metrics.rainForecast24h} mm
                      </span>
                    </td>

                    {/* Pronóstico 48h */}
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-300">
                      <span className={metrics.rainForecast48h >= 50 ? 'text-orange-400 font-bold' : ''}>
                        {metrics.rainForecast48h} mm
                      </span>
                    </td>

                    {/* Pronóstico 72h */}
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-cyan-300 font-semibold">
                      <span className={metrics.rainForecast72h >= 70 ? 'text-red-400 font-bold' : ''}>
                        {metrics.rainForecast72h} mm
                      </span>
                    </td>

                    {/* Pico Horario */}
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-amber-300">
                      <div>{metrics.peakHourlyForecast} mm/h</div>
                      <div className="text-[10px] text-slate-500">{metrics.peakHourlyTime}</div>
                    </td>

                    {/* Ráfagas */}
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      <div className={metrics.maxWindGusts >= 70 ? 'text-orange-400 font-bold' : metrics.maxWindGusts >= 50 ? 'text-yellow-300 font-bold' : 'text-orange-300'}>
                        {metrics.maxWindGusts} km/h
                      </div>
                      <div className="text-[10px] text-slate-500">
                        24h obs: {metrics.maxWindPast24h} km/h
                      </div>
                    </td>

                    {/* Acciones */}
                    <td className="py-3 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => onOpenCommunication(status)}
                          title="Abrir en Sala de Comunicación"
                          className="p-1.5 hover:bg-slate-700 text-cyan-400 hover:text-white rounded transition-colors cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onSelectMunicipality(status)}
                          title="Inspeccionar en mapa"
                          className="p-1.5 hover:bg-slate-700 text-slate-400 hover:text-white rounded transition-colors cursor-pointer"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
