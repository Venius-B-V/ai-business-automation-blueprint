/**
 * Contact Management Module
 *
 * CRUD operations and search functionality for contacts.
 *
 * @author Venius B.V. (https://venius.nl)
 */

import { createAdminClient } from '../supabase';

// ─── Types ───────────────────────────────────────────────

export interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone?: string;
  company?: string;
  jobTitle?: string;
  source: string;
  status: string;
  tags: string[];
  customFields: Record<string, unknown>;
  assignedTo?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContactSearchParams {
  query?: string;
  status?: string;
  source?: string;
  tags?: string[];
  assignedTo?: string;
  page?: number;
  pageSize?: number;
  sortBy?: 'created_at' | 'updated_at' | 'first_name' | 'company';
  sortOrder?: 'asc' | 'desc';
}

export interface ContactSearchResult {
  contacts: Contact[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// ─── Contact Service ─────────────────────────────────────

export async function searchContacts(params: ContactSearchParams = {}): Promise<ContactSearchResult> {
  const supabase = createAdminClient();
  const page = params.page || 1;
  const pageSize = params.pageSize || 20;
  const offset = (page - 1) * pageSize;

  let query = supabase.from('contacts').select('*', { count: 'exact' });

  // Apply filters
  if (params.query) {
    query = query.or(
      `first_name.ilike.%${params.query}%,last_name.ilike.%${params.query}%,email.ilike.%${params.query}%,company.ilike.%${params.query}%`
    );
  }
  if (params.status) query = query.eq('status', params.status);
  if (params.source) query = query.eq('source', params.source);
  if (params.assignedTo) query = query.eq('assigned_to', params.assignedTo);
  if (params.tags?.length) query = query.overlaps('tags', params.tags);

  // Apply sorting and pagination
  const sortBy = params.sortBy || 'created_at';
  const sortOrder = params.sortOrder || 'desc';
  query = query
    .order(sortBy, { ascending: sortOrder === 'asc' })
    .range(offset, offset + pageSize - 1);

  const { data, error, count } = await query;

  if (error) throw new Error(`Search failed: ${error.message}`);

  const total = count || 0;
  return {
    contacts: (data || []).map(mapToContact),
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export async function getContactById(id: string): Promise<Contact | null> {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from('contacts')
    .select('*')
    .eq('id', id)
    .single();

  if (error) return null;
  return mapToContact(data);
}

export async function updateContact(
  id: string,
  updates: Partial<{
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    company: string;
    jobTitle: string;
    status: string;
    tags: string[];
    customFields: Record<string, unknown>;
    assignedTo: string;
  }>
): Promise<Contact> {
  const supabase = createAdminClient();

  const dbUpdates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (updates.firstName) dbUpdates.first_name = updates.firstName;
  if (updates.lastName) dbUpdates.last_name = updates.lastName;
  if (updates.email) dbUpdates.email = updates.email;
  if (updates.phone !== undefined) dbUpdates.phone = updates.phone;
  if (updates.company !== undefined) dbUpdates.company = updates.company;
  if (updates.jobTitle !== undefined) dbUpdates.job_title = updates.jobTitle;
  if (updates.status) dbUpdates.status = updates.status;
  if (updates.tags) dbUpdates.tags = updates.tags;
  if (updates.customFields) dbUpdates.custom_fields = updates.customFields;
  if (updates.assignedTo) dbUpdates.assigned_to = updates.assignedTo;

  const { data, error } = await supabase
    .from('contacts')
    .update(dbUpdates)
    .eq('id', id)
    .select()
    .single();

  if (error) throw new Error(`Failed to update contact: ${error.message}`);
  return mapToContact(data);
}

export async function deleteContact(id: string): Promise<void> {
  const supabase = createAdminClient();

  const { error } = await supabase.from('contacts').delete().eq('id', id);
  if (error) throw new Error(`Failed to delete contact: ${error.message}`);
}

export async function addTagsToContact(id: string, newTags: string[]): Promise<void> {
  const contact = await getContactById(id);
  if (!contact) throw new Error(`Contact ${id} not found`);

  const mergedTags = [...new Set([...contact.tags, ...newTags])];
  await updateContact(id, { tags: mergedTags });
}

// ─── Helper ──────────────────────────────────────────────

function mapToContact(row: Record<string, unknown>): Contact {
  return {
    id: row.id as string,
    firstName: row.first_name as string,
    lastName: row.last_name as string,
    fullName: `${row.first_name} ${row.last_name}`,
    email: row.email as string,
    phone: (row.phone as string) || undefined,
    company: (row.company as string) || undefined,
    jobTitle: (row.job_title as string) || undefined,
    source: row.source as string,
    status: row.status as string,
    tags: (row.tags as string[]) || [],
    customFields: (row.custom_fields as Record<string, unknown>) || {},
    assignedTo: (row.assigned_to as string) || undefined,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}
