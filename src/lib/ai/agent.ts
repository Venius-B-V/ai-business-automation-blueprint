/**
 * AI Agent Module
 *
 * Configurable AI agent system for customer support,
 * lead qualification, and content generation.
 *
 * @author Venius B.V. (https://venius.nl)
 */

import OpenAI from 'openai';

// ─── Types ───────────────────────────────────────────────

export interface AgentConfig {
  id: string;
  name: string;
  model: string;
  temperature: number;
  maxTokens: number;
  systemPrompt: string;
}

export interface AgentMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AgentResponse {
  message: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

export interface LeadScoreResult {
  score: number;
  grade: 'A' | 'B' | 'C' | 'D';
  reasoning: string;
  buyingSignals: string[];
  recommendedAction: string;
}

export interface ClassificationResult {
  category: string;
  confidence: number;
  sentiment: 'positive' | 'neutral' | 'negative';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  summary: string;
}

// ─── Agent Service ───────────────────────────────────────

export class AIAgent {
  private openai: OpenAI;
  private config: AgentConfig;
  private conversationHistory: AgentMessage[];

  constructor(config: AgentConfig) {
    this.openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    this.config = config;
    this.conversationHistory = [
      { role: 'system', content: config.systemPrompt },
    ];
  }

  /** Send a message and get a response */
  async chat(userMessage: string): Promise<AgentResponse> {
    this.conversationHistory.push({ role: 'user', content: userMessage });

    const response = await this.openai.chat.completions.create({
      model: this.config.model,
      temperature: this.config.temperature,
      max_tokens: this.config.maxTokens,
      messages: this.conversationHistory,
    });

    const assistantMessage = response.choices[0].message.content || '';
    this.conversationHistory.push({ role: 'assistant', content: assistantMessage });

    return {
      message: assistantMessage,
      usage: {
        promptTokens: response.usage?.prompt_tokens || 0,
        completionTokens: response.usage?.completion_tokens || 0,
        totalTokens: response.usage?.total_tokens || 0,
      },
    };
  }

  /** Reset conversation history */
  resetConversation() {
    this.conversationHistory = [
      { role: 'system', content: this.config.systemPrompt },
    ];
  }
}

// ─── Specialized Agents ──────────────────────────────────

/** Score a lead using AI */
export async function scoreLead(
  leadData: Record<string, unknown>
): Promise<LeadScoreResult> {
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    temperature: 0.1,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content: `You are a lead scoring AI for a B2B automation company.
Analyze leads and return JSON: {score (0-100), grade (A/B/C/D), reasoning, buyingSignals[], recommendedAction}

Scoring: company_size (30pts), decision_maker (25pts), budget_signals (15pts), urgency (15pts), industry_fit (15pts)`,
      },
      { role: 'user', content: JSON.stringify(leadData) },
    ],
  });

  return JSON.parse(response.choices[0].message.content!) as LeadScoreResult;
}

/** Classify a customer message */
export async function classifyMessage(
  message: string
): Promise<ClassificationResult> {
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    temperature: 0,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content: `Classify customer messages. Return JSON:
{category (billing/technical/feature_request/complaint/general), confidence (0-1), sentiment (positive/neutral/negative), priority (low/normal/high/urgent), summary}`,
      },
      { role: 'user', content: message },
    ],
  });

  return JSON.parse(response.choices[0].message.content!) as ClassificationResult;
}

/** Generate personalized content */
export async function generateContent(
  type: 'email' | 'proposal' | 'whatsapp',
  context: Record<string, unknown>
): Promise<string> {
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

  const prompts: Record<string, string> = {
    email: 'Write a professional, personalized business email. Keep it under 200 words.',
    proposal: 'Write a concise business proposal section. Be specific and value-focused.',
    whatsapp: 'Write a friendly WhatsApp business message. Keep it under 50 words.',
  };

  const response = await openai.chat.completions.create({
    model: 'gpt-4o',
    temperature: 0.7,
    max_tokens: 500,
    messages: [
      { role: 'system', content: prompts[type] },
      { role: 'user', content: JSON.stringify(context) },
    ],
  });

  return response.choices[0].message.content || '';
}

// ─── Pre-configured Agents ───────────────────────────────

export const SUPPORT_AGENT_CONFIG: AgentConfig = {
  id: 'support',
  name: 'Customer Support Agent',
  model: 'gpt-4o-mini',
  temperature: 0.3,
  maxTokens: 500,
  systemPrompt: `You are a helpful customer support agent.
Rules: Be concise. Be professional. Never make up info. Escalate if unsure.`,
};

export const SALES_AGENT_CONFIG: AgentConfig = {
  id: 'sales',
  name: 'Sales Assistant Agent',
  model: 'gpt-4o-mini',
  temperature: 0.5,
  maxTokens: 400,
  systemPrompt: `You are a sales assistant that helps qualify leads and draft outreach messages.
Focus on understanding customer needs and proposing relevant solutions.`,
};
