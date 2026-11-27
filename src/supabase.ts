import { createClient } from '@supabase/supabase-js';

// Publishable (public) key: safe to ship in the browser. Access is governed by row level security.
const SUPABASE_URL = 'https://rcebnygquqsdzkqtwmtb.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_qQwUW-XB-3IetqI_mKwJcg_UN0C-AZi';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false },
});
