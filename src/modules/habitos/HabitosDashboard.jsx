import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabaseClient';

export default function HabitosDashboard() {
  const [loading, setLoading] = useState(true);
  const [fechaFiltro, setFechaFiltro] = useState(new Date().toISOString().split('T')[0]);
  
  const [habitos, setHabitos] = useState([]);
  const [historial, setHistorial] = useState([]);
  const [libros, setLibros] = useState([]);
  const [rachas21Dias, setRachas21Dias] = useState({});

  // --- ESTADO PARA PAGINACIÓN DE LIBROS ---
  const [paginaActualLibros, setPaginaActualLibros] = useState(1);
  const librosPorPagina = 5;

  const [mostrarConfig, setMostrarConfig] = useState(false);
  const [mostrarAddLibro, setMostrarAddLibro] = useState(false);
  const [libroParaEditar, setLibroParaEditar] = useState(null);
  const [habitoParaEditar, setHabitoParaEditar] = useState(null);

  const [confirmacionModal, setConfirmacionModal] = useState({
    mostrar: false,
    mensaje: '',
    onConfirm: null
  });

  const [nuevoNombre, setNuevoNombre] = useState('');
  const [nuevoMomento, setNuevoMomento] = useState('AM');
  const [nuevoIcono, setNuevoIcono] = useState('🎯');

  const [libroTitulo, setLibroTitulo] = useState('');
  const [libroPorque, setLibroPorque] = useState('');
  const [libroIcono, setLibroIcono] = useState('📖');

  useEffect(() => {
    fetchEcosistemaProductividad();
  }, [fechaFiltro]);

  async function fetchEcosistemaProductividad() {
    try {
      setLoading(true);
      const { data: authData } = await supabase.auth.getUser();
      if (!authData?.user) return;

      // 1. Hábitos
      const { data: habitosData } = await supabase
        .from('habitos')
        .select('*')
        .eq('activo', true)
        .order('created_at', { ascending: true });
      
      let habitosActivos = habitosData || [];
      if (habitosActivos.length === 0) {
        const semilla = [
          { user_id: authData.user.id, nombre: 'Mentalidad AM', icono: '🌅', momento: 'AM' },
          { user_id: authData.user.id, nombre: 'Mentalidad PM', icono: '🌌', momento: 'PM' },
          { user_id: authData.user.id, nombre: 'Identidad Física', icono: '👔', momento: 'AM' },
          { user_id: authData.user.id, nombre: 'Crecimiento Intelectual', icono: '📚', momento: 'BLOCK' },
          { user_id: authData.user.id, nombre: 'Bloque Core de Código', icono: '⚡', momento: 'BLOCK' }
        ];
        const { data: insertados } = await supabase.from('habitos').insert(semilla).select();
        habitosActivos = insertados || [];
      }
      setHabitos(habitosActivos);

      // 2. Historial diario
      const { data: historialData } = await supabase
        .from('historial_habitos')
        .select('*')
        .eq('fecha', fechaFiltro)
        .eq('completado', true);
      setHistorial(historialData || []);

      // 3. Rachas
      const hace21Dias = new Date();
      hace21Dias.setDate(hace21Dias.getDate() - 21);
      const hace21DiasStr = hace21Dias.toISOString().split('T')[0];

      const { data: historialRachas } = await supabase
        .from('historial_habitos')
        .select('habito_id, fecha')
        .gte('fecha', hace21DiasStr)
        .eq('completado', true);

      const mapaRachas = {};
      habitosActivos.forEach(h => {
        const diasCumplidos = historialRachas?.filter(r => r.habito_id === h.id).length || 0;
        mapaRachas[h.id] = diasCumplidos;
      });
      setRachas21Dias(mapaRachas);

      // 4. Biblioteca (Orden cronológico de arriba a abajo)
      const { data: librosData } = await supabase
        .from('biblioteca')
        .select('*')
        .order('created_at', { ascending: true });
      
      setLibros(librosData || []);

    } catch (error) {
      console.error("Error sincronizando ecosistema:", error.message);
    } finally {
      setLoading(false);
    }
  }

  // Lógica de Checklist para Libros
  async function handleToggleLibroLeido(libroId, estadoActual) {
    setLibros(prev => prev.map(lib => 
      lib.id === libroId ? { ...lib, leido: !estadoActual } : lib
    ));

    try {
      await supabase
        .from('biblioteca')
        .update({ leido: !estadoActual })
        .eq('id', libroId);
    } catch (error) {
      console.error("Error al actualizar estado de lectura:", error);
      fetchEcosistemaProductividad();
    }
  }

  // --- CÁLCULO DE ÍNDICES PARA PAGINACIÓN ---
  const totalPaginasLibros = Math.ceil(libros.length / librosPorPagina);
  const indiceUltimoLibro = paginaActualLibros * librosPorPagina;
  const indicePrimerLibro = indiceUltimoLibro - librosPorPagina;
  const librosPaginados = libros.slice(indicePrimerLibro, indiceUltimoLibro);

  async function handleToggleHabito(habitoId) {
    const yaCompletado = historial.some(h => h.habito_id === habitoId);
    if (yaCompletado) {
      setHistorial(prev => prev.filter(h => h.habito_id !== habitoId));
      setRachas21Dias(prev => ({ ...prev, [habitoId]: Math.max(0, prev[habitoId] - 1) }));
    } else {
      setHistorial(prev => [...prev, { habito_id: habitoId }]);
      setRachas21Dias(prev => ({ ...prev, [habitoId]: Math.min(21, (prev[habitoId] || 0) + 1) }));
    }

    try {
      const { data: authData } = await supabase.auth.getUser();
      if (yaCompletado) {
        await supabase.from('historial_habitos').delete().eq('user_id', authData.user.id).eq('habito_id', habitoId).eq('fecha', fechaFiltro);
      } else {
        await supabase.from('historial_habitos').insert([{
          user_id: authData.user.id,
          habito_id: habitoId,
          fecha: fechaFiltro,
          completado: true
        }]);
      }
    } catch (error) {
      console.error(error.message);
      fetchEcosistemaProductividad();
    }
  }

  async function handleSaveHabito(e) {
    e.preventDefault();
    if (!nuevoNombre.trim()) return;
    try {
      if (habitoParaEditar) {
        await supabase.from('habitos').update({
          nombre: nuevoNombre,
          icono: nuevoIcono,
          momento: nuevoMomento
        }).eq('id', habitoParaEditar.id);
        setHabitoParaEditar(null);
      } else {
        const { data: authData } = await supabase.auth.getUser();
        await supabase.from('habitos').insert([{
          user_id: authData.user.id,
          nombre: nuevoNombre,
          icono: nuevoIcono,
          momento: nuevoMomento
        }]);
      }
      setNuevoNombre(''); setNuevoIcono('🎯'); setNuevoMomento('AM');
      fetchEcosistemaProductividad();
    } catch (error) {
      alert(error.message);
    }
  }

  function iniciarEdicionHabito(h) {
    setHabitoParaEditar(h);
    setNuevoNombre(h.nombre);
    setNuevoIcono(h.icono);
    setNuevoMomento(h.momento);
  }

  function triggerEliminarHabito(id) {
    setConfirmacionModal({
      mostrar: true,
      mensaje: '¿Seguro que quieres eliminar este hábito por completo, bro? Borrará todo su historial de rachas.',
      onConfirm: async () => {
        await supabase.from('habitos').delete().eq('id', id);
        setHabitoParaEditar(null); setNuevoNombre('');
        fetchEcosistemaProductividad();
        setConfirmacionModal(prev => ({ ...prev, mostrar: false }));
      }
    });
  }

  async function handleSaveLibro(e) {
    e.preventDefault();
    if (!libroTitulo.trim() || !libroPorque.trim()) return;
    
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      
      if (authError || !authData?.user) {
        alert("No se detectó un usuario activo.");
        return;
      }

      if (libroParaEditar) {
        const { error } = await supabase
          .from('biblioteca')
          .update({
            titulo: libroTitulo.trim(),
            porque: libroPorque.trim(),
            icono: libroIcono
          })
          .eq('id', libroParaEditar.id);

        if (error) throw error;
        setLibroParaEditar(null);
      } else {
        const nuevoLibro = {
          user_id: authData.user.id,
          titulo: libroTitulo.trim(),
          porque: libroPorque.trim(),
          icono: libroIcono,
          leido: false
        };

        const { error } = await supabase
          .from('biblioteca')
          .insert(nuevoLibro);

        if (error) throw error;
      }

      setLibroTitulo(''); 
      setLibroPorque(''); 
      setLibroIcono('📖'); 
      setMostrarAddLibro(false);
      
      await fetchEcosistemaProductividad();

      setLibros(prevLibros => {
        const nuevaCantidadTotal = prevLibros.length;
        if (nuevaCantidadTotal > 0 && !libroParaEditar) {
          const ultimaPagina = Math.ceil(nuevaCantidadTotal / librosPorPagina);
          setPaginaActualLibros(ultimaPagina);
        }
        return prevLibros;
      });

    } catch (error) {
      console.error("💥 ERROR DETALLADO DE SUPABASE:", error);
      alert(`Error de base de datos: ${error.message || 'Ver consola'}`);
    }
  }

  function iniciarEdicionLibro(lib) {
    setLibroParaEditar(lib);
    setLibroTitulo(lib.titulo);
    setLibroPorque(lib.porque);
    setLibroIcono(lib.icono);
  }

  function triggerEliminarLibro(id) {
    setConfirmacionModal({
      mostrar: true,
      mensaje: '¿Quieres eliminar este libro de tu biblioteca de metas, bro?',
      onConfirm: async () => {
        await supabase.from('biblioteca').delete().eq('id', id);
        setLibroParaEditar(null);
        // Si nos quedamos sin items en la página actual tras borrar, retrocedemos una página
        if (librosPaginados.length === 1 && paginaActualLibros > 1) {
          setPaginaActualLibros(prev => prev - 1);
        }
        fetchEcosistemaProductividad();
        setConfirmacionModal(prev => ({ ...prev, mostrar: false }));
      }
    });
  }

  const porcentajeVictoria = habitos.length > 0 ? Math.round((historial.length / habitos.length) * 100) : 0;

  if (loading) {
    return (
      <div className="flex flex-col h-screen items-center justify-center bg-neutral-950 px-6 select-none">
        <div className="relative flex items-center justify-center h-16 w-16 mb-4">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500/10 opacity-75"></span>
          <div className="h-10 w-10 rounded-full border-2 border-neutral-800 border-t-emerald-500 animate-spin"></div>
          <div className="absolute h-2 w-2 rounded-full bg-emerald-400 shadow-md shadow-emerald-500/50"></div>
        </div>
        <div className="text-center space-y-1">
          <p className="text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-neutral-400 animate-pulse">FORJANDO CONSISTENCIA</p>
          <p className="text-[9px] font-mono font-semibold tracking-wider text-neutral-600 uppercase">☕ Cargando logs de enfoque y disciplina</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-950 px-4 py-6 text-neutral-100 pb-24 select-none relative">
      
      {/* CABECERA */}
      <div className="mb-5 flex justify-between items-center">
        <div>
          <p className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest">Enfoque Diario</p>
          <h1 className="text-xl font-black text-white">Sistemas de Identidad</h1>
        </div>
        <input 
          type="date" value={fechaFiltro} onChange={(e) => setFechaFiltro(e.target.value)}
          className="bg-neutral-900 border border-neutral-800 rounded-xl px-3 py-1.5 text-xs font-mono text-emerald-400 font-bold focus:outline-none"
        />
      </div>

      {/* RATIO DE VICTORIA */}
      <div className="mb-5 bg-gradient-to-br from-neutral-900 to-neutral-950 border border-neutral-900 rounded-2xl p-4 flex items-center justify-between">
        <div className="space-y-1">
          <p className="text-xs font-bold text-neutral-400">Ratio de Victoria Total</p>
          <h2 className="text-3xl font-black font-mono text-white">{porcentajeVictoria}%</h2>
        </div>
        <button onClick={() => { setMostrarConfig(!mostrarConfig); setHabitoParaEditar(null); setNuevoNombre(''); }} className="text-xs font-semibold text-neutral-400 bg-neutral-900 border border-neutral-800 px-3 py-1.5 rounded-xl">
          {mostrarConfig ? '✖️ Cerrar' : '⚙️ Configurar'}
        </button>
      </div>

      {/* PANEL CONFIGURAR HÁBITOS */}
      {mostrarConfig && (
        <div className="mb-5 rounded-2xl bg-neutral-900 border border-neutral-800 p-4 space-y-4">
          <form onSubmit={handleSaveHabito} className="space-y-2">
            <div className="flex justify-between items-baseline">
              <p className="text-[10px] font-bold text-neutral-400 uppercase">{habitoParaEditar ? '🛠️ Editar Hábito' : 'Nuevo Hábito Personalizado'}</p>
              {habitoParaEditar && <button type="button" onClick={() => triggerEliminarHabito(habitoParaEditar.id)} className="text-[9px] text-rose-400 uppercase tracking-wider bg-rose-500/10 border border-rose-500/20 px-2 py-0.5 rounded">🗑️ Eliminar</button>}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input type="text" placeholder="Ej: Entrenar Pierna" value={nuevoNombre} onChange={(e) => setNuevoNombre(e.target.value)} className="col-span-2 rounded-xl bg-neutral-950 border border-neutral-800 p-2 text-xs text-white focus:outline-none" />
              <select value={nuevoMomento} onChange={(e) => setNuevoMomento(e.target.value)} className="rounded-xl bg-neutral-950 border border-neutral-800 p-2 text-xs font-bold text-emerald-400 focus:outline-none">
                <option value="AM">🌅 AM</option>
                <option value="PM">🌌 PM</option>
                <option value="BLOCK">⚡ Bloque</option>
              </select>
            </div>
            <div className="flex gap-2">
              <input type="text" maxLength={2} value={nuevoIcono} onChange={(e) => setNuevoIcono(e.target.value)} className="w-1/4 rounded-xl bg-neutral-950 border border-neutral-800 p-2 text-center text-xs text-white focus:outline-none" />
              <button type="submit" className="w-3/4 rounded-xl bg-emerald-500 text-neutral-950 text-xs font-bold">{habitoParaEditar ? 'Guardar Cambios' : 'Añadir Hábito'}</button>
            </div>
          </form>
          <div className="border-t border-neutral-800/60 pt-3 space-y-1.5">
            <p className="text-[10px] font-bold text-neutral-500 uppercase">Selecciona para Editar</p>
            {habitos.map(h => (
              <div key={h.id} onClick={() => iniciarEdicionHabito(h)} className={`flex justify-between items-center p-2 rounded-xl border text-xs cursor-pointer active:scale-[0.99] transition ${habitoParaEditar?.id === h.id ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400' : 'bg-neutral-950/40 border-neutral-800/40 text-neutral-300'}`}>
                <span>{h.icono} {h.nombre} <span className="text-[9px] text-neutral-500">({h.momento})</span></span>
                <span className="text-[9px] text-neutral-500 bg-neutral-950 px-1.5 py-0.5 rounded border border-neutral-800">✏️ Editar</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* REJILLA DINÁMICA HÁBITOS */}
      <p className="text-xs font-bold text-neutral-500 uppercase tracking-widest mb-3 px-1">Rutinas Cíclicas</p>
      <div className="grid grid-cols-2 gap-3 mb-6">
        {habitos.map((h) => {
          const completado = historial.some(x => x.habito_id === h.id);
          const diasGanados = rachas21Dias[h.id] || 0;
          const esConsolidado = diasGanados >= 21;
          return (
            <div key={h.id} onClick={() => handleToggleHabito(h.id)} className={`p-4 rounded-2xl border cursor-pointer flex flex-col justify-between h-28 transition-all active:scale-[0.98] ${h.momento === 'BLOCK' ? 'col-span-2' : ''} ${completado ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400 shadow-md' : 'bg-neutral-900/60 border-neutral-800/80 text-neutral-400'}`}>
              <div className="flex justify-between items-start">
                <span className="text-2xl">{h.icono}</span>
                <span className={`text-[9px] font-mono px-2 py-0.5 rounded-full font-bold border ${esConsolidado ? 'bg-cyan-500/10 border-cyan-500/20 text-cyan-400' : 'bg-neutral-950 border-neutral-800 text-neutral-500'}`}>{esConsolidado ? '✨ Consolidado' : `🔥 ${diasGanados}/21d`}</span>
              </div>
              <div>
                <h3 className="text-xs font-bold text-white">{h.nombre}</h3>
                <p className="text-[10px] text-neutral-500 mt-0.5 font-medium">{h.momento === 'AM' ? 'Rutina de Mañana' : h.momento === 'PM' ? 'Rutina de Noche' : 'Bloque de Enfoque Flexible'}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* SECCIÓN BIBLIOTECA EDITABLE */}
      <div className="mb-3 flex justify-between items-center px-1">
        <p className="text-xs font-bold text-neutral-500 uppercase tracking-widest">Guía de Lectura y Porqués</p>
        <button onClick={() => { setMostrarAddLibro(!mostrarAddLibro); setLibroParaEditar(null); setLibroTitulo(''); }} className="text-[11px] font-bold text-emerald-400 bg-neutral-900 px-2.5 py-1 rounded-xl border border-neutral-800">
          {mostrarAddLibro ? '✖️' : '＋ Añadir Libro'}
        </button>
      </div>

      {mostrarAddLibro && (
        <form onSubmit={handleSaveLibro} className="mb-4 bg-neutral-900 border border-neutral-800 p-4 rounded-2xl space-y-3">
          <p className="text-[10px] font-bold text-neutral-400 uppercase">Nuevo Registro de Lectura</p>
          <div className="grid grid-cols-4 gap-2">
            <input type="text" maxLength={2} value={libroIcono} onChange={(e) => setLibroIcono(e.target.value)} className="rounded-xl bg-neutral-950 border border-neutral-800 p-2 text-center text-xs text-white focus:outline-none" />
            <input type="text" required placeholder="Título del libro" value={libroTitulo} onChange={(e) => setLibroTitulo(e.target.value)} className="col-span-3 rounded-xl bg-neutral-950 border border-neutral-800 p-2 text-xs text-white focus:outline-none" />
          </div>
          <textarea required placeholder="¿Por qué lo lees?" value={libroPorque} onChange={(e) => setLibroPorque(e.target.value)} className="w-full h-16 rounded-xl bg-neutral-950 border border-neutral-800 p-2.5 text-xs text-white focus:outline-none resize-none leading-relaxed" />
          <button type="submit" className="w-full rounded-xl bg-emerald-500 text-neutral-950 text-xs font-bold p-2.5">Guardar en Biblioteca</button>
        </form>
      )}

      {/* LISTADO DE LIBROS (LIMITADO A 5 POR PÁGINA) */}
      <div className="space-y-2.5">
        {librosPaginados.map((lib) => (
          <div 
            key={lib.id} 
            className={`bg-neutral-900 p-3.5 rounded-2xl border flex items-center space-x-3 transition-all ${lib.leido ? 'border-emerald-500/30 opacity-60' : 'border-neutral-900/60'}`}
          >
            <button 
              onClick={() => handleToggleLibroLeido(lib.id, lib.leido)}
              className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${lib.leido ? 'bg-emerald-500 border-emerald-500 text-neutral-950' : 'border-neutral-700 text-transparent'}`}
            >
              <i className="fa-solid fa-check text-[10px]"></i>
            </button>

            <div className="w-9 h-9 rounded-xl bg-neutral-950 border border-neutral-800 flex items-center justify-center text-md shrink-0">{lib.icono}</div>
            
            <div className="flex-1 min-w-0" onClick={() => iniciarEdicionLibro(lib)}>
              <div className="flex justify-between items-baseline">
                <h4 className={`text-xs font-bold truncate ${lib.leido ? 'text-emerald-400 line-through' : 'text-neutral-200'}`}>{lib.titulo}</h4>
                <span className="text-[8px] text-neutral-500 uppercase font-bold ml-2 shrink-0">⚙️ Editar</span>
              </div>
              <p className="text-[10px] text-neutral-500 font-medium leading-relaxed truncate">{lib.porque}</p>
            </div>
          </div>
        ))}
      </div>

      {/* --- CONTROLES DE PAGINACIÓN CORREGIDOS (SIEMPRE VISIBLES SI HAY LIBROS) --- */}
      {libros.length > 0 && (
        <div className="mt-4 flex items-center justify-center space-x-1 select-none">
          <button
            disabled={paginaActualLibros === 1}
            onClick={() => setPaginaActualLibros(prev => prev - 1)}
            className="px-2.5 py-1.5 rounded-xl bg-neutral-900 border border-neutral-800 text-xs font-bold text-neutral-400 disabled:opacity-30 disabled:pointer-events-none transition active:scale-95"
          >
            ◀
          </button>
          
          {/* Si solo hay 1 página, igual pintará el botón "1" para mantener la consistencia visual */}
          {Array.from({ length: Math.max(1, totalPaginasLibros) }, (_, i) => i + 1).map((numPagina) => (
            <button
              key={numPagina}
              onClick={() => setPaginaActualLibros(numPagina)}
              className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-all active:scale-95 ${
                paginaActualLibros === numPagina
                  ? 'bg-emerald-500 text-neutral-950 shadow-md shadow-emerald-500/10'
                  : 'bg-neutral-900 border border-neutral-800 text-neutral-400'
              }`}
            >
              {numPagina}
            </button>
          ))}

          <button
            disabled={paginaActualLibros === totalPaginasLibros || totalPaginasLibros <= 1}
            onClick={() => setPaginaActualLibros(prev => prev + 1)}
            className="px-2.5 py-1.5 rounded-xl bg-neutral-900 border border-neutral-800 text-xs font-bold text-neutral-400 disabled:opacity-30 disabled:pointer-events-none transition active:scale-95"
          >
            ▶
          </button>
        </div>
      )}

      {/* MODALES EDITAR Y CONFIRMACIÓN */}
      {libroParaEditar && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 w-full max-w-sm space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-black text-white uppercase tracking-wider">Modificar Libro</h3>
              <button type="button" onClick={() => triggerEliminarLibro(libroParaEditar.id)} className="bg-rose-500/10 text-rose-400 border border-rose-500/20 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider">🗑️ Eliminar</button>
            </div>
            <form onSubmit={handleSaveLibro} className="space-y-4">
              <div className="grid grid-cols-4 gap-2">
                <input type="text" maxLength={2} value={libroIcono} onChange={(e) => setLibroIcono(e.target.value)} className="rounded-xl bg-neutral-950 border border-neutral-800 p-3 text-center text-xs text-white focus:outline-none" />
                <input type="text" required value={libroTitulo} onChange={(e) => setLibroTitulo(e.target.value)} className="col-span-3 rounded-xl bg-neutral-950 border border-neutral-800 p-3 text-xs text-white focus:outline-none" />
              </div>
              <textarea required value={libroPorque} onChange={(e) => setLibroPorque(e.target.value)} className="w-full h-20 bg-neutral-950 border border-neutral-800 rounded-xl p-3 text-xs text-white focus:outline-none resize-none leading-relaxed" />
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setLibroParaEditar(null)} className="bg-neutral-950 border border-neutral-800 rounded-xl p-2.5 text-xs font-bold text-neutral-400">Cerrar</button>
                <button type="submit" className="bg-emerald-500 text-neutral-950 rounded-xl p-2.5 text-xs font-bold">Guardar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmacionModal.mostrar && (
        <div className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 w-full max-w-xs space-y-4 shadow-xl">
            <div className="space-y-1 text-center">
              <span className="text-xl">⚠️</span>
              <h3 className="text-xs font-mono font-bold text-neutral-400 uppercase tracking-wider">Confirmar Acción</h3>
              <p className="text-[11px] text-neutral-300 font-medium leading-relaxed pt-1">{confirmacionModal.mensaje}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setConfirmacionModal(prev => ({ ...prev, mostrar: false }))} className="bg-neutral-950 border border-neutral-800 rounded-xl py-2 text-xs font-bold text-neutral-400">Cancelar</button>
              <button onClick={confirmacionModal.onConfirm} className="bg-rose-500 text-white rounded-xl py-2 text-xs font-bold">Confirmar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}