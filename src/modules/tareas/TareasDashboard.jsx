import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabaseClient';

export default function TareasDashboard() {
  const [loading, setLoading] = useState(true);
  const [tareas, setTareas] = useState([]);
  const [metas, setMetas] = useState([]);

  // Estados Formulario Nueva Tarea
  const [titulo, setTitulo] = useState('');
  const [prioridad, setPrioridad] = useState('MEDIA');
  const [metaId, setMetaId] = useState('');

  useEffect(() => {
    fetchTareasYEcosistema();
  }, []);

  async function fetchTareasYEcosistema() {
    try {
      setLoading(true);
      const { data: authData } = await supabase.auth.getUser();
      if (!authData?.user) return;

      // 1. Traer metas activas para poder vincular tareas
      const { data: metasData } = await supabase
        .from('metas')
        .select('id, titulo')
        .eq('completada', false);
      setMetas(metasData || []);

      // 2. Traer todas las tareas pendientes y completadas ordenadas por prioridad
      const { data: tareasData } = await supabase
        .from('tareas')
        .select('*, metas(titulo)')
        .order('completada', { ascending: true })
        .order('prioridad', { ascending: false });
      const peso = { ALTA: 1, MEDIA: 2, BAJA: 3 };
      const ordenadas = (tareasData || []).sort((a, b) => {
        if (a.completada !== b.completada) return a.completada ? 1 : -1;
        return (peso[a.prioridad] || 9) - (peso[b.prioridad] || 9);
      });
      setTareas(ordenadas);

    } catch (error) {
      console.error("Error cargando tareas:", error.message);
    } finally {
      setLoading(false);
    }
  }

  // ACCIÓN TÁCTIL: Marcar como completada (Auto-save instantáneo)
  async function handleToggleTarea(id, estadoActual) {
    const nuevoEstado = !estadoActual;
    
    // UI Optimista
    setTareas(prev => prev.map(t => t.id === id ? { ...t, completada: nuevoEstado } : t));

    try {
      await supabase.from('tareas').update({ completada: nuevoEstado }).eq('id', id);
      fetchTareasYEcosistema(); // Refrescar para recalcular progresos de metas si aplica
    } catch (error) {
      console.error(error.message);
    }
  }

  // CRUD: Crear Tarea
  async function handleCreateTarea(e) {
    e.preventDefault();
    if (!titulo.trim()) return;

    try {
      const { data: authData } = await supabase.auth.getUser();
      
      const nuevaTx = {
        user_id: authData.user.id,
        titulo: titulo.trim(),
        prioridad,
        completada: false
      };

      if (metaId) nuevaTx.meta_id = metaId;

      const { error } = await supabase.from('tareas').insert([nuevaTx]);
      if (error) throw error;

      setTitulo(''); setMetaId('');
      fetchTareasYEcosistema();
    } catch (error) {
      alert(error.message);
    }
  }

  // CRUD: Eliminar Tarea
  async function handleDeleteTarea(id) {
    if (!confirm('¿Quieres eliminar esta tarea?')) return;
    await supabase.from('tareas').delete().eq('id', id);
    fetchTareasYEcosistema();
  }

  // ✔️ INTERFAZ DE CARGA MODERNA PARA CADA MÓDULO (REEMPLAZAR AQUÍ)
if (loading) {
  return (
    <div className="flex flex-col h-screen items-center justify-center bg-neutral-950 px-6 select-none">
      <div className="relative flex items-center justify-center h-16 w-16 mb-4">
        {/* Efecto de anillo de pulso holográfico en el fondo */}
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500/10 opacity-75"></span>
        
        {/* Spinner circular de carga con degradado sutil */}
        <div className="h-10 w-10 rounded-full border-2 border-neutral-800 border-t-emerald-500 animate-spin"></div>
        
        {/* Punto central fijo */}
        <div className="absolute h-2 w-2 rounded-full bg-emerald-400 shadow-md shadow-emerald-500/50"></div>
      </div>
      
      {/* Texto con tipografía mono y tracking espaciado */}
      <div className="text-center space-y-1">
        <p className="text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-neutral-400 animate-pulse">
          PROCESANDO ACTIVIDADES
        </p>
        <p className="text-[9px] font-mono font-semibold tracking-wider text-neutral-600 uppercase">
          🎯 Organizando prioridades del día
        </p>
      </div>
    </div>
  );
}

  return (
    <div className="min-h-screen bg-neutral-950 px-4 py-6 text-neutral-100 pb-24 select-none">
      
      {/* CABECERA */}
      <div className="mb-5">
        <p className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest">Ejecución Diaria</p>
        <h1 className="text-xl font-black text-white">Bloque de Tareas Cortas</h1>
      </div>

      {/* FORMULARIO DE ENTRADA RÁPIDA */}
      <div className="mb-5 rounded-2xl bg-neutral-900 p-4 border border-neutral-800">
        <form onSubmit={handleCreateTarea} className="space-y-3">
          <input 
            type="text" required placeholder="¿Qué acción vas a ejecutar hoy?" value={titulo} onChange={(e) => setTitulo(e.target.value)}
            className="w-full rounded-xl bg-neutral-950 border border-neutral-800 p-3 text-xs text-white focus:outline-none focus:border-emerald-500"
          />
          
          <div className="grid grid-cols-2 gap-2">
            {/* SELECTOR PRIORIDAD */}
            <div className="flex items-center justify-between bg-neutral-950 px-2.5 py-1.5 rounded-xl border border-neutral-800/40">
              <span className="text-[10px] font-bold text-neutral-500 uppercase">Prioridad:</span>
              <select value={prioridad} onChange={(e) => setPrioridad(e.target.value)} className="bg-neutral-900 border border-neutral-800 rounded-lg p-1 text-[11px] font-bold text-white focus:outline-none">
                <option value="ALTA">🔴 Alta</option>
                <option value="MEDIA">🟡 Media</option>
                <option value="BAJA">🟢 Baja</option>
              </select>
            </div>

            {/* VÍNCULO A META */}
            <div className="flex items-center justify-between bg-neutral-950 px-2.5 py-1.5 rounded-xl border border-neutral-800/40">
              <span className="text-[10px] font-bold text-neutral-500 uppercase">Vincular Meta:</span>
              <select value={metaId} onChange={(e) => setMetaId(e.target.value)} className="bg-neutral-900 border border-neutral-800 rounded-lg p-1 text-[10px] font-bold text-emerald-400 focus:outline-none max-w-[100px]">
                <option value="">Ninguna</option>
                {metas.map(m => <option key={m.id} value={m.id}>{m.titulo}</option>)}
              </select>
            </div>
          </div>

          <button type="submit" className="w-full rounded-xl bg-emerald-500 text-neutral-950 text-xs font-bold p-2.5 transition active:scale-[0.99]">
            Añadir a mi Día ⚡
          </button>
        </form>
      </div>

      {/* LISTADO DE LÍNEAS DE ACCIÓN */}
      <p className="text-xs font-bold text-neutral-500 uppercase tracking-widest mb-3 px-1">Acciones del Día</p>
      
      <div className="space-y-2">
        {tareas.length === 0 ? (
          <p className="text-xs text-neutral-500 text-center py-8">Felicidades, bro. No tienes tareas pendientes para hoy.</p>
        ) : (
          tareas.map((t) => (
            <div 
              key={t.id} 
              className={`p-3.5 rounded-xl border flex items-center justify-between bg-neutral-900/60 transition-all ${t.completada ? 'border-neutral-900 opacity-50 line-through' : 'border-neutral-800/60'}`}
            >
              <div className="flex items-center space-x-3 w-3/4">
                {/* CHECKBOX TÁCTIL CIRCULAR */}
                <div 
                  onClick={() => handleToggleTarea(t.id, t.completada)}
                  className={`w-5 h-5 rounded-full border flex items-center justify-center cursor-pointer transition-all ${t.completada ? 'bg-emerald-500 border-transparent text-neutral-950' : 'border-neutral-700 bg-neutral-950'}`}
                >
                  {t.completada && <span className="text-[10px] font-black">✔</span>}
                </div>
                <div>
                  <p className={`text-xs font-semibold ${t.completada ? 'text-neutral-500' : 'text-neutral-200'}`}>{t.titulo}</p>
                  {t.metas?.titulo && (
                    <span className="text-[9px] font-bold text-purple-400 uppercase tracking-tight bg-purple-500/10 px-1.5 py-0.5 rounded border border-purple-500/20 mt-1 inline-block">
                      🎯 Meta: {t.metas.titulo}
                    </span>
                  )}
                </div>
              </div>

              {/* BADGE DE PRIORIDAD Y BORRADO */}
              <div className="flex items-center space-x-2">
                {!t.completada && (
                  <span className={`text-[8px] font-black px-1.5 py-0.5 rounded border ${t.prioridad === 'ALTA' ? 'bg-rose-500/10 text-rose-400 border-rose-500/20' : t.prioridad === 'MEDIA' ? 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20' : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'}`}>
                    {t.prioridad}
                  </span>
                )}
                <button onClick={() => handleDeleteTarea(t.id)} className="text-xs text-neutral-600 hover:text-rose-400 p-1">🗑️</button>
              </div>
            </div>
          ))
        )}
      </div>

    </div>
  );
}