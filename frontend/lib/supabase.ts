import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import { config, isSupabaseConfigured } from './env-validator'

// Supabase client for client-side operations
// Use validated environment variables from env-validator
const supabaseUrl = config.supabase.url
const supabaseAnonKey = config.supabase.anonKey

export const supabase = isSupabaseConfigured()
  ? createSupabaseClient<Database>(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null

// Supabase client for server-side operations (with service role key)
export const supabaseAdmin = isSupabaseConfigured()
  ? createSupabaseClient<Database>(
      supabaseUrl,
      config.supabase.serviceRoleKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    )
  : null

// Helper function to create client (returns admin client for API routes)
export function createClient() {
  return supabaseAdmin
}
