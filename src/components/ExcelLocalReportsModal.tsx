import React, { useState, useRef, useMemo } from 'react';
import * as XLSX from 'xlsx';
import { Municipality, MunicipalityStatus, FieldReportOverride } from '../types/satp';
import { matchMunicipalityFromText, formatRemainingValidity, FIELD_REPORT_TTL_MS } from '../services/satpEngine';
import {
  FileSpreadsheet,
  Upload,
  Download,
  CheckCircle2,
  AlertTriangle,
  X,
  Trash2,
  Satellite,
  MapPin,
  Info,
  Check,
  Clock
} from 'lucide-react';

interface ExcelLocalReportsModalProps {
  isOpen: boolean;
  onClose: () => void;
  municipalities: Municipality[];
  statuses: MunicipalityStatus[];
  onApplyBulkReports: (reports: FieldReportOverride[], replaceExisting: boolean) => void;
  onRemoveSingleReport: (municipalityId: string) => void;
  onClearAllReports: () => void;
}

interface ParsedRowResult {
  rawMunicipality: string;
  matchedMunicipality?: Municipality;
  rainPast24h: number;
  peakPast24h?: number;
  maxWindPast24h: number;
  source: string;
  notes: string;
  createdAtMs: number;
  isExpiredRow: boolean;
}

export const ExcelLocalReportsModal: React.FC<ExcelLocalReportsModalProps> = ({
  isOpen,
  onClose,
  municipalities,
  statuses,
  onApplyBulkReports,
  onRemoveSingleReport,
  onClearAllReports
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [parsedRows, setParsedRows] = useState<ParsedRowResult[]>([]);
  const [replaceExisting, setReplaceExisting] = useState<boolean>(false);
  const [uploadSuccessMsg, setUploadSuccessMsg] = useState<string>('');
  const [parseError, setParseError] = useState<string>('');

  const activeLocalReports = useMemo(() => {
    return statuses.filter((s) => Boolean(s.fieldReport));
  }, [statuses]);

  const openMeteoCount = statuses.length - activeLocalReports.length;

  if (!isOpen) return null;

  // Extrae un número de una celda que puede venir como "70", "70,5", "70 mm", etc.
  const parseNumericCell = (val: any): number | undefined => {
    if (val === null || val === undefined || String(val).trim() === '') return undefined;
    if (typeof val === 'number' && !isNaN(val)) return Math.round(val * 10) / 10;
    const cleaned = String(val)
      .replace(',', '.')
      .replace(/[^0-9.-]/g, '');
    if (!cleaned) return undefined;
    const num = parseFloat(cleaned);
    return isNaN(num) ? undefined : Math.round(num * 10) / 10;
  };

  // Procesa el archivo Excel (.xlsx, .xls, .csv) subido por el usuario
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setParseError('');
    setUploadSuccessMsg('');

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        setParseError('El archivo Excel no contiene hojas válidas.');
        return;
      }

      const sheet = workbook.Sheets[firstSheetName];
      const rawJson: Record<string, any>[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });

      if (rawJson.length === 0) {
        setParseError('La planilla está vacía. Descargue la plantilla de ejemplo para ver las columnas.');
        return;
      }

      const nowMs = Date.now();
      const results: ParsedRowResult[] = [];

      rawJson.forEach((row) => {
        const keys = Object.keys(row);
        const findVal = (patterns: string[]) => {
          const foundKey = keys.find((k) => {
            const normKey = k
              .toLowerCase()
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '');
            return patterns.some((p) => normKey.includes(p));
          });
          return foundKey ? row[foundKey] : undefined;
        };

        const rawMuni = String(
          findVal(['municipio', 'partido', 'distrito', 'nombre', 'localidad', 'id']) || ''
        ).trim();

        if (!rawMuni) return;

        const rainVal = parseNumericCell(
          findVal(['lluvia', 'precip', 'mm', 'acumulado', 'agua', 'rain', '24h'])
        );
        const peakVal = parseNumericCell(
          findVal(['pico', 'intensidad', 'mm/h', 'mm_h', 'max_h', 'peak'])
        );
        const windVal = parseNumericCell(
          findVal(['viento', 'rafaga', 'km/h', 'kmh', 'km_h', 'wind', 'eolico'])
        );

        // Solo importar las filas donde el usuario haya cargado un dato local de lluvia o de viento
        if (rainVal === undefined && windVal === undefined) {
          return;
        }

        const rawSource = String(
          findVal(['fuente', 'origen', 'estacion', 'reporta', 'organismo']) ||
            'Planilla Excel · Reporte Local Municipal'
        ).trim();

        const rawNotes = String(
          findVal(['observacion', 'nota', 'detalle', 'comentario', 'impacto']) || ''
        ).trim();

        // Si el Excel incluye una columna de fecha/hora de medición, verificamos que no tenga más de 24 horas
        let rowCreatedMs = nowMs;
        const rawDateCell = findVal(['fecha', 'hora', 'timestamp']);
        if (rawDateCell !== undefined && String(rawDateCell).trim() !== '') {
          const parsedDate = Date.parse(String(rawDateCell));
          if (!isNaN(parsedDate) && parsedDate <= nowMs) {
            rowCreatedMs = parsedDate;
          }
        }
        const isExpiredRow = nowMs - rowCreatedMs >= FIELD_REPORT_TTL_MS;

        const matched = matchMunicipalityFromText(rawMuni, municipalities);

        results.push({
          rawMunicipality: rawMuni,
          matchedMunicipality: matched,
          rainPast24h: rainVal ?? 0,
          peakPast24h: peakVal,
          maxWindPast24h: windVal ?? 0,
          source: rawSource || 'Planilla Excel · Reporte Local Municipal',
          notes: rawNotes,
          createdAtMs: rowCreatedMs,
          isExpiredRow
        });
      });

      if (results.length === 0) {
        setParseError(
          'No se detectaron filas con valores de Lluvia (mm) o Ráfagas (km/h) cargados. Asegúrese de completar al menos la columna de lluvia o viento en los municipios que desea reportar.'
        );
        setParsedRows([]);
        return;
      }

      setParsedRows(results);
    } catch (err: any) {
      console.error('Error leyendo Excel:', err);
      setParseError('No se pudo leer el archivo. Verifique que sea un archivo .xlsx, .xls o .csv válido.');
    }
  };

  // Aplica los reportes válidos detectados en el Excel (con caducidad automática a las 24 horas)
  const handleConfirmImport = () => {
    const validRows = parsedRows.filter((r) => r.matchedMunicipality && !r.isExpiredRow);
    if (validRows.length === 0) return;

    const nowMs = Date.now();
    const nowTime = new Date(nowMs).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });

    const overrides: FieldReportOverride[] = validRows.map((r) => {
      const m = r.matchedMunicipality!;
      const existingStatus = statuses.find((s) => s.municipality.id === m.id);
      const fallbackWind = existingStatus?.metrics.maxWindPast24h ?? 0;
      const createdAtMs = r.createdAtMs || nowMs;

      return {
        municipalityId: m.id,
        rainPast24h: r.rainPast24h,
        peakPast24h:
          r.peakPast24h !== undefined
            ? r.peakPast24h
            : Math.round(Math.max(r.rainPast24h * 0.45, existingStatus?.metrics.peakPast24h ?? 0) * 10) / 10,
        maxWindPast24h: r.maxWindPast24h > 0 ? r.maxWindPast24h : fallbackWind,
        source: r.source,
        notes:
          r.notes ||
          `Dato local importado por planilla Excel (${fileName || 'Carga masiva'}).`,
        reportedAt: nowTime,
        createdAtMs,
        expiresAtMs: createdAtMs + FIELD_REPORT_TTL_MS
      };
    });

    onApplyBulkReports(overrides, replaceExisting);
    setUploadSuccessMsg(
      `Se aplicaron ${overrides.length} municipios como REPORTE LOCAL (vigencia 24h: una vez cumplidas las 24 horas desaparecen automáticamente y vuelven a Open-Meteo).`
    );
    setParsedRows([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Descarga una plantilla Excel (.xlsx) oficial con los 135 municipios (solo se completan los que tienen reporte local)
  const handleDownloadTemplate = () => {
    const templateRows = municipalities.map((m) => {
      const currentStatus = statuses.find((s) => s.municipality.id === m.id);
      const activeRep = currentStatus?.fieldReport;

      return {
        Municipio: m.nombre,
        Zona_Operativa: m.zona,
        Lluvia_24h_mm: activeRep ? activeRep.rainPast24h : '',
        Pico_Horario_mm_h: activeRep && activeRep.peakPast24h !== undefined ? activeRep.peakPast24h : '',
        Rafagas_Max_24h_kmh: activeRep ? activeRep.maxWindPast24h : '',
        Fuente_Reporte: activeRep ? activeRep.source : 'Pluviómetro Defensa Civil Municipal',
        Observaciones: activeRep ? activeRep.notes || '' : ''
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(templateRows);
    worksheet['!cols'] = [
      { wch: 26 },
      { wch: 18 },
      { wch: 16 },
      { wch: 18 },
      { wch: 20 },
      { wch: 36 },
      { wch: 45 }
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Reportes_Locales_24h');
    XLSX.writeFile(
      workbook,
      `Plantilla_Reportes_Locales_24h_PBA_${new Date().toISOString().slice(0, 10)}.xlsx`
    );
  };

  const matchedCount = parsedRows.filter((r) => Boolean(r.matchedMunicipality)).length;
  const unmatchedCount = parsedRows.length - matchedCount;

  return (
    <div className="fixed inset-0 z-[2600] flex items-center justify-center bg-black/85 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-5xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Encabezado */}
        <div className="p-4 sm:p-5 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-950 border border-amber-700 flex items-center justify-center text-amber-400">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-amber-400 font-bold">
                  Fusión Híbrida de Datos · Pluviómetros Locales + Open-Meteo
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">
                Carga de Excel con Reportes Locales (Últimas 24 hs)
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadTemplate}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-700/60 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Descargar Plantilla Excel (.xlsx)</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Contenido Principal */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {/* Banner explicativo: Reporte Local vs Open-Meteo */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="bg-amber-950/30 border border-amber-700/70 rounded-xl p-3.5 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase text-amber-300 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Con Reporte Local (Excel / Terreno)</span>
                </span>
                <div className="text-2xl font-black font-mono text-amber-400 mt-1">
                  {activeLocalReports.length} <span className="text-xs font-normal text-slate-400">municipios</span>
                </div>
                <span className="text-[10px] text-amber-200/80 block mt-0.5">
                  Identificados como &ldquo;REPORTE LOCAL&rdquo;
                </span>
              </div>
            </div>

            <div className="bg-sky-950/30 border border-sky-800/70 rounded-xl p-3.5 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase text-sky-300 flex items-center gap-1.5">
                  <Satellite className="w-3.5 h-3.5" />
                  <span>Con Telemetría Open-Meteo</span>
                </span>
                <div className="text-2xl font-black font-mono text-sky-400 mt-1">
                  {openMeteoCount} <span className="text-xs font-normal text-slate-400">municipios</span>
                </div>
                <span className="text-[10px] text-sky-200/80 block mt-0.5">
                  Identificados como &ldquo;OPEN-METEO&rdquo;
                </span>
              </div>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 flex flex-col justify-center">
              <div className="flex items-start gap-2 text-xs text-slate-300">
                <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <p className="text-[11px] leading-relaxed text-slate-300">
                  Suba un Excel solo con los municipios donde tenga mediciones locales (o use la plantilla de 135 completando únicamente las filas con datos). El resto de la provincia queda cubierto por <strong>Open-Meteo</strong>.
                </p>
              </div>
            </div>
          </div>

          {/* Zona de Subida de Archivo Excel */}
          <div className="bg-slate-950 border-2 border-dashed border-slate-700 hover:border-amber-500/70 rounded-xl p-5 transition-colors">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
                  <Upload className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Subir Planilla Excel (.xlsx, .xls o .csv) con Reportes de las Últimas 24 hs
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Columnas reconocidas: <span className="font-mono text-slate-300">Municipio</span>,{' '}
                    <span className="font-mono text-slate-300">Lluvia_24h_mm</span>,{' '}
                    <span className="font-mono text-slate-300">Pico_Horario_mm_h</span> (opcional),{' '}
                    <span className="font-mono text-slate-300">Rafagas_Max_24h_kmh</span> (opcional),{' '}
                    <span className="font-mono text-slate-300">Fuente_Reporte</span>.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-lg text-xs flex items-center gap-2 shadow-lg cursor-pointer transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  <span>Seleccionar Archivo Excel</span>
                </button>
              </div>
            </div>

            {/* Opción de Fusión */}
            <div className="mt-3 pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={replaceExisting}
                  onChange={(e) => setReplaceExisting(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-900 text-amber-500 focus:ring-amber-500"
                />
                <span>
                  Reemplazar reportes locales anteriores al importar (si no se marca, se suman o actualizan sobre los actuales)
                </span>
              </label>
              {fileName && (
                <span className="font-mono text-amber-300">
                  Archivo leído: <strong>{fileName}</strong>
                </span>
              )}
            </div>
          </div>

          {/* Mensajes de Éxito o Error */}
          {parseError && (
            <div className="p-3.5 bg-red-950/60 border border-red-700 rounded-xl flex items-center gap-2.5 text-xs text-red-200">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{parseError}</span>
            </div>
          )}

          {uploadSuccessMsg && (
            <div className="p-3.5 bg-emerald-950/60 border border-emerald-700 rounded-xl flex items-center justify-between gap-2.5 text-xs text-emerald-200">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{uploadSuccessMsg}</span>
              </div>
              <button
                onClick={onClose}
                className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg cursor-pointer"
              >
                Ver en el Mapa y Tablero
              </button>
            </div>
          )}

          {/* Vista Previa del Excel antes de Confirmar */}
          {parsedRows.length > 0 && (
            <div className="bg-slate-950 border border-amber-600/70 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold uppercase text-amber-300">
                    Vista Previa de Filas con Datos Detectadas en el Excel ({parsedRows.length} registros)
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    {matchedCount} municipios identificados en PBA
                    {unmatchedCount > 0 ? ` · ${unmatchedCount} nombres no reconocidos` : ''}.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setParsedRows([])}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={handleConfirmImport}
                    disabled={matchedCount === 0}
                    className="px-4 py-1.5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-black rounded-lg text-xs flex items-center gap-1.5 cursor-pointer shadow"
                  >
                    <Check className="w-4 h-4" />
                    <span>Aplicar {matchedCount} Reportes Locales al Tablero</span>
                  </button>
                </div>
              </div>

              <div className="max-h-60 overflow-y-auto border border-slate-800 rounded-lg">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900 text-slate-400 uppercase text-[10px] border-b border-slate-800 sticky top-0">
                    <tr>
                      <th className="py-2 px-3">Fila Excel</th>
                      <th className="py-2 px-3">Municipio PBA Emparejado</th>
                      <th className="py-2 px-3 text-right">Lluvia 24h (mm)</th>
                      <th className="py-2 px-3 text-right">Pico (mm/h)</th>
                      <th className="py-2 px-3 text-right">Ráfagas 24h (km/h)</th>
                      <th className="py-2 px-3">Fuente Declarada</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {parsedRows.map((row, i) => (
                      <tr key={i} className={row.matchedMunicipality ? 'bg-slate-950' : 'bg-red-950/30'}>
                        <td className="py-2 px-3 font-mono text-slate-300">{row.rawMunicipality}</td>
                        <td className="py-2 px-3">
                          {row.matchedMunicipality ? (
                            <span className="text-emerald-400 font-bold">
                              ✓ {row.matchedMunicipality.nombre} ({row.matchedMunicipality.zona})
                            </span>
                          ) : (
                            <span className="text-red-400 font-semibold">
                              ✗ No coincide con ningún partido de PBA
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-sky-300">
                          {row.rainPast24h} mm
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-300">
                          {row.peakPast24h !== undefined ? `${row.peakPast24h} mm/h` : 'Auto'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-amber-300">
                          {row.maxWindPast24h > 0 ? `${row.maxWindPast24h} km/h` : 'Open-Meteo'}
                        </td>
                        <td className="py-2 px-3 text-slate-400 truncate max-w-[180px]">{row.source}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tabla de Municipios Actualmente con Reporte Local Activo */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold uppercase text-white flex items-center gap-2">
                  <span className="px-2 py-0.5 bg-amber-500/20 border border-amber-500/50 text-amber-300 rounded font-mono text-[10px]">
                    REPORTE LOCAL
                  </span>
                  <span>
                    Municipios con Datos Locales Activos ({activeLocalReports.length} de 135)
                  </span>
                </h4>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Los otros <strong>{openMeteoCount} municipios</strong> utilizan automáticamente datos en vivo de{' '}
                  <strong className="text-sky-300">Open-Meteo</strong>.
                </p>
              </div>

              {activeLocalReports.length > 0 && (
                <button
                  onClick={onClearAllReports}
                  className="px-3 py-1.5 bg-red-950/60 hover:bg-red-900/70 text-red-300 border border-red-800/70 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Volver los 135 a Open-Meteo</span>
                </button>
              )}
            </div>

            {activeLocalReports.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 bg-slate-900/50 rounded-lg border border-slate-800">
                Actualmente los 135 municipios están operando con datos satelitales de <strong>Open-Meteo</strong>. Suba un Excel arriba o edite un municipio individualmente para incorporar reportes locales.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-800 rounded-lg">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900 text-slate-400 uppercase text-[10px] border-b border-slate-800">
                    <tr>
                      <th className="py-2 px-3">Municipio</th>
                      <th className="py-2 px-3">Origen / Fuente</th>
                      <th className="py-2 px-3 text-right">Lluvia 24h (Local)</th>
                      <th className="py-2 px-3 text-right">Dato Open-Meteo</th>
                      <th className="py-2 px-3 text-right">Ráfagas 24h (Local)</th>
                      <th className="py-2 px-3 text-center">Nivel Calculado</th>
                      <th className="py-2 px-3 text-center">Quitar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {activeLocalReports.map((s) => (
                      <tr key={s.municipality.id} className="hover:bg-slate-900/50">
                        <td className="py-2 px-3 font-bold text-white">
                          {s.municipality.nombre}{' '}
                          <span className="text-[10px] font-normal text-slate-400">({s.municipality.zona})</span>
                        </td>
                        <td className="py-2 px-3">
                          <span className="px-1.5 py-0.5 bg-amber-950 text-amber-300 border border-amber-700/70 rounded text-[10px] font-mono font-bold mr-1.5">
                            REPORTE LOCAL
                          </span>
                          <span className="text-slate-300 text-[11px]">{s.fieldReport?.source}</span>
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-amber-300">
                          {s.metrics.rainPast24h} mm
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-400">
                          {s.fieldReport?.openMeteoRain24h ?? 0} mm
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-semibold text-orange-300">
                          {s.metrics.maxWindPast24h} km/h
                        </td>
                        <td className="py-2 px-3 text-center">
                          <span
                            className="px-2 py-0.5 rounded text-[10px] font-bold"
                            style={{
                              backgroundColor: s.risk.colorHex,
                              color: s.risk.level === 'AMARILLO' ? '#0f172a' : '#fff'
                            }}
                          >
                            {s.risk.level}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-center">
                          <button
                            onClick={() => onRemoveSingleReport(s.municipality.id)}
                            title="Quitar reporte local y usar Open-Meteo"
                            className="p-1 text-slate-400 hover:text-red-400 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
