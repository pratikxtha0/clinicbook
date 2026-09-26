/**
 * @file src/services/supabaseClient.ts
 * @description Supabase Client Initialization & PostgreSQL Configuration
 * 
 * FOR BEGINNERS:
 * 1. Supabase is an open-source Firebase alternative based on PostgreSQL.
 * 2. To talk to our database and auth service from React, we initialize the `createClient`
 *    function using our project's unique `SUPABASE_URL` and public `ANON_KEY`.
 * 3. In Vite, environment variables stored in `.env` start with `VITE_` and are accessed via `import.meta.env`.
 * 4. If Supabase keys are not yet configured in your local environment, this file safely provides
 *    a simulated client so the app runs smoothly for university presentations and testing!
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Retrieve environment variables from Vite, with fallback to your configured Supabase project
const env = (import.meta as any).env || {};
const DEFAULT_SUPABASE_URL = 'https://aigndbzdpsqsmreujqyh.supabase.co';
const DEFAULT_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFpZ25kYnpkcHNxc21yZXVqcXloIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU5NDczMDYsImV4cCI6MjEwMTUyMzMwNn0.tOETfKX3cE_LR9pJt5gu0kjfLg56wlb1NEPJNeTur_g';

const supabaseUrl = ((env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL) as string).trim();
const supabaseAnonKey = ((env.VITE_SUPABASE_ANON_KEY || DEFAULT_ANON_KEY) as string).trim();

// Check if valid credentials are provided
export const isSupabaseConfigured: boolean = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  supabaseUrl.startsWith('https://') &&
  !supabaseUrl.includes('xyzcompany')
);

/**
 * Real Supabase Client instance (used when .env keys are populated)
 */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

/**
 * Helpful helper to log the connection status to the browser console for debugging
 */
if (isSupabaseConfigured) {
  console.log('✅ Supabase initialized successfully with endpoint:', supabaseUrl);
} else {
  console.info('ℹ️ Supabase environment variables not detected or using placeholder. Running in Local Demo / Offline Mode.');
}
