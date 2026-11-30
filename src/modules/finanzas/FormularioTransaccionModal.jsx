import React from 'react';

export default function FormularioTransaccionModal({
  isOpen,
  onClose,
  cuentas,
  tasaBCV,
  categoriesAMostrar,
  emojisParaPintar,
  tipo,
  setTipo,
  categoria,
  setCategoria,
  handleSeleccionCategoria,
  cuentaFormulario,
  setCuentaFormulario,
  descripcion,
  setDescripcion,
  monto,
  setMonto,
  p2pUsdt,
  setP2pUsdt,
  p2pTasa,
  setP2pTasa,
  p2pBs,
  setP2pBs,
  ejecutarCalculoP2P,
  cuentaDestinoVES,
  setCuentaDestinoVES,
  fechaRegistro,       
  setFechaRegistro,    
  handleAddTransaction
}) {
  if (!isOpen) return null;

  const cuentaActualForm = cuentas.find(c => c.id === cuentaFormulario);
  const esCuentaEnVES = cuentaActualForm?.moneda === 'VES';
  const esCategoriaP2P = tipo === 'gasto' && categoria === 'P2P';

  return (
    <div className="fixed inset-0 z-[150] bg-black/80 backdrop-blur-sm flex items-end justify-center sm:items-center p-0 sm:p-4 animate-fadeIn">
      {/* Contenedor Emergente (Estilo Bottom Sheet en móvil, tarjeta flotante en PC) */}
      <div className="bg-neutral-900 border border-neutral-800 w-full max-w-md rounded-t-2xl sm:rounded-2xl p-5 max-h-[92vh] overflow-y-auto space-y-4 text-neutral-100 shadow-2xl">
        
        {/* Header del Formulario */}
        <div className="flex justify-between items-center border-b border-neutral-800 pb-2.5">
          <h3 className="text-xs font-mono font-black uppercase tracking-wider text-neutral-400 flex items-center">
            <span className={`inline-block w-2 h-2 rounded-full mr-2 ${tipo === 'gasto' ? 'bg-rose-500' : 'bg-emerald-500'}`}></span>
            Inyección de Movimiento
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-neutral-500 hover:text-neutral-300 font-mono text-xs font-bold bg-neutral-950 border border-neutral-800/60 px-2.5 py-1 rounded-xl transition"
          >
            ✖ Cancelar
          </button>
        </div>

        {/* Formulario Encapsulado */}
        <form onSubmit={(e) => { handleAddTransaction(e); onClose(); }} className="space-y-4">
          
          {/* Switch de Tipo (Gasto / Ingreso) */}
          <div className="grid grid-cols-2 gap-2 bg-neutral-950 p-1 rounded-xl border border-neutral-800/40">
            <button 
              type="button" 
              onClick={() => setTipo('gasto')} 
              className={`py-2 rounded-lg text-xs font-bold transition ${tipo === 'gasto' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' : 'text-neutral-500'}`}
            >
              Gastos (-)
            </button>
            <button 
              type="button" 
              onClick={() => setTipo('ingreso')} 
              className={`py-2 rounded-lg text-xs font-bold transition ${tipo === 'ingreso' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'text-neutral-500'}`}
            >
              Ingresos (+)
            </button>
          </div>

          {/* Rejilla de Categorías */}
          <div>
            <label className="block text-[10px] font-bold text-neutral-500 uppercase tracking-wider mb-2 pl-1">Selecciona Categoría</label>
            <div className="grid grid-cols-4 gap-3.5 text-center max-h-40 overflow-y-auto p-1 bg-neutral-950/30 rounded-xl border border-neutral-800/20 scrollbar-none">
              {categoriesAMostrar.map((cat) => {
                const esSeleccionada = categoria === cat.id || categoria === cat.nombre;
                const finalId = cat.id || cat.nombre;
                const label = cat.label || cat.nombre;
                return (
                  <button key={finalId} type="button" onClick={() => handleSeleccionCategoria(finalId)} className="flex flex-col items-center focus:outline-none">
                    <div className={`w-11 h-11 rounded-full flex items-center justify-center text-md transition-all border ${esSeleccionada ? 'scale-105 ring-2 ring-emerald-400 ring-offset-2 ring-offset-neutral-900 border-transparent bg-emerald-500/20 text-emerald-400' : 'bg-neutral-950 border-neutral-800 text-neutral-300'}`}>
                      {cat.icon || cat.icono}
                    </div>
                    <span className={`text-[9px] font-medium mt-1 tracking-tight truncate w-14 ${esSeleccionada ? 'text-white font-bold' : 'text-neutral-500'}`}>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selector de Billetera Origen */}
          <div className="flex items-center justify-between bg-neutral-950 p-3 rounded-xl border border-neutral-800/40">
            <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wide">{esCategoriaP2P ? 'Billetera Crypto (Origen):' : 'Billetera origen:'}</span>
            <select value={cuentaFormulario} onChange={(e) => setCuentaFormulario(e.target.value)} className="bg-neutral-900 border border-neutral-800 rounded-lg p-1.5 text-xs font-bold text-emerald-400 focus:outline-none select-none">
              {cuentas.map(c => <option key={c.id} value={c.id}>{c.nombre} ({c.moneda})</option>)}
            </select>
          </div>

          {/* Renderizado Condicional: P2P vs Flujo Estándar */}
          {esCategoriaP2P ? (
            <div className="bg-neutral-950 border border-purple-500/20 rounded-xl p-3.5 space-y-3">
              <div className="flex justify-between items-center pb-1 border-b border-neutral-900">
                <p className="text-[9px] font-black text-purple-400 uppercase tracking-widest">Calculadora Regla de 3 P2P</p>
                
                {/* 📆 Calendario minimalista integrado en el header para el flujo P2P */}
                <input 
                  type="date" 
                  value={fechaRegistro}
                  onChange={(e) => setFechaRegistro(e.target.value)}
                  className="bg-neutral-900 border border-neutral-800 rounded-lg px-2 py-0.5 text-[10px] text-neutral-300 font-mono focus:outline-none cursor-pointer [color-scheme:dark]" 
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[8px] text-neutral-500 font-bold mb-1 uppercase">Monto USDT</label>
                  <input 
                    type="number" step="any" placeholder="0.0000" value={p2pUsdt} 
                    onChange={(e) => setP2pUsdt(e.target.value)} onBlur={ejecutarCalculoP2P}
                    className="w-full rounded-lg bg-neutral-900 border border-neutral-800 p-2 text-xs text-center font-mono text-white focus:outline-none" 
                  />
                </div>
                <div>
                  <label className="block text-[8px] text-neutral-500 font-bold mb-1 uppercase">Tasa Cambio</label>
                  <input 
                    type="number" step="any" placeholder="0.00" value={p2pTasa} 
                    onChange={(e) => setP2pTasa(e.target.value)} onBlur={ejecutarCalculoP2P}
                    className="w-full rounded-lg bg-neutral-900 border border-neutral-800 p-2 text-xs text-center font-mono text-white focus:outline-none" 
                  />
                </div>
                <div>
                  <label className="block text-[8px] text-neutral-500 font-bold mb-1 uppercase">Recibido Bs</label>
                  <input 
                    type="number" step="any" placeholder="0.00" value={p2pBs} 
                    onChange={(e) => setP2pBs(e.target.value)} onBlur={ejecutarCalculoP2P}
                    className="w-full rounded-lg bg-neutral-900 border border-neutral-800 p-2 text-xs text-center font-mono text-white focus:outline-none" 
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 text-xs">
                <span className="text-[9px] text-neutral-400 font-bold uppercase tracking-wide">Destino Interbancario VES:</span>
                <select value={cuentaDestinoVES} onChange={(e) => setCuentaDestinoVES(e.target.value)} className="bg-neutral-900 border border-neutral-800 rounded-lg p-1 text-xs text-amber-500 font-bold focus:outline-none">
                  {cuentas.filter(c => c.moneda === 'VES').map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                </select>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {/* 📊 NUEVA FILA MAESTRA UNIFICADA EN LA PARTE SUPERIOR */}
              <div className="grid grid-cols-12 gap-2">
                {/* Concepto / Nota corta */}
                <input 
                  type="text" 
                  required 
                  placeholder="Concepto / Nota corta" 
                  value={descripcion} 
                  onChange={(e) => setDescripcion(e.target.value)} 
                  className="col-span-5 rounded-xl bg-neutral-950 border border-neutral-800 p-3 text-xs text-white focus:outline-none" 
                />
                
                {/* 📅 SELECTOR DE FECHA SUBIDO AL GRID CON ICONO ESTÍTICO NATIVO */}
                <div className="col-span-4 relative flex items-center bg-neutral-950 border border-neutral-800 rounded-xl px-2.5">
                  <span className="text-[12px] text-neutral-400 mr-1 select-none">📅</span>
                  <input 
                    type="date" 
                    required
                    value={fechaRegistro}
                    onChange={(e) => setFechaRegistro(e.target.value)}
                    className="bg-transparent text-[10px] font-mono text-neutral-300 focus:outline-none w-full cursor-pointer [color-scheme:dark] uppercase tracking-tighter" 
                  />
                </div>

                {/* Monto */}
                <input 
                  type="number" 
                  step="any" 
                  required 
                  placeholder="0.00" 
                  value={monto} 
                  onChange={(e) => setMonto(e.target.value)} 
                  className="col-span-3 rounded-xl bg-neutral-950 border border-neutral-800 p-3 text-white font-mono text-xs focus:outline-none text-center font-bold" 
                />
              </div>

              {esCuentaEnVES && monto && tasaBCV > 0 && (
                <p className="text-[9px] text-neutral-500 text-right font-mono font-medium pl-1">Conversión BCV: <span className="text-emerald-400 font-bold">≈ ${(parseFloat(monto) / tasaBCV).toFixed(2)} USDT</span></p>
              )}
            </div>
          )}

          {/* Botón Maestro de Inyección */}
          <button 
            type="submit" 
            disabled={cuentas.length === 0} 
            className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-neutral-800 disabled:text-neutral-600 p-3 text-xs font-mono font-black text-neutral-950 transition shadow-lg shadow-emerald-500/5 focus:outline-none active:scale-[0.99]"
          >
            {esCategoriaP2P ? '⚡ EJECUTAR PERMUTA CRIPTO P2P 🔄' : '✔ CONFIRMAR REGISTRO EN CONTABILIDAD'}
          </button>
        </form>
      </div>
    </div>
  );
}