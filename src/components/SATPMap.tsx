import React, { useState, useRef, useMemo, useEffect } from 'react';
import { MunicipalityStatus, MapLayerMode } from '../types/satp';
import { 
  Search, 
  Layers, 
  ZoomIn, 
  ZoomOut, 
  Maximize2, 
  Compass, 
  MapPin, 
  AlertTriangle,
  X,
  Droplets,
  Radio
} from 'lucide-react';

interface SATPMapProps {
  statuses: MunicipalityStatus[];
  selectedStatus: MunicipalityStatus | null;
  onSelectMunicipality: (status: MunicipalityStatus) => void;
  mapLayer: MapLayerMode;
  setMapLayer: (layer: MapLayerMode) => void;
}

// Límites geográficos de la Provincia de Buenos Aires para la proyección cartográfica
const GEO_BOUNDS = {
  minLat: -41.05, // Sur: Carmen de Patagones / Río Negro
  maxLat: -33.15, // Norte: San Nicolás / Río Paraná
  minLon: -63.55, // Oeste: Límite con La Pampa / Córdoba
  maxLon: -56.55  // Este: Punta Rasa / Cabo San Antonio
};

export const SATPMap: React.FC<SATPMapProps> = ({
  statuses,
  selectedStatus,
  onSelectMunicipality,
  mapLayer,
  setMapLayer
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [hoveredStatus, setHoveredStatus] = useState<MunicipalityStatus | null>(null);
  
  // Controles de Navegación Cartográfica (Zoom y Paneo 100% locales)
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const rainingNowCount = useMemo(
    () => statuses.filter((s) => s.metrics.isRainingNow).length,
    [statuses]
  );

  const svgRef = useRef<SVGSVGElement>(null);

  // Dimensiones del lienzo cartográfico vectorial
  const canvasWidth = 900;
  const canvasHeight = 720;

  // Proyección cartográfica matemática (Lat/Lon -> Coordenadas Canvas X/Y)
  // Utiliza proyección Equirrectangular calibrada para la latitud media de PBA (-37°)
  const projectCoords = useMemo(() => {
    const latSpan = GEO_BOUNDS.maxLat - GEO_BOUNDS.minLat;
    const lonSpan = GEO_BOUNDS.maxLon - GEO_BOUNDS.minLon;
    const padX = 60;
    const padY = 50;
    const usableW = canvasWidth - padX * 2;
    const usableH = canvasHeight - padY * 2;

    return (lat: number, lon: number) => {
      const x = padX + ((lon - GEO_BOUNDS.minLon) / lonSpan) * usableW;
      // Invertir Y porque en SVG 0 está arriba y en latitud norte es positivo
      const y = padY + ((GEO_BOUNDS.maxLat - lat) / latSpan) * usableH;
      return { x, y };
    };
  }, []);

  // Polígono vectorial aproximado de la silueta oficial de la Provincia de Buenos Aires
  // Diseñado vectorialmente para funcionar 100% local sin requerir descargas de tiles de OSM
  const pbaContourPoints = useMemo(() => {
    const rawContour: [number, number][] = [
      [-33.33, -60.21], // San Nicolás de los Arroyos
      [-33.68, -59.67], // San Pedro
      [-33.81, -59.50], // Baradero
      [-34.09, -59.02], // Zárate
      [-34.16, -58.95], // Campana
      [-34.42, -58.58], // Delta de Tigre
      [-34.53, -58.48], // Vicente López / CABA
      [-34.70, -58.25], // Quilmes
      [-34.86, -57.91], // Ensenada / Punta Lara
      [-35.08, -57.51], // Magdalena
      [-35.38, -57.34], // Punta Indio
      [-35.55, -57.18], // Punta Piedras / Bahía Samborombón
      [-36.30, -57.05], // Fondo de Bahía Samborombón
      [-36.32, -56.75], // Punta Rasa (Extremo Norte Costa Atlántica)
      [-36.57, -56.69], // San Clemente / Mar del Tuyú (La Costa)
      [-37.00, -56.86], // Pinamar
      [-37.26, -56.97], // Villa Gesell
      [-37.73, -57.43], // Albúfera Mar Chiquita
      [-38.00, -57.55], // Mar del Plata (Cabo Corrientes)
      [-38.27, -57.84], // Miramar
      [-38.55, -58.73], // Necochea / Quequén
      [-38.80, -59.80], // Claromecó
      [-38.98, -61.30], // Monte Hermoso
      [-38.88, -62.08], // Punta Alta
      [-38.72, -62.27], // Bahía Blanca
      [-39.25, -62.45], // Estuario de Bahía Blanca
      [-39.50, -62.15], // Península Verde
      [-40.00, -62.15], // Bahía San Blas
      [-40.60, -62.25], // Punta Rubia
      [-40.80, -62.80], // Punta Bermeja / Desembocadura Río Negro
      [-40.85, -63.00], // Carmen de Patagones
      [-40.00, -63.38], // Límite Suroeste con Río Negro / Río Colorado
      [-38.83, -63.38], // Meridiano V (Límite Oeste con La Pampa)
      [-37.50, -63.38], // Meridiano V (Oeste)
      [-36.00, -63.38], // Meridiano V (Oeste Central)
      [-35.00, -63.38], // Meridiano V (Límite Noroeste con La Pampa y Córdoba)
      [-34.30, -61.80], // Límite Norte con Santa Fe
      [-33.90, -61.10], // Colón (Límite Santa Fe)
      [-33.33, -60.21]  // Cierre en San Nicolás
    ];

    return rawContour
      .map(([lat, lon]) => {
        const p = projectCoords(lat, lon);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      })
      .join(' ');
  }, [projectCoords]);

  // Río Salado y Cuencas principales proyectadas en el mapa local
  const rioSaladoPath = useMemo(() => {
    const rioCoords: [number, number][] = [
      [-34.40, -61.40], // Nacientes Lagunas Encadenadas Junín
      [-34.58, -60.95], // Laguna de Gómez (Junín)
      [-34.64, -60.47], // Chacabuco
      [-35.03, -60.28], // Alberti
      [-35.12, -60.49], // Bragado
      [-35.43, -58.80], // San Miguel del Monte
      [-35.76, -58.48], // General Belgrano
      [-35.89, -57.88], // Lezama
      [-36.00, -58.14], // Pila
      [-36.31, -57.67], // Dolores
      [-35.75, -57.30]  // Desembocadura en Bahía de Samborombón
    ];
    return rioCoords
      .map(([lat, lon], idx) => {
        const p = projectCoords(lat, lon);
        return `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
      })
      .join(' ');
  }, [projectCoords]);

  // Búsqueda y filtrado dinámico entre los 135 municipios
  const filteredSearchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const query = searchQuery.trim().toLowerCase();
    return statuses.filter((s) =>
      s.municipality.nombre.toLowerCase().includes(query) ||
      s.municipality.cabecera.toLowerCase().includes(query) ||
      s.municipality.zona.toLowerCase().includes(query) ||
      s.municipality.cuenca.toLowerCase().includes(query)
    ).slice(0, 8);
  }, [statuses, searchQuery]);

  // Manejadores de interacción de arrastre (Pan)
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return; // solo botón izquierdo
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPan({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleZoom = (delta: number) => {
    setZoom((prev) => Math.min(3.5, Math.max(0.8, prev + delta)));
  };

  const handleReset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  // Cuando se selecciona un municipio desde la búsqueda, enfocarlo y centrarlo
  const handleSelectFromSearch = (status: MunicipalityStatus) => {
    onSelectMunicipality(status);
    setSearchQuery('');
    setIsSearchFocused(false);

    // Centrar mapa en el municipio seleccionado
    const pt = projectCoords(status.municipality.lat, status.municipality.lon);
    const centerX = canvasWidth / 2;
    const centerY = canvasHeight / 2;
    setZoom(1.8);
    setPan({
      x: centerX - pt.x * 1.8,
      y: centerY - pt.y * 1.8
    });
  };

  return (
    <div className="relative w-full h-full min-h-[520px] bg-slate-950 rounded-xl overflow-hidden border border-slate-800 flex flex-col select-none">
      {/* Barra Superior Integrada: Capas + Buscador de los 135 Municipios */}
      <div className="absolute top-3 left-3 right-3 z-30 flex flex-wrap items-center justify-between gap-3 pointer-events-none">
        {/* Selector de Capas */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900/95 backdrop-blur-md rounded-lg border border-slate-700 shadow-xl pointer-events-auto">
          <div className="flex items-center gap-1 px-1.5 text-xs text-slate-400 font-medium">
            <Layers className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <button
            onClick={() => setMapLayer('live_now')}
            className={`px-2 py-1 text-xs font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1 ${
              mapLayer === 'live_now'
                ? 'bg-cyan-400 text-slate-950 shadow-sm'
                : 'text-cyan-300 hover:text-white bg-cyan-950/50 border border-cyan-800/60'
            }`}
          >
            {rainingNowCount > 0 && (
              <span className={`w-2 h-2 rounded-full animate-pulse ${mapLayer === 'live_now' ? 'bg-slate-950' : 'bg-cyan-400'}`} />
            )}
            <Radio className="w-3 h-3" />
            <span>Ahora ({rainingNowCount})</span>
          </button>
          <button
            onClick={() => setMapLayer('forecast_24h')}
            className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              mapLayer === 'forecast_24h'
                ? 'bg-cyan-500 text-slate-950 font-bold shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Pron. 24h
          </button>
          <button
            onClick={() => setMapLayer('forecast_48h')}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              mapLayer === 'forecast_48h'
                ? 'bg-cyan-500 text-slate-950 font-bold shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Pronóstico 48h
          </button>
          <button
            onClick={() => setMapLayer('forecast_72h')}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              mapLayer === 'forecast_72h'
                ? 'bg-cyan-500 text-slate-950 font-bold shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Pronóstico 72h
          </button>
          <button
            onClick={() => setMapLayer('observed_24h')}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              mapLayer === 'observed_24h'
                ? 'bg-sky-500 text-slate-950 font-bold shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Lluvia 24h (Obs.)
          </button>
          <button
            onClick={() => setMapLayer('observed_48h')}
            className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              mapLayer === 'observed_48h'
                ? 'bg-sky-500 text-slate-950 font-bold shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Lluvia 48h
          </button>
          <button
            onClick={() => setMapLayer('wind_gusts')}
            className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              mapLayer === 'wind_gusts'
                ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Ráfagas Viento
          </button>
        </div>

        {/* Buscador de los 135 Municipios de Buenos Aires */}
        <div className="relative w-full sm:w-80 pointer-events-auto">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 absolute left-3 text-cyan-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Buscar entre los 135 municipios de PBA..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => setIsSearchFocused(true)}
              className="w-full bg-slate-900/95 backdrop-blur-md border border-slate-700 text-white text-xs rounded-lg pl-9 pr-8 py-2 focus:outline-none focus:border-cyan-400 shadow-xl placeholder-slate-400 font-medium"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Menú desplegable con resultados instantáneos */}
          {isSearchFocused && filteredSearchResults.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-1 bg-slate-900 border border-slate-700 rounded-lg shadow-2xl max-h-64 overflow-y-auto z-50 divide-y divide-slate-800">
              {filteredSearchResults.map((status) => {
                const badgeBg = {
                  ROJO: 'bg-red-600 text-white',
                  NARANJA: 'bg-orange-600 text-white',
                  AMARILLO: 'bg-yellow-500 text-slate-950 font-bold',
                  VERDE: 'bg-emerald-600 text-white'
                }[status.risk.level];

                return (
                  <button
                    key={status.municipality.id}
                    onClick={() => handleSelectFromSearch(status)}
                    className="w-full px-3 py-2 text-left hover:bg-slate-800/80 transition-colors flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-bold text-white">
                        {status.municipality.nombre}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {status.municipality.zona} · Cuenca: {status.municipality.cuenca}
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold shrink-0 ${badgeBg}`}>
                      {status.risk.level}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Controles flotantes de Zoom y Posición */}
      <div className="absolute top-20 right-3 z-30 flex flex-col gap-1.5 pointer-events-auto">
        <button
          onClick={() => handleZoom(0.3)}
          title="Acercar mapa"
          className="p-2 bg-slate-900/95 hover:bg-slate-800 text-slate-200 hover:text-white rounded-lg border border-slate-700 shadow-xl transition-colors cursor-pointer"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          onClick={() => handleZoom(-0.3)}
          title="Alejar mapa"
          className="p-2 bg-slate-900/95 hover:bg-slate-800 text-slate-200 hover:text-white rounded-lg border border-slate-700 shadow-xl transition-colors cursor-pointer"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          onClick={handleReset}
          title="Restablecer vista provincial"
          className="p-2 bg-slate-900/95 hover:bg-slate-800 text-slate-200 hover:text-white rounded-lg border border-slate-700 shadow-xl transition-colors cursor-pointer"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>

      {/* Indicador de Modo Autónomo Local */}
      <div className="absolute bottom-14 right-3 z-30 bg-slate-900/90 backdrop-blur-sm border border-slate-700 px-3 py-1.5 rounded-lg text-[11px] font-mono text-cyan-400 shadow-xl flex items-center gap-1.5">
        <Compass className="w-3.5 h-3.5" />
        <span>Motor GIS Vectorial 100% Autónomo (135 Municipios)</span>
      </div>

      {/* Lienzo SVG Cartográfico Interactivo (Sin dependencia externa de OpenStreetMap) */}
      <div
        className="w-full h-full flex-1 cursor-grab active:cursor-grabbing overflow-hidden bg-[#070b14]"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
          className="w-full h-full select-none"
        >
          {/* Capa de Transformación Zoom y Paneo */}
          <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
            {/* Océano Atlántico y Río de la Plata sutil */}
            <rect
              x="-2000"
              y="-2000"
              width="5000"
              height="5000"
              fill="#060913"
            />

            {/* Cuadrícula Geográfica Cartográfica (Paralelos y Meridianos) */}
            {[-34, -36, -38, -40].map((lat) => {
              const p1 = projectCoords(lat, -63.5);
              const p2 = projectCoords(lat, -56.5);
              return (
                <g key={`lat-${lat}`}>
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke="#1e293b"
                    strokeWidth="0.6"
                    strokeDasharray="4 6"
                  />
                  <text
                    x={p1.x - 8}
                    y={p1.y + 3}
                    fill="#475569"
                    fontSize="9"
                    fontFamily="monospace"
                    textAnchor="end"
                  >
                    {Math.abs(lat)}°S
                  </text>
                </g>
              );
            })}

            {[-62, -60, -58].map((lon) => {
              const p1 = projectCoords(-33.2, lon);
              const p2 = projectCoords(-41.0, lon);
              return (
                <g key={`lon-${lon}`}>
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke="#1e293b"
                    strokeWidth="0.6"
                    strokeDasharray="4 6"
                  />
                  <text
                    x={p1.x}
                    y={p1.y - 6}
                    fill="#475569"
                    fontSize="9"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    {Math.abs(lon)}°O
                  </text>
                </g>
              );
            })}

            {/* Silueta Territorial de la Provincia de Buenos Aires */}
            <polygon
              points={pbaContourPoints}
              fill="#0f172a"
              stroke="#334155"
              strokeWidth="1.8"
              className="transition-colors"
            />

            {/* Sombra de relieve y costa */}
            <polygon
              points={pbaContourPoints}
              fill="none"
              stroke="#0284c7"
              strokeWidth="0.8"
              strokeOpacity="0.4"
            />

            {/* Río Salado y Cuenca Hídrica de Desagüe */}
            <path
              d={rioSaladoPath}
              fill="none"
              stroke="#0284c7"
              strokeWidth="1.6"
              strokeDasharray="3 2"
              opacity="0.65"
            />
            <text
              x={projectCoords(-35.7, -58.4).x}
              y={projectCoords(-35.7, -58.4).y - 6}
              fill="#38bdf8"
              fontSize="8"
              fontWeight="bold"
              opacity="0.8"
              fontFamily="sans-serif"
            >
              Río Salado
            </text>

            {/* Rótulo Geográfico: Mar Argentino */}
            <text
              x={projectCoords(-39.0, -58.0).x}
              y={projectCoords(-39.0, -58.0).y}
              fill="#1e293b"
              fontSize="16"
              fontWeight="bold"
              letterSpacing="4"
              fontFamily="sans-serif"
            >
              MAR ARGENTINO
            </text>

            {/* Renderizado de los 135 Municipios de la Provincia */}
            {statuses.map((status) => {
              const { municipality, metrics, risk } = status;
              const pt = projectCoords(municipality.lat, municipality.lon);
              const isSelected = selectedStatus?.municipality.id === municipality.id;
              const isHovered = hoveredStatus?.municipality.id === municipality.id;

              // Cálculo de radio según capa seleccionada
              const isLiveNowLayer = mapLayer === 'live_now';
              let valRain = 0;
              if (isLiveNowLayer) {
                valRain = metrics.currentPrecipitationMm;
              } else if (mapLayer === 'forecast_24h') {
                valRain = metrics.rainForecast24h;
              } else if (mapLayer === 'forecast_48h') {
                valRain = metrics.rainForecast48h;
              } else if (mapLayer === 'forecast_72h') {
                valRain = metrics.rainForecast72h;
              } else if (mapLayer === 'observed_24h') {
                valRain = metrics.rainPast24h;
              } else if (mapLayer === 'observed_48h') {
                valRain = metrics.rainPast48h;
              } else {
                valRain = Math.max(metrics.maxWindGusts, metrics.maxWindPast24h);
              }

              const hasRainInLayer = isLiveNowLayer
                ? metrics.isRainingNow
                : mapLayer === 'wind_gusts'
                ? valRain >= 50
                : valRain > 0;

              const baseRadius = isLiveNowLayer
                ? metrics.isRainingNow
                  ? Math.max(7, Math.min(16, Math.round(valRain * 2.5) + 7))
                  : 3
                : mapLayer === 'wind_gusts'
                ? Math.max(4, Math.min(14, Math.round(valRain / 10)))
                : hasRainInLayer
                ? Math.max(6, Math.min(15, Math.round(valRain / 4) + 6))
                : 3.5;
              const radius = isSelected ? baseRadius + 3 : isHovered ? baseRadius + 2 : baseRadius;

              const isSevere = risk.level === 'ROJO' || risk.level === 'NARANJA';
              const isObservedLayer = mapLayer === 'observed_24h' || mapLayer === 'observed_48h';
              const nodeFill = isLiveNowLayer
                ? metrics.isRainingNow
                  ? isSevere
                    ? risk.colorHex
                    : '#06b6d4'
                  : '#334155'
                : isObservedLayer && hasRainInLayer && risk.level === 'VERDE'
                ? '#0ea5e9'
                : risk.colorHex;

              return (
                <g
                  key={municipality.id}
                  className="cursor-pointer transition-transform"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectMunicipality(status);
                  }}
                  onMouseEnter={() => setHoveredStatus(status)}
                  onMouseLeave={() => setHoveredStatus(null)}
                >
                  {/* Halo radar en tiempo real cuando está lloviendo AHORA */}
                  {isLiveNowLayer && metrics.isRainingNow && (
                    <>
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={radius + 8}
                        fill="#06b6d4"
                        opacity="0.22"
                        stroke="#22d3ee"
                        strokeWidth="1.2"
                        strokeDasharray="3 2"
                      />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={radius + 4}
                        fill="#22d3ee"
                        opacity="0.35"
                      />
                    </>
                  )}

                  {/* Halo celeste para municipios que registraron lluvia (> 0 mm) en la capa activa */}
                  {!isLiveNowLayer && hasRainInLayer && !isSevere && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={radius + 4}
                      fill="#0ea5e9"
                      opacity="0.28"
                      stroke="#38bdf8"
                      strokeWidth="1.2"
                    />
                  )}

                  {/* Halo exterior pulsante para alertas Rojas y Naranjas */}
                  {!isLiveNowLayer && isSevere && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={radius + 6}
                      fill={risk.colorHex}
                      opacity={risk.level === 'ROJO' ? '0.35' : '0.2'}
                      stroke={risk.colorHex}
                      strokeWidth="1"
                      strokeDasharray="2 2"
                    />
                  )}

                  {/* Anillo de selección activa */}
                  {isSelected && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={radius + 5}
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="2.5"
                    />
                  )}

                  {/* Nodo central semaforizado / radar en vivo */}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={radius}
                    fill={nodeFill}
                    stroke={isSelected ? '#ffffff' : hasRainInLayer ? '#e0f2fe' : '#0f172a'}
                    strokeWidth={isSelected ? 1.5 : hasRainInLayer ? 1.2 : 0.8}
                    opacity={
                      isLiveNowLayer
                        ? metrics.isRainingNow || isSelected || isHovered
                          ? '0.98'
                          : '0.35'
                        : hasRainInLayer || isSelected
                        ? '0.98'
                        : '0.55'
                    }
                  />

                  {/* Nombre del municipio */}
                  {(isSelected ||
                    isHovered ||
                    zoom >= 1.6 ||
                    (isLiveNowLayer && metrics.isRainingNow) ||
                    (!isLiveNowLayer && isSevere) ||
                    (isObservedLayer && valRain >= 5)) && (
                    <g pointerEvents="none">
                      <rect
                        x={pt.x + 8}
                        y={pt.y - 12}
                        width={municipality.nombre.length * 6.5 + (isLiveNowLayer && metrics.isRainingNow ? 52 : 16)}
                        height={16}
                        fill="#090d16"
                        opacity="0.92"
                        rx="3"
                        stroke={isLiveNowLayer && metrics.isRainingNow ? '#22d3ee' : '#334155'}
                        strokeWidth="0.9"
                      />
                      <text
                        x={pt.x + 12}
                        y={pt.y}
                        fill={
                          isLiveNowLayer && metrics.isRainingNow
                            ? '#67e8f9'
                            : isSelected
                            ? '#38bdf8'
                            : isSevere
                            ? '#ffffff'
                            : '#cbd5e1'
                        }
                        fontSize="9"
                        fontWeight={isSelected || isSevere || (isLiveNowLayer && metrics.isRainingNow) ? 'bold' : 'normal'}
                        fontFamily="Plus Jakarta Sans, sans-serif"
                      >
                        {isLiveNowLayer && metrics.isRainingNow
                          ? `${municipality.nombre} (${metrics.currentPrecipitationMm}mm)`
                          : municipality.nombre}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        </svg>

        {/* Tooltip flotante al pasar el cursor */}
        {hoveredStatus && (
          <div className="absolute top-16 left-4 pointer-events-none bg-slate-900/95 border border-slate-700 px-3.5 py-2.5 rounded-lg shadow-2xl text-xs z-40 backdrop-blur-md">
            <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-1 mb-1.5">
              <span className="font-bold text-white text-sm">
                {hoveredStatus.municipality.nombre}
              </span>
              <span
                className="px-2 py-0.5 rounded text-[10px] font-bold uppercase"
                style={{ backgroundColor: hoveredStatus.risk.colorHex, color: '#fff' }}
              >
                {hoveredStatus.risk.level}
              </span>
            </div>
            <div className="text-[11px] text-slate-300 space-y-0.5 font-mono">
              {hoveredStatus.metrics.isRainingNow ? (
                <div className="px-2 py-1 mb-1 rounded bg-cyan-950/90 border border-cyan-500/60 text-cyan-200 font-bold">
                  🌧️ LLOVIENDO AHORA: {hoveredStatus.metrics.currentConditionLabel} ({hoveredStatus.metrics.currentPrecipitationMm} mm · Ráf. {hoveredStatus.metrics.currentWindGusts} km/h)
                </div>
              ) : (
                <div className="text-slate-300 pb-0.5 border-b border-slate-800/80 mb-1">
                  Ahora ({hoveredStatus.metrics.currentObservedTime}):{' '}
                  <span className="text-emerald-300 font-semibold">{hoveredStatus.metrics.currentConditionLabel}</span> (Sin lluvia)
                </div>
              )}
              <div>
                Fuente 24h:{' '}
                {hoveredStatus.fieldReport ? (
                  <span className="text-amber-300 font-bold">REPORTE LOCAL (Pluviómetro)</span>
                ) : (
                  <span className="text-sky-400 font-bold">OPEN-METEO (Satelital)</span>
                )}
              </div>
              <div>Zona: <span className="text-white">{hoveredStatus.municipality.zona}</span></div>
              <div>Cuenca: <span className="text-cyan-400">{hoveredStatus.municipality.cuenca}</span></div>
              <div className="pt-1 text-slate-200">
                Lluvia 24h: <strong>{hoveredStatus.metrics.rainPast24h} mm</strong> · Pron. 72h: <strong className="text-cyan-300">{hoveredStatus.metrics.rainForecast72h} mm</strong>
              </div>
              <div className="text-orange-300">
                Ráfagas: <strong>{hoveredStatus.metrics.maxWindGusts} km/h</strong> (24h obs: {hoveredStatus.metrics.maxWindPast24h} km/h)
              </div>
              {hoveredStatus.risk.riskTrigger !== 'NORMAL' && (
                <div className="text-amber-300 font-bold">
                  Factor: {hoveredStatus.risk.riskTrigger}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Leyenda Semafórica en el pie del mapa */}
      <div className="bg-slate-900/95 backdrop-blur-md border-t border-slate-800 px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-3 z-30">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-slate-400 font-semibold text-[11px] uppercase tracking-wider">
            Riesgo PBA (Lluvia + Viento):
          </span>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" />
            <span className="text-slate-300 text-[10px]">Verde (&lt;15mm y &lt;50km/h)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-yellow-500 inline-block" />
            <span className="text-slate-300 text-[10px]">Amarillo (15-40mm o 50-69km/h)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-orange-600 inline-block" />
            <span className="text-slate-300 text-[10px]">Naranja (40-70mm o 70-89km/h)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block ring-1 ring-red-400" />
            <span className="text-slate-300 text-[10px] font-medium">Rojo (&gt;70mm o &ge;90km/h)</span>
          </div>
        </div>

        <div className="text-[11px] text-slate-400 flex items-center gap-2">
          <span>Arrastra para desplazar · Rueda para zoom</span>
        </div>
      </div>
    </div>
  );
};
