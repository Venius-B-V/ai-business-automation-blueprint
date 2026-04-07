/**
 * Automation Triggers
 *
 * Event-driven trigger system for workflow automation.
 * Handles webhook triggers, event triggers, and scheduled triggers.
 *
 * @author Venius B.V. (https://venius.nl)
 */

import { workflowEngine } from '../workflows/engine';
import { createAdminClient } from '../supabase';
import type { Workflow } from '../workflows/types';

// ─── Types ───────────────────────────────────────────────

export interface TriggerEvent {
  type: string;
  source: string;
  data: Record<string, unknown>;
  timestamp: string;
}

// ─── Trigger Registry ────────────────────────────────────

const registeredWorkflows: Map<string, Workflow[]> = new Map();

/** Register a workflow for a specific event type */
export function registerWorkflow(eventType: string, workflow: Workflow) {
  const existing = registeredWorkflows.get(eventType) || [];
  existing.push(workflow);
  registeredWorkflows.set(eventType, existing);
}

/** Fire a trigger event — executes all matching workflows */
export async function fireTrigger(event: TriggerEvent): Promise<void> {
  const workflows = registeredWorkflows.get(event.type) || [];

  // Also check database for registered workflows
  const dbWorkflows = await loadWorkflowsForEvent(event.type);
  const allWorkflows = [...workflows, ...dbWorkflows];

  if (allWorkflows.length === 0) {
    console.log(`No workflows registered for event: ${event.type}`);
    return;
  }

  // Execute all matching workflows
  const executions = allWorkflows
    .filter((w) => w.isActive)
    .map((workflow) =>
      workflowEngine.execute(workflow, {
        ...event.data,
        _trigger: {
          type: event.type,
          source: event.source,
          timestamp: event.timestamp,
        },
      })
    );

  const results = await Promise.allSettled(executions);

  // Log any failures
  for (const result of results) {
    if (result.status === 'rejected') {
      console.error('Workflow execution failed:', result.reason);
    }
  }
}

// ─── Predefined Triggers ─────────────────────────────────

/** Trigger when a new lead is created */
export async function onLeadCreated(leadData: Record<string, unknown>) {
  await fireTrigger({
    type: 'contact.created',
    source: 'crm',
    data: leadData,
    timestamp: new Date().toISOString(),
  });
}

/** Trigger when a deal changes stage */
export async function onDealStageChanged(
  dealId: string,
  fromStage: string,
  toStage: string
) {
  await fireTrigger({
    type: 'deal.stage_changed',
    source: 'crm',
    data: { dealId, fromStage, toStage, newStage: toStage },
    timestamp: new Date().toISOString(),
  });

  // Special trigger for won deals
  if (toStage === 'won') {
    await fireTrigger({
      type: 'deal.won',
      source: 'crm',
      data: { dealId },
      timestamp: new Date().toISOString(),
    });
  }
}

/** Trigger when a form is submitted */
export async function onFormSubmitted(
  formData: Record<string, unknown>,
  source: string
) {
  await fireTrigger({
    type: 'form.submitted',
    source,
    data: formData,
    timestamp: new Date().toISOString(),
  });
}

/** Trigger when a message is received */
export async function onMessageReceived(
  message: string,
  from: string,
  channel: string
) {
  await fireTrigger({
    type: 'message.received',
    source: channel,
    data: { message, from, channel },
    timestamp: new Date().toISOString(),
  });
}

/** Trigger when an invoice is paid */
export async function onInvoicePaid(invoiceData: Record<string, unknown>) {
  await fireTrigger({
    type: 'invoice.paid',
    source: 'stripe',
    data: invoiceData,
    timestamp: new Date().toISOString(),
  });
}

// ─── Database Loading ────────────────────────────────────

async function loadWorkflowsForEvent(eventType: string): Promise<Workflow[]> {
  try {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from('workflows')
      .select('*')
      .eq('trigger_event', eventType)
      .eq('is_active', true);

    return (data || []).map((row) => row.definition as Workflow);
  } catch {
    return [];
  }
}
