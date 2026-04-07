/**
 * Workflow Engine — Core
 *
 * Event-driven workflow execution engine that processes multi-step
 * automations with triggers, conditions, and actions.
 *
 * @author Venius B.V. (https://venius.nl)
 */

import { createAdminClient } from '../supabase';
import type {
  Workflow,
  WorkflowStep,
  WorkflowContext,
  WorkflowResult,
  StepResult,
} from './types';

export class WorkflowEngine {
  private actionHandlers: Map<string, (config: Record<string, unknown>, ctx: WorkflowContext) => Promise<unknown>>;

  constructor() {
    this.actionHandlers = new Map();
  }

  /** Register an action handler */
  registerAction(
    actionName: string,
    handler: (config: Record<string, unknown>, ctx: WorkflowContext) => Promise<unknown>
  ) {
    this.actionHandlers.set(actionName, handler);
  }

  /** Execute a workflow with the given data */
  async execute(workflow: Workflow, triggerData: Record<string, unknown>): Promise<WorkflowResult> {
    const startTime = Date.now();
    const context: WorkflowContext = {
      workflowId: workflow.id,
      triggerData,
      variables: { ...triggerData },
      stepResults: [],
    };

    const result: WorkflowResult = {
      workflowId: workflow.id,
      status: 'running',
      steps: [],
      startedAt: new Date().toISOString(),
    };

    try {
      // Check if workflow is active
      if (!workflow.isActive) {
        result.status = 'skipped';
        return result;
      }

      // Execute each step sequentially
      for (const step of workflow.steps) {
        const stepResult = await this.executeStep(step, context);
        result.steps.push(stepResult);
        context.stepResults.push(stepResult);

        // Store step output in context variables
        if (stepResult.output) {
          context.variables = {
            ...context.variables,
            ...this.flattenOutput(step.id, stepResult.output),
          };
        }

        // Stop execution if step failed and no error handling
        if (stepResult.status === 'failed' && workflow.errorHandling?.onError !== 'log_and_continue') {
          result.status = 'failed';
          result.error = stepResult.error;
          break;
        }
      }

      if (result.status === 'running') {
        result.status = 'completed';
      }
    } catch (error) {
      result.status = 'failed';
      result.error = error instanceof Error ? error.message : 'Unknown error';
    }

    result.completedAt = new Date().toISOString();
    result.durationMs = Date.now() - startTime;

    // Log execution
    await this.logExecution(result);

    return result;
  }

  /** Execute a single workflow step */
  private async executeStep(step: WorkflowStep, context: WorkflowContext): Promise<StepResult> {
    const startTime = Date.now();

    try {
      switch (step.type) {
        case 'action':
          return await this.executeAction(step, context, startTime);

        case 'condition':
          return await this.executeCondition(step, context, startTime);

        case 'wait':
          return await this.executeWait(step, startTime);

        case 'ai_action':
          return await this.executeAIAction(step, context, startTime);

        default:
          return {
            stepId: step.id,
            stepName: step.name,
            status: 'failed',
            error: `Unknown step type: ${step.type}`,
            durationMs: Date.now() - startTime,
          };
      }
    } catch (error) {
      return {
        stepId: step.id,
        stepName: step.name,
        status: 'failed',
        error: error instanceof Error ? error.message : 'Step execution failed',
        durationMs: Date.now() - startTime,
      };
    }
  }

  /** Execute an action step */
  private async executeAction(
    step: WorkflowStep,
    context: WorkflowContext,
    startTime: number
  ): Promise<StepResult> {
    const handler = this.actionHandlers.get(step.action!);
    if (!handler) {
      return {
        stepId: step.id,
        stepName: step.name,
        status: 'failed',
        error: `No handler registered for action: ${step.action}`,
        durationMs: Date.now() - startTime,
      };
    }

    const resolvedConfig = this.resolveVariables(step.config || {}, context.variables);
    const output = await handler(resolvedConfig, context);

    return {
      stepId: step.id,
      stepName: step.name,
      status: 'completed',
      output,
      durationMs: Date.now() - startTime,
    };
  }

  /** Execute a condition step */
  private async executeCondition(
    step: WorkflowStep,
    context: WorkflowContext,
    startTime: number
  ): Promise<StepResult> {
    const config = step.config || {};
    const rules = (config.rules as Array<{ field: string; operator: string; value: unknown }>) || [];

    const conditionMet = this.evaluateRules(rules, context.variables, config.match as string);

    // Execute the appropriate branch
    const branch = conditionMet ? step.onTrue : step.onFalse;
    if (branch) {
      for (const branchStep of branch) {
        await this.executeStep(branchStep, context);
      }
    }

    return {
      stepId: step.id,
      stepName: step.name,
      status: 'completed',
      output: { conditionMet },
      durationMs: Date.now() - startTime,
    };
  }

  /** Execute a wait step */
  private async executeWait(step: WorkflowStep, startTime: number): Promise<StepResult> {
    const duration = step.config?.duration as string;
    // In production, this would schedule a delayed execution
    // For now, we just log it
    return {
      stepId: step.id,
      stepName: step.name,
      status: 'completed',
      output: { waitDuration: duration, scheduled: true },
      durationMs: Date.now() - startTime,
    };
  }

  /** Execute an AI action step */
  private async executeAIAction(
    step: WorkflowStep,
    context: WorkflowContext,
    startTime: number
  ): Promise<StepResult> {
    const handler = this.actionHandlers.get(step.action!);
    if (!handler) {
      return {
        stepId: step.id,
        stepName: step.name,
        status: 'failed',
        error: `No AI handler registered for: ${step.action}`,
        durationMs: Date.now() - startTime,
      };
    }

    const resolvedConfig = this.resolveVariables(step.config || {}, context.variables);
    const output = await handler(resolvedConfig, context);

    return {
      stepId: step.id,
      stepName: step.name,
      status: 'completed',
      output,
      durationMs: Date.now() - startTime,
    };
  }

  /** Evaluate condition rules against context variables */
  private evaluateRules(
    rules: Array<{ field: string; operator: string; value: unknown }>,
    variables: Record<string, unknown>,
    match: string = 'all'
  ): boolean {
    const results = rules.map((rule) => {
      const fieldValue = this.getNestedValue(variables, rule.field);

      switch (rule.operator) {
        case 'equals': return fieldValue === rule.value;
        case 'not_equals': return fieldValue !== rule.value;
        case 'greater_than': return (fieldValue as number) > (rule.value as number);
        case 'less_than': return (fieldValue as number) < (rule.value as number);
        case 'contains': return String(fieldValue).includes(String(rule.value));
        case 'is_not_empty': return fieldValue != null && fieldValue !== '';
        case 'in': return Array.isArray(rule.value) && rule.value.includes(fieldValue);
        default: return false;
      }
    });

    return match === 'any' ? results.some(Boolean) : results.every(Boolean);
  }

  /** Resolve {{variable}} placeholders in config */
  private resolveVariables(
    config: Record<string, unknown>,
    variables: Record<string, unknown>
  ): Record<string, unknown> {
    const resolved: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(config)) {
      if (typeof value === 'string') {
        resolved[key] = value.replace(/\{\{(\w+(?:\.\w+)*)\}\}/g, (_, path) => {
          const val = this.getNestedValue(variables, path);
          return val != null ? String(val) : '';
        });
      } else if (typeof value === 'object' && value !== null) {
        resolved[key] = this.resolveVariables(value as Record<string, unknown>, variables);
      } else {
        resolved[key] = value;
      }
    }

    return resolved;
  }

  /** Get nested value from object using dot notation */
  private getNestedValue(obj: Record<string, unknown>, path: string): unknown {
    return path.split('.').reduce<unknown>((acc, key) => {
      if (acc && typeof acc === 'object') return (acc as Record<string, unknown>)[key];
      return undefined;
    }, obj);
  }

  /** Flatten step output for variable storage */
  private flattenOutput(stepId: string, output: unknown): Record<string, unknown> {
    if (typeof output !== 'object' || output === null) return {};
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(output as Record<string, unknown>)) {
      result[key] = value;
    }
    return result;
  }

  /** Log workflow execution to database */
  private async logExecution(result: WorkflowResult): Promise<void> {
    try {
      const supabase = createAdminClient();
      await supabase.from('workflow_runs').insert({
        workflow_id: result.workflowId,
        status: result.status,
        steps: result.steps,
        error: result.error,
        started_at: result.startedAt,
        completed_at: result.completedAt,
        duration_ms: result.durationMs,
      });
    } catch (error) {
      console.error('Failed to log workflow execution:', error);
    }
  }
}

/** Singleton workflow engine instance */
export const workflowEngine = new WorkflowEngine();
