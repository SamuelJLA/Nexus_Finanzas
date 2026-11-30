import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabaseClient';

export default function MetasDashboard() {
  const [loading, setLoading] = useState(true);
  const [metas, setMetas] = useState([]);
  const [habitos, setHabitos] = useState([]);

  // Estados Formulario Nueva / Editar Meta
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [tipoMedicion, setTipoMedicion] = useState('TAREAS');
  
  // ◄ CORREGIDO: Ahora manejamos un array de IDs seleccionados
  const [habitosVinculados, setHabitosVinculados] = useState([]); 
  const [diasObjetivo, setDiasObjetivo] = useState(21);

  // UX Estados Modales y Edición
  const [mostrarForm, setMostrarForm] = useState(false);
  const [metaParaEditar, setMetaParaEditar] = useState(null);

  // Estado para Modal de Confirmación Custom
  const [confirmacionModal, setConfirmacionModal] = useState({
    mostrar: false,
    mensaje: '',
    onConfirm: null
  });

  useEffect(() => {
    fetchMetasYEcosistema();
  }, []);

  async function fetchMetasYEcosistema() {
    try {
      setLoading(true);
      const { data: authData } = await supabase.auth.getUser();
      if (!authData?.user) return;

      // 1. Traer hábitos activos
      const { data: habitosData } = await supabase.from('habitos').select('id, nombre').eq('activo', true);
      setHabitos(habitosData || []);

      // 2. Traer metas de Supabase
      const { data: metasData } = await supabase.from('metas').select('*').order('created_at', { ascending: false });
      
      // 3. Traer datos de progreso relacionales
      const { data: todasLasTareas } = await supabase.from('tareas').select('id, meta_id, completada');
      const { data: todoElHistorialHabitos } = await supabase.from('historial_habitos').select('habito_id, completado').eq('completado', true);

      // 4. Inyectar cálculos de progreso dinámicos (SOPORTE MULTI-HÁBITO)
      const metasCalculadas = (metasData || []).map(meta => {
        let progreso = 0;

        if (meta.tipo_medicion === 'TAREAS') {
          const tareasDeMeta = todasLasTareas?.filter(t => t.meta_id === meta.id) || [];
          const completadas = tareasDeMeta.filter(t => t.completada).length;
          progreso = tareasDeMeta.length > 0 ? Math.round((completadas / tareasDeMeta.length) * 100) : 0;
        } else if (meta.tipo_medicion === 'HABITOS') {
          // ◄ NUEVA LÓGICA MULTI-HÁBITO
          let idsArray = [];
          try {
            // Si viene como array JSON o texto formateado
            idsArray = typeof meta.habito_vinculado_id === 'string' 
              ? JSON.parse(meta.habito_vinculado_id) 
              : (meta.habito_vinculado_id || []);
          } catch (e) {
            // Respaldar si era un ID único viejo (String clásico)
            if (meta.habito_vinculado_id) idsArray = [meta.habito_vinculado_id];
          }

          if (idsArray.length > 0) {
            let totalDiasLogradosSuma = 0;
            // Evaluamos los días acumulados de cada hábito vinculado
            idsArray.forEach(habitoId => {
              const diasLogrados = todoElHistorialHabitos?.filter(h => h.habito_id === habitoId).length || 0;
              totalDiasLogradosSuma += diasLogrados;
            });

            // El objetivo total es (Días Objetivo × Número de Hábitos)
            const objetivoTotalCombo = (meta.dias_objetivo_habito || 21) * idsArray.length;
            progreso = Math.min(100, Math.round((totalDiasLogradosSuma / objetivoTotalCombo) * 100));
          } else {
            progreso = 0;
          }
        }

        return { ...meta, progreso };
      });

      setMetas(metasCalculadas);
    } catch (error) {
      console.error("Error cargando metas dashboards:", error.message);
    } finally {
      setLoading(false);
    }
  }

  // --- MANEJADOR DE SELECCIÓN DE CHECKBOXES PARA HÁBITOS ---
  function handleToggleCheckboxHabito(id) {
    if (habitosVinculados.includes(id)) {
      setHabitosVinculados(prev => prev.filter(item => item !== id));
    } else {
      setHabitosVinculados(prev => [...prev, id]);
    }
  }

  // --- CONTROL FORMULARIO: CREAR O ACTUALIZAR ---
  async function handleSaveMeta(e) {
    e.preventDefault();
    if (!titulo.trim()) return;

    try {
      // Parseamos los hábitos seleccionados a string JSON para guardarlo en una sola columna
      const habitoValorGuardar = tipoMedicion === 'HABITOS' ? JSON.stringify(habitosVinculados) : null;

      if (metaParaEditar) {
        const metaActualizada = {
          titulo: titulo.trim(),
          descripcion: descripcion.trim(),
          tipo_medicion: tipoMedicion,
          habito_vinculado_id: habitoValorGuardar,
          dias_objetivo_habito: tipoMedicion === 'HABITOS' ? parseInt(diasObjetivo) : null
        };

        const { error } = await supabase
          .from('metas')
          .update(metaActualizada)
          .eq('id', metaParaEditar.id);

        if (error) throw error;
        setMetaParaEditar(null);
      } else {
        const { data: authData } = await supabase.auth.getUser();
        const nuevaMeta = {
          user_id: authData.user.id,
          titulo: titulo.trim(),
          descripcion: descripcion.trim(),
          tipo_medicion: tipoMedicion,
          habito_vinculado_id: habitoValorGuardar,
          dias_objetivo_habito: tipoMedicion === 'HABITOS' ? parseInt(diasObjetivo) : null,
          completada: false
        };

        const { error } = await supabase.from('metas').insert([nuevaMeta]);
        if (error) throw error;
      }

      setTitulo(''); 
      setDescripcion(''); 
      setHabitosVinculados([]);
      setMostrarForm(false);
      fetchMetasYEcosistema();
    } catch (error) {
      alert(error.message);
    }
  }

  // --- PASAR DATOS AL FORMULARIO PARA EDITAR ---
  function iniciarEdicionMeta(meta) {
    setMetaParaEditar(meta);
    setTitulo(meta.titulo || '');
    setDescripcion(meta.descripcion || '');
    setTipoMedicion(meta.tipo_medicion || 'TAREAS');
    setDiasObjetivo(meta.dias_objetivo_habito || 21);

    // Recuperamos los hábitos vinculados de forma segura
    let inicializarHabitos = [];
    if (meta.tipo_medicion === 'HABITOS' && meta.habito_vinculado_id) {
      try {
        inicializarHabitos = JSON.parse(meta.habito_vinculado_id);
      } catch (e) {
        inicializarHabitos = [meta.habito_vinculado_id]; // Fallback por si hay un ID clásico viejo
      }
    }
    setHabitosVinculados(Array.isArray(inicializarHabitos) ? inicializarHabitos : []);
    setMostrarForm(true);
  }

  function triggerEliminarMeta(id) {
    setConfirmacionModal({
      mostrar: true,
      mensaje: '¿Quieres eliminar esta meta estratégica, bro? Se desvinculará del panel y se borrarán sus dependencias directas.',
      onConfirm: async () => {
        try {
          const { error } = await supabase.from('metas').delete().eq('id', id);
          if (error) throw error;
          
          setMetaParaEditar(null);
          setTitulo(''); 
          setDescripcion(''); 
          setHabitosVinculados([]);
          setMostrarForm(false);
          fetchMetasYEcosistema();
        } catch (error) {
          alert(error.message);
        } finally {
          setConfirmacionModal(prev => ({ ...prev, mostrar: false }));
        }
      }
    });
  }

  async function handleCerrarMeta(id) {
    await supabase.from('metas').update({ completada: true }).eq('id', id);
    fetchMetasYEcosistema();
  }

  if (loading) {
    return (
      <div className="flex flex-col h-screen items-center justify-center bg-neutral-950 px-6 select-none">
        <div className="relative flex items-center justify-center h-16 w-16 mb-4">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500/10 opacity-75"></span>
          <div className="h-10 w-10 rounded-full border-2 border-neutral-800 border-t-emerald-500 animate-spin"></div>
          <div className="absolute h-2 w-2 rounded-full bg-emerald-400 shadow-md shadow-emerald-500/50"></div>
        </div>
        <div className="text-center space-y-1">
          <p className="text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-neutral-400 animate-pulse">RENDERIZANDO OBJETIVOS</p>
          <p className="text-[9px] font-mono font-semibold tracking-wider text-neutral-600 uppercase">💎 Compilando visión</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-950 px-4 py-6 text-neutral-100 pb-24 select-none">
      
      {/* CABECERA */}
      <div className="mb-5 flex justify-between items-center">
        <div>
          <p className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest">Planificación Macro</p>
          <h1 className="text-xl font-black text-white">Objetivos Estratégicos</h1>
        </div>
        <button 
          onClick={() => {
            if (mostrarForm) {
              setMetaParaEditar(null);
              setTitulo('');
              setDescripcion('');
              setHabitosVinculados([]);
            }
            setMostrarForm(!mostrarForm);
          }} 
          className="text-xs font-bold text-emerald-400 bg-neutral-900 border border-neutral-800 px-3 py-1.5 rounded-xl transition active:scale-95"
        >
          {mostrarForm ? '✖️ Cerrar' : '＋ Nueva Meta'}
        </button>
      </div>

      {/* FORMULARIO DINÁMICO (CREAR / EDITAR) */}
      {mostrarForm && (
        <div className="mb-5 rounded-2xl bg-neutral-900 p-4 border border-neutral-800 space-y-3">
          <div className="flex justify-between items-center">
            <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider">
              {metaParaEditar ? '🛠️ Modificar Objetivo' : 'Fijar Nuevo Objetivo'}
            </p>
            {metaParaEditar && (
              <button 
                type="button" 
                onClick={() => triggerEliminarMeta(metaParaEditar.id)}
                className="bg-rose-500/10 text-rose-400 border border-rose-500/20 px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider active:scale-95 transition"
              >
                🗑️ Eliminar Meta
              </button>
            )}
          </div>

          <form onSubmit={handleSaveMeta} className="space-y-3">
            <input type="text" required placeholder="Título (Ej: Primera Fase Inglés)" value={titulo} onChange={(e) => setTitulo(e.target.value)} className="w-full rounded-xl bg-neutral-950 border border-neutral-800 p-2.5 text-xs text-white focus:outline-none focus:border-emerald-500" />
            <input type="text" placeholder="Breve descripción" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} className="w-full rounded-xl bg-neutral-950 border border-neutral-800 p-2.5 text-xs text-white focus:outline-none focus:border-emerald-500" />
            
            <div className="flex items-center justify-between bg-neutral-950 px-2.5 py-1.5 rounded-xl border border-neutral-800/40 text-xs">
              <span className="text-neutral-400 font-bold uppercase text-[10px]">Medición por:</span>
              <select value={tipoMedicion} onChange={(e) => setTipoMedicion(e.target.value)} className="bg-neutral-900 border border-neutral-800 rounded-lg p-1 font-bold text-emerald-400 focus:outline-none">
                <option value="TAREAS">📋 Bloque de Tareas</option>
                <option value="HABITOS">🔥 Combo de Hábitos</option>
              </select>
            </div>

            {/* ◄ INTERFAZ MEJORADA: SELECTOR DE MÚLTIPLES HÁBITOS */}
            {tipoMedicion === 'HABITOS' && (
              <div className="p-3 bg-neutral-950 rounded-xl border border-neutral-800/40 space-y-3 text-xs">
                <div>
                  <label className="block text-[9px] text-neutral-500 font-bold mb-1.5 uppercase tracking-wider">Selecciona uno o más hábitos vinculados:</label>
                  <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                    {habitos.map(h => {
                      const estaChequeado = habitosVinculados.includes(h.id);
                      return (
                        <div 
                          key={h.id} 
                          onClick={() => handleToggleCheckboxHabito(h.id)}
                          className={`flex items-center space-x-2.5 p-2 rounded-xl border cursor-pointer transition ${
                            estaChequeado 
                              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' 
                              : 'bg-neutral-900/40 border-neutral-800/60 text-neutral-400'
                          }`}
                        >
                          <div className={`w-4 h-4 rounded border flex items-center justify-center text-[9px] ${estaChequeado ? 'bg-emerald-500 border-emerald-500 text-neutral-950 font-black' : 'border-neutral-700'}`}>
                            {estaChequeado && '✓'}
                          </div>
                          <span className="text-xs font-medium">{h.nombre}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <label className="block text-[9px] text-neutral-500 font-bold mb-1 uppercase tracking-wider">Días Racha por Hábito</label>
                  <input type="number" value={diasObjetivo} onChange={(e) => setDiasObjetivo(e.target.value)} className="w-full bg-neutral-900 border border-neutral-800 rounded-lg p-2 text-center text-white font-mono font-bold focus:outline-none focus:border-emerald-500" />
                </div>
              </div>
            )}

            <div className="grid grid-cols-4 gap-2 pt-1">
              {metaParaEditar && (
                <button 
                  type="button" 
                  onClick={() => { setMetaParaEditar(null); setTitulo(''); setDescripcion(''); setHabitosVinculados([]); setMostrarForm(false); }} 
                  className="col-span-1 rounded-xl bg-neutral-950 border border-neutral-800 text-xs font-bold text-neutral-400 transition active:scale-95"
                >
                  Cerrar
                </button>
              )}
              <button type="submit" className={`rounded-xl text-neutral-950 text-xs font-bold p-2.5 transition active:scale-[0.98] ${metaParaEditar ? 'col-span-3 bg-amber-400' : 'col-span-4 bg-emerald-500'}`}>
                {metaParaEditar ? 'Guardar Cambios Métricos 🛠️' : 'Fijar Objetivo Estratégico 🎯'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* LISTADO */}
      <p className="text-xs font-bold text-neutral-500 uppercase tracking-widest mb-3 px-1">Líneas Estratégicas Activas</p>
      
      <div className="space-y-3">
        {metas.length === 0 ? (
          <p className="text-xs text-neutral-500 text-center py-8">No tienes metas fijadas en este trimestre, bro.</p>
        ) : (
          metas.map((m) => (
            <div key={m.id} className={`p-4 rounded-2xl bg-gradient-to-br from-neutral-900 to-neutral-950 border border-neutral-900/60 transition ${m.completada ? 'opacity-60' : ''}`}>
              <div className="flex justify-between items-start mb-2">
                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className="text-xs font-bold text-white uppercase tracking-tight">{m.titulo}</h3>
                    <span 
                      onClick={() => iniciarEdicionMeta(m)}
                      className="text-[9px] text-neutral-500 uppercase font-mono font-bold px-1.5 py-0.5 rounded bg-neutral-950 border border-neutral-800/60 cursor-pointer hover:text-neutral-300 transition"
                    >
                      ✏️ Editar
                    </span>
                  </div>
                  <p className="text-[10px] text-neutral-500 font-medium mt-1">{m.descripcion}</p>
                </div>
                <span className="text-xs font-mono font-black text-emerald-400 bg-neutral-950 px-2 py-0.5 rounded-lg border border-neutral-800">
                  {m.progreso}%
                </span>
              </div>

              <div className="w-full bg-neutral-950 h-2 rounded-full overflow-hidden border border-neutral-900/60 p-[1px] mb-3">
                <div 
                  className="bg-gradient-to-r from-emerald-500 to-cyan-400 h-full rounded-full transition-all duration-500"
                  style={{ width: `${m.progreso}%` }}
                />
              </div>

              <div className="flex justify-between items-center pt-2 border-t border-neutral-900 text-[9px] font-bold text-neutral-500 uppercase">
                <span>Medido por: {m.tipo_medicion === 'TAREAS' ? '📋 Hojas de Ruta' : '🔥 Combo de Hábitos'}</span>
                {!m.completada && m.progreso === 100 && (
                  <button onClick={() => handleCerrarMeta(m.id)} className="bg-emerald-500 text-neutral-950 px-2 py-1 rounded font-black tracking-normal active:scale-95 transition">
                    Marcar Lograda 🏆
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* 🖥️ MODAL DE CONFIRMACIÓN CUSTOM */}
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