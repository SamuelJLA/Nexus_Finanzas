import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabaseClient';

export default function HoyDashboard({ onAbrirModalGasto, onIrA }) {
  const [loading, setLoading] = useState(true);
  const [balanceUSDT, setBalanceUSDT] = useState(0);
  const [tasaBCV, setTasaBCV] = useState(0);
  const [gastoHoyUSDT, setGastoHoyUSDT] = useState(0);

  const [habitos, setHabitos] = useState([]);
  const [completadosHoy, setCompletadosHoy] = useState([]);
  const [tareasUrgentes, setTareasUrgentes] = useState([]);
  const [nuevaTareaRapida, setNuevaTareaRapida] = useState('');

  const hoyISO = new Date().toISOString().split('T')[0];

  useEffect(() => {
    cargarResumenDiario();
  }, []);

  async function cargarResumenDiario() {
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // 1. Finanzas Rápidas (Saldo Global + Gasto de Hoy + BCV)
      const [{ data: bcvData }, { data: txData }] = await Promise.all([
        supabase.from('tasas_referencia').select('tasa_bcv').limit(1),
        supabase.from('transacciones').select('tipo, categoria, equivalente_usdt, fecha, created_at')
      ]);

      if (bcvData?.[0]) setTasaBCV(parseFloat(bcvData[0].tasa_bcv));

      if (txData) {
        const hoyStr = new Date().toDateString();
        let saldo = 0;
        let gastadoHoy = 0;

        txData.forEach(tx => {
          if (tx.categoria === 'P2P') return;
          const val = parseFloat(tx.equivalente_usdt) || 0;
          if (tx.tipo === 'ingreso') saldo += val;
          else {
            saldo -= val;
            if (new Date(tx.fecha || tx.created_at).toDateString() === hoyStr) {
              gastadoHoy += val;
            }
          }
        });

        setBalanceUSDT(saldo);
        setGastoHoyUSDT(gastadoHoy);
      }

      // 2. Hábitos Activos + Check de Hoy
      const [{ data: habitosData }, { data: histData }] = await Promise.all([
        supabase.from('habitos').select('*').eq('activo', true).order('created_at', { ascending: true }),
        supabase.from('historial_habitos').select('habito_id').eq('fecha', hoyISO).eq('completado', true)
      ]);

      setHabitos(habitosData || []);
      setCompletadosHoy(histData?.map(h => h.habito_id) || []);

      // 3. Top Tareas Pendientes (Ordenadas por Prioridad Real)
      const { data: tareasData } = await supabase
        .from('tareas')
        .select('id, titulo, prioridad, completada')
        .eq('completada', false);

      const pesoPrioridad = { ALTA: 1, MEDIA: 2, BAJA: 3 };
      const ordenadas = (tareasData || [])
        .sort((a, b) => (pesoPrioridad[a.prioridad] || 9) - (pesoPrioridad[b.prioridad] || 9))
        .slice(0, 4);

      setTareasUrgentes(ordenadas);
    } catch (error) {
      console.error('Error cargando vista Hoy:', error.message);
    } finally {
      setLoading(false);
    }
  }

  async function toggleHabitoHoy(habitoId) {
    const yaHecho = completadosHoy.includes(habitoId);
    setCompletadosHoy(prev => yaHecho ? prev.filter(id => id !== habitoId) : [...prev, habitoId]);

    const { data: { user } } = await supabase.auth.getUser();
    if (yaHecho) {
      await supabase.from('historial_habitos').delete().eq('user_id', user.id).eq('habito_id', habitoId).eq('fecha', hoyISO);
    } else {
      await supabase.from('historial_habitos').delete().eq('user_id', user.id).eq('habito_id', habitoId).eq('fecha', hoyISO);
      await supabase.from('historial_habitos').insert([{ user_id: user.id, habito_id: habitoId, fecha: hoyISO, completado: true }]);
    }
  }

  async function completarTareaRapida(id) {
    setTareasUrgentes(prev => prev.filter(t => t.id !== id));
    await supabase.from('tareas').update({ completada: true }).eq('id', id);
  }

  async function crearTareaAlVuelo(e) {
    e.preventDefault();
    if (!nuevaTareaRapida.trim()) return;
    const { data: { user } } = await supabase.auth.getUser();
    const { data } = await supabase.from('tareas').insert([{
      user_id: user.id,
      titulo: nuevaTareaRapida.trim(),
      prioridad: 'ALTA',
      completada: false
    }]).select();

    if (data?.[0]) {
      setTareasUrgentes(prev => [data[0], ...prev].slice(0, 4));
      setNuevaTareaRapida('');
    }
  }

  const porcentajeHabitos = habitos.length > 0 ? Math.round((completadosHoy.length / habitos.length) * 100) : 0;

  if (loading) {
    return (
      <div className="flex flex-col h-[80vh] items-center justify-center bg-neutral-950 px-6 select-none">
        <div className="h-9 w-9 rounded-full border-2 border-neutral-800 border-t-emerald-500 animate-spin mb-3"></div>
        <p className="text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-neutral-500">SINCRONIZANDO DÍA</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-950 px-4 py-4 text-neutral-100 pb-28 space-y-5 select-none">
      
      {/* SALUDO Y FECHA */}
      <div className="flex justify-between items-end">
        <div>
          <p className="text-[10px] font-mono font-bold text-emerald-400 uppercase tracking-widest">
            {new Date().toLocaleDateString('es-VE', { weekday: 'long', day: 'numeric', month: 'short' })}
          </p>
          <h1 className="text-xl font-black text-white tracking-tight">Centro de Mando</h1>
        </div>
        {tasaBCV > 0 && (
          <span className="text-[10px] font-mono bg-neutral-900 border border-neutral-800 px-2.5 py-1 rounded-xl text-neutral-400">
            BCV: <strong className="text-white">{tasaBCV.toFixed(2)}</strong>
          </span>
        )}
      </div>

      {/* TARJETA PULSO FINANCIERO */}
      <div 
        onClick={() => onIrA('finanzas')}
        className="bg-gradient-to-br from-neutral-900 to-neutral-950 border border-neutral-800/80 rounded-2xl p-4 flex justify-between items-center cursor-pointer active:scale-[0.99] transition"
      >
        <div>
          <p className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider">Patrimonio Disponible</p>
          <p className="text-2xl font-black font-mono text-white mt-0.5">${balanceUSDT.toFixed(2)}</p>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider">Gasto Hoy</p>
          <p className={`text-sm font-mono font-bold mt-1 ${gastoHoyUSDT > 0 ? 'text-rose-400' : 'text-neutral-400'}`}>
            -${gastoHoyUSDT.toFixed(2)}
          </p>
        </div>
      </div>

      {/* BLOQUE DE DISCIPLINA DIARIA (1-TAP) */}
      <div className="space-y-2.5">
        <div className="flex justify-between items-center px-1">
          <p className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Rutinas de Hoy</p>
          <span className="text-xs font-mono font-black text-emerald-400">{porcentajeHabitos}%</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {habitos.map(h => {
            const hecho = completadosHoy.includes(h.id);
            return (
              <button
                key={h.id}
                type="button"
                onClick={() => toggleHabitoHoy(h.id)}
                className={`p-3 rounded-2xl border text-left flex items-center space-x-2.5 transition-all active:scale-95 ${
                  hecho
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-neutral-900/60 border-neutral-800/80 text-neutral-300'
                }`}
              >
                <span className="text-lg shrink-0">{hecho ? '✅' : h.icono}</span>
                <span className={`text-xs font-bold truncate ${hecho ? 'line-through opacity-75' : ''}`}>
                  {h.nombre}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TOP PRIORIDADES DEL DÍA */}
      <div className="space-y-2.5">
        <div className="flex justify-between items-center px-1">
          <p className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Foco Inmediato</p>
          <button onClick={() => onIrA('tareas')} className="text-[10px] font-bold text-emerald-400">Ver todas →</button>
        </div>

        <form onSubmit={crearTareaAlVuelo} className="flex gap-2">
          <input
            type="text"
            placeholder="+ Acción rápida para hoy..."
            value={nuevaTareaRapida}
            onChange={(e) => setNuevaTareaRapida(e.target.value)}
            className="flex-1 bg-neutral-900 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white placeholder-neutral-600 focus:border-emerald-500/50 focus:outline-none"
          />
          {nuevaTareaRapida.trim() && (
            <button type="submit" className="bg-emerald-500 text-neutral-950 font-black text-xs px-3 rounded-xl">
              ⚡
            </button>
          )}
        </form>

        <div className="space-y-2">
          {tareasUrgentes.length === 0 ? (
            <p className="text-[11px] font-mono text-neutral-600 text-center py-4 bg-neutral-900/30 rounded-xl border border-neutral-900">
              ✔ Bandeja despejada. Buen trabajo.
            </p>
          ) : (
            tareasUrgentes.map(t => (
              <div
                key={t.id}
                onClick={() => completarTareaRapida(t.id)}
                className="p-3 rounded-xl bg-neutral-900/70 border border-neutral-800/70 flex items-center justify-between cursor-pointer active:scale-[0.98] transition"
              >
                <div className="flex items-center space-x-3 min-w-0">
                  <div className="w-4 h-4 rounded-full border border-neutral-600 shrink-0" />
                  <p className="text-xs font-medium text-neutral-200 truncate">{t.titulo}</p>
                </div>
                <span className={`text-[8px] font-black px-1.5 py-0.5 rounded shrink-0 ml-2 ${
                  t.prioridad === 'ALTA' ? 'bg-rose-500/10 text-rose-400' : 'bg-yellow-500/10 text-yellow-400'
                }`}>
                  {t.prioridad}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* BOTÓN FLOTANTE PARA GASTO RÁPIDO DESDE "HOY" */}
      <button
        type="button"
        onClick={onAbrirModalGasto}
        className="fixed bottom-20 right-5 z-40 px-4 h-12 rounded-full bg-emerald-500 text-neutral-950 flex items-center space-x-1.5 text-xs font-mono font-black shadow-2xl shadow-emerald-500/30 hover:bg-emerald-400 active:scale-95 transition"
      >
        <span className="text-lg">＋</span>
        <span>MOVIMIENTO</span>
      </button>
    </div>
  );
}