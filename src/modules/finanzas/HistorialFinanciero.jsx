import React, { useState, useMemo } from 'react';

export default function HistorialFinanciero({ 
  transacciones, 
  tasaBCVActual,
  categorias = [],
  soloHoy = false,
  onEditar,
  onEliminar 
}) {
  const [filtroTemporal, setFiltroTemporal] = useState('mes'); // 'dia' | 'semana' | 'mes' | 'ano'
  const [categoriaFiltro, setCategoriaFiltro] = useState('TODAS');
  const [busqueda, setBusqueda] = useState('');
  const [mostrarDesglose, setMostrarDesglose] = useState(true);
  const [txDetalladaId, setTxDetalladaId] = useState(null);

  // 1. Filtrado Temporal
  const txsPorTiempo = useMemo(() => {
    const ahora = new Date();
    
    if (soloHoy) {
      return transacciones.filter(tx => new Date(tx.fecha || tx.created_at).toDateString() === ahora.toDateString());
    }
    
    return transacciones.filter(tx => {
      const fechaTx = new Date(tx.fecha || tx.created_at);
      if (filtroTemporal === 'dia') return fechaTx.toDateString() === ahora.toDateString();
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
      if (filtroTemporal === 'todo') return true;
    });
  }, [transacciones, soloHoy, filtroTemporal]);

  // Mapa para traducir IDs de categoría a "Icono + Nombre legible"
  const resolverCategoriaVisual = (catId) => {
    if (!catId) return { id: 'Otros', etiqueta: '💰 Otros', nombreLimpio: 'Otros' };
    
    const encontrada = categorias.find(
      c => c.id === catId || c.nombre === catId
    );

    if (encontrada) {
      const icono = encontrada.icon || encontrada.icono || '📌';
      const nombre = encontrada.label || encontrada.nombre;
      return { id: catId, etiqueta: `${icono} ${nombre}`, nombreLimpio: nombre };
    }

    // Fallback por si es una categoría histórica que ya no está en el array
    const mapaRespaldo = {
      Comida: '🍔 Alimentación',
      Moto: '🏍️ Bera BRZ',
      Servicios: '⚡ Servicios',
      Salud: '🏥 Salud',
      Trading: '📈 Trading',
      Sueldo: '💼 Sueldo IT',
      Otros: '💰 Otros'
    };

    const esUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(catId.trim());

    return {
      id: catId,
      etiqueta: esUUID ? '📌 General' : (mapaRespaldo[catId] || `📌 ${catId}`),
      nombreLimpio: esUUID ? 'General' : (mapaRespaldo[catId] || catId)
    };
  };

  // 2. Métricas de Auditoría del Período (Excluyendo permutas internas P2P para no inflar gastos)
  const auditoria = useMemo(() => {
    let totalIngresos = 0;
    let totalGastos = 0;
    const mapaCategorias = {};

    txsPorTiempo.forEach(tx => {
      if (tx.categoria === 'P2P') return;
      const valUsdt = parseFloat(tx.equivalente_usdt) || 0;

      if (tx.tipo === 'ingreso') {
        totalIngresos += valUsdt;
      } else {
        totalGastos += valUsdt;
        const catId = tx.categoria || 'Otros';
        if (!mapaCategorias[catId]) {
          mapaCategorias[catId] = {
            id: catId,
            etiqueta: resolverCategoriaVisual(catId).etiqueta,
            montoUsdt: 0
          };
        }
        mapaCategorias[catId].montoUsdt += valUsdt;
      }
    });

    const rankingCategorias = Object.values(mapaCategorias)
      .map((item) => ({
        ...item,
        porcentaje: totalGastos > 0 ? Math.round((item.montoUsdt / totalGastos) * 100) : 0
      }))
      .sort((a, b) => b.montoUsdt - a.montoUsdt);

    return {
      totalIngresos,
      totalGastos,
      neto: totalIngresos - totalGastos,
      rankingCategorias
    };
  }, [txsPorTiempo, categorias]);

  // 3. Filtrado por Categoría y Texto de Búsqueda
  const transaccionesFiltradas = useMemo(() => {
    return txsPorTiempo.filter(tx => {
      const pasaCategoria = categoriaFiltro === 'TODAS' || tx.categoria === categoriaFiltro;
      const pasaBusqueda = !busqueda.trim() || 
        tx.descripcion?.toLowerCase().includes(busqueda.toLowerCase()) ||
        tx.categoria?.toLowerCase().includes(busqueda.toLowerCase());
      return pasaCategoria && pasaBusqueda;
    });
  }, [txsPorTiempo, categoriaFiltro, busqueda]);

  // 4. Agrupación por Fecha
  const transaccionesAgrupadas = useMemo(() => {
    const grupos = {};
    transaccionesFiltradas.forEach(tx => {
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
  }, [transaccionesFiltradas]);

  const obtenerTasaHistorica = (tx) => {
    if (tx.moneda !== 'VES' || !tx.equivalente_usdt || parseFloat(tx.equivalente_usdt) === 0) return null;
    return (parseFloat(tx.monto) / parseFloat(tx.equivalente_usdt)).toFixed(2);
  };

  const obtenerDescripcionLimpia = (tx) => {
    const esUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      (tx.descripcion || '').trim()
    );
    if (!tx.descripcion || esUUID) {
      return resolverCategoriaVisual(tx.categoria).nombreLimpio;
    }
    return tx.descripcion;
  };

  return (
    <div className={`rounded-2xl bg-neutral-900 border border-neutral-800 p-4 space-y-4 ${soloHoy ? 'bg-neutral-900/40 border-neutral-900' : ''}`}>
      
      {/* CONTROLES DE AUDITORÍA (SOLO EN VISTA COMPLETA) */}
      {!soloHoy && (
        <div className="space-y-3">
          {/* Selector Temporal */}
          <div className="grid grid-cols-5 gap-1 bg-neutral-950 p-1 rounded-xl border border-neutral-800/40 text-[10px] font-bold text-center">
            {['dia', 'semana', 'mes', 'ano', 'todo'].map((periodo) => (
              <button
                key={periodo}
                type="button"
                onClick={() => {
                  setFiltroTemporal(periodo);
                  setCategoriaFiltro('TODAS');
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

          {/* Resumen Ejecutivo del Período (USD Equivalente) */}
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-neutral-950 border border-neutral-800/70 rounded-xl p-2.5 text-center">
              <p className="text-[9px] font-bold text-neutral-500 uppercase">Ingresos</p>
              <p className="text-xs font-mono font-black text-emerald-400 mt-0.5">
                +${auditoria.totalIngresos.toFixed(2)}
              </p>
            </div>
            <div className="bg-neutral-950 border border-neutral-800/70 rounded-xl p-2.5 text-center">
              <p className="text-[9px] font-bold text-neutral-500 uppercase">Gastos</p>
              <p className="text-xs font-mono font-black text-rose-400 mt-0.5">
                -${auditoria.totalGastos.toFixed(2)}
              </p>
            </div>
            <div className="bg-neutral-950 border border-neutral-800/70 rounded-xl p-2.5 text-center">
              <p className="text-[9px] font-bold text-neutral-500 uppercase">Flujo Neto</p>
              <p className={`text-xs font-mono font-black mt-0.5 ${auditoria.neto >= 0 ? 'text-cyan-400' : 'text-amber-400'}`}>
                {auditoria.neto >= 0 ? '+' : ''}${auditoria.neto.toFixed(2)}
              </p>
            </div>
          </div>

          {/* Desglose de Fugas por Categoría */}
          {auditoria.rankingCategorias.length > 0 && (
            <div className="bg-neutral-950/80 border border-neutral-800/60 rounded-xl p-3 space-y-2.5">
              <div className="flex justify-between items-center">
                <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-400">
                  📊 ¿En qué se fue el dinero?
                </p>
                <div className="flex items-center space-x-2">
                  {categoriaFiltro !== 'TODAS' && (
                    <button
                      type="button"
                      onClick={() => setCategoriaFiltro('TODAS')}
                      className="text-[9px] font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20"
                    >
                      ✖ Quitar filtro ({resolverCategoriaVisual(categoriaFiltro).nombreLimpio})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setMostrarDesglose(!mostrarDesglose)}
                    className="text-[10px] text-neutral-500 font-bold"
                  >
                    {mostrarDesglose ? 'Ocultar' : 'Ver'}
                  </button>
                </div>
              </div>

              {mostrarDesglose && (
                <div className="space-y-2 pt-1">
                  {auditoria.rankingCategorias.map(cat => {
                    const activa = categoriaFiltro === cat.id;
                    return (
                      <div
                        key={cat.id}
                        onClick={() => setCategoriaFiltro(activa ? 'TODAS' : cat.id)}
                        className={`p-1.5 rounded-lg cursor-pointer transition ${
                          activa ? 'bg-neutral-900 ring-1 ring-emerald-500/50' : 'hover:bg-neutral-900/40'
                        }`}
                      >
                        <div className="flex justify-between text-[11px] font-mono mb-1">
                          <span className="font-bold text-neutral-200">{cat.etiqueta}</span>
                          <span className="text-neutral-400">
                            <strong className="text-rose-400">${cat.montoUsdt.toFixed(2)}</strong> ({cat.porcentaje}%)
                          </span>
                        </div>
                        <div className="w-full bg-neutral-900 h-1.5 rounded-full overflow-hidden">
                          <div
                            className="bg-gradient-to-r from-rose-500 to-amber-400 h-full rounded-full transition-all duration-300"
                            style={{ width: `${cat.porcentaje}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Buscador Rápido */}
          <input
            type="text"
            placeholder="🔍 Buscar concepto (ej: café, repuesto, perro caliente)..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white placeholder-neutral-600 focus:border-emerald-500/40 focus:outline-none"
          />
        </div>
      )}

      {/* LISTADO CRONOLÓGICO */}
      <div className={`space-y-4 overflow-y-auto pr-1 scrollbar-none ${soloHoy ? 'max-h-44' : 'max-h-[52vh]'}`}>
        {Object.keys(transaccionesAgrupadas).length === 0 ? (
          <p className="text-xs text-neutral-500 text-center py-6 font-mono">
            {soloHoy ? '⚡ No hay movimientos registrados hoy.' : 'Sin movimientos para este filtro.'}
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
                        <div className="flex items-center space-x-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-full bg-neutral-900 border border-neutral-800 flex items-center justify-center text-xs select-none shrink-0">
                            {tx.categoria === 'P2P' ? '🔄' : tx.tipo === 'ingreso' ? '📈' : '📉'}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-neutral-200 tracking-tight truncate">{obtenerDescripcionLimpia(tx)}</p>
                            <span className="text-[9px] uppercase font-mono font-bold text-neutral-500">{resolverCategoriaVisual(tx.categoria).etiqueta}</span>
                          </div>
                        </div>
                        
                        <div className="text-right shrink-0 ml-2">
                          <p className={`text-xs font-bold font-mono ${tx.tipo === 'ingreso' ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {tx.tipo === 'ingreso' ? '+' : '-'}
                            {parseFloat(tx.monto).toLocaleString(tx.moneda === 'USDT' ? 'en-US' : 'es-VE', { minimumFractionDigits: 2 })} {tx.moneda}
                          </p>
                          {tx.moneda === 'VES' && tx.equivalente_usdt && (
                            <p className="text-[9px] font-mono text-neutral-500">
                              ≈ ${parseFloat(tx.equivalente_usdt).toFixed(2)}
                            </p>
                          )}
                        </div>
                      </div>

                      {esDetallada && (
                        <div className="px-3 pb-3 pt-2 border-t border-neutral-900/60 bg-neutral-950/80 rounded-b-xl space-y-2.5 animate-fadeIn">
                          <div className="grid grid-cols-2 gap-y-1 text-[10px] font-mono text-neutral-400">
                            <div>Hora: <span className="text-neutral-200">{new Date(tx.fecha || tx.created_at).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit', hour12: true })}</span></div>
                            <div className="text-right">Tipo: <span className="text-neutral-200 uppercase">{tx.tipo}</span></div>
                            
                            {tx.moneda === 'VES' && tx.equivalente_usdt && (
                              <>
                                <div>Equivalente: <span className="text-emerald-400 font-bold">${parseFloat(tx.equivalente_usdt).toFixed(2)}</span></div>
                                <div className="text-right">Tasa aplicada: <span className="text-amber-400 font-bold">{tasaHistorica ? `${tasaHistorica} Bs` : `${tasaBCVActual.toFixed(2)} Bs`}</span></div>
                              </>
                            )}
                          </div>

                          <div className="flex justify-end items-center pt-2 border-t border-neutral-900/40">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (onEditar) onEditar(tx);
                              }}
                              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 border border-neutral-800 text-neutral-300 hover:text-white transition font-mono text-[9px] font-bold uppercase tracking-wider active:scale-95"
                            >
                              <span>✏️ Editar Registro</span>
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
