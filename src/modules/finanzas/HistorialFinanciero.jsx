import React, { useState } from 'react';

export default function HistorialFinanciero({ 
  transacciones, 
  tasaBCVActual, 
  soloHoy = false,
  onEditar,  // Abre el modal de edición (donde ahora centralizas el borrado)
  onEliminar 
}) {
  const [filtroTemporal, setFiltroTemporal] = useState('mes'); // 'dia' | 'semana' | 'mes' | 'ano'
  const [txDetalladaId, setTxDetalladaId] = useState(null);

  // --- LÓGICA DE FILTRADO TEMPORAL ---
  const filtrarTransacciones = (txs) => {
    const ahora = new Date();
    
    if (soloHoy) {
      return txs.filter(tx => new Date(tx.fecha || tx.created_at).toDateString() === ahora.toDateString());
    }
    
    return txs.filter(tx => {
      const fechaTx = new Date(tx.fecha || tx.created_at);
      
      if (filtroTemporal === 'dia') {
        return fechaTx.toDateString() === ahora.toDateString();
      }
      if (filtroTemporal === 'semana') {
        const unaSemanaAtras = new Date();
        unaSemanaAtras.setDate(ahora.getDate() - 7);
        return fechaTx >= unaSemanaAtras;
      }
      if (filtroTemporal === 'mes') {
        return fechaTx.getMonth() === ahora.getMonth() && fechaTx.getFullYear() === ahora.getFullYear();
      }
      if (filtroTemporal === 'ano') {
        return fechaTx.getFullYear() === ahora.getFullYear();
      }
      return true;
    });
  };

  // --- AGRUPACIÓN ---
  const transaccionesFiltradas = filtrarTransacciones(transacciones);
  
  const agruparPorFecha = (txs) => {
    const grupos = {};
    txs.forEach(tx => {
      const fechaObj = new Date(tx.fecha || tx.created_at);
      const fechaString = fechaObj.toLocaleDateString('es-VE', { 
        weekday: 'long', 
        day: 'numeric', 
        month: 'long' 
      });
      const fechaFormateada = fechaString.charAt(0).toUpperCase() + fechaString.slice(1);
      
      if (!grupos[fechaFormateada]) grupos[fechaFormateada] = [];
      grupos[fechaFormateada].push(tx);
    });
    return grupos;
  };

  const transaccionesAgrupadas = agruparPorFecha(transaccionesFiltradas);

  const obtenerTasaHistorica = (tx) => {
    if (tx.moneda !== 'VES' || !tx.equivalente_usdt || parseFloat(tx.equivalente_usdt) === 0) return null;
    return (parseFloat(tx.monto) / parseFloat(tx.equivalente_usdt)).toFixed(2);
  };

  return (
    <div className={`rounded-2xl bg-neutral-900 border border-neutral-800 p-4 space-y-4 ${soloHoy ? 'bg-neutral-900/40 border-neutral-900' : ''}`}>
      
      {!soloHoy && (
        <div className="grid grid-cols-4 gap-1.5 bg-neutral-950 p-1 rounded-xl border border-neutral-800/40 text-[11px] font-bold text-center">
          {['dia', 'semana', 'mes', 'ano'].map((periodo) => (
            <button
              key={periodo}
              type="button"
              onClick={() => {
                setFiltroTemporal(periodo);
                setTxDetalladaId(null);
              }}
              className={`py-1.5 rounded-lg uppercase tracking-wider transition ${
                filtroTemporal === periodo
                  ? 'bg-neutral-900 text-emerald-400 border border-neutral-800 shadow-inner'
                  : 'text-neutral-500 hover:text-neutral-300'
              }`}
            >
              {periodo === 'ano' ? 'Año' : periodo}
            </button>
          ))}
        </div>
      )}

      <div className={`space-y-4 overflow-y-auto pr-1 scrollbar-none ${soloHoy ? 'max-h-40' : 'max-h-[70vh]'}`}>
        {Object.keys(transaccionesAgrupadas).length === 0 ? (
          <p className="text-xs text-neutral-500 text-center py-6 font-mono">
            {soloHoy ? '⚡ No hay gastos registrados hoy.' : 'Sin movimientos registrados en este período.'}
          </p>
        ) : (
          Object.keys(transaccionesAgrupadas).map((fecha) => (
            <div key={fecha} className="space-y-1.5">
              <h3 className="text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-500 pl-1">
                📅 {soloHoy ? 'Hoy' : fecha}
              </h3>
              
              <div className="space-y-1">
                {transaccionesAgrupadas[fecha].map((tx) => {
                  const esDetallada = txDetalladaId === tx.id;
                  const tasaHistorica = obtenerTasaHistorica(tx);

                  return (
                    <div key={tx.id} className="flex flex-col rounded-xl bg-neutral-950 border border-neutral-900/40">
                      <div 
                        onClick={() => setTxDetalladaId(esDetallada ? null : tx.id)}
                        className="flex items-center justify-between p-2.5 cursor-pointer active:bg-neutral-900/30 transition-all rounded-xl"
                      >
                        <div className="flex items-center space-x-2.5">
                          <div className="w-7 h-7 rounded-full bg-neutral-900 border border-neutral-800 flex items-center justify-center text-xs select-none">
                            {tx.categoria === 'P2P' ? '🔄' : tx.tipo === 'ingreso' ? '📈' : '📉'}
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-neutral-200 tracking-tight">{tx.descripcion}</p>
                            <span className="text-[9px] uppercase font-mono font-bold text-neutral-500">{tx.categoria}</span>
                          </div>
                        </div>
                        
                        <div className="text-right">
                          <p className={`text-xs font-bold font-mono ${tx.tipo === 'ingreso' ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {tx.tipo === 'ingreso' ? '+' : '-'}
                            {parseFloat(tx.monto).toLocaleString(tx.moneda === 'USDT' ? 'en-US' : 'es-VE', { minimumFractionDigits: 2 })} {tx.moneda}
                          </p>
                        </div>
                      </div>

                      {esDetallada && (
                        <div className="px-3 pb-3 pt-2 border-t border-neutral-900/60 bg-neutral-950/80 rounded-b-xl space-y-2.5 animate-fadeIn">
                          {/* Metadata del Registro */}
                          <div className="grid grid-cols-2 gap-y-1 text-[10px] font-mono text-neutral-400">
                            <div>Hora: <span className="text-neutral-200">{new Date(tx.fecha || tx.created_at).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit', hour12: true })}</span></div>
                            <div className="text-right">Tipo: <span className="text-neutral-200 uppercase">{tx.tipo}</span></div>
                            
                            {tx.moneda === 'VES' && tx.equivalente_usdt && (
                              <>
                                <div>Valor USD: <span className="text-emerald-400 font-bold">${parseFloat(tx.equivalente_usdt).toFixed(2)}</span></div>
                                <div className="text-right">Tasa aplicada: <span className="text-amber-400 font-bold">{tasaHistorica ? `${tasaHistorica} Bs/$` : `${tasaBCVActual.toFixed(2)} Bs`}</span></div>
                              </>
                            )}
                          </div>

                          {/* ⚙️ ACCIONES DISPONIBLES DE AUDITORÍA */}
                          <div className="flex justify-end items-center pt-2 border-t border-neutral-900/40">
                            {/* Botón único de Modificar */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (onEditar) onEditar(tx);
                              }}
                              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 border border-neutral-800 text-neutral-300 hover:text-white transition font-mono text-[9px] font-bold uppercase tracking-wider active:scale-95"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3 h-3 text-neutral-400">
                                <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
                              </svg>
                               <span>Editar Registro</span>
                            </button>
                          </div>

                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}