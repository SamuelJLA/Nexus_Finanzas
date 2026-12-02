import React, { useState, useEffect, useRef } from 'react';

export default function FormularioTransaccionModal({
  isOpen,
  onClose,
  cuentas,
  tasaBCV,
  ultimaTasaP2P,
  categoriesAMostrar,
  tipo,
  setTipo,
  categoria,
  handleSeleccionCategoria,
  cuentaFormulario,
  setCuentaFormulario,
  descripcion,
  setDescripcion,
  monto,
  setMonto,
  p2pDireccion,
  setP2pDireccion,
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
  const [mostrarFecha, setMostrarFecha] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const montoInputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setMostrarFecha(false);
      // Enfoca el monto automáticamente tras abrir el modal
      setTimeout(() => {
        if (montoInputRef.current) montoInputRef.current.focus();
      }, 100);
    }
  }, [isOpen, tipo]);

  if (!isOpen) return null;

  const cuentaActualForm = cuentas.find(c => c.id === cuentaFormulario);
  const esCuentaEnVES = cuentaActualForm?.moneda === 'VES';
  const esCategoriaP2P = tipo === 'gasto' && categoria === 'P2P';
  const hoyISO = new Date().toISOString().split('T')[0];

  const onSubmitForm = async (e) => {
    e.preventDefault();
    if (guardando) return;
    setGuardando(true);
    const exito = await handleAddTransaction(e);
    setGuardando(false);
    if (exito) {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[150] bg-black/80 backdrop-blur-sm flex items-end justify-center sm:items-center p-0 sm:p-4 animate-fadeIn">
      <div className="bg-neutral-900 border border-neutral-800 w-full max-w-md rounded-t-3xl sm:rounded-2xl p-5 max-h-[92vh] overflow-y-auto space-y-4 text-neutral-100 shadow-2xl">
        
        {/* Header Minimalista */}
        <div className="flex justify-between items-center border-b border-neutral-800/80 pb-3">
          <div className="flex items-center space-x-2">
            <span className={`inline-block w-2.5 h-2.5 rounded-full ${tipo === 'gasto' ? 'bg-rose-500' : 'bg-emerald-500'}`}></span>
            <h3 className="text-xs font-mono font-black uppercase tracking-wider text-neutral-300">
              Registro Rápido
            </h3>
          </div>
          
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setMostrarFecha(!mostrarFecha)}
              className={`text-[10px] font-mono font-bold px-2.5 py-1 rounded-xl border transition ${
                fechaRegistro !== hoyISO 
                  ? 'bg-amber-500/10 text-amber-400 border-amber-500/30' 
                  : 'bg-neutral-950 text-neutral-400 border-neutral-800'
              }`}
            >
              📅 {fechaRegistro === hoyISO ? 'Hoy' : fechaRegistro}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-neutral-500 hover:text-neutral-300 font-mono text-xs font-bold bg-neutral-950 border border-neutral-800/60 px-2.5 py-1 rounded-xl transition"
            >
              ✖
            </button>
          </div>
        </div>

        <form onSubmit={onSubmitForm} className="space-y-4">
          
          {/* Switch de Tipo (Gasto / Ingreso) */}
          <div className="grid grid-cols-2 gap-2 bg-neutral-950 p-1 rounded-xl border border-neutral-800/60">
            <button 
              type="button" 
              onClick={() => setTipo('gasto')} 
              className={`py-2 rounded-lg text-xs font-bold transition ${tipo === 'gasto' ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30' : 'text-neutral-500'}`}
            >
              Gasto (-)
            </button>
            <button 
              type="button" 
              onClick={() => setTipo('ingreso')} 
              className={`py-2 rounded-lg text-xs font-bold transition ${tipo === 'ingreso' ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' : 'text-neutral-500'}`}
            >
              Ingreso (+)
            </button>
          </div>

          {/* Selector de Fecha Desplegable (Solo si se toca el botón 📅) */}
          {mostrarFecha && (
            <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-2.5 flex justify-between items-center">
              <span className="text-[10px] font-bold text-neutral-400 uppercase">Fecha del movimiento:</span>
              <input 
                type="date" 
                value={fechaRegistro}
                onChange={(e) => setFechaRegistro(e.target.value)}
                className="bg-neutral-900 border border-neutral-800 rounded-lg px-2.5 py-1 text-xs font-mono text-white focus:outline-none [color-scheme:dark]" 
              />
            </div>
          )}

           {esCategoriaP2P ? (
            <div className="bg-neutral-950 border border-purple-500/30 rounded-2xl p-4 space-y-3">
              {/* Switch de Dirección P2P */}
              <div className="grid grid-cols-2 gap-1.5 bg-neutral-900 p-1 rounded-xl border border-neutral-800">
                <button
                  type="button"
                  onClick={() => setP2pDireccion('USDT_A_VES')}
                  className={`py-1.5 rounded-lg text-[10px] font-mono font-bold transition ${
                    p2pDireccion === 'USDT_A_VES'
                      ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                      : 'text-neutral-500'
                  }`}
                >
                  USDT ➔ Bs (Vender)
                </button>
                <button
                  type="button"
                  onClick={() => setP2pDireccion('VES_A_USDT')}
                  className={`py-1.5 rounded-lg text-[10px] font-mono font-bold transition ${
                    p2pDireccion === 'VES_A_USDT'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'text-neutral-500'
                  }`}
                >
                  Bs ➔ USDT (Comprar)
                </button>
              </div>

              {/* Solo 2 campos: USDT y Bs */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[9px] text-neutral-500 font-bold mb-1 uppercase text-center">
                    {p2pDireccion === 'USDT_A_VES' ? 'Envías USDT' : 'Recibes USDT'}
                  </label>
                  <input 
                    type="number" inputMode="decimal" step="any" required placeholder="0.00" value={p2pUsdt} 
                    onChange={(e) => setP2pUsdt(e.target.value)}
                    className="w-full rounded-xl bg-neutral-900 border border-neutral-800 p-3 text-base text-center font-mono font-bold text-white focus:border-purple-500 focus:outline-none" 
                  />
                </div>
                <div>
                  <label className="block text-[9px] text-neutral-500 font-bold mb-1 uppercase text-center">
                    {p2pDireccion === 'USDT_A_VES' ? 'Recibes Bs' : 'Pagas Bs'}
                  </label>
                  <input 
                    type="number" inputMode="decimal" step="any" required placeholder="0.00" value={p2pBs} 
                    onChange={(e) => setP2pBs(e.target.value)}
                    className="w-full rounded-xl bg-neutral-900 border border-neutral-800 p-3 text-base text-center font-mono font-bold text-white focus:border-purple-500 focus:outline-none" 
                  />
                </div>
              </div>

              {/* Tasa implícita automática (solo visual) */}
              {parseFloat(p2pUsdt) > 0 && parseFloat(p2pBs) > 0 && (
                <p className="text-[10px] font-mono text-center text-neutral-400">
                  Tasa resultante: <strong className="text-purple-400">{(parseFloat(p2pBs) / parseFloat(p2pUsdt)).toFixed(2)} Bs/$</strong>
                </p>
              )}

              {/* Selector de Cuenta Destino según dirección */}
              <div className="flex items-center justify-between pt-2 border-t border-neutral-900 text-xs">
                <span className="text-[10px] text-neutral-400 font-bold uppercase">
                  {p2pDireccion === 'USDT_A_VES' ? 'Recibes en (VES):' : 'Recibes en (USDT):'}
                </span>
                <select value={cuentaDestinoVES} onChange={(e) => setCuentaDestinoVES(e.target.value)} className="bg-neutral-900 border border-neutral-800 rounded-lg p-1.5 text-xs text-amber-400 font-bold focus:outline-none">
                  {cuentas
                    .filter(c => c.moneda === (p2pDireccion === 'USDT_A_VES' ? 'VES' : 'USDT'))
                    .map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)
                  }
                </select>
              </div>
            </div>
          ) : (
            /* MONTO PROTAGONISTA */
            <div className="bg-neutral-950 border border-neutral-800/80 rounded-2xl p-4 text-center space-y-2">
              <div className="flex items-center justify-center space-x-2">
                <span className="text-xl font-mono font-bold text-neutral-500">
                  {cuentaActualForm?.moneda === 'VES' ? 'Bs' : '$'}
                </span>
                <input 
                  ref={montoInputRef}
                  type="number" 
                  inputMode="decimal"
                  step="any" 
                  required 
                  placeholder="0.00" 
                  value={monto} 
                  onChange={(e) => setMonto(e.target.value)} 
                  className="w-44 bg-transparent text-3xl font-mono font-black text-white text-center focus:outline-none placeholder-neutral-700" 
                />
              </div>

              {/* Equivalencias en tiempo real para VES */}
              {esCuentaEnVES && monto > 0 && (
                <div className="flex justify-center space-x-3 text-[10px] font-mono pt-1 border-t border-neutral-900">
                  {tasaBCV > 0 && (
                    <span className="text-neutral-400">
                      BCV: <strong className="text-emerald-400">${(parseFloat(monto) / tasaBCV).toFixed(2)}</strong>
                    </span>
                  )}
                  {ultimaTasaP2P > 0 && (
                    <span className="text-neutral-400">
                      P2P: <strong className="text-purple-400">${(parseFloat(monto) / ultimaTasaP2P).toFixed(2)}</strong>
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Rejilla de Categorías */}
          <div>
            <div className="grid grid-cols-4 gap-3 text-center max-h-36 overflow-y-auto p-1.5 bg-neutral-950/40 rounded-2xl border border-neutral-800/30 scrollbar-none">
              {categoriesAMostrar.map((cat) => {
                const finalId = cat.id || cat.nombre;
                const esSeleccionada = categoria === finalId;
                const label = cat.label || cat.nombre;
                return (
                  <button key={finalId} type="button" onClick={() => handleSeleccionCategoria(finalId)} className="flex flex-col items-center focus:outline-none py-1">
                    <div className={`w-11 h-11 rounded-2xl flex items-center justify-center text-lg transition-all border ${esSeleccionada ? 'scale-105 ring-2 ring-emerald-400 border-transparent bg-emerald-500/20 text-emerald-400' : 'bg-neutral-950 border-neutral-800 text-neutral-300'}`}>
                      {cat.icon || cat.icono}
                    </div>
                    <span className={`text-[9px] font-medium mt-1.5 tracking-tight truncate w-14 ${esSeleccionada ? 'text-white font-bold' : 'text-neutral-500'}`}>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Billetera y Nota Opcional en una misma fila limpia */}
          <div className="grid grid-cols-12 gap-2">
            <select 
              value={cuentaFormulario} 
              onChange={(e) => setCuentaFormulario(e.target.value)} 
              className={`${esCategoriaP2P ? 'col-span-12' : 'col-span-5'} bg-neutral-950 border border-neutral-800 rounded-xl p-3 text-xs font-bold text-emerald-400 focus:outline-none truncate`}
            >
              {(esCategoriaP2P
                ? cuentas.filter(c => c.moneda === (p2pDireccion === 'USDT_A_VES' ? 'USDT' : 'VES'))
                : cuentas
              ).map(c => (
                <option key={c.id} value={c.id}>{c.nombre} ({c.moneda})</option>
              ))}
            </select>

            {!esCategoriaP2P && (
              <input 
                type="text" 
                placeholder="Nota opcional (ej: Almuerzo)" 
                value={descripcion} 
                onChange={(e) => setDescripcion(e.target.value)} 
                className="col-span-7 rounded-xl bg-neutral-950 border border-neutral-800 p-3 text-xs text-white focus:border-emerald-500/50 focus:outline-none placeholder-neutral-600" 
              />
            )}
          </div>

          {/* Botón de Confirmación */}
          <button 
            type="submit" 
            disabled={cuentas.length === 0 || guardando} 
            className="w-full rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-neutral-800 disabled:text-neutral-600 p-3.5 text-xs font-mono font-black text-neutral-950 transition shadow-lg shadow-emerald-500/10 focus:outline-none active:scale-[0.98]"
          >
            {guardando ? '⏳ GUARDANDO...' : esCategoriaP2P ? '⚡ EJECUTAR PERMUTA P2P' : '✔ GUARDAR MOVIMIENTO'}
          </button>
        </form>
      </div>
    </div>
  );
}
