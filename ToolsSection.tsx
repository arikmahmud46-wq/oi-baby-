
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://nbkcpvimexruomwijthu.supabase.co';
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_8edW0Nf75-5gpHz1yIoPYA_8Yyczo29';

export const supabase = createClient(supabaseUrl, supabaseKey);
