import React from 'react';
import { ShieldAlert, RefreshCw, FileText, FileSpreadsheet } from 'lucide-react';

interface SATPHeaderProps {
  activeTab: 'tablero' | 'ranking' | 'comunicacion' | 'matriz';
  setActiveTab: (tab: 'tablero' | 'ranking' | 'comunicacion' | 'matriz') => void;
  onRefresh: () => void;
  onOpenExecutiveReport: () => void;
  onOpenExcelModal: () => void;
  isLoading: boolean;
  alertCount: { rojo: number; naranja: number; amarillo: number };
}

export const SATPHeader: React.FC<SATPHeaderProps> = ({
  activeTab,
  setActiveTab,
  onRefresh,
  onOpenExecutiveReport,
  onOpenExcelModal,
  isLoading,
  alertCount
}) => {
  const hasSevereAlerts = alertCount.rojo > 0 || alertCount.naranja > 0;

  return (
    <header className="flex items-center justify-between gap-6 px-6 py-3.5 bg-slate-900 border-b border-slate-800 shrink-0">
      {/* Zone 1: Single text element wordmark */}
      <div className="flex items-center gap-3 shrink-0">
        <a 
          href="#home" 
          onClick={(e) => { e.preventDefault(); setActiveTab('tablero'); }}
          className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 flex items-center gap-2"
        >
          <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block shadow-sm shadow-cyan-400/50" />
          SATP-BA
        </a>
        <span className="hidden xl:inline text-xs text-slate-400 border-l border-slate-700 pl-3">
          Sistema de Alerta Temprana Pluviométrica y Eólica · PBA
        </span>
      </div>

      {/* Zone 2: 4 single-line text navigation links */}
      <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-slate-300">
        <button
          onClick={() => setActiveTab('tablero')}
          className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'tablero' ? 'text-cyan-400 font-semibold' : ''
          }`}
        >
          Tablero y Mapa
        </button>
        <button
          onClick={() => setActiveTab('ranking')}
          className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'ranking' ? 'text-cyan-400 font-semibold' : ''
          }`}
        >
          Ranking de Severidad
          {hasSevereAlerts && (
            <span className="text-[11px] font-mono font-bold text-red-400 bg-red-950/80 px-1.5 py-0.2 rounded border border-red-800">
              {alertCount.rojo + alertCount.naranja}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('comunicacion')}
          className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'comunicacion' ? 'text-cyan-400 font-semibold' : ''
          }`}
        >
          Sala de Comunicación
        </button>
        <button
          onClick={() => setActiveTab('matriz')}
          className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'matriz' ? 'text-cyan-400 font-semibold' : ''
          }`}
        >
          Matriz Lluvia + Viento
        </button>
      </nav>

      {/* Zone 3: Excel Local Upload + Primary Executive Report Action + Refresh */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={onRefresh}
          disabled={isLoading}
          title="Actualizar datos en vivo con Open-Meteo"
          className="p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer border border-slate-700 disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-cyan-400' : ''}`} />
        </button>

        <button
          onClick={onOpenExcelModal}
          className="px-3 py-1.5 text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 shadow cursor-pointer"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          <span>Subir Excel (Reporte Local)</span>
        </button>

        <button
          onClick={onOpenExecutiveReport}
          className="px-3 py-1.5 text-xs font-bold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 shadow cursor-pointer"
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Informe Ejecutivo PBA</span>
        </button>

        <a
          href="tel:103"
          className="hidden sm:flex px-3 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-600 rounded-lg transition-colors whitespace-nowrap shrink-0 items-center gap-1.5 shadow-sm"
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>103</span>
        </a>
      </div>
    </header>
  );
};
