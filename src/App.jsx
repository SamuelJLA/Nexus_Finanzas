import React, { useState, useEffect } from 'react';
import { supabase } from './lib/supabaseClient';
import Auth from './modules/auth/Auth';
import FinanzasDashboard from './modules/finanzas/FinanzasDashboard';
import HabitosDashboard from './modules/habitos/HabitosDashboard';
import TareasDashboard from './modules/tareas/TareasDashboard'; // 🔍 NUEVO
import MetasDashboard from './modules/metas/MetasDashboard'; // 🔍 NUEVO

export default function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('finanzas');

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

  async function handleLogout() {
    if (confirm('¿Quieres cerrar sesión?')) { await supabase.auth.signOut(); }
  }

  if (loading) return <div className="min-h-screen bg-neutral-950 flex items-center justify-center text-white font-mono text-xs">Verificando credenciales...</div>;
  if (!session) return <Auth onAuthSuccess={() => supabase.auth.getSession().then(({ data: { session } }) => setSession(session))} />;

  return (
    <div className="min-h-screen bg-neutral-950 text-white font-sans antialiased">
      <header className="mx-auto max-w-md w-full px-4 pt-4 flex justify-end">
        <button onClick={handleLogout} className="text-[10px] uppercase tracking-widest font-bold text-neutral-500 bg-neutral-900 border border-neutral-800/60 px-2.5 py-1 rounded-lg">🚪 Salir</button>
      </header>

      <main className="mx-auto max-w-md w-full">
        {activeTab === 'finanzas' && <FinanzasDashboard />}
        {activeTab === 'habitos' && <HabitosDashboard />}
        {activeTab === 'tareas' && <TareasDashboard />} {/* ⚡ CONECTADO */}
        {activeTab === 'metas' && <MetasDashboard />}   {/* ⚡ CONECTADO */}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-40 mx-auto max-w-md border-t border-neutral-900 bg-neutral-950/80 backdrop-blur-md px-6 py-2">
        <div className="flex justify-between items-center">
          <button onClick={() => setActiveTab('finanzas')} className={`flex flex-col items-center space-y-1 text-[11px] font-bold transition ${activeTab === 'finanzas' ? 'text-emerald-400' : 'text-neutral-500'}`}>
            <span>💵</span> <span>Finanzas</span>
          </button>
          <button onClick={() => setActiveTab('habitos')} className={`flex flex-col items-center space-y-1 text-[11px] font-bold transition ${activeTab === 'habitos' ? 'text-emerald-400' : 'text-neutral-500'}`}>
            <span>🔄</span> <span>Hábitos</span>
          </button>
          <button onClick={() => setActiveTab('tareas')} className={`flex flex-col items-center space-y-1 text-[11px] font-bold transition ${activeTab === 'tareas' ? 'text-emerald-400' : 'text-neutral-500'}`}>
            <span>📋</span> <span>Tareas</span>
          </button>
          <button onClick={() => setActiveTab('metas')} className={`flex flex-col items-center space-y-1 text-[11px] font-bold transition ${activeTab === 'metas' ? 'text-emerald-400' : 'text-neutral-500'}`}>
            <span>🎯</span> <span>Metas</span>
          </button>
        </div>
      </nav>
    </div>
  );
}