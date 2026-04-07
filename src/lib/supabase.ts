/**
 * Supabase Client Configuration
 *
 * Creates and exports Supabase client instances for use throughout the application.
 * Supports both browser-side and server-side clients.
 *
 * @author Venius B.V. (https://venius.nl)
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

/**
 * Browser-side Supabase client
 * Uses the anon key — respects Row Level Security (RLS)
 */
export const supabase = createClient(supabaseUrl, supabaseAnonKey);

/**
 * Server-side Supabase client with admin privileges
 * Uses the service role key — bypasses RLS
 * Only use in server components, API routes, and background jobs
 */
export function createAdminClient() {
  if (!supabaseServiceKey) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is not configured');
  }
  return createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false },
  });
}

/**
 * Database types for type-safe queries
 */
export interface Database {
  public: {
    Tables: {
      contacts: {
        Row: {
          id: string;
          first_name: string;
          last_name: string;
          email: string;
          phone: string | null;
          company: string | null;
          job_title: string | null;
          source: string;
          status: string;
          tags: string[];
          custom_fields: Record<string, unknown>;
          assigned_to: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['contacts']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['contacts']['Insert']>;
      };
      deals: {
        Row: {
          id: string;
          title: string;
          value: number;
          currency: string;
          stage: string;
          probability: number;
          contact_id: string;
          assigned_to: string | null;
          expected_close_date: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['deals']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['deals']['Insert']>;
      };
      activities: {
        Row: {
          id: string;
          type: string;
          title: string;
          description: string | null;
          contact_id: string;
          deal_id: string | null;
          user_id: string;
          scheduled_at: string | null;
          completed_at: string | null;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['activities']['Row'], 'id' | 'created_at'>;
        Update: Partial<Database['public']['Tables']['activities']['Insert']>;
      };
      invoices: {
        Row: {
          id: string;
          invoice_number: string;
          deal_id: string;
          contact_id: string;
          status: string;
          items: Record<string, unknown>[];
          subtotal: number;
          tax_rate: number;
          tax_amount: number;
          total: number;
          currency: string;
          due_date: string;
          paid_at: string | null;
          stripe_invoice_id: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['invoices']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['invoices']['Insert']>;
      };
    };
  };
}
