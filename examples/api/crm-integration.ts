/**
 * CRM Integration Example
 *
 * TypeScript patterns for integrating with the CRM module.
 * Demonstrates contact management, deal pipeline, and activity tracking.
 *
 * @author Venius B.V. (https://venius.nl)
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

// ─── Types ───────────────────────────────────────────────

interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  company?: string;
  jobTitle?: string;
  source: string;
  status: 'lead' | 'prospect' | 'customer' | 'churned';
  tags: string[];
  customFields: Record<string, unknown>;
  assignedTo?: string;
  createdAt: string;
  updatedAt: string;
}

interface Deal {
  id: string;
  title: string;
  value: number;
  currency: string;
  stage: 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost';
  probability: number;
  contactId: string;
  assignedTo?: string;
  expectedCloseDate?: string;
  notes?: string;
  createdAt: string;
}

interface Activity {
  id: string;
  type: 'call' | 'email' | 'meeting' | 'note' | 'task';
  title: string;
  description?: string;
  contactId: string;
  dealId?: string;
  userId: string;
  scheduledAt?: string;
  completedAt?: string;
  createdAt: string;
}

// ─── CRM Client ──────────────────────────────────────────

export class CRMClient {
  private supabase: SupabaseClient;

  constructor(supabaseUrl: string, supabaseKey: string) {
    this.supabase = createClient(supabaseUrl, supabaseKey);
  }

  // ─── Contacts ────────────────────────────────────────

  /** Create a new contact in the CRM */
  async createContact(data: Omit<Contact, 'id' | 'createdAt' | 'updatedAt'>): Promise<Contact> {
    const { data: contact, error } = await this.supabase
      .from('contacts')
      .insert({
        first_name: data.firstName,
        last_name: data.lastName,
        email: data.email,
        phone: data.phone,
        company: data.company,
        job_title: data.jobTitle,
        source: data.source,
        status: data.status || 'lead',
        tags: data.tags || [],
        custom_fields: data.customFields || {},
        assigned_to: data.assignedTo,
      })
      .select()
      .single();

    if (error) throw new CRMError('Failed to create contact', error);
    return this.mapContact(contact);
  }

  /** Search contacts with filters */
  async searchContacts(query: {
    search?: string;
    status?: string;
    source?: string;
    tags?: string[];
    limit?: number;
    offset?: number;
  }): Promise<{ contacts: Contact[]; total: number }> {
    let dbQuery = this.supabase
      .from('contacts')
      .select('*', { count: 'exact' });

    if (query.search) {
      dbQuery = dbQuery.or(
        `first_name.ilike.%${query.search}%,last_name.ilike.%${query.search}%,email.ilike.%${query.search}%,company.ilike.%${query.search}%`
      );
    }
    if (query.status) dbQuery = dbQuery.eq('status', query.status);
    if (query.source) dbQuery = dbQuery.eq('source', query.source);
    if (query.tags?.length) dbQuery = dbQuery.overlaps('tags', query.tags);

    dbQuery = dbQuery
      .order('created_at', { ascending: false })
      .range(query.offset || 0, (query.offset || 0) + (query.limit || 20) - 1);

    const { data, error, count } = await dbQuery;
    if (error) throw new CRMError('Failed to search contacts', error);

    return {
      contacts: (data || []).map(this.mapContact),
      total: count || 0,
    };
  }

  // ─── Deals ───────────────────────────────────────────

  /** Create a new deal in the pipeline */
  async createDeal(data: {
    title: string;
    value: number;
    contactId: string;
    stage?: Deal['stage'];
    assignedTo?: string;
    expectedCloseDate?: string;
  }): Promise<Deal> {
    const stageProbability: Record<string, number> = {
      new: 10, qualified: 25, proposal: 50,
      negotiation: 75, won: 100, lost: 0,
    };

    const stage = data.stage || 'new';

    const { data: deal, error } = await this.supabase
      .from('deals')
      .insert({
        title: data.title,
        value: data.value,
        contact_id: data.contactId,
        stage,
        probability: stageProbability[stage],
        assigned_to: data.assignedTo,
        expected_close_date: data.expectedCloseDate,
      })
      .select()
      .single();

    if (error) throw new CRMError('Failed to create deal', error);
    return this.mapDeal(deal);
  }

  /** Move a deal to a new pipeline stage */
  async updateDealStage(dealId: string, newStage: Deal['stage']): Promise<void> {
    const stageProbability: Record<string, number> = {
      new: 10, qualified: 25, proposal: 50,
      negotiation: 75, won: 100, lost: 0,
    };

    const { error } = await this.supabase
      .from('deals')
      .update({
        stage: newStage,
        probability: stageProbability[newStage],
        updated_at: new Date().toISOString(),
      })
      .eq('id', dealId);

    if (error) throw new CRMError('Failed to update deal stage', error);
  }

  /** Get pipeline summary with forecasting */
  async getPipelineSummary(): Promise<{
    stages: { stage: string; count: number; totalValue: number; weightedValue: number }[];
    totalPipeline: number;
    weightedForecast: number;
  }> {
    const { data: deals, error } = await this.supabase
      .from('deals')
      .select('stage, value, probability')
      .not('stage', 'in', '("won","lost")');

    if (error) throw new CRMError('Failed to get pipeline', error);

    const stageMap = new Map<string, { count: number; totalValue: number; weightedValue: number }>();

    for (const deal of deals || []) {
      const existing = stageMap.get(deal.stage) || { count: 0, totalValue: 0, weightedValue: 0 };
      existing.count++;
      existing.totalValue += deal.value;
      existing.weightedValue += deal.value * (deal.probability / 100);
      stageMap.set(deal.stage, existing);
    }

    const stages = Array.from(stageMap.entries()).map(([stage, data]) => ({
      stage,
      ...data,
    }));

    return {
      stages,
      totalPipeline: stages.reduce((sum, s) => sum + s.totalValue, 0),
      weightedForecast: stages.reduce((sum, s) => sum + s.weightedValue, 0),
    };
  }

  // ─── Activities ──────────────────────────────────────

  /** Log an activity for a contact */
  async logActivity(data: {
    type: Activity['type'];
    title: string;
    description?: string;
    contactId: string;
    dealId?: string;
    userId: string;
  }): Promise<Activity> {
    const { data: activity, error } = await this.supabase
      .from('activities')
      .insert({
        type: data.type,
        title: data.title,
        description: data.description,
        contact_id: data.contactId,
        deal_id: data.dealId,
        user_id: data.userId,
      })
      .select()
      .single();

    if (error) throw new CRMError('Failed to log activity', error);
    return this.mapActivity(activity);
  }

  // ─── Helpers ─────────────────────────────────────────

  private mapContact(row: Record<string, any>): Contact {
    return {
      id: row.id,
      firstName: row.first_name,
      lastName: row.last_name,
      email: row.email,
      phone: row.phone,
      company: row.company,
      jobTitle: row.job_title,
      source: row.source,
      status: row.status,
      tags: row.tags || [],
      customFields: row.custom_fields || {},
      assignedTo: row.assigned_to,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private mapDeal(row: Record<string, any>): Deal {
    return {
      id: row.id,
      title: row.title,
      value: row.value,
      currency: row.currency,
      stage: row.stage,
      probability: row.probability,
      contactId: row.contact_id,
      assignedTo: row.assigned_to,
      expectedCloseDate: row.expected_close_date,
      notes: row.notes,
      createdAt: row.created_at,
    };
  }

  private mapActivity(row: Record<string, any>): Activity {
    return {
      id: row.id,
      type: row.type,
      title: row.title,
      description: row.description,
      contactId: row.contact_id,
      dealId: row.deal_id,
      userId: row.user_id,
      scheduledAt: row.scheduled_at,
      completedAt: row.completed_at,
      createdAt: row.created_at,
    };
  }
}

// ─── Error Class ─────────────────────────────────────────

class CRMError extends Error {
  constructor(message: string, public details?: unknown) {
    super(message);
    this.name = 'CRMError';
  }
}

// ─── Usage Example ───────────────────────────────────────

async function example() {
  const crm = new CRMClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  );

  // Create a contact
  const contact = await crm.createContact({
    firstName: 'Jan',
    lastName: 'de Vries',
    email: 'jan@example.nl',
    company: 'TechBedrijf BV',
    source: 'website',
    status: 'lead',
    tags: ['mkb', 'automation-interested'],
    customFields: { industry: 'technology' },
  });

  // Create a deal
  const deal = await crm.createDeal({
    title: 'TechBedrijf — CRM Implementation',
    value: 15000,
    contactId: contact.id,
    stage: 'qualified',
  });

  // Log activity
  await crm.logActivity({
    type: 'call',
    title: 'Discovery call with Jan',
    description: 'Discussed automation needs, interested in CRM + invoicing',
    contactId: contact.id,
    dealId: deal.id,
    userId: 'current-user-id',
  });

  // Get pipeline summary
  const pipeline = await crm.getPipelineSummary();
  console.log(`Pipeline: €${pipeline.totalPipeline} total, €${pipeline.weightedForecast} weighted`);
}
