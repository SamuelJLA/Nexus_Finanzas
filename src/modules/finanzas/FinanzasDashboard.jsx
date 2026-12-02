import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabaseClient';
import HistorialFinanciero from './HistorialFinanciero';
import FormularioTransaccionModal from './FormularioTransaccionModal';

const CATEGORIAS_ESTATICAS = {
  gasto: [
    { id: 'Comida', label: 'Alimentación', icon: '🍔' },
    { id: 'Moto', label: 'Bera BRZ', icon: '🏍️' },
    { id: 'Servicios', label: 'Servicios', icon: '⚡' },
    { id: 'P2P', label: 'Permuta P2P', icon: '🔄' },
    { id: 'Salud', label: 'Salud', icon: '🏥' },
    { id: 'Otros', label: 'Otros Gastos', icon: '💰' },
  ],
  ingreso: [
    { id: 'Trading', label: 'Trading', icon: '📈' },
    { id: 'Sueldo', label: 'Sueldo IT', icon: '💼' },
    { id: 'Otros', label: 'Otros', icon: '💵' }
  ]
};

// BANCOS DE EMOJIS INDEPENDIENTES Y SEPARADOS POR TIPO
const BANCO_EMOJIS_GASTO = ['🛒', '🍕', '🛠️', '⛽', '🍿', '💻', '🏋️', '🧼', '👕', '🎁', '🏠', '🚗', '📉', '🧸'];
const BANCO_EMOJIS_INGRESO = ['💵', '💱', '📈', '🚀', '🔥', '🏦',  '💼', '💳', '📊', '🤝', '🏆', '💎', '💰', '👑'];


export default function FinanzasDashboard({ abrirModalInicial = false, accionRapida = null, onModalConsumido }) {
  // Estados de datos Supabase
  const [cuentas, setCuentas] = useState([]);
  const [transacciones, setTransacciones] = useState([]);
  const [categoriasPersonalizadas, setCategoriasPersonalizadas] = useState([]);
  const [tasaBCV, setTasaBCV] = useState(0);
  const [ultimaTasaP2P, setUltimaTasaP2P] = useState(0);
  
  // UX Estados
  const [cuentaSeleccionada, setCuentaSeleccionada] = useState('global');
  const [balanceGlobalUSDT, setBalanceGlobalUSDT] = useState(0);
  const [mostrarGestorCuentas, setMostrarGestorCuentas] = useState(false);
  const [editandoBCV, setEditandoBCV] = useState(false);
  const [nuevaTasaBCVInput, setNuevaTasaBCVInput] = useState('');
  const [fechaTasa, setFechaTasa] = useState('');
  const [mostrarHistorialAvanzado, setMostrarHistorialAvanzado] = useState(false); 
  const [mostrarModalFormulario, setMostrarModalFormulario] = useState(false); 

  // Estado para Modal de Confirmación Custom (Estilo del Sistema)
  const [confirmacionModal, setConfirmacionModal] = useState({
    mostrar: false,
    mensaje: '',
    onConfirm: null
  });

  // Estados Modales Extra
  const [mostrarModalCategoria, setMostrarModalCategoria] = useState(false);
  const [nuevoCatNombre, setNuevoCatNombre] = useState('');
  const [nuevoCatIcono, setNuevoCatIcono] = useState('🛒');

  const [volviendoDeAuditoria, setVolviendoDeAuditoria] = useState(false);
  const [txParaEditar, setTxParaEditar] = useState(null);
  const [editMonto, setEditMonto] = useState('');
  const [editDescripcion, setEditDescripcion] = useState('');

  // Estados Formulario Principal
  const [tipo, setTipo] = useState('gasto'); 
  const [categoria, setCategoria] = useState('Comida');
  const [descripcion, setDescripcion] = useState('');
  const [monto, setMonto] = useState('');
  const [cuentaFormulario, setCuentaFormulario] = useState('');
  const [fechaRegistro, setFechaRegistro] = useState(new Date().toISOString().split('T')[0]); // ◄ Control de fecha nativo

  // Estados EXCLUSIVOS del flujo P2P
  const [p2pUsdt, setP2pUsdt] = useState('');
  const [p2pTasa, setP2pTasa] = useState('');
  const [p2pDireccion, setP2pDireccion] = useState('USDT_A_VES'); // 'USDT_A_VES' | 'VES_A_USDT'
  const [mostrarInputEmojiNativo, setMostrarInputEmojiNativo] = useState(false);
  const [p2pBs, setP2pBs] = useState('');
  const [cuentaDestinoVES, setCuentaDestinoVES] = useState('');

  // Estados Formulario Nueva Cuenta
  const [nuevoNombreCuenta, setNuevoNombreCuenta] = useState('');
  const [nuevaMonedaCuenta, setNuevaMonedaCuenta] = useState('USDT');

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDataInicial();
  }, []);

  useEffect(() => {
    const defaultCat = CATEGORIAS_ESTATICAS[tipo][0].id;
    setCategoria(defaultCat);
    setNuevoCatIcono(tipo === 'gasto' ? '🛒' : '💵');
  }, [tipo]);

  useEffect(() => {
  if (categoria === 'P2P' && cuentas.length > 0) {
    const ctaUsdt = cuentas.find(c => c.moneda === 'USDT');
    const ctaVes = cuentas.find(c => c.moneda === 'VES');
    if (p2pDireccion === 'USDT_A_VES') {
      if (ctaUsdt) setCuentaFormulario(ctaUsdt.id);
      if (ctaVes) setCuentaDestinoVES(ctaVes.id);
    } else {
      if (ctaVes) setCuentaFormulario(ctaVes.id);
      if (ctaUsdt) setCuentaDestinoVES(ctaUsdt.id);
    }
  }
}, [categoria, p2pDireccion, cuentas]);

  useEffect(() => {
    if (abrirModalInicial && cuentas.length > 0) {
      if (accionRapida === 'gasto-ves') {
        setTipo('gasto');
        setCategoria('Comida');
        const cuentaVES = cuentas.find(c => c.moneda === 'VES');
        if (cuentaVES) setCuentaFormulario(cuentaVES.id);
      } else if (accionRapida === 'p2p') {
        setTipo('gasto');
        setCategoria('P2P');
        const cuentaUSDT = cuentas.find(c => c.moneda === 'USDT');
        if (cuentaUSDT) setCuentaFormulario(cuentaUSDT.id);
      } else if (accionRapida === 'ingreso-usdt') {
        setTipo('ingreso');
        setCategoria('Trading');
        const cuentaUSDT = cuentas.find(c => c.moneda === 'USDT');
        if (cuentaUSDT) setCuentaFormulario(cuentaUSDT.id);
      }

      setMostrarModalFormulario(true);
      if (onModalConsumido) onModalConsumido();
    }
  }, [abrirModalInicial, accionRapida, cuentas]);

  // REORDENAMIENTO: EXTRAE "OTROS", METE LAS DINÁMICAS Y PONE "OTROS" AL FINAL
  const categoriasBase = CATEGORIAS_ESTATICAS[tipo].filter(c => c.id !== 'Otros');
  const botonOtros = CATEGORIAS_ESTATICAS[tipo].find(c => c.id === 'Otros');
  const dinamicasDelTipo = categoriasPersonalizadas.filter(c => c.tipo === (tipo === 'gasto' ? 'GASTO' : 'INGRESO'));

  const categoriesAMostrar = [
    ...categoriasBase,
    ...dinamicasDelTipo,
    ...(botonOtros ? [botonOtros] : [])
  ];

  const emojisParaPintar = tipo === 'gasto' ? BANCO_EMOJIS_GASTO : BANCO_EMOJIS_INGRESO;

  async function fetchDataInicial() {
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();

      const { data: bcvData } = await supabase.from('tasas_referencia').select('*').limit(1);
      if (bcvData && bcvData.length > 0) {
        setTasaBCV(parseFloat(bcvData[0].tasa_bcv));
        setNuevaTasaBCVInput(bcvData[0].tasa_bcv.toString());
        
        if (bcvData[0].updated_at) {
          const fecha = new Date(bcvData[0].updated_at);
          setFechaTasa(fecha.toLocaleString('es-VE', { 
            day: '2-digit', 
            month: '2-digit', 
            year: 'numeric', 
            hour: '2-digit', 
            minute: '2-digit',
            hour12: true 
          }));
        } else {
          setFechaTasa('Sin registro de fecha');
        }
      }

      const { data: p2pHist } = await supabase
      .from('cambios_p2p')
      .select('tasa_cambio')
      .order('created_at', { ascending: false })
      .limit(1);
    if (p2pHist?.[0]) setUltimaTasaP2P(parseFloat(p2pHist[0].tasa_cambio));

      // Cargar Categorías Dinámicas
      const { data: catsData } = await supabase.from('categorias_personalizadas').select('*');
      setCategoriasPersonalizadas(catsData || []);

      const { data: cuentasData = [] } = await supabase.from('cuentas').select('*').order('nombre', { ascending: true });
      setCuentas(cuentasData || []);
      
      if (cuentasData && cuentasData.length > 0) {
        const primeraCrypto = cuentasData.find(c => c.moneda === 'USDT');
        if (primeraCrypto && !cuentaFormulario) setCuentaFormulario(primeraCrypto.id);
        else if (!cuentaFormulario) setCuentaFormulario(cuentasData[0].id);

        const primeraVES = cuentasData.find(c => c.moneda === 'VES');
        if (primeraVES) setCuentaDestinoVES(primeraVES.id);
      }

      const { data: txData } = await supabase.from('transacciones').select('*').order('fecha', { ascending: false });
      setTransacciones(txData || []);

      if (txData && cuentasData) {
        const tasaActual = bcvData && bcvData.length > 0 ? parseFloat(bcvData[0].tasa_bcv) : 0;

        const patrimonioEnVivo = cuentasData.reduce((totalGlobal, cta) => {
          const saldoCta = txData.reduce((acc, tx) => {
            if (tx.cuenta_id === cta.id) {
              return tx.tipo === 'ingreso' ? acc + parseFloat(tx.monto) : acc - parseFloat(tx.monto);
            }
            if (tx.cuenta_destino_id === cta.id && tx.categoria === 'P2P') {
              if (cta.moneda === 'VES') {
                const bsMatch = tx.descripcion.match(/=>\s*([0-9.]+)\s*Bs/);
                if (bsMatch) return acc + parseFloat(bsMatch[1]);
              } else if (cta.moneda === 'USDT') {
                const usdtMatch = tx.descripcion.match(/=>\s*([0-9.]+)\s*USDT/);
                if (usdtMatch) return acc + parseFloat(usdtMatch[1]);
                return acc + (parseFloat(tx.equivalente_usdt) || 0);
              }
            }
            return acc;
          }, 0);

          if (cta.moneda === 'USDT') return totalGlobal + saldoCta;
          if (cta.moneda === 'VES' && tasaActual > 0) return totalGlobal + (saldoCta / tasaActual);
          return totalGlobal;
        }, 0);

        setBalanceGlobalUSDT(patrimonioEnVivo);
      }
    } catch (error) {
      console.error(error.message);
    } finally {
      setLoading(false);
    }
  }

  const ejecutarCalculoP2P = () => {
    const u = parseFloat(p2pUsdt);
    const t = parseFloat(p2pTasa);
    const b = parseFloat(p2pBs);

    if (!isNaN(u) && !isNaN(t) && t > 0) {
      setP2pBs((u * t).toFixed(2));
      return;
    }
    if (!isNaN(b) && !isNaN(t) && t > 0) {
      setP2pUsdt((b / t).toFixed(4));
      return;
    }
    if (!isNaN(b) && !isNaN(u) && u > 0) {
      setP2pTasa((b / u).toFixed(2));
      return;
    }
  };

  const handleSeleccionCategoria = (id) => {
    if (id === 'Otros') {
      setMostrarModalCategoria(true);
    } else {
      setCategoria(id);
    }
  };

  async function handleCrearCategoria(e) {
    e.preventDefault();
    if (!nuevoCatNombre.trim()) return;

    try {
      const { data: { user } } = await supabase.auth.getUser();
      const tipoDb = tipo === 'gasto' ? 'GASTO' : 'INGRESO';

      const { error } = await supabase.from('categorias_personalizadas').insert([{
        user_id: user.id,
        nombre: nuevoCatNombre.trim(),
        icono: nuevoCatIcono,
        tipo: tipoDb
      }]);

      if (error) throw error;

      setNuevoCatNombre('');
      setMostrarModalCategoria(false);
      await fetchDataInicial();
      setCategoria(nuevoCatNombre.trim());
    } catch (error) {
      alert(error.message);
    }
  }

  function triggerEliminarTx(id) {
    setConfirmacionModal({
      mostrar: true,
      mensaje: '¿Seguro que deseas eliminar esta transacción, bro? Se revertirá su saldo directamente en la billetera.',
      onConfirm: async () => {
        try {
          const { error } = await supabase.from('transacciones').delete().eq('id', id);
          if (error) throw error;
          setTxParaEditar(null);
          await fetchDataInicial();
        } catch (error) {
          alert(error.message);
        } finally {
          setConfirmacionModal(prev => ({ ...prev, mostrar: false }));
        }
      }
    });
  }

  // 🔄 NUEVA: Función intermedia para mapear la edición desde el componente Historial Financiero
  const handlePrepararEdicion = (tx) => {
    setTxParaEditar(tx);
    setEditMonto(tx.monto.toString());
    setEditDescripcion(tx.descripcion);
  };

  async function handleGuardarEdicionTx(e) {
    e.preventDefault();
    try {
      const valorMonto = parseFloat(editMonto);
      let equivalenteUsdt = valorMonto;

      if (txParaEditar.moneda === 'VES') {
        equivalenteUsdt = valorMonto / (tasaBCV || 40);
      } else if (txParaEditar.categoria === 'P2P') {
        equivalenteUsdt = valorMonto;
      }

      const { error = null } = await supabase.from('transacciones').update({
        monto: valorMonto,
        descripcion: editDescripcion,
        equivalente_usdt: equivalenteUsdt
      }).eq('id', txParaEditar.id);

      if (error) throw error;
      setTxParaEditar(null);
      fetchDataInicial();
    } catch (error) {
      alert(error.message);
    }
  }

  const transaccionesFiltradas = transacciones.filter(tx => {
    if (cuentaSeleccionada === 'global') return true;
    return tx.cuenta_id === cuentaSeleccionada || tx.cuenta_destino_id === cuentaSeleccionada;
  });

  const obtenerSaldoTarjetaActual = (idCuentaEspecifica = null) => {
    const targetId = idCuentaEspecifica || cuentaSeleccionada;
    if (targetId === 'global') return `$${balanceGlobalUSDT.toFixed(2)} USDT`;
    
    const cuenta = cuentas.find(c => c.id === targetId);
    if (!cuenta) return '0.00';
    
    const saldoCuenta = transacciones.reduce((acc, tx) => {
      if (tx.cuenta_id === cuenta.id) {
        return tx.tipo === 'ingreso' ? acc + parseFloat(tx.monto) : acc - parseFloat(tx.monto);
      }
      if (tx.cuenta_destino_id === cuenta.id && tx.categoria === 'P2P') {
        if (cuenta.moneda === 'VES') {
          const bsMatch = tx.descripcion.match(/=>\s*([0-9.]+)\s*Bs/);
          if (bsMatch) return acc + parseFloat(bsMatch[1]);
        } else if (cuenta.moneda === 'USDT') {
          const usdtMatch = tx.descripcion.match(/=>\s*([0-9.]+)\s*USDT/);
          if (usdtMatch) return acc + parseFloat(usdtMatch[1]);
          return acc + (parseFloat(tx.equivalente_usdt) || 0);
        }
      }
      return acc;
    }, 0);

    return cuenta.moneda === 'USDT' 
      ? `$${saldoCuenta.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT` 
      : `${saldoCuenta.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} VES`;
  };

  async function handleAddTransaction(e) {
    e.preventDefault();
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const hoyISO = new Date().toISOString().split('T')[0];
      const fechaFinal = fechaRegistro === hoyISO ? new Date() : new Date(fechaRegistro + 'T12:00:00');

      if (tipo === 'gasto' && categoria === 'P2P') {
        const u = parseFloat(p2pUsdt);
        const b = parseFloat(p2pBs);

        if (isNaN(u) || u <= 0 || isNaN(b) || b <= 0 || !cuentaDestinoVES) {
          alert('Ingresa el monto en USDT y en Bs, bro.');
          return false;
        }

        const tasaImplicita = b / u;
        const esVentaUsdt = p2pDireccion === 'USDT_A_VES';

        const { error: txOrigenError } = await supabase.from('transacciones').insert([{
          user_id: user.id,
          cuenta_id: cuentaFormulario,
          cuenta_destino_id: cuentaDestinoVES,
          descripcion: esVentaUsdt
            ? `Venta P2P (${tasaImplicita.toFixed(2)} Bs/$) => ${b.toFixed(2)} Bs`
            : `Compra P2P (${tasaImplicita.toFixed(2)} Bs/$) => ${u.toFixed(4)} USDT`,
          categoria: 'P2P',
          monto: esVentaUsdt ? Number(u.toFixed(4)) : Number(b.toFixed(2)),
          moneda: esVentaUsdt ? 'USDT' : 'VES',
          tipo: 'gasto',
          equivalente_usdt: Number(u.toFixed(4)),
          fecha: fechaFinal
        }]);
        if (txOrigenError) throw txOrigenError;

        await supabase.from('cambios_p2p').insert([{
          user_id: user.id,
          tasa_cambio: Number(tasaImplicita.toFixed(2)),
          descripcion: esVentaUsdt ? `Venta P2P: ${b.toFixed(2)} Bs` : `Compra P2P: ${u.toFixed(4)} USDT`
        }]);

        setP2pUsdt(''); setP2pBs('');
      } else {
        if (!monto) return false;
        const valorMonto = parseFloat(monto);
        const cuentaOrigenObj = cuentas.find(c => c.id === cuentaFormulario);
        let equivalenteUsdt = valorMonto;

        if (cuentaOrigenObj.moneda === 'VES') {
          if (tasaBCV === 0) {
            alert('Establece la tasa BCV primero.');
            return false;
          }
          equivalenteUsdt = valorMonto / tasaBCV;
        }

        const catObj = categoriesAMostrar.find(c => (c.id || c.nombre) === categoria);
        const nombreCategoriaLegible = catObj ? (catObj.label || catObj.nombre) : categoria;

        const { error } = await supabase.from('transacciones').insert([{
          user_id: user.id,
          cuenta_id: cuentaFormulario,
          descripcion: descripcion.trim() || nombreCategoriaLegible,
          categoria,
          monto: valorMonto,
          moneda: cuentaOrigenObj.moneda,
          tipo,
          equivalente_usdt: equivalenteUsdt,
          fecha: fechaFinal
        }]);
        if (error) throw error;
      }

      setDescripcion(''); setMonto('');
      await fetchDataInicial();
      return true;
    } catch (error) {
      alert(error.message);
      return false;
    }
  }

  async function handleActualizarBCV(e) {
    e.preventDefault();
    const { data: { user } } = await supabase.auth.getUser();
    const { data: exist } = await supabase.from('tasas_referencia').select('id').limit(1);
    let err;
    if (exist && exist.length > 0) {
      ({ error: err } = await supabase.from('tasas_referencia').update({ tasa_bcv: parseFloat(nuevaTasaBCVInput), updated_at: new Date() }).eq('id', exist[0].id));
    } else {
      ({ error: err } = await supabase.from('tasas_referencia').insert([{ user_id: user.id, tasa_bcv: parseFloat(nuevaTasaBCVInput) }]));
    }
    if (err) alert(err.message);
    setEditandoBCV(false); fetchDataInicial();
  }

  async function handleCreateCuenta(e) {
    e.preventDefault(); if (!nuevoNombreCuenta.trim()) return;
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from('cuentas').insert([{ user_id: user.id, nombre: nuevoNombreCuenta, moneda: nuevaMonedaCuenta }]);
    if (!error) { setNuevoNombreCuenta(''); fetchDataInicial(); }
  }

  function triggerDeleteCuenta(id, nombre) {
  setConfirmacionModal({
    mostrar: true,
    mensaje: `¿Seguro que deseas eliminar la billetera "${nombre}"?`,
    onConfirm: async () => {
      const { error } = await supabase.from('cuentas').delete().eq('id', id);
      if (error) alert('No se puede eliminar si tiene transacciones asociadas.');
      else fetchDataInicial();
      setConfirmacionModal(prev => ({ ...prev, mostrar: false }));
    }
  });
}

  return (
    <div className="min-h-screen bg-neutral-950 px-4 py-6 text-neutral-100 pb-28 select-none relative">
      
      {/* 🏛️ REFERENCIA BCV */}
      <div className="mb-4 bg-neutral-900/40 border border-neutral-800 rounded-xl p-3.5 text-xs flex flex-col space-y-2">
        <div className="flex justify-between items-center">
          <p className="text-neutral-400 font-medium">
            🏛️ Referencia BCV Oficial:{' '}
            <span className="text-white font-mono font-bold">
              {tasaBCV > 0 ? `${tasaBCV.toFixed(2)} Bs` : '0.00 Bs'}
            </span>
          </p>
          
          <div>
            {editandoBCV ? (
              <form onSubmit={handleActualizarBCV} className="flex items-center space-x-1">
                <input type="number" step="any" value={nuevaTasaBCVInput} onChange={(e) => setNuevaTasaBCVInput(e.target.value)} className="w-16 bg-neutral-950 border border-neutral-800 rounded px-1.5 py-0.5 text-center text-white font-mono text-xs focus:outline-none" />
                <button type="submit" className="bg-emerald-500 text-neutral-950 px-2 py-0.5 rounded font-bold text-[10px]">✔</button>
              </form>
            ) : (
              <button onClick={() => setEditandoBCV(true)} className="text-[10px] text-neutral-500 hover:text-neutral-300 transition underline font-semibold">Actualizar Tasa</button>
            )}
          </div>
        </div>

        {fechaTasa && (
          <p className="text-[9px] font-mono text-emerald-400/90 font-medium tracking-wide flex items-center">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5"></span>
            Último registro: {fechaTasa}
          </p>
        )}
      </div>

      {/* GESTOR BILLETERAS */}
      <div className="flex justify-between items-center mb-3 px-1">
        <p className="text-xs font-bold text-neutral-500 uppercase tracking-widest">Mis Billeteras</p>
        <button onClick={() => setMostrarGestorCuentas(!mostrarGestorCuentas)} className="text-xs font-semibold text-neutral-400 bg-neutral-900 border border-neutral-800 px-3 py-1 rounded-xl">
          {mostrarGestorCuentas ? '✖️ Cerrar' : '⚙️ Billeteras'}
        </button>
      </div>

      {mostrarGestorCuentas && (
        <div className="mb-4 rounded-2xl bg-neutral-900/90 border border-neutral-800 p-4 space-y-4">
          <form onSubmit={handleCreateCuenta} className="flex gap-2">
            <input type="text" required placeholder="Billetera" value={nuevoNombreCuenta} onChange={(e) => setNuevoNombreCuenta(e.target.value)} className="w-1/2 rounded-xl bg-neutral-950 border border-neutral-800 p-2.5 text-xs text-white focus:outline-none" />
            <select value={nuevaMonedaCuenta} onChange={(e) => setNuevaMonedaCuenta(e.target.value)} className="w-1/4 rounded-xl bg-neutral-950 border border-neutral-800 p-2.5 text-xs font-bold text-emerald-400 focus:outline-none">
              <option value="USDT">USDT</option>
              <option value="VES">VES</option>
            </select>
            <button type="submit" className="w-1/4 rounded-xl bg-emerald-500 text-neutral-950 text-xs font-bold">Añadir</button>
          </form>
          <div className="space-y-2">
            {cuentas.map(c => (
              <div key={c.id} className="flex justify-between items-center bg-neutral-950/40 p-2 rounded-xl border border-neutral-800/40">
                <span className="text-xs text-neutral-200">{c.nombre} ({c.moneda})</span>
                <button type="button" onClick={() => triggerDeleteCuenta(c.id, c.nombre)} className="text-xs text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20">Eliminar</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CAROUSEL HORIZONTAL BILLETERAS */}
      <div className="flex space-x-3 overflow-x-auto pb-4 scrollbar-none snap-x snap-mandatory">
        <div onClick={() => setCuentaSeleccionada('global')} className={`w-64 shrink-0 snap-center rounded-2xl p-5 border cursor-pointer ${cuentaSeleccionada === 'global' ? 'bg-gradient-to-br from-neutral-900 to-neutral-950 border-emerald-500/50 shadow-lg' : 'bg-neutral-900/60 border-neutral-800'}`}>
          <p className="text-xs font-bold text-emerald-400">Patrimonio Real</p>
          <h2 className="mt-4 text-2xl font-black font-mono">${balanceGlobalUSDT.toFixed(2)}</h2>
        </div>
        {cuentas.map((cta) => (
          <div key={cta.id} onClick={() => setCuentaSeleccionada(cta.id)} className={`w-64 shrink-0 snap-center rounded-2xl p-5 border cursor-pointer ${cuentaSeleccionada === cta.id ? 'bg-gradient-to-br from-neutral-900 to-neutral-950 border-emerald-500/50 shadow-lg' : 'bg-neutral-900/60 border-neutral-800'}`}>
            <p className="text-xs font-bold text-neutral-300">{cta.nombre}</p>
            <h2 className="mt-4 text-2xl font-black font-mono">{obtenerSaldoTarjetaActual(cta.id)}</h2>
          </div>
        ))}
      </div>

      {/* 📊 INTERRUPTOR DEL MODULO DE HISTORIAL DIARIO */}
      <div className="space-y-2 mt-2">
        <button
          type="button"
          onClick={() => setMostrarHistorialAvanzado(true)}
          className="text-xs font-bold text-neutral-500 hover:text-emerald-400 uppercase tracking-widest pl-1 transition flex items-center space-x-1 focus:outline-none active:scale-95"
        >
          <span>📋 Historial</span>
          <span className="text-[10px] text-neutral-600 font-sans font-normal ml-1">➔ Ver detalles</span>
        </button>

        <HistorialFinanciero 
          transacciones={transaccionesFiltradas} 
          tasaBCVActual={tasaBCV} 
          categorias={[
            ...CATEGORIAS_ESTATICAS.gasto,
            ...CATEGORIAS_ESTATICAS.ingreso,
            ...categoriasPersonalizadas
          ]}
          soloHoy={true}
          onEditar={(tx) => {
            setVolviendoDeAuditoria(false);
            handlePrepararEdicion(tx);
          }}
          onEliminar={triggerEliminarTx}
        />
      </div>

      {/* ➕ BOTÓN FLOTANTE PARA FORMULARIO MODAL */}
      <button
        type="button"
        onClick={() => setMostrarModalFormulario(true)}
        className="fixed bottom-24 right-6 z-40 w-13 h-13 rounded-full bg-emerald-500 text-neutral-950 flex items-center justify-center text-2xl font-bold shadow-2xl shadow-emerald-500/30 transition-all hover:scale-110 active:scale-90 hover:bg-emerald-400 focus:outline-none"
      >
        ＋
      </button>

      {/* MODAL DEL FORMULARIO DE ACCIONES REFACTORIZADO */}
      <FormularioTransaccionModal
        isOpen={mostrarModalFormulario}
        onClose={() => setMostrarModalFormulario(false)}
        cuentas={cuentas}
        tasaBCV={tasaBCV}
        ultimaTasaP2P={ultimaTasaP2P}
        categoriesAMostrar={categoriesAMostrar}
        emojisParaPintar={emojisParaPintar}
        tipo={tipo}
        setTipo={setTipo}
        categoria={categoria}
        setCategoria={setCategoria}
        handleSeleccionCategoria={handleSeleccionCategoria}
        cuentaFormulario={cuentaFormulario}
        setCuentaFormulario={setCuentaFormulario}
        descripcion={descripcion}
        setDescripcion={setDescripcion}
        monto={monto}
        setMonto={setMonto}
        p2pDireccion={p2pDireccion}
        setP2pDireccion={setP2pDireccion}
        p2pUsdt={p2pUsdt}
        setP2pUsdt={setP2pUsdt}
        p2pTasa={p2pTasa}
        setP2pTasa={setP2pTasa}
        p2pBs={p2pBs}
        setP2pBs={setP2pBs}
        ejecutarCalculoP2P={ejecutarCalculoP2P}
        cuentaDestinoVES={cuentaDestinoVES}
        setCuentaDestinoVES={setCuentaDestinoVES}
        fechaRegistro={fechaRegistro}         
        setFechaRegistro={setFechaRegistro}   
        handleAddTransaction={handleAddTransaction}
      />

      {/* MODAL FULLSCREEN: HISTORIAL DE AUDITORÍA AVANZADO */}
      {mostrarHistorialAvanzado && (
        <div className="fixed inset-0 z-[120] bg-neutral-950 px-4 py-6 overflow-y-auto select-none animate-fadeIn">
          <div className="flex justify-between items-center mb-6 border-b border-neutral-900 pb-3">
            <h2 className="text-sm font-black text-white uppercase tracking-wider font-mono">
              Auditoría de Transacciones
            </h2>
            <button
              type="button"
              onClick={() => setMostrarHistorialAvanzado(false)}
              className="text-xs font-bold text-rose-400 bg-rose-500/10 border border-rose-500/20 px-3 py-1 rounded-xl active:scale-95 transition"
            >
              ✖ Cerrar
            </button>
          </div>

          <HistorialFinanciero 
            transacciones={transaccionesFiltradas} 
            tasaBCVActual={tasaBCV} 
            categorias={categoriesAMostrar}
            soloHoy={false}
            onEditar={(tx) => {
              setVolviendoDeAuditoria(true);
              setMostrarHistorialAvanzado(false);
              handlePrepararEdicion(tx);
            }}
            onEliminar={triggerEliminarTx}
          />
        </div>
      )}

      {/* MODAL: CREAR CATEGORÍA PERSONALIZADA */}
      {mostrarModalCategoria && (
        <div className="fixed inset-0 z-[250] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 w-full max-w-sm space-y-4">
            <h3 className="text-sm font-black text-white uppercase tracking-wider">
              Añadir Categoría ({tipo === 'gasto' ? 'Gasto' : 'Ingreso'})
            </h3>
            <form onSubmit={handleCrearCategoria} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-neutral-500 uppercase mb-1">Nombre</label>
                <input type="text" required value={nuevoCatNombre} onChange={(e) => setNuevoCatNombre(e.target.value)} className="w-full bg-neutral-950 border border-neutral-800 rounded-xl p-3 text-xs text-white focus:outline-none" placeholder="Ej: Gimnasio, Repuestos" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-neutral-500 uppercase mb-2">Selecciona Icono</label>
                <div className="grid grid-cols-7 gap-2 max-h-28 overflow-y-auto p-1.5 bg-neutral-950 rounded-xl border border-neutral-800/60">
                  {emojisParaPintar.map(emoji => (
                    <button key={emoji} type="button" onClick={() => { setNuevoCatIcono(emoji); setMostrarInputEmojiNativo(false); }} className={`p-2 rounded-lg text-md transition ${nuevoCatIcono === emoji ? 'bg-emerald-500/20 border border-emerald-500' : 'bg-transparent border border-transparent'}`}>{emoji}</button>
                  ))}
                  {/* Botón + para teclado nativo */}
                  <button
                    type="button"
                    onClick={() => setMostrarInputEmojiNativo(!mostrarInputEmojiNativo)}
                    className={`p-2 rounded-lg text-xs font-black transition border ${mostrarInputEmojiNativo ? 'bg-emerald-500 text-neutral-950 border-emerald-400' : 'bg-neutral-900 text-emerald-400 border-neutral-800'}`}
                  >
                    ＋
                  </button>
                </div>

                {mostrarInputEmojiNativo && (
                  <div className="mt-2 flex items-center justify-between bg-neutral-950 border border-emerald-500/40 rounded-xl px-3 py-2">
                    <span className="text-[10px] text-neutral-400 font-medium">Pega o escribe un emoji de tu teclado:</span>
                    <input
                      type="text"
                      autoFocus
                      value={nuevoCatIcono}
                      onChange={(e) => {
                        // Toma el último carácter/emoji ingresado
                        const chars = Array.from(e.target.value);
                        if (chars.length > 0) setNuevoCatIcono(chars[chars.length - 1]);
                      }}
                      className="w-12 bg-neutral-900 border border-neutral-800 rounded-lg p-1 text-center text-lg focus:outline-none"
                    />
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2">
                <button type="button" onClick={() => setMostrarModalCategoria(false)} className="bg-neutral-950 border border-neutral-800 rounded-xl p-2.5 text-xs font-bold text-neutral-400">Cancelar</button>
                <button type="submit" className="bg-emerald-500 text-neutral-950 rounded-xl p-2.5 text-xs font-bold">Crear Categoria</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDITAR / ELIMINAR TRANSACCIÓN COPIADO POR RESPALDO */}
      {txParaEditar && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 w-full max-w-sm space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-black text-white uppercase tracking-wider">Modificar Movimiento</h3>
              <button type="button" onClick={() => triggerEliminarTx(txParaEditar.id)} className="bg-rose-500/10 text-rose-400 border border-rose-500/20 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider">🗑️ Eliminar Movimiento</button>
            </div>
            <form onSubmit={handleGuardarEdicionTx} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-neutral-500 uppercase mb-1">Concepto / Nota</label>
                <input type="text" required value={editDescripcion} onChange={(e) => setEditDescripcion(e.target.value)} className="w-full bg-neutral-950 border border-neutral-800 rounded-xl p-3 text-xs text-white focus:outline-none" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-neutral-500 uppercase mb-1">Monto ({txParaEditar.moneda})</label>
                <input type="number" step="any" required value={editMonto} onChange={(e) => setEditMonto(e.target.value)} className="w-full bg-neutral-950 border border-neutral-800 rounded-xl p-3 text-xs text-white font-mono focus:outline-none" />
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2">
                <button 
                  type="button" 
                  onClick={() => {
                    setTxParaEditar(null);
                    if (volviendoDeAuditoria) {
                      setMostrarHistorialAvanzado(true);
                      setVolviendoDeAuditoria(false);
                    }
                  }} 
                  className="bg-neutral-950 border border-neutral-800 rounded-xl p-2.5 text-xs font-bold text-neutral-400"
                >
                  Cerrar
                </button>
                <button type="submit" className="bg-emerald-500 text-neutral-950 rounded-xl p-2.5 text-xs font-bold">Guardar Cambios</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIRMACIÓN CUSTOM */}
      {confirmacionModal.mostrar && (
        <div className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 w-full max-w-xs space-y-4 shadow-xl">
            <div className="space-y-1 text-center">
              <span className="text-xl">⚠️</span>
              <h3 className="text-xs font-mono font-bold text-neutral-400 uppercase tracking-wider">Confirmar Acción</h3>
              <p className="text-[11px] text-neutral-300 font-medium leading-relaxed pt-1">
                {confirmacionModal.mensaje}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button 
                type="button" 
                onClick={() => setConfirmacionModal(prev => ({ ...prev, mostrar: false }))} 
                className="bg-neutral-950 border border-neutral-800 rounded-xl py-2 text-xs font-bold text-neutral-400 active:scale-[0.97] transition"
              >
                Cancelar
              </button>
              <button 
                type="button" 
                onClick={confirmacionModal.onConfirm} 
                className="bg-rose-500 text-white rounded-xl py-2 text-xs font-bold active:scale-[0.97] transition shadow-md shadow-rose-500/10"
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
