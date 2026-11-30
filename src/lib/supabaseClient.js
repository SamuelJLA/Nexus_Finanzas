import { createClient } from '@supabase/supabase-js';

// Reemplaza esto con tus credenciales reales de Supabase cuando vayas a conectar la BD
const supabaseUrl = 'https://gumkrrxaaplxgfkhxvvu.supabase.co';
const supabaseAnonKey = 'sb_publishable_plX5_R2dZQV-X0AYtuX2mA_3gsE-2sZ';

// CLAVE: El "export" antes de la constante es obligatorio para que FinanzasDashboard lo pueda leer
export const supabase = createClient(supabaseUrl, supabaseAnonKey);