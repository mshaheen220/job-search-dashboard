import { createClient } from '@supabase/supabase-js';

// The publishable key is meant to be public. Access is controlled by the row level
// security rules in supabase/migrations. Never put a secret key here.
const url = import.meta.env.VITE_SUPABASE_URL ?? 'https://ccxzdsrofkgnpflpmwga.supabase.co';
const key = import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_Mj5h-gqxbOJmbRZmpOYPxQ_b2H6iB4K';

export const supabase = createClient(url, key);
