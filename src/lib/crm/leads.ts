/**
 * Lead Management Module
 *
 * Core business logic for managing leads in the CRM.
 * Handles creation, scoring, routing, and lifecycle management.
 *
 * @author Venius B.V. (https://venius.nl)
 */

import { createAdminClient } from '../supabase';

// ─── Types ───────────────────────────────────────────────

export interface Lead {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  company?: string;
  jobTitle?: string;
  source: string;
  status: LeadStatus;
  score?: number;
  grade?: LeadGrade;
  tags: string[];
  assignedTo?: string;
  customFields: Record<string, unknown>;
  createdAt: string;
}

export type LeadStatus = 'new' | 'contacted' | 'qualified' | 'unqualified' | 'converted';
export type LeadGrade = 'A' | 'B' | 'C' | 'D';

export interface LeadCreateInput {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  company?: string;
  jobTitle?: string;
  source: string;
  tags?: string[];
  customFields?: Record<string, unknown>;
}

// ─── Lead Service ────────────────────────────────────────

export async function createLead(input: LeadCreateInput): Promise<Lead> {
  const supabase = createAdminClient();

  // Check for existing lead with same email
  const { data: existing } = await supabase
    .from('contacts')
    .select('id')
    .eq('email', input.email)
    .single();

  if (existing) {
    throw new Error(`Lead with email ${input.email} already exists (ID: ${existing.id})`);
  }

  const { data, error } = await supabase
    .from('contacts')
    .insert({
      first_name: input.firstName,
      last_name: input.lastName,
      email: input.email,
      phone: input.phone || null,
      company: input.company || null,
      job_title: input.jobTitle || null,
      source: input.source,
      status: 'lead',
      tags: input.tags || [],
      custom_fields: input.customFields || {},
    })
    .select()
    .single();

  if (error) throw new Error(`Failed to create lead: ${error.message}`);
  return mapToLead(data);
}

export async function getLeadsByStatus(status: LeadStatus): Promise<Lead[]> {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from('contacts')
    .select('*')
    .eq('status', status === 'new' ? 'lead' : status)
    .order('created_at', { ascending: false });

  if (error) throw new Error(`Failed to fetch leads: ${error.message}`);
  return (data || []).map(mapToLead);
}

export async function updateLeadScore(
  leadId: string,
  score: number,
  grade: LeadGrade
): Promise<void> {
  const supabase = createAdminClient();

  const { error } = await supabase
    .from('contacts')
    .update({
      custom_fields: { score, grade },
      updated_at: new Date().toISOString(),
    })
    .eq('id', leadId);

  if (error) throw new Error(`Failed to update lead score: ${error.message}`);
}

export async function assignLead(leadId: string, userId: string): Promise<void> {
  const supabase = createAdminClient();

  const { error } = await supabase
    .from('contacts')
    .update({
      assigned_to: userId,
      status: 'contacted',
      updated_at: new Date().toISOString(),
    })
    .eq('id', leadId);

  if (error) throw new Error(`Failed to assign lead: ${error.message}`);
}

export async function convertLeadToCustomer(leadId: string): Promise<void> {
  const supabase = createAdminClient();

  const { error } = await supabase
    .from('contacts')
    .update({
      status: 'customer',
      updated_at: new Date().toISOString(),
    })
    .eq('id', leadId);

  if (error) throw new Error(`Failed to convert lead: ${error.message}`);
}

// ─── Helper ──────────────────────────────────────────────

function mapToLead(row: Record<string, unknown>): Lead {
  const customFields = (row.custom_fields as Record<string, unknown>) || {};
  return {
    id: row.id as string,
    firstName: row.first_name as string,
    lastName: row.last_name as string,
    email: row.email as string,
    phone: (row.phone as string) || undefined,
    company: (row.company as string) || undefined,
    jobTitle: (row.job_title as string) || undefined,
    source: row.source as string,
    status: (row.status as LeadStatus) || 'new',
    score: customFields.score as number | undefined,
    grade: customFields.grade as LeadGrade | undefined,
    tags: (row.tags as string[]) || [],
    assignedTo: (row.assigned_to as string) || undefined,
    customFields,
    createdAt: row.created_at as string,
  };
}
