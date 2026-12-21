import {createClient} from '@supabase/supabase-js';
export const cloud=createClient('https://htziqaxhhlcihknmjxzo.supabase.co','sb_publishable_Ddoi1WnwX8mzLkXEm7OYJw_M12PjMNH',{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
