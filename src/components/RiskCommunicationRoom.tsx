import React, { useState } from 'react';
import { MunicipalityStatus } from '../types/satp';
import { generateCommunicationText } from '../services/satpEngine';
import { 
  Send, 
  Copy, 
  Check, 
  Download, 
  MessageSquare, 
  FileText, 
  Share2, 
  ShieldAlert, 
  PhoneCall, 
  Droplets,
  Wind,
  AlertTriangle,
  ExternalLink
} from 'lucide-react';

interface RiskCommunicationRoomProps {
  status: MunicipalityStatus;
  allStatuses: MunicipalityStatus[];
  onSelectMunicipality: (status: MunicipalityStatus) => void;
}

export const RiskCommunicationRoom: React.FC<RiskCommunicationRoomProps> = ({
  status,
  allStatuses,
  onSelectMunicipality
}) => {
  const [activeChannel, setActiveChannel] = useState<'whatsapp' | 'telegram' | 'ficha'>('whatsapp');
  const [copied, setCopied] = useState(false);
  const [exported, setExported] = useState(false);

  const wspText = generateCommunicationText(status, 'whatsapp');
  const tgText = generateCommunicationText(status, 'telegram');

  const currentText = activeChannel === 'telegram' ? tgText : wspText;

  const handleCopy = () => {
    navigator.clipboard.writeText(currentText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleDownloadTxt = () => {
    const blob = new Blob([currentText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `comunicado_alerta_${status.municipality.id}_${activeChannel}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Generador de Ficha Oficial lista para imprimir en PDF (funciona 100% en navegadores e iframes)
  const handleDownloadPrintableCard = () => {
    const dateStr = new Date().toLocaleString('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const htmlContent = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>Ficha Oficial SATP-BA - ${status.municipality.nombre}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; background: #070b14; color: #f1f5f9; padding: 24px; display: flex; justify-content: center; }
    .card { max-width: 680px; width: 100%; border: 2px solid ${status.risk.colorHex}; border-radius: 12px; padding: 24px; background: #0f172a; box-shadow: 0 10px 30px rgba(0,0,0,0.5); }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1.5px solid #334155; padding-bottom: 14px; margin-bottom: 14px; }
    .subhead { font-size: 11px; font-weight: bold; color: #38bdf8; text-transform: uppercase; letter-spacing: 1px; }
    h1 { font-size: 22px; color: #ffffff; margin-top: 2px; }
    .badge { background: ${status.risk.colorHex}; color: #ffffff; padding: 6px 14px; border-radius: 6px; font-weight: 800; font-size: 13px; text-transform: uppercase; letter-spacing: 0.5px; }
    .meta-box { background: #1e293b; border-radius: 8px; padding: 10px 14px; font-size: 12px; color: #cbd5e1; margin-bottom: 14px; line-height: 1.6; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 14px; }
    .kpi { background: #1e293b; border: 1px solid #334155; border-radius: 8px; padding: 10px; text-align: center; }
    .kpi-lbl { font-size: 10px; color: #94a3b8; text-transform: uppercase; font-weight: 600; margin-bottom: 4px; }
    .kpi-val { font-size: 20px; font-weight: bold; color: #38bdf8; font-family: monospace; }
    .kpi-sub { font-size: 10px; color: #64748b; margin-top: 2px; }
    .info-box { background: #1e293b; border-radius: 8px; padding: 12px 14px; margin-bottom: 12px; font-size: 12px; line-height: 1.6; }
    .info-title { font-weight: bold; margin-bottom: 4px; display: block; }
    .footer { border-top: 1.5px solid #334155; padding-top: 12px; margin-top: 14px; display: flex; justify-content: space-between; font-size: 11px; font-family: monospace; color: #94a3b8; }
    .print-btn-bar { margin-bottom: 16px; text-align: right; }
    .print-btn { background: #0284c7; color: white; border: none; padding: 8px 16px; border-radius: 6px; font-weight: bold; cursor: pointer; }
    @media print {
      body { background: #ffffff !important; color: #000000 !important; padding: 0; }
      .card { border: 2px solid #000; background: #fff !important; box-shadow: none; max-width: 100%; }
      .kpi, .info-box, .meta-box { background: #f8fafc !important; color: #000 !important; border: 1px solid #cbd5e1 !important; }
      .kpi-val { color: #000 !important; }
      .print-btn-bar { display: none !important; }
    }
  </style>
</head>
<body>
  <div style="width: 100%; max-width: 680px;">
    <div class="print-btn-bar">
      <button class="print-btn" onclick="window.print()">🖨️ Imprimir / Guardar en PDF</button>
    </div>
    <div class="card">
      <div class="header">
        <div>
          <div class="subhead">SATP-BA · SISTEMA DE ALERTA TEMPRANA PLUVIOMÉTRICA</div>
          <h1>REPORTE OFICIAL DE SITUACIÓN</h1>
          <div style="font-size: 13px; color: #cbd5e1; margin-top: 3px;">
            Municipio: <strong>${status.municipality.nombre}</strong> · Región: ${status.municipality.zona}
          </div>
        </div>
        <div style="text-align: right;">
          <span class="badge">ALERTA ${status.risk.level}</span>
          <div style="font-size: 10px; color: #94a3b8; font-family: monospace; margin-top: 5px;">
            ${dateStr} hs
          </div>
        </div>
      </div>

      <div class="meta-box">
        <strong>Cuenca Hidrológica:</strong> ${status.municipality.cuenca}<br>
        <strong>Cabecera Distrital:</strong> ${status.municipality.cabecera} · <strong>Coordenadas:</strong> (${status.municipality.lat}, ${status.municipality.lon})
      </div>

      <div class="kpi-grid">
        <div class="kpi">
          <div class="kpi-lbl">Lluvia 24h</div>
          <div class="kpi-val">${status.metrics.rainPast24h}</div>
          <div class="kpi-sub">mm observados</div>
        </div>
        <div class="kpi">
          <div class="kpi-lbl">Pronóstico 72h</div>
          <div class="kpi-val">${status.metrics.rainForecast72h}</div>
          <div class="kpi-sub">mm previstos</div>
        </div>
        <div class="kpi">
          <div class="kpi-lbl">Pico Máximo</div>
          <div class="kpi-val">${status.metrics.peakHourlyForecast}</div>
          <div class="kpi-sub">mm/h estimado</div>
        </div>
        <div class="kpi">
          <div class="kpi-lbl">Ráfagas</div>
          <div class="kpi-val">${status.metrics.maxWindGusts}</div>
          <div class="kpi-sub">km/h viento</div>
        </div>
      </div>

      <div class="info-box">
        <span class="info-title" style="color: #f59e0b;">⚠️ Impacto Territorial Estimado:</span>
        ${status.risk.impact}
      </div>

      <div class="info-box">
        <span class="info-title" style="color: #38bdf8;">📋 Medidas Oficiales de Autoprotección para la Población:</span>
        • Evite totalmente circular por calles anegadas y no saque la basura a la vía pública.<br>
        • Asegure objetos sueltos en techos, balcones y retire vehículos de áreas bajas.<br>
        • Corte preventivamente el suministro eléctrico si el agua ingresa a su vivienda.<br>
        • Tenga a mano linterna, radio portátil y documentación en bolsa impermeable.
      </div>

      <div class="footer">
        <div>🚨 DC: <strong>103</strong> | SAME: <strong>107</strong> | Bomberos: <strong>100</strong> | Policía: <strong>911</strong></div>
        <div>Dirección Provincial de Defensa Civil · SATP-BA</div>
      </div>
    </div>
  </div>
</body>
</html>`;

    // 1. Descarga directa del archivo HTML imprimible
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ficha_oficial_${status.municipality.id}.html`;
    link.click();
    URL.revokeObjectURL(url);

    // 2. Intentar abrir en ventana emergente para impresión directa si el navegador lo permite
    try {
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.write(htmlContent);
        printWindow.document.close();
        printWindow.focus();
        setTimeout(() => {
          try { printWindow.print(); } catch (e) {}
        }, 300);
      } else {
        // En caso de bloqueo por sandbox
        window.print();
      }
    } catch (e) {
      // Ignorar excepción de sandbox
    }

    setExported(true);
    setTimeout(() => setExported(false), 3000);
  };

  const badgeBg = {
    ROJO: 'bg-red-600 text-white',
    NARANJA: 'bg-orange-600 text-white',
    AMARILLO: 'bg-yellow-500 text-slate-950 font-bold',
    VERDE: 'bg-emerald-600 text-white'
  }[status.risk.level];

  const borderClass = {
    ROJO: 'border-red-600/60',
    NARANJA: 'border-orange-600/60',
    AMARILLO: 'border-yellow-600/60',
    VERDE: 'border-emerald-600/60'
  }[status.risk.level];

  return (
    <div className="w-full bg-slate-900 rounded-xl border border-slate-800 p-5 shadow-xl flex flex-col gap-5">
      {/* Encabezado */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-white tracking-tight">
              Módulo 3: Sala de Comunicación del Riesgo
            </h2>
            <span className="text-xs bg-cyan-950 text-cyan-400 border border-cyan-800 px-2 py-0.5 rounded font-mono">
              Herramienta Clave GRD
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Generador automático de alertas, avisos preventivos y fichas para WhatsApp, Telegram y redes oficiales de Defensa Civil.
          </p>
        </div>

        {/* Selector rápido de municipio */}
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-400">Municipio activo:</span>
          <select
            value={status.municipality.id}
            onChange={(e) => {
              const found = allStatuses.find(s => s.municipality.id === e.target.value);
              if (found) onSelectMunicipality(found);
            }}
            className="bg-slate-950 border border-slate-800 text-white text-xs rounded-lg px-3 py-1.5 focus:outline-none focus:border-cyan-500 font-semibold"
          >
            {allStatuses.map((s) => (
              <option key={s.municipality.id} value={s.municipality.id}>
                {s.municipality.nombre} ({s.risk.level})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tabs de Canales */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 bg-slate-950 rounded-lg border border-slate-800">
          <button
            onClick={() => setActiveChannel('whatsapp')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeChannel === 'whatsapp'
                ? 'bg-emerald-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </button>
          <button
            onClick={() => setActiveChannel('telegram')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeChannel === 'telegram'
                ? 'bg-sky-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            <span>Telegram (HTML)</span>
          </button>
          <button
            onClick={() => setActiveChannel('ficha')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeChannel === 'ficha'
                ? 'bg-cyan-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Ficha Gráfica Descargable</span>
          </button>
        </div>

        {/* Acciones de Copiado / Envío */}
        <div className="flex items-center gap-2">
          {activeChannel === 'whatsapp' && (
            <a
              href={`https://api.whatsapp.com/send?text=${encodeURIComponent(wspText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow transition-colors cursor-pointer inline-flex"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Abrir WhatsApp</span>
            </a>
          )}

          <button
            onClick={handleCopy}
            className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 border border-slate-700 transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copiado al Portapapeles' : 'Copiar Texto'}</span>
          </button>

          <button
            onClick={handleDownloadTxt}
            className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 border border-slate-700 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Descargar (.txt)</span>
          </button>
        </div>
      </div>

      {/* Contenido según pestaña */}
      {activeChannel !== 'ficha' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Editor / Vista previa de texto */}
          <div className="lg:col-span-2 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Texto preformateado con jerga oficial de Protección Civil y emojis:</span>
              <span className="font-mono">{currentText.length} caracteres</span>
            </div>
            <textarea
              readOnly
              value={currentText}
              rows={14}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3.5 text-xs font-mono text-slate-200 leading-relaxed focus:outline-none focus:border-cyan-500 resize-none selection:bg-cyan-500/30"
            />
          </div>

          {/* Panel Lateral: Guía de Difusión de Alertas */}
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 flex flex-col gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-white border-b border-slate-800 pb-2">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              <span>Protocolo de Comunicación Oficial</span>
            </div>

            <div className="text-xs text-slate-300 space-y-2.5">
              <p>
                <strong>Destinatarios prioritarios:</strong>
              </p>
              <ul className="list-disc list-inside space-y-1 text-slate-400 text-[11px]">
                <li>Intendencia y Gabinete de Crisis Municipal</li>
                <li>Cuarteles de Bomberos Voluntarios (100)</li>
                <li>Bases operativas del SAME (107)</li>
                <li>Delegaciones barriales en zonas anegables</li>
                <li>Prensa oficial y radios locales</li>
              </ul>

              <div className="pt-2 border-t border-slate-800">
                <span className="text-[11px] font-semibold text-slate-400 block mb-1">
                  Líneas de Atención Gratuitas:
                </span>
                <div className="grid grid-cols-2 gap-2 text-center text-xs font-mono">
                  <div className="bg-slate-900 p-1.5 rounded border border-slate-800">
                    <span className="text-slate-400 block text-[10px]">Defensa Civil</span>
                    <strong className="text-red-400">103</strong>
                  </div>
                  <div className="bg-slate-900 p-1.5 rounded border border-slate-800">
                    <span className="text-slate-400 block text-[10px]">SAME</span>
                    <strong className="text-emerald-400">107</strong>
                  </div>
                  <div className="bg-slate-900 p-1.5 rounded border border-slate-800">
                    <span className="text-slate-400 block text-[10px]">Bomberos</span>
                    <strong className="text-amber-400">100</strong>
                  </div>
                  <div className="bg-slate-900 p-1.5 rounded border border-slate-800">
                    <span className="text-slate-400 block text-[10px]">Policía PBA</span>
                    <strong className="text-sky-400">911</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Ficha Gráfica para Redes Sociales y Defensa Civil */
        <div className="flex flex-col items-center gap-4 py-2">
          <div 
            id="emergency-card-export"
            className={`w-full max-w-2xl bg-gradient-to-b from-slate-900 to-slate-950 border-2 ${borderClass} rounded-2xl p-6 shadow-2xl relative overflow-hidden`}
          >
            {/* Marca de agua institucional sutil */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <span className="text-[11px] font-mono tracking-widest text-cyan-400 font-bold uppercase">
                  SATP-BA · Sistema de Alerta Temprana Pluviométrica
                </span>
                <h3 className="text-2xl font-black text-white mt-0.5">
                  REPORTE OFICIAL DE SITUACIÓN
                </h3>
                <div className="text-xs text-slate-400 mt-0.5">
                  Municipio de <strong>{status.municipality.nombre}</strong> · {status.municipality.zona}
                </div>
              </div>

              <div className="text-right">
                <span className={`px-3 py-1 text-xs uppercase font-extrabold rounded-md shadow ${badgeBg}`}>
                  ALERTA {status.risk.level}
                </span>
                <div className="text-[10px] text-slate-400 font-mono mt-1">
                  {status.updatedAt} hs · Open-Meteo
                </div>
              </div>
            </div>

            {/* Cuenca y Parámetros */}
            <div className="mt-4 p-3 bg-slate-900/80 rounded-lg border border-slate-800 flex items-center justify-between text-xs text-slate-300">
              <span>Cuenca: <strong className="text-cyan-300">{status.municipality.cuenca}</strong></span>
              <span>Cabecera: <strong className="text-white">{status.municipality.cabecera}</strong></span>
            </div>

            {/* Grid 4 KPIs */}
            <div className="grid grid-cols-4 gap-3 my-4">
              <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-2.5 text-center">
                <span className="text-[10px] text-slate-400 uppercase font-semibold block">Lluvia 24h</span>
                <span className="text-xl font-bold font-mono text-sky-400">{status.metrics.rainPast24h}</span>
                <span className="text-[10px] text-slate-500 block">mm observados</span>
              </div>
              <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-2.5 text-center">
                <span className="text-[10px] text-slate-400 uppercase font-semibold block">Pronóstico 72h</span>
                <span className="text-xl font-bold font-mono text-cyan-400">{status.metrics.rainForecast72h}</span>
                <span className="text-[10px] text-slate-500 block">mm previstos</span>
              </div>
              <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-2.5 text-center">
                <span className="text-[10px] text-slate-400 uppercase font-semibold block">Pico Horario</span>
                <span className="text-xl font-bold font-mono text-amber-400">{status.metrics.peakHourlyForecast}</span>
                <span className="text-[10px] text-slate-500 block">mm/h máximo</span>
              </div>
              <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-2.5 text-center">
                <span className="text-[10px] text-slate-400 uppercase font-semibold block">Ráfagas</span>
                <span className="text-xl font-bold font-mono text-orange-400">{status.metrics.maxWindGusts}</span>
                <span className="text-[10px] text-slate-500 block">km/h viento</span>
              </div>
            </div>

            {/* Diagnóstico */}
            <div className="space-y-3 text-xs">
              <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
                <div className="flex items-center gap-1.5 text-amber-400 font-bold mb-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Impacto Territorial Estimado:</span>
                </div>
                <p className="text-slate-300 leading-relaxed text-[12px]">
                  {status.risk.impact}
                </p>
              </div>

              {/* Recomendaciones esenciales */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
                <span className="text-cyan-400 font-bold block mb-1">
                  Medidas Esenciales para la Población:
                </span>
                <ul className="space-y-1 text-slate-300 text-[11px]">
                  <li>• Evite circular por calles anegadas y no saque la basura a la vía pública.</li>
                  <li>• Asegure objetos sueltos en techos, balcones y retire autos de pasos bajo nivel.</li>
                  <li>• Corte el suministro eléctrico preventivamente si ingresa agua a la vivienda.</li>
                </ul>
              </div>
            </div>

            {/* Footer de Teléfonos Oficiales */}
            <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-xs font-mono">
              <div className="flex items-center gap-4 text-slate-300">
                <span>DC: <strong className="text-red-400">103</strong></span>
                <span>SAME: <strong className="text-emerald-400">107</strong></span>
                <span>Bomberos: <strong className="text-amber-400">100</strong></span>
                <span>Policía: <strong className="text-sky-400">911</strong></span>
              </div>
              <span className="text-[10px] text-slate-500">
                Dirección Provincial de Defensa Civil · PBA
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleDownloadPrintableCard}
              className={`px-4 py-2 text-white rounded-lg text-xs font-semibold flex items-center gap-2 shadow cursor-pointer transition-colors ${
                exported ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-cyan-600 hover:bg-cyan-500'
              }`}
            >
              {exported ? <Check className="w-4 h-4 text-white" /> : <Download className="w-4 h-4" />}
              <span>{exported ? '¡Ficha Oficial Descargada!' : 'Descargar Ficha Imprimible (PDF / HTML)'}</span>
            </button>
            <button
              onClick={handleCopy}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold flex items-center gap-2 border border-slate-700 cursor-pointer transition-colors"
            >
              <Copy className="w-4 h-4" />
              <span>Copiar Texto Oficial</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
