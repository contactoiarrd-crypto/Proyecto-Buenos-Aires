import React, { useMemo, useState } from 'react';
import { MunicipalityStatus } from '../types/satp';
import {
  FileText,
  Download,
  FileSpreadsheet,
  Copy,
  Check,
  X,
  AlertTriangle,
  Wind,
  CloudRain,
  ShieldAlert,
  MapPin,
  Clock,
  TrendingUp,
  History
} from 'lucide-react';

interface ProvincialExecutiveReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  statuses: MunicipalityStatus[];
  lastFetchTime: string;
}

export const ProvincialExecutiveReportModal: React.FC<ProvincialExecutiveReportModalProps> = ({
  isOpen,
  onClose,
  statuses,
  lastFetchTime
}) => {
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [exportedHtml, setExportedHtml] = useState(false);
  const [exportedCsv, setExportedCsv] = useState(false);

  const reportData = useMemo(() => {
    const total = statuses.length;
    const rojos = statuses.filter((s) => s.risk.level === 'ROJO');
    const naranjas = statuses.filter((s) => s.risk.level === 'NARANJA');
    const amarillos = statuses.filter((s) => s.risk.level === 'AMARILLO');
    const verdes = statuses.filter((s) => s.risk.level === 'VERDE');

    const byRainTrigger = statuses.filter((s) => s.risk.riskTrigger === 'PLUVIOMÉTRICO');
    const byWindTrigger = statuses.filter((s) => s.risk.riskTrigger === 'EÓLICO (VIENTO)');
    const byCombinedTrigger = statuses.filter((s) => s.risk.riskTrigger === 'COMBINADO (LLUVIA + VIENTO)');

    // Últimas 24h
    const withRain24h = statuses
      .filter((s) => s.metrics.rainPast24h > 0)
      .sort((a, b) => b.metrics.rainPast24h - a.metrics.rainPast24h);

    const withWindPast24h = [...statuses]
      .filter((s) => s.metrics.maxWindPast24h >= 45)
      .sort((a, b) => b.metrics.maxWindPast24h - a.metrics.maxWindPast24h);

    const saturatedSoils = statuses.filter(
      (s) => s.metrics.soilSaturationLevel !== 'Seco / Infiltración plena'
    );

    // Pronósticos 24h, 48h, 72h
    const topForecast72h = [...statuses]
      .filter((s) => s.metrics.rainForecast72h > 0)
      .sort((a, b) => b.metrics.rainForecast72h - a.metrics.rainForecast72h);

    const topWindForecast72h = [...statuses]
      .sort((a, b) => b.metrics.maxWindGusts - a.metrics.maxWindGusts);

    const inAlertSorted = [...statuses]
      .filter((s) => s.risk.level !== 'VERDE')
      .sort((a, b) => {
        if (b.risk.severityRank !== a.risk.severityRank) {
          return b.risk.severityRank - a.risk.severityRank;
        }
        if (b.metrics.rainForecast72h !== a.metrics.rainForecast72h) {
          return b.metrics.rainForecast72h - a.metrics.rainForecast72h;
        }
        return b.metrics.maxWindGusts - a.metrics.maxWindGusts;
      });

    // Resumen por Región / Zona Operativa
    const zonesMap = new Map<
      string,
      {
        zona: string;
        count: number;
        alertsCount: number;
        maxRain24h: number;
        maxRain24hMuni: string;
        maxForecast72h: number;
        maxForecast72hMuni: string;
        maxWind72h: number;
        maxWind72hMuni: string;
      }
    >();

    statuses.forEach((s) => {
      const z = s.municipality.zona;
      const current = zonesMap.get(z) || {
        zona: z,
        count: 0,
        alertsCount: 0,
        maxRain24h: 0,
        maxRain24hMuni: '-',
        maxForecast72h: 0,
        maxForecast72hMuni: '-',
        maxWind72h: 0,
        maxWind72hMuni: '-'
      };

      current.count += 1;
      if (s.risk.level !== 'VERDE') current.alertsCount += 1;

      if (s.metrics.rainPast24h > current.maxRain24h) {
        current.maxRain24h = s.metrics.rainPast24h;
        current.maxRain24hMuni = s.municipality.nombre;
      }
      if (s.metrics.rainForecast72h > current.maxForecast72h) {
        current.maxForecast72h = s.metrics.rainForecast72h;
        current.maxForecast72hMuni = s.municipality.nombre;
      }
      if (s.metrics.maxWindGusts > current.maxWind72h) {
        current.maxWind72h = s.metrics.maxWindGusts;
        current.maxWind72hMuni = s.municipality.nombre;
      }

      zonesMap.set(z, current);
    });

    const regionalSummary = Array.from(zonesMap.values()).sort(
      (a, b) => b.alertsCount - a.alertsCount || b.maxWind72h - a.maxWind72h
    );

    const localReports = statuses.filter((s) => Boolean(s.fieldReport));
    const openMeteoCount = total - localReports.length;

    return {
      total,
      rojos,
      naranjas,
      amarillos,
      verdes,
      byRainTrigger,
      byWindTrigger,
      byCombinedTrigger,
      withRain24h,
      withWindPast24h,
      saturatedSoils,
      topForecast72h,
      topWindForecast72h,
      inAlertSorted,
      regionalSummary,
      localReports,
      openMeteoCount
    };
  }, [statuses]);

  if (!isOpen) return null;

  const nowFormatted = new Date().toLocaleString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  // 1. Generar resumen ejecutivo en texto plano para WhatsApp / Autoridades
  const generateExecutiveBriefText = () => {
    const topRainPast =
      reportData.withRain24h.length > 0
        ? reportData.withRain24h
            .slice(0, 5)
            .map(
              (s) =>
                `${s.municipality.nombre} (${s.metrics.rainPast24h} mm - ${
                  s.fieldReport ? 'REPORTE LOCAL' : 'OPEN-METEO'
                })`
            )
            .join(', ')
        : 'Sin lluvias registradas (0.0 mm)';

    const topRainFut =
      reportData.topForecast72h.length > 0
        ? reportData.topForecast72h
            .slice(0, 5)
            .map((s) => `${s.municipality.nombre} (${s.metrics.rainForecast72h} mm)`)
            .join(', ')
        : 'Sin acumulados significativos previstos';

    const topWindFut = reportData.topWindForecast72h
      .slice(0, 5)
      .map((s) => `${s.municipality.nombre} (${s.metrics.maxWindGusts} km/h)`)
      .join(', ');

    return `📋 *INFORME EJECUTIVO PROVINCIAL - SATP-BA*
_Provincia de Buenos Aires · Situación Hidrometeorológica y Eólica (135 Municipios)_
🕒 *Emisión:* ${nowFormatted} hs (Sincronización Open-Meteo: ${lastFetchTime})
📡 *Fuentes de Datos 24h:* *${reportData.localReports.length}* municipios con *REPORTE LOCAL* (Pluviómetro/Excel) y *${reportData.openMeteoCount}* municipios con *OPEN-METEO* (Satelital)
─────────────────────
🚨 *1. CUADRO DE SITUACIÓN DE ALERTAS (135 PARTIDOS):*
• 🔴 Alerta Roja (Emergencia): *${reportData.rojos.length}* municipios
• 🟠 Alerta Naranja (Preparación): *${reportData.naranjas.length}* municipios
• 🟡 Alerta Amarilla (Vigilancia): *${reportData.amarillos.length}* municipios
• 🟢 Condición Verde (Normal): *${reportData.verdes.length}* municipios
_(Disparadores activos: ${reportData.byRainTrigger.length} por Lluvia · ${reportData.byWindTrigger.length} por Viento · ${reportData.byCombinedTrigger.length} Combinados)_

⏱️ *2. BALANCE ÚLTIMAS 24 HORAS (OBSERVADO):*
• Municipios con precipitación registrada: *${reportData.withRain24h.length} de 135*
• Mayores acumulados 24h: ${topRainPast}
• Municipios con ráfagas >= 45 km/h (24h): *${reportData.withWindPast24h.length}*
• Cuencas con humedad/saturación antecedente: *${reportData.saturatedSoils.length}*

🔮 *3. PRONÓSTICO ESTRATÉGICO A 72 HORAS (Open-Meteo):*
• Municipios con lluvia prevista (72h): *${reportData.topForecast72h.length} de 135*
• Mayores acumulados proyectados (72h): ${topRainFut}
• Mayores ráfagas de viento previstas (72h): ${topWindFut}

🛡️ *4. RECOMENDACIÓN EJECUTIVA COE PROVINCIAL:*
${
  reportData.rojos.length > 0 || reportData.naranjas.length > 0
    ? 'Se recomienda activar protocolo de alistamiento preventivo en las regiones con alerta Naranja/Roja, priorizando guardia de Defensa Civil, monitoreo de arroyos y cuadrillas de servicio eléctrico por ráfagas.'
    : reportData.amarillos.length > 0
    ? 'Se recomienda mantener vigilancia meteorológica y eólica activa en los municipios bajo nivel Amarillo, con foco preventivo en ráfagas de viento y drenaje urbano.'
    : 'Condiciones meteorológicas e hídricas bajo parámetros normales de operación en todo el territorio provincial.'
}
─────────────────────
_Dirección Provincial de Defensa Civil · Sistema SATP-BA_`;
  };

  const handleCopyExecutiveText = async () => {
    try {
      await navigator.clipboard.writeText(generateExecutiveBriefText());
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2500);
    } catch (e) {
      console.error(e);
    }
  };

  // 2. Exportar CSV completo de los 135 municipios (aclarando Reporte Local vs Open-Meteo)
  const handleDownloadCSV = () => {
    const headers = [
      'Municipio',
      'Zona_Operativa',
      'Cabecera',
      'Cuenca_Hidrologica',
      'Fuente_Datos_24h',
      'Detalle_Fuente_Local',
      'Nivel_Alerta',
      'Factor_Disparador',
      'Lluvia_Ult_24h_mm',
      'Lluvia_Ult_48h_mm',
      'Pico_Lluvia_24h_mm_h',
      'Hora_Pico_24h',
      'Viento_Max_Ult_24h_kmh',
      'Saturacion_Suelo',
      'Pronostico_24h_mm',
      'Pronostico_48h_mm',
      'Pronostico_72h_mm',
      'Pico_Previsto_72h_mm_h',
      'Fecha_Pico_Previsto',
      'Rafagas_Previstas_72h_kmh',
      'Fecha_Rafaga_Max',
      'Probabilidad_Lluvia_Pct'
    ];

    const sortedAll = [...statuses].sort(
      (a, b) =>
        b.risk.severityRank - a.risk.severityRank ||
        b.metrics.rainForecast72h - a.metrics.rainForecast72h ||
        b.metrics.maxWindGusts - a.metrics.maxWindGusts
    );

    const rows = sortedAll.map((s) => [
      `"${s.municipality.nombre}"`,
      `"${s.municipality.zona}"`,
      `"${s.municipality.cabecera}"`,
      `"${s.municipality.cuenca}"`,
      `"${s.fieldReport ? 'REPORTE LOCAL' : 'OPEN-METEO'}"`,
      `"${s.fieldReport ? s.fieldReport.source : 'Telemetría Satelital Open-Meteo'}"`,
      s.risk.level,
      `"${s.risk.riskTrigger}"`,
      s.metrics.rainPast24h,
      s.metrics.rainPast48h,
      s.metrics.peakPast24h,
      `"${s.metrics.peakPast24hTime}"`,
      s.metrics.maxWindPast24h,
      `"${s.metrics.soilSaturationLevel}"`,
      s.metrics.rainForecast24h,
      s.metrics.rainForecast48h,
      s.metrics.rainForecast72h,
      s.metrics.peakHourlyForecast,
      `"${s.metrics.peakHourlyTime}"`,
      s.metrics.maxWindGusts,
      `"${s.metrics.maxWindTime}"`,
      s.metrics.maxProbPct
    ]);

    const csvContent =
      '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SATP_BA_Informe_135_Municipios_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setExportedCsv(true);
    setTimeout(() => setExportedCsv(false), 3000);
  };

  // 3. Exportar Documento Ejecutivo Oficial HTML/PDF Imprimible A4
  const handleDownloadPrintableReport = () => {
    const htmlDoc = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Informe Ejecutivo Provincial SATP-BA - ${nowFormatted}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
    body { margin: 0; padding: 24px; color: #0f172a; background: #ffffff; font-size: 12px; line-height: 1.45; }
    .container { max-width: 960px; margin: 0 auto; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #0f172a; padding-bottom: 14px; margin-bottom: 18px; }
    .title { font-size: 20px; font-weight: 900; color: #0f172a; margin: 0; letter-spacing: -0.3px; }
    .subtitle { font-size: 11px; font-weight: 700; color: #0284c7; text-transform: uppercase; letter-spacing: 0.8px; margin-bottom: 4px; }
    .meta { text-align: right; font-size: 11px; color: #475569; }
    .section-title { font-size: 13px; font-weight: 800; text-transform: uppercase; color: #0f172a; background: #f1f5f9; padding: 7px 10px; border-left: 4px solid #0284c7; margin: 18px 0 10px 0; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 14px; }
    .kpi-box { border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px; background: #f8fafc; }
    .kpi-label { font-size: 10px; font-weight: 700; text-transform: uppercase; color: #475569; }
    .kpi-val { font-size: 22px; font-weight: 900; margin: 2px 0; }
    .kpi-sub { font-size: 10px; color: #64748b; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 11px; }
    th { background: #0f172a; color: #ffffff; text-align: left; padding: 6px 8px; font-size: 10px; text-transform: uppercase; }
    td { padding: 6px 8px; border-bottom: 1px solid #e2e8f0; }
    tr:nth-child(even) { background: #f8fafc; }
    .badge { padding: 2px 6px; border-radius: 4px; font-weight: 800; font-size: 9px; display: inline-block; color: #fff; }
    .ROJO { background: #dc2626; }
    .NARANJA { background: #ea580c; }
    .AMARILLO { background: #eab308; color: #0f172a; }
    .VERDE { background: #16a34a; }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    .footer { margin-top: 24px; border-top: 1px solid #cbd5e1; padding-top: 10px; display: flex; justify-content: space-between; font-size: 10px; color: #64748b; }
    .print-bar { background: #0f172a; color: #fff; padding: 10px 16px; border-radius: 6px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: center; }
    .print-btn { background: #0284c7; color: #fff; border: none; padding: 6px 14px; border-radius: 4px; font-weight: 700; cursor: pointer; }
    @media print { .print-bar { display: none; } body { padding: 0; } }
  </style>
</head>
<body>
  <div class="container">
    <div class="print-bar">
      <span><strong>SATP-BA · Informe Ejecutivo Provincial</strong> — Presione "Imprimir / Guardar PDF" para archivar en A4.</span>
      <button class="print-btn" onclick="window.print()">Imprimir / Guardar como PDF</button>
    </div>

    <div class="header">
      <div>
        <div class="subtitle">Provincia de Buenos Aires · Dirección Provincial de Defensa Civil</div>
        <h1 class="title">INFORME EJECUTIVO DE SITUACIÓN HIDROMETEOROLÓGICA Y EÓLICA</h1>
        <div style="font-size: 11px; color: #475569; margin-top: 3px;">
          Balance Observado (Últimas 24h) y Pronóstico Estratégico a 72 Horas · Cobertura: 135 Municipios
        </div>
      </div>
      <div class="meta">
        <div><strong>Emisión:</strong> ${nowFormatted} hs</div>
        <div><strong>Sincronización Open-Meteo:</strong> ${lastFetchTime}</div>
        <div><strong>Variables integradas:</strong> Precipitación + Ráfagas a 10m</div>
      </div>
    </div>

    <div class="section-title">1. Resumen Ejecutivo para Toma de Decisiones (135 Municipios)</div>
    <div class="kpi-grid">
      <div class="kpi-box" style="border-left: 4px solid #dc2626;">
        <div class="kpi-label">Alerta Roja (Emergencia)</div>
        <div class="kpi-val" style="color: #dc2626;">${reportData.rojos.length}</div>
        <div class="kpi-sub">>70mm/24h, >100mm/72h o ráfagas >=90 km/h</div>
      </div>
      <div class="kpi-box" style="border-left: 4px solid #ea580c;">
        <div class="kpi-label">Alerta Naranja (Alerta)</div>
        <div class="kpi-val" style="color: #ea580c;">${reportData.naranjas.length}</div>
        <div class="kpi-sub">40-70mm/24h o ráfagas 70-89 km/h</div>
      </div>
      <div class="kpi-box" style="border-left: 4px solid #eab308;">
        <div class="kpi-label">Alerta Amarilla (Vigilancia)</div>
        <div class="kpi-val" style="color: #ca8a04;">${reportData.amarillos.length}</div>
        <div class="kpi-sub">15-40mm/24h o ráfagas 50-69 km/h</div>
      </div>
      <div class="kpi-box" style="border-left: 4px solid #16a34a;">
        <div class="kpi-label">Condición Verde (Normal)</div>
        <div class="kpi-val" style="color: #16a34a;">${reportData.verdes.length}</div>
        <div class="kpi-sub">Lluvia <15mm y ráfagas <50 km/h</div>
      </div>
    </div>

    <p style="margin: 6px 0 12px 0; font-size: 11.5px;">
      <strong>Fuentes de Datos (135 Municipios):</strong>
      <strong>${reportData.localReports.length} municipios</strong> con <strong>REPORTE LOCAL (Pluviómetro Municipal / Excel)</strong> y
      <strong>${reportData.openMeteoCount} municipios</strong> completados con <strong>OPEN-METEO (Telemetría Satelital y Pronóstico)</strong>.<br/>
      <strong>Distribución por Factor Disparador de Riesgo:</strong>
      Riesgo Pluviométrico: <strong>${reportData.byRainTrigger.length}</strong> part. ·
      Riesgo Eólico (Viento): <strong>${reportData.byWindTrigger.length}</strong> part. ·
      Riesgo Combinado (Lluvia + Viento): <strong>${reportData.byCombinedTrigger.length}</strong> part. ·
      Con lluvia en las últimas 24h: <strong>${reportData.withRain24h.length} de 135 municipios</strong>.
    </p>

    <div class="two-col">
      <div>
        <div class="section-title">2. ¿Qué sucedió en las últimas 24 horas? (Top Lluvias)</div>
        <table>
          <thead>
            <tr>
              <th>Municipio</th>
              <th>Fuente 24h</th>
              <th style="text-align:right;">Lluvia 24h</th>
              <th style="text-align:right;">Pico 24h</th>
              <th style="text-align:right;">Viento 24h</th>
            </tr>
          </thead>
          <tbody>
            ${
              reportData.withRain24h.length === 0
                ? '<tr><td colspan="5" style="text-align:center;">Sin precipitaciones registradas en las últimas 24 horas (0.0 mm).</td></tr>'
                : reportData.withRain24h
                    .slice(0, 12)
                    .map(
                      (s) => `<tr>
                    <td><strong>${s.municipality.nombre}</strong></td>
                    <td><strong>${s.fieldReport ? 'REPORTE LOCAL' : 'OPEN-METEO'}</strong></td>
                    <td style="text-align:right; font-weight:700;">${s.metrics.rainPast24h} mm</td>
                    <td style="text-align:right;">${s.metrics.peakPast24h} mm/h</td>
                    <td style="text-align:right;">${s.metrics.maxWindPast24h} km/h</td>
                  </tr>`
                    )
                    .join('')
            }
          </tbody>
        </table>
      </div>

      <div>
        <div class="section-title">3. Pronóstico a 72 Horas (Mayores Ráfagas y Lluvias)</div>
        <table>
          <thead>
            <tr>
              <th>Municipio</th>
              <th>Nivel</th>
              <th style="text-align:right;">Pron. 24/48/72h</th>
              <th style="text-align:right;">Ráfaga Máx 72h</th>
              <th>Disparador</th>
            </tr>
          </thead>
          <tbody>
            ${[...statuses]
              .sort(
                (a, b) =>
                  b.risk.severityRank - a.risk.severityRank ||
                  b.metrics.maxWindGusts - a.metrics.maxWindGusts ||
                  b.metrics.rainForecast72h - a.metrics.rainForecast72h
              )
              .slice(0, 12)
              .map(
                (s) => `<tr>
                  <td><strong>${s.municipality.nombre}</strong></td>
                  <td><span class="badge ${s.risk.level}">${s.risk.level}</span></td>
                  <td style="text-align:right;">${s.metrics.rainForecast24h} / ${s.metrics.rainForecast48h} / <strong>${s.metrics.rainForecast72h} mm</strong></td>
                  <td style="text-align:right; font-weight:700;">${s.metrics.maxWindGusts} km/h</td>
                  <td>${s.risk.riskTrigger}</td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>

    <div class="section-title">4. Estado Situacional por Región Operativa de la Provincia</div>
    <table>
      <thead>
        <tr>
          <th>Región Operativa</th>
          <th style="text-align:center;">Partidos</th>
          <th style="text-align:center;">En Alerta</th>
          <th>Máx. Lluvia Observada (24h)</th>
          <th>Máx. Lluvia Pronosticada (72h)</th>
          <th>Máx. Ráfaga de Viento (72h)</th>
        </tr>
      </thead>
      <tbody>
        ${reportData.regionalSummary
          .map(
            (r) => `<tr>
            <td><strong>${r.zona}</strong></td>
            <td style="text-align:center;">${r.count}</td>
            <td style="text-align:center; font-weight:700;">${r.alertsCount}</td>
            <td>${r.maxRain24h > 0 ? `${r.maxRain24h} mm (${r.maxRain24hMuni})` : '0.0 mm'}</td>
            <td>${r.maxForecast72h > 0 ? `${r.maxForecast72h} mm (${r.maxForecast72hMuni})` : '0.0 mm'}</td>
            <td><strong>${r.maxWind72h} km/h</strong> (${r.maxWind72hMuni})</td>
          </tr>`
          )
          .join('')}
      </tbody>
    </table>

    <div class="section-title">5. Listado de Municipios en Vigilancia o Alerta Activa (${reportData.inAlertSorted.length} Partidos)</div>
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Municipio</th>
          <th>Zona</th>
          <th>Alerta</th>
          <th>Factor</th>
          <th style="text-align:right;">Obs. 24h</th>
          <th style="text-align:right;">Pron. 24h</th>
          <th style="text-align:right;">Pron. 48h</th>
          <th style="text-align:right;">Pron. 72h</th>
          <th style="text-align:right;">Viento 24h</th>
          <th style="text-align:right;">Viento 72h</th>
        </tr>
      </thead>
      <tbody>
        ${
          reportData.inAlertSorted.length === 0
            ? '<tr><td colspan="11" style="text-align:center;">Todos los municipios se encuentran en Condición Verde (Sin riesgo operativo).</td></tr>'
            : reportData.inAlertSorted
                .map(
                  (s, i) => `<tr>
                <td>${i + 1}</td>
                <td><strong>${s.municipality.nombre}</strong></td>
                <td>${s.municipality.zona}</td>
                <td><span class="badge ${s.risk.level}">${s.risk.level}</span></td>
                <td>${s.risk.riskTrigger}</td>
                <td style="text-align:right;">${s.metrics.rainPast24h} mm</td>
                <td style="text-align:right;">${s.metrics.rainForecast24h} mm</td>
                <td style="text-align:right;">${s.metrics.rainForecast48h} mm</td>
                <td style="text-align:right; font-weight:700;">${s.metrics.rainForecast72h} mm</td>
                <td style="text-align:right;">${s.metrics.maxWindPast24h} km/h</td>
                <td style="text-align:right; font-weight:700;">${s.metrics.maxWindGusts} km/h</td>
              </tr>`
                )
                .join('')
        }
      </tbody>
    </table>

    <div class="footer">
      <span>SATP-BA · Sistema de Alerta Temprana Pluviométrica y Eólica · Provincia de Buenos Aires</span>
      <span>Fuente: Red Open-Meteo API · 135 Municipios</span>
    </div>
  </div>
</body>
</html>`;

    const blob = new Blob([htmlDoc], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Informe_Ejecutivo_Provincial_PBA_${new Date().toISOString().slice(0, 10)}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setExportedHtml(true);
    setTimeout(() => setExportedHtml(false), 3000);
  };

  return (
    <div className="fixed inset-0 z-[2500] flex items-center justify-center bg-black/85 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-6xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Encabezado Ejecutivo Fijo */}
        <div className="p-4 sm:p-5 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-950 border border-cyan-700 flex items-center justify-center text-cyan-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-cyan-400 font-bold">
                  Sala de Situación Provincial · 135 Municipios
                </span>
                <span className="px-2 py-0.5 bg-emerald-950 border border-emerald-700 text-emerald-300 rounded text-[10px] font-mono">
                  Lluvia + Viento Integrados
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">
                Informe Ejecutivo Provincial para Toma de Decisiones
              </h2>
            </div>
          </div>

          {/* Botonera de Exportación Directa */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleDownloadPrintableReport}
              className="px-3.5 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold rounded-lg text-xs flex items-center gap-1.5 shadow cursor-pointer transition-colors"
            >
              {exportedHtml ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
              <span>{exportedHtml ? 'Informe Descargado' : 'Exportar Informe Ejecutivo (HTML/PDF)'}</span>
            </button>

            <button
              onClick={handleDownloadCSV}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-xs flex items-center gap-1.5 shadow cursor-pointer transition-colors"
            >
              {exportedCsv ? <Check className="w-4 h-4" /> : <FileSpreadsheet className="w-4 h-4" />}
              <span>{exportedCsv ? 'CSV Descargado' : 'Exportar 135 Municipios (.CSV)'}</span>
            </button>

            <button
              onClick={handleCopyExecutiveText}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              {copiedSummary ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-cyan-400" />}
              <span>{copiedSummary ? 'Parte Copiado' : 'Copiar Parte WhatsApp'}</span>
            </button>

            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Cuerpo Scrollable del Informe Ejecutivo */}
        <div className="p-5 overflow-y-auto space-y-6 flex-1">
          {/* SECCIÓN 1: Semaforización Provincial y Factores Disparadores */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-cyan-400" />
                <span>1. Cuadro de Situación de Riesgo Provincial (Lluvia + Viento)</span>
              </h3>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2.5 py-1 bg-slate-950 border border-slate-800 rounded-lg text-sky-300 font-mono">
                  Por Lluvia: <strong>{reportData.byRainTrigger.length}</strong>
                </span>
                <span className="px-2.5 py-1 bg-slate-950 border border-slate-800 rounded-lg text-amber-300 font-mono">
                  Por Viento (&ge;50 km/h): <strong>{reportData.byWindTrigger.length}</strong>
                </span>
                <span className="px-2.5 py-1 bg-slate-950 border border-slate-800 rounded-lg text-orange-300 font-mono">
                  Combinado (Lluvia+Viento): <strong>{reportData.byCombinedTrigger.length}</strong>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-red-950/30 border border-red-800/80 rounded-xl p-3.5">
                <span className="text-[11px] font-bold uppercase text-red-400 block">Alerta Roja (Emergencia)</span>
                <div className="text-3xl font-black font-mono text-red-400 mt-1">{reportData.rojos.length}</div>
                <span className="text-[10px] text-slate-400 block mt-1">
                  Lluvia &gt;70mm/24h, &gt;100mm/72h o Ráfagas &ge;90 km/h
                </span>
              </div>

              <div className="bg-orange-950/30 border border-orange-800/80 rounded-xl p-3.5">
                <span className="text-[11px] font-bold uppercase text-orange-400 block">Alerta Naranja (Alerta)</span>
                <div className="text-3xl font-black font-mono text-orange-400 mt-1">{reportData.naranjas.length}</div>
                <span className="text-[10px] text-slate-400 block mt-1">
                  Lluvia 40–70mm/24h o Ráfagas 70–89 km/h
                </span>
              </div>

              <div className="bg-yellow-950/30 border border-yellow-700/80 rounded-xl p-3.5">
                <span className="text-[11px] font-bold uppercase text-yellow-400 block">Alerta Amarilla (Vigilancia)</span>
                <div className="text-3xl font-black font-mono text-yellow-400 mt-1">{reportData.amarillos.length}</div>
                <span className="text-[10px] text-slate-400 block mt-1">
                  Lluvia 15–40mm/24h o Ráfagas 50–69 km/h
                </span>
              </div>

              <div className="bg-emerald-950/30 border border-emerald-800/80 rounded-xl p-3.5">
                <span className="text-[11px] font-bold uppercase text-emerald-400 block">Condición Verde (Normal)</span>
                <div className="text-3xl font-black font-mono text-emerald-400 mt-1">{reportData.verdes.length}</div>
                <span className="text-[10px] text-slate-400 block mt-1">
                  Lluvia &lt;15mm y Ráfagas &lt;50 km/h
                </span>
              </div>
            </div>
          </div>

          {/* SECCIÓN 2 y 3: Balance Últimas 24h vs Pronóstico 72h */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Balance Últimas 24h */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <div className="flex items-center gap-2 text-xs font-bold text-sky-400 uppercase">
                  <History className="w-4 h-4" />
                  <span>2. ¿Qué sucedió en las últimas 24 hs? (Provincia)</span>
                </div>
                <span className="text-xs font-mono text-sky-300 font-bold">
                  {reportData.withRain24h.length} part. con lluvia
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                  <span className="text-[10px] text-slate-400 uppercase block">Con Lluvia (&gt;0 mm)</span>
                  <span className="text-lg font-bold font-mono text-sky-400">
                    {reportData.withRain24h.length} / 135
                  </span>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                  <span className="text-[10px] text-slate-400 uppercase block">Viento &ge;45 km/h (24h)</span>
                  <span className="text-lg font-bold font-mono text-amber-300">
                    {reportData.withWindPast24h.length} part.
                  </span>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                  <span className="text-[10px] text-slate-400 uppercase block">Suelo Húmedo/Sat.</span>
                  <span className="text-lg font-bold font-mono text-cyan-300">
                    {reportData.saturatedSoils.length} part.
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[10px] uppercase text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="py-1.5">Municipio</th>
                      <th className="py-1.5">Fuente 24h</th>
                      <th className="py-1.5 text-right">Lluvia 24h</th>
                      <th className="py-1.5 text-right">Pico 24h</th>
                      <th className="py-1.5 text-right">Viento 24h</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {reportData.withRain24h.slice(0, 8).map((s) => (
                      <tr key={s.municipality.id}>
                        <td className="py-1.5 font-semibold text-white">{s.municipality.nombre}</td>
                        <td className="py-1.5">
                          {s.fieldReport ? (
                            <span className="px-1.5 py-0.5 bg-amber-950 text-amber-300 border border-amber-700/80 rounded text-[9px] font-mono font-bold">
                              REPORTE LOCAL
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 bg-slate-900 text-sky-400 border border-slate-700 rounded text-[9px] font-mono">
                              OPEN-METEO
                            </span>
                          )}
                        </td>
                        <td className="py-1.5 text-right font-mono font-bold text-sky-300">
                          {s.metrics.rainPast24h} mm
                        </td>
                        <td className="py-1.5 text-right font-mono text-slate-300">
                          {s.metrics.peakPast24h} mm/h
                        </td>
                        <td className="py-1.5 text-right font-mono text-amber-300">
                          {s.metrics.maxWindPast24h} km/h
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Proyección 72h (Lluvia + Viento) */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <div className="flex items-center gap-2 text-xs font-bold text-cyan-400 uppercase">
                  <TrendingUp className="w-4 h-4" />
                  <span>3. Pronóstico Estratégico a 72 hs (Lluvia y Viento)</span>
                </div>
                <span className="text-xs font-mono text-amber-300 font-bold">
                  Máx viento: {reportData.topWindForecast72h[0]?.metrics.maxWindGusts || 0} km/h
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                  <span className="text-[10px] text-slate-400 uppercase block">Lluvia Prevista 72h</span>
                  <span className="text-lg font-bold font-mono text-cyan-400">
                    {reportData.topForecast72h.length} part.
                  </span>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                  <span className="text-[10px] text-slate-400 uppercase block">Máx Acumulado 72h</span>
                  <span className="text-lg font-bold font-mono text-white">
                    {reportData.topForecast72h[0]?.metrics.rainForecast72h || 0} mm
                  </span>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                  <span className="text-[10px] text-slate-400 uppercase block">Ráfaga Máxima 72h</span>
                  <span className="text-lg font-bold font-mono text-orange-400">
                    {reportData.topWindForecast72h[0]?.metrics.maxWindGusts || 0} km/h
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[10px] uppercase text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="py-1.5">Municipio</th>
                      <th className="py-1.5">Alerta</th>
                      <th className="py-1.5 text-right">Pron. 24/48/72h</th>
                      <th className="py-1.5 text-right">Ráfaga 72h</th>
                      <th className="py-1.5">Disparador</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {[...statuses]
                      .sort(
                        (a, b) =>
                          b.risk.severityRank - a.risk.severityRank ||
                          b.metrics.maxWindGusts - a.metrics.maxWindGusts ||
                          b.metrics.rainForecast72h - a.metrics.rainForecast72h
                      )
                      .slice(0, 8)
                      .map((s) => (
                        <tr key={s.municipality.id}>
                          <td className="py-1.5 font-semibold text-white">{s.municipality.nombre}</td>
                          <td className="py-1.5">
                            <span
                              className="px-1.5 py-0.5 rounded text-[10px] font-bold text-slate-950"
                              style={{ backgroundColor: s.risk.colorHex, color: s.risk.level === 'AMARILLO' ? '#0f172a' : '#fff' }}
                            >
                              {s.risk.level}
                            </span>
                          </td>
                          <td className="py-1.5 text-right font-mono text-cyan-300">
                            {s.metrics.rainForecast24h}/{s.metrics.rainForecast48h}/<strong>{s.metrics.rainForecast72h}mm</strong>
                          </td>
                          <td className="py-1.5 text-right font-mono font-bold text-orange-300">
                            {s.metrics.maxWindGusts} km/h
                          </td>
                          <td className="py-1.5 text-[10px] text-slate-300">{s.risk.riskTrigger}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* SECCIÓN 4: Síntesis por Regiones Operativas de Defensa Civil */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-cyan-400" />
              <span>4. Matriz Regional para Despliegue de Recursos (Por Zona PBA)</span>
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-[10px] uppercase text-slate-400 border-b border-slate-800 bg-slate-900/60">
                  <tr>
                    <th className="py-2 px-3">Región / Zona Operativa</th>
                    <th className="py-2 px-3 text-center">Total Partidos</th>
                    <th className="py-2 px-3 text-center">En Vigilancia / Alerta</th>
                    <th className="py-2 px-3">Mayor Lluvia Últ. 24h</th>
                    <th className="py-2 px-3">Mayor Pronóstico 72h</th>
                    <th className="py-2 px-3">Mayor Ráfaga Prevista (72h)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {reportData.regionalSummary.map((reg) => (
                    <tr key={reg.zona} className="hover:bg-slate-900/50">
                      <td className="py-2 px-3 font-bold text-white">{reg.zona}</td>
                      <td className="py-2 px-3 text-center font-mono text-slate-400">{reg.count}</td>
                      <td className="py-2 px-3 text-center font-mono">
                        <span
                          className={`px-2 py-0.5 rounded font-bold ${
                            reg.alertsCount > 0
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                              : 'bg-emerald-950 text-emerald-400'
                          }`}
                        >
                          {reg.alertsCount}
                        </span>
                      </td>
                      <td className="py-2 px-3 font-mono text-sky-300">
                        {reg.maxRain24h > 0 ? `${reg.maxRain24h} mm (${reg.maxRain24hMuni})` : '0.0 mm (Sin lluvias)'}
                      </td>
                      <td className="py-2 px-3 font-mono text-cyan-300">
                        {reg.maxForecast72h > 0 ? `${reg.maxForecast72h} mm (${reg.maxForecast72hMuni})` : '0.0 mm'}
                      </td>
                      <td className="py-2 px-3 font-mono text-orange-300 font-semibold">
                        {reg.maxWind72h} km/h ({reg.maxWind72hMuni})
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
