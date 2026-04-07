/**
 * Workflow Types
 *
 * TypeScript type definitions for the workflow engine.
 *
 * @author Venius B.V. (https://venius.nl)
 */

// ─── Workflow Definition ─────────────────────────────────

export interface Workflow {
  id: string;
  name: string;
  description: string;
  version: string;
  isActive: boolean;
  trigger: WorkflowTrigger;
  steps: WorkflowStep[];
  errorHandling?: ErrorHandlingConfig;
  metadata?: WorkflowMetadata;
}

export interface WorkflowTrigger {
  type: 'webhook' | 'event' | 'schedule' | 'manual';
  event?: string;
  sources?: string[];
  condition?: TriggerCondition;
  schedule?: string; // cron expression
}

export interface TriggerCondition {
  field: string;
  operator: 'equals' | 'not_equals' | 'contains' | 'greater_than' | 'less_than';
  value: unknown;
}

// ─── Workflow Steps ──────────────────────────────────────

export interface WorkflowStep {
  id: string;
  name: string;
  type: 'action' | 'condition' | 'wait' | 'ai_action';
  action?: string;
  config?: Record<string, unknown>;

  // Condition branches
  onTrue?: WorkflowStep[];
  onFalse?: WorkflowStep[];
}

// ─── Execution Context ───────────────────────────────────

export interface WorkflowContext {
  workflowId: string;
  triggerData: Record<string, unknown>;
  variables: Record<string, unknown>;
  stepResults: StepResult[];
}

// ─── Results ─────────────────────────────────────────────

export interface WorkflowResult {
  workflowId: string;
  status: 'running' | 'completed' | 'failed' | 'skipped';
  steps: StepResult[];
  error?: string;
  startedAt: string;
  completedAt?: string;
  durationMs?: number;
}

export interface StepResult {
  stepId: string;
  stepName: string;
  status: 'completed' | 'failed' | 'skipped';
  output?: unknown;
  error?: string;
  durationMs: number;
}

// ─── Configuration ───────────────────────────────────────

export interface ErrorHandlingConfig {
  onError: 'stop' | 'log_and_continue' | 'pause_and_notify' | 'fallback_to_human';
  retryAttempts?: number;
  retryDelay?: string;
  notifyOnFailure?: boolean;
  fallbackTeam?: string;
}

export interface WorkflowMetadata {
  author?: string;
  createdAt?: string;
  updatedAt?: string;
  tags?: string[];
}

// ─── Action Types ────────────────────────────────────────

export interface ActionConfig {
  /** CRM actions */
  'crm.create_contact': {
    status: string;
    tags: string[];
    customFields: Record<string, unknown>;
  };
  'crm.update_contact': {
    status?: string;
    tags?: string[];
  };
  'crm.assign_contact': {
    strategy: 'round_robin' | 'least_loaded' | 'manual';
    pool: string;
  };
  'crm.create_deal': {
    title: string;
    stage: string;
    value?: number;
  };
  'crm.log_activity': {
    type: string;
    title: string;
    details?: Record<string, unknown>;
  };

  /** Email actions */
  'email.send': {
    template: string;
    to?: string;
    personalizeWithAI?: boolean;
    variables?: Record<string, string>;
  };
  'email.add_to_sequence': {
    sequenceId: string;
  };

  /** AI actions */
  'ai.score_lead': {
    model: string;
    criteria: string[];
    outputField: string;
  };
  'ai.classify': {
    model: string;
    categories: string[];
    detectSentiment?: boolean;
    detectUrgency?: boolean;
  };
  'ai.auto_respond': {
    model: string;
    knowledgeBase?: string;
    maxTokens?: number;
  };

  /** Notification actions */
  'notification.send': {
    channels: ('slack' | 'email' | 'sms')[];
    to?: string;
    message: string;
  };

  /** Invoicing actions */
  'invoicing.create': {
    items: unknown[];
    taxRate: number;
    currency: string;
    dueInDays: number;
  };

  /** Scheduling actions */
  'scheduler.create_reminders': {
    schedules: {
      trigger: string;
      template: string;
    }[];
  };
}
