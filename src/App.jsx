import React, { useState, useEffect } from 'react';
import { supabase } from './lib/supabaseClient';
import Auth from './modules/auth/Auth';
import HoyDashboard from './modules/hoy/HoyDashboard';
import FinanzasDashboard from './modules/finanzas/FinanzasDashboard';
import HabitosDashboard from './modules/habitos/HabitosDashboard';
import TareasDashboard from './modules/tareas/TareasDashboard';
import MetasDashboard from './modules/metas/MetasDashboard';

export default function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('hoy');
  const [abrirModalEnFinanzas, setAbrirModalEnFinanzas] = useState(false);
  const [accionRapida, setAccionRapida] = useState(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });
    return () => subscription.unsubscribe();
  }, []);

  // Agrega este useEffect para detectar cuando entras desde un acceso directo de Android:
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const accion = params.get('accion');
    if (accion) {
      setAccionRapida(accion);
      setAbrirModalEnFinanzas(true);
      setActiveTab('finanzas');
      // Limpia el ?accion= de la barra de direcciones sin recargar
      window.history.replaceState({}, document.title, '/');
    }
  }, []);

  async function handleLogout() {
    if (confirm('¿Quieres cerrar sesión?')) {
      await supabase.auth.signOut();
    }
  }

  const irARegistroRapido = () => {
    setAccionRapida('gasto-ves');
    setAbrirModalEnFinanzas(true);
    setActiveTab('finanzas');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center text-white font-mono text-xs">
        Verificando credenciales...
      </div>
    );
  }
  if (!session) {
    return <Auth onAuthSuccess={() => supabase.auth.getSession().then(({ data: { session } }) => setSession(session))} />;
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-white font-sans antialiased">
      <header className="mx-auto max-w-md w-full px-4 pt-3 flex justify-between items-center">
        <span className="text-[10px] font-mono font-black tracking-widest text-neutral-600 uppercase">NEXUS OS</span>
        <button onClick={handleLogout} className="text-[10px] uppercase tracking-widest font-bold text-neutral-500 bg-neutral-900 border border-neutral-800/60 px-2.5 py-1 rounded-lg">
          🚪 Salir
        </button>
      </header>

      <main className="mx-auto max-w-md w-full pb-20">
        {activeTab === 'hoy' && (
          <HoyDashboard 
            onAbrirModalGasto={irARegistroRapido} 
            onIrA={(tab) => setActiveTab(tab)} 
          />
        )}
        {activeTab === 'finanzas' && (
          <FinanzasDashboard 
            abrirModalInicial={abrirModalEnFinanzas} 
            accionRapida={accionRapida}
            onModalConsumido={() => {
              setAbrirModalEnFinanzas(false);
              setAccionRapida(null);
            }} 
          />
        )}
        {activeTab === 'habitos' && <HabitosDashboard />}
        {activeTab === 'tareas' && <TareasDashboard />}
        {activeTab === 'metas' && <MetasDashboard />}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-40 mx-auto max-w-md border-t border-neutral-900 bg-neutral-950/90 backdrop-blur-md px-4 py-2">
        <div className="flex justify-between items-center">
          {[
            { id: 'hoy', icon: '⚡', label: 'Hoy' },
            { id: 'finanzas', icon: '💵', label: 'Finanzas' },
            { id: 'habitos', icon: '🔄', label: 'Hábitos' },
            { id: 'tareas', icon: '📋', label: 'Tareas' },
            { id: 'metas', icon: '🎯', label: 'Metas' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center space-y-1 text-[10px] font-bold transition px-2 ${
                activeTab === tab.id ? 'text-emerald-400' : 'text-neutral-500'
              }`}
            >
              <span className="text-sm">{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}