import React from 'react';
import { ShieldCheck, AlertCircle, AlertTriangle, AlertOctagon, X } from 'lucide-react';

interface RiskMatrixModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const RiskMatrixModal: React.FC<RiskMatrixModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-3xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-6 relative my-8">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="border-b border-slate-800 pb-4 mb-5">
          <span className="text-xs font-mono text-cyan-400 font-bold uppercase tracking-wider">
            Marco Metodológico Integrado · Protección Civil PBA
          </span>
          <h2 className="text-xl font-bold text-white mt-1">
            Matriz de Umbrales Hidrometeorológicos y Eólicos (Lluvia + Viento)
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            El nivel de riesgo de cada municipio se determina automáticamente adoptando la condición más severa entre precipitación y ráfagas de viento a 10m.
          </p>
        </div>

        {/* Las 4 Filas de la Matriz */}
        <div className="space-y-3.5">
          {/* VERDE */}
          <div className="bg-slate-950/70 border border-emerald-800/60 rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center gap-4">
            <div className="flex items-center gap-2.5 min-w-[200px]">
              <span className="w-3.5 h-3.5 rounded-full bg-emerald-500 shadow-sm shadow-emerald-500/50" />
              <div>
                <strong className="text-emerald-400 text-sm font-bold block">VERDE</strong>
                <span className="text-[11px] text-slate-400">Sin riesgo / Normal</span>
              </div>
            </div>
            <div className="flex-1 text-xs text-slate-300 space-y-1">
              <div><strong>Umbral Pluviométrico:</strong> Lluvia &lt; 15 mm en 24h y pronóstico &lt; 20 mm en 72h.</div>
              <div><strong>Umbral Eólico (Viento):</strong> Ráfagas máximas &lt; 50 km/h.</div>
              <div className="text-slate-400"><strong>Impacto Esperado:</strong> Condiciones normales. Red de drenaje y tendido eléctrico operando sin exigencia.</div>
            </div>
          </div>

          {/* AMARILLO */}
          <div className="bg-slate-950/70 border border-yellow-700/60 rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center gap-4">
            <div className="flex items-center gap-2.5 min-w-[200px]">
              <span className="w-3.5 h-3.5 rounded-full bg-yellow-400 shadow-sm shadow-yellow-400/50" />
              <div>
                <strong className="text-yellow-400 text-sm font-bold block">AMARILLO</strong>
                <span className="text-[11px] text-slate-400">Atención / Vigilancia</span>
              </div>
            </div>
            <div className="flex-1 text-xs text-slate-300 space-y-1">
              <div><strong>Umbral Pluviométrico:</strong> Lluvia entre 15 y 40 mm en 24h, pronóstico 20–60 mm en 72h, o picos &gt; 20 mm/h.</div>
              <div><strong>Umbral Eólico (Viento):</strong> Ráfagas intensas entre <strong>50 y 69.9 km/h</strong>.</div>
              <div className="text-slate-400"><strong>Impacto Esperado:</strong> Aniegos temporarios en zonas bajas urbanas, precaución vehicular en rutas y voladura de objetos livianos.</div>
            </div>
          </div>

          {/* NARANJA */}
          <div className="bg-slate-950/70 border border-orange-700/60 rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center gap-4">
            <div className="flex items-center gap-2.5 min-w-[200px]">
              <span className="w-3.5 h-3.5 rounded-full bg-orange-500 shadow-sm shadow-orange-500/50" />
              <div>
                <strong className="text-orange-400 text-sm font-bold block">NARANJA</strong>
                <span className="text-[11px] text-slate-400">Preparación / Alerta</span>
              </div>
            </div>
            <div className="flex-1 text-xs text-slate-300 space-y-1">
              <div><strong>Umbral Pluviométrico:</strong> Lluvia entre 40 y 70 mm en 24h, pronóstico 60–100 mm en 72h, o picos &gt; 35 mm/h.</div>
              <div><strong>Umbral Eólico (Viento):</strong> Ráfagas fuertes entre <strong>70 y 89.9 km/h</strong>.</div>
              <div className="text-slate-400"><strong>Impacto Esperado:</strong> Desborde pluvial, saturación del suelo, caída de ramas de gran porte, cortes preventivos y afectación de tendido eléctrico.</div>
            </div>
          </div>

          {/* ROJO */}
          <div className="bg-slate-950/70 border border-red-700/60 rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center gap-4">
            <div className="flex items-center gap-2.5 min-w-[200px]">
              <span className="w-3.5 h-3.5 rounded-full bg-red-600 shadow-sm shadow-red-600/50" />
              <div>
                <strong className="text-red-400 text-sm font-bold block">ROJO</strong>
                <span className="text-[11px] text-slate-400">Peligro / Emergencia</span>
              </div>
            </div>
            <div className="flex-1 text-xs text-slate-300 space-y-1">
              <div><strong>Umbral Pluviométrico:</strong> Lluvia &gt; 70 mm en 24h, acumulados &gt; 100 mm en 72h, o tormenta severa (&gt; 50 mm/h).</div>
              <div><strong>Umbral Eólico (Viento):</strong> Ráfagas destructivas <strong>&ge; 90 km/h</strong> (Temporal severo).</div>
              <div className="text-slate-400"><strong>Impacto Esperado:</strong> Inundaciones generalizadas, voladura de techos, caída de árboles/postes y evacuaciones obligatorias.</div>
            </div>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-semibold cursor-pointer transition-colors"
          >
            Entendido / Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
