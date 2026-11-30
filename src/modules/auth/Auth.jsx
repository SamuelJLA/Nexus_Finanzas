import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabaseClient';

export default function Auth({ onAuthSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [loading, setLoading] = useState(false); 
  const [message, setMessage] = useState('');
  const [soportaBiometria, setSoportaBiometria] = useState(false);
  const [mostrarBotonRegistroBiometrico, setMostrarBotonRegistroBiometrico] = useState(false);
  const [usuarioTemporal, setUsuarioTemporal] = useState(null);
  const [verPassword, setVerPassword] = useState(false); // ◄ NUEVO: Control visual de la contraseña

  useEffect(() => {
    if (window.PublicKeyCredential) {
      PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
        .then(available => {
          if (available) {
            setSoportaBiometria(true);
            comprobarSiHayHuellaRegistrada();
          }
        });
    }
  }, []);

  async function comprobarSiHayHuellaRegistrada() {
    const localCredId = localStorage.getItem('nexus_biometric_id');
    if (localCredId) {
      setTimeout(() => handleLoginConHuella(localCredId), 800);
    }
  }

  async function handleAuth(e) {
    e.preventDefault();
    setLoading(true); 
    setMessage('');

    try {
      if (isRegistering) {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        setMessage('¡Registro exitoso! Ya puedes iniciar sesión con tus credenciales.');
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        
        if (data?.user) {
          setUsuarioTemporal(data.user);
          const localCredId = localStorage.getItem('nexus_biometric_id');
          
          if (!localCredId && soportaBiometria) {
            setMostrarBotonRegistroBiometrico(true);
            setMessage('🔓 Login tradicional correcto. ¿Quieres activar el acceso rápido por Huella?');
          } else {
            onAuthSuccess();
          }
        }
      }
    } catch (error) {
      setMessage(`Error: ${error.message || 'Error inesperado en la autenticación.'}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleRegistrarHuella() {
    if (!usuarioTemporal) return;
    setLoading(true); 
    try {
      const idUsuarioBytes = new TextEncoder().encode(usuarioTemporal.id);
      const numeroDesafío = new Uint8Array(32);
      window.crypto.getRandomValues(numeroDesafío);
      const dominioActual = window.location.hostname;

      const opcionesCreacion = {
        publicKey: {
          challenge: numeroDesafío,
          rp: { 
            name: "Nexus Dashboard",
            id: dominioActual 
          },
          user: {
            id: idUsuarioBytes,
            name: usuarioTemporal.email,
            displayName: usuarioTemporal.email.split('@')[0]
          },
          pubKeyCredParams: [
            { type: "public-key", alg: -7 },  
            { type: "public-key", alg: -257 } 
          ],
          authenticatorSelection: {
            authenticatorAttachment: "platform", 
            userVerification: "required",
            residentKey: "preferred"
          },
          timeout: 60000
        }
      };

      const credencial = await navigator.credentials.create(opcionesCreacion);
      
      if (credencial) {
        const credentialIdBase64 = btoa(String.fromCharCode(...new Uint8Array(credencial.rawId)));
        const publicKeyDummy = "nexus_secure_key_v1"; 

        const { error } = await supabase.from('credenciales_biometricas').insert([{
          user_id: usuarioTemporal.id,
          credential_id: credentialIdBase64,
          public_key: publicKeyDummy,
          nombre_dispositivo: navigator.userAgent.includes('Android') ? 'Dispositivo Android' : 'iPhone Biometría'
        }]);

        if (error) throw error;

        localStorage.setItem('nexus_biometric_id', credentialIdBase64);
        localStorage.setItem('nexus_biometric_user_email', usuarioTemporal.email);
        
        setMessage('✨ ¡Huella dactilar vinculada con éxito total, bro!');
        setMostrarBotonRegistroBiometrico(false);
        setTimeout(() => onAuthSuccess(), 1000);
      }
    } catch (error) {
      console.error("Error detallado WebAuthn:", error);
      setMessage(`Aviso: ${error.message || 'Registro biométrico no completado.'}`);
    } finally {
      setLoading(false); 
    }
  }

  async function handleLoginConHuella(localCredId) {
    setLoading(true); 
    setMessage('☝🏽 Coloca tu dedo en el lector biométrico...');
    try {
      const numeroDesafío = new Uint8Array(32);
      window.crypto.getRandomValues(numeroDesafío);
      const rawIdBytes = Uint8Array.from(atob(localCredId), c => c.charCodeAt(0));

      const opcionesAsertion = {
        publicKey: {
          challenge: numeroDesafío,
          allowCredentials: [{
            id: rawIdBytes,
            type: 'public-key'
          }],
          userVerification: "required",
          timeout: 60000
        }
      };

      const asertion = await navigator.credentials.get(opcionesAsertion);
      
      if (asertion) {
        const { data, error } = await supabase
          .from('credenciales_biometricas')
          .select('user_id')
          .eq('credential_id', localCredId)
          .maybeSingle();

        if (error || !data) throw new Error("Llave de dispositivo no autorizada en la base de datos.");
        onAuthSuccess();
      }
    } catch (error) {
      console.error(error);
      setMessage('Error de huella. Usa tu login tradicional por contraseña.');
    } finally {
      setLoading(false); 
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-center bg-neutral-950 px-6 text-neutral-100 select-none">
      <div className="w-full max-w-sm mx-auto space-y-6">
        
        {/* LOGO CON PRISMA ESCALADO */}
        <div className="text-center space-y-3">
          <div className="inline-flex h-24 w-24 items-center justify-center rounded-2xl bg-neutral-900 border border-neutral-800 shadow-xl shadow-emerald-950/5 p-1.5">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" className="w-full h-full">
              <defs>
                <linearGradient id="loginLaserGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#34D399" />
                  <stop offset="100%" stopColor="#10B981" />
                </linearGradient>
                <filter id="loginNeon" x="-30%" y="-30%" width="160%" height="160%">
                  <feGaussianBlur stdDeviation="10" result="blur" />
                  <feComposite in="SourceGraphic" in2="blur" operator="over" />
                </filter>
              </defs>
              <g transform="translate(-115, -95) scale(1.45)">
                <g stroke="#262626" strokeWidth="6" fill="none" transform="translate(0, 30)">
                  <path d="M 256,280 L 170,230 L 170,130 L 256,180 Z" fill="#171717" stroke="#404040"/>
                  <path d="M 256,280 L 342,230 L 342,130 L 256,180 Z" fill="#262626" stroke="#404040"/>
                  <path d="M 256,180 L 170,130 L 256,80 L 342,130 Z" fill="#1f1f1f" stroke="#525252"/>
                </g>
                <g filter="url(#loginNeon)">
                  <line x1="80" y1="210" x2="170" y2="210" stroke="#737373" strokeWidth="4" strokeDasharray="6,4" />
                  <path d="M 256,210 L 256,20" stroke="url(#loginLaserGrad)" strokeWidth="12" strokeLinecap="round" />
                  <circle cx="256" cy="210" r="10" fill="#FFFFFF" />
                </g>
              </g>
            </svg>
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-widest text-white">NEXUS</h1>
            <p className="text-[10px] text-neutral-500 font-bold uppercase tracking-widest mt-0.5">Control de Flujo & Productividad</p>
          </div>
        </div>

        {/* CONTENEDOR CENTRAL */}
        <div className="bg-neutral-900 p-6 rounded-2xl border border-neutral-800 shadow-xl">
          {message && (
            <div className="p-3.5 text-xs rounded-xl bg-neutral-950 border border-neutral-800 text-neutral-300 font-medium leading-relaxed mb-4 text-center">
              {message}
            </div>
          )}

          {mostrarBotonRegistroBiometrico ? (
            <div className="space-y-2">
              <button 
                type="button" onClick={handleRegistrarHuella}
                className="w-full rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 p-3.5 text-sm font-bold text-neutral-950 transition active:scale-[0.98]"
              >
                🧬 Vincular Huella Dactilar
              </button>
              <button 
                type="button" onClick={() => onAuthSuccess()}
                className="w-full rounded-xl bg-neutral-950 border border-neutral-800 p-3.5 text-sm font-semibold text-neutral-400"
              >
                Ahora no, entrar directo
              </button>
            </div>
          ) : (
            <form onSubmit={handleAuth} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold text-neutral-400 uppercase tracking-wider mb-1.5 pl-1">Correo Electrónico</label>
                <input 
                  type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl bg-neutral-950 border border-neutral-800 p-3.5 text-sm text-white focus:outline-none focus:border-emerald-500 transition-all"
                  placeholder="tu_correo@gmail.com"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-neutral-400 uppercase tracking-wider mb-1.5 pl-1">Contraseña</label>
                {/* 🔒 Contenedor relativo para posicionar el ojo moderno */}
                <div className="relative flex items-center">
                  <input 
                    type={verPassword ? "text" : "password"} 
                    required 
                    value={password} 
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl bg-neutral-950 border border-neutral-800 p-3.5 pr-11 text-sm text-white focus:outline-none focus:border-emerald-500 transition-all font-mono"
                    placeholder="••••••••"
                  />
                  
                  {/* 👀 BOTÓN INTERACTIVO FLOTANTE CON SVG DE ALTA GAMA */}
                  <button
                    type="button"
                    onClick={() => setVerPassword(!verPassword)} // ◄ ¡CORREGIDO EL TYPO AQUÍ, BRO! ⚡
                    className="absolute right-3.5 p-1 text-neutral-500 hover:text-neutral-300 focus:outline-none transition-colors active:scale-90 select-none"
                    title={verPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                  >
                    {verPassword ? (
                      /* Icono: Ojo Tachado (Moderno) */
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.822 7.822 3 3m-3-3-3.65-3.65m0 0a3 3 0 1 0-4.243-4.243m4.242 4.242L9.88 9.88" />
                      </svg>
                    ) : (
                      /* Icono: Ojo Abierto (Moderno) */
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" />
                        <circle cx={12} cy={12} r={3} strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {localStorage.getItem('nexus_biometric_id') && (
                <button
                  type="button" onClick={() => handleLoginConHuella(localStorage.getItem('nexus_biometric_id'))}
                  className="w-full rounded-xl bg-neutral-950 border border-neutral-800/80 p-3 text-xs font-bold text-emerald-400 transition active:scale-[0.98] flex items-center justify-center space-x-2"
                >
                  <span>☝🏽</span> <span>Entrar con Huella Guardada</span>
                </button>
              )}

              <button 
                type="submit" disabled={loading}
                className="w-full rounded-xl bg-emerald-500 disabled:bg-neutral-800 disabled:text-neutral-600 p-3.5 text-sm font-bold text-neutral-950 transition active:scale-[0.98] mt-2"
              >
                {loading ? 'Procesando...' : isRegistering ? 'Crear Cuenta' : 'Iniciar Sesión'}
              </button>
            </form>
          )}

          {!mostrarBotonRegistroBiometrico && (
            <div className="mt-4 text-center">
              <button 
                type="button" onClick={() => { setIsRegistering(!isRegistering); setMessage(''); }}
                className="text-xs text-neutral-400 hover:text-emerald-400 transition font-medium"
              >
                {isRegistering ? '¿Ya tienes cuenta? Inicia Sesión' : '¿No tienes cuenta? Regístrate aquí'}
              </button>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}