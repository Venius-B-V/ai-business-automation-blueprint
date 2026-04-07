/**
 * Automation Actions
 *
 * Pre-built action handlers for the workflow engine.
 * Each action is a self-contained function that can be used in workflows.
 *
 * @author Venius B.V. (https://venius.nl)
 */

import { createAdminClient } from '../supabase';
import type { WorkflowContext } from '../workflows/types';

// ─── CRM Actions ─────────────────────────────────────────

export async function crmCreateContact(
  config: Record<string, unknown>,
  ctx: WorkflowContext
): Promise<Record<string, unknown>> {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from('contacts')
    .insert({
      first_name: config.firstName || ctx.variables.firstName,
      last_name: config.lastName || ctx.variables.lastName,
      email: config.email || ctx.variables.email,
      phone: config.phone || ctx.variables.phone,
      company: config.company || ctx.variables.company,
      source: config.source || ctx.variables.source,
      status: (config.status as string) || 'lead',
      tags: (config.tags as string[]) || [],
      custom_fields: (config.customFields as Record<string, unknown>) || {},
    })
    .select()
    .single();

  if (error) throw new Error(`CRM create contact failed: ${error.message}`);
  return data;
}

export async function crmUpdateContact(
  config: Record<string, unknown>,
  ctx: WorkflowContext
): Promise<void> {
  const supabase = createAdminClient();
  const contactId = (config.contactId || ctx.variables.contactId) as string;

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (config.status) updates.status = config.status;
  if (config.tags) updates.tags = config.tags;
  if (config.assignedTo) updates.assigned_to = config.assignedTo;

  const { error } = await supabase
    .from('contacts')
    .update(updates)
    .eq('id', contactId);

  if (error) throw new Error(`CRM update failed: ${error.message}`);
}

export async function crmAssignContact(
  config: Record<string, unknown>,
  ctx: WorkflowContext
): Promise<{ assignedTo: string }> {
  const supabase = createAdminClient();
  const strategy = config.strategy as string;

  // Get available team members
  const { data: reps } = await supabase
    .from('users')
    .select('id, current_leads')
    .eq('team', config.pool || 'sales')
    .eq('is_available', true)
    .order('current_leads', { ascending: true });

  if (!reps || reps.length === 0) {
    throw new Error('No available team members for assignment');
  }

  // Select rep based on strategy
  const selectedRep = strategy === 'round_robin' ? reps[0] : reps[0];

  // Assign contact
  const contactId = ctx.variables.id as string || ctx.variables.contactId as string;
  await supabase
    .from('contacts')
    .update({ assigned_to: selectedRep.id, updated_at: new Date().toISOString() })
    .eq('id', contactId);

  return { assignedTo: selectedRep.id };
}

export async function crmCreateDeal(
  config: Record<string, unknown>,
  ctx: WorkflowContext
): Promise<Record<string, unknown>> {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from('deals')
    .insert({
      title: config.title as string,
      stage: (config.stage as string) || 'new',
      contact_id: ctx.variables.id as string || ctx.variables.contactId as string,
      value: (config.value as number) || 0,
      probability: getProbabilityForStage((config.stage as string) || 'new'),
    })
    .select()
    .single();

  if (error) throw new Error(`CRM create deal failed: ${error.message}`);
  return data;
}

export async function crmLogActivity(
  config: Record<string, unknown>,
  ctx: WorkflowContext
): Promise<void> {
  const supabase = createAdminClient();

  await supabase.from('activities').insert({
    type: config.type as string,
    title: config.title as string,
    description: config.details ? JSON.stringify(config.details) : null,
    contact_id: ctx.variables.id as string || ctx.variables.contactId as string,
    user_id: 'system',
  });
}

// ─── Email Actions ───────────────────────────────────────

export async function emailSend(
  config: Record<string, unknown>,
  ctx: WorkflowContext
): Promise<{ sent: boolean; messageId: string }> {
  const template = config.template as string;
  const to = (config.to as string) || (ctx.variables.email as string);

  // In production, this would use SendGrid, Mailgun, etc.
  console.log(`📧 Sending email template "${template}" to ${to}`);

  return {
    sent: true,
    messageId: `msg_${Date.now()}`,
  };
}

export async function emailAddToSequence(
  config: Record<string, unknown>,
  ctx: WorkflowContext
): Promise<void> {
  const sequenceId = config.sequenceId as string;
  const contactId = ctx.variables.id as string || ctx.variables.contactId as string;

  console.log(`📋 Adding contact ${contactId} to sequence ${sequenceId}`);
  // In production, this would create sequence enrollment records
}

// ─── Notification Actions ────────────────────────────────

export async function notificationSend(
  config: Record<string, unknown>,
  ctx: WorkflowContext
): Promise<void> {
  const channels = config.channels as string[];
  const message = config.message as string;

  for (const channel of channels) {
    console.log(`🔔 [${channel}] ${message}`);

    switch (channel) {
      case 'slack':
        // await sendSlackMessage(config.slackChannel, message);
        break;
      case 'email':
        // await sendNotificationEmail(config.to, message);
        break;
      case 'sms':
        // await sendSMS(config.to, message);
        break;
    }
  }
}

// ─── Helpers ─────────────────────────────────────────────

function getProbabilityForStage(stage: string): number {
  const probabilities: Record<string, number> = {
    new: 10,
    qualified: 25,
    proposal: 50,
    negotiation: 75,
    won: 100,
    lost: 0,
  };
  return probabilities[stage] || 10;
}

// ─── Action Registry ─────────────────────────────────────

/** Register all built-in actions with the workflow engine */
export function registerBuiltInActions(engine: {
  registerAction: (name: string, handler: Function) => void;
}) {
  engine.registerAction('crm.create_contact', crmCreateContact);
  engine.registerAction('crm.update_contact', crmUpdateContact);
  engine.registerAction('crm.assign_contact', crmAssignContact);
  engine.registerAction('crm.create_deal', crmCreateDeal);
  engine.registerAction('crm.log_activity', crmLogActivity);
  engine.registerAction('email.send', emailSend);
  engine.registerAction('email.add_to_sequence', emailAddToSequence);
  engine.registerAction('notification.send', notificationSend);
}
