/**
 * AI Agent Configuration Example
 *
 * TypeScript patterns for configuring and deploying AI agents
 * for customer support, lead qualification, and content generation.
 *
 * @author Venius B.V. (https://venius.nl)
 */

import OpenAI from 'openai';

// ─── Types ───────────────────────────────────────────────

interface AgentConfig {
  id: string;
  name: string;
  description: string;
  model: string;
  temperature: number;
  maxTokens: number;
  systemPrompt: string;
  tools: AgentTool[];
  fallbackBehavior: 'escalate' | 'retry' | 'default_response';
}

interface AgentTool {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

interface AgentResponse {
  message: string;
  toolCalls?: { name: string; result: unknown }[];
  confidence: number;
  shouldEscalate: boolean;
}

// ─── Agent Definitions ───────────────────────────────────

/** Customer Support Agent — handles common inquiries */
const customerSupportAgent: AgentConfig = {
  id: 'support-agent',
  name: 'Customer Support Agent',
  description: 'Handles customer inquiries, FAQs, and support tickets',
  model: 'gpt-4o-mini',
  temperature: 0.3,
  maxTokens: 500,
  systemPrompt: `You are a helpful customer support agent.

RULES:
- Answer questions accurately based on the knowledge base
- Be professional, friendly, and empathetic
- Keep responses concise (max 3 sentences)
- Never make up information — if unsure, escalate to human
- Always ask if there's anything else you can help with
- Respond in the customer's language (Dutch or English)

ESCALATION TRIGGERS:
- Complex technical issues
- Billing disputes
- Account security concerns
- Angry/frustrated customers (sentiment < -0.5)`,
  tools: [
    {
      type: 'function',
      function: {
        name: 'lookup_order',
        description: 'Look up order status by order ID or email',
        parameters: {
          type: 'object',
          properties: {
            orderId: { type: 'string', description: 'The order ID' },
            email: { type: 'string', description: 'Customer email' },
          },
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'create_ticket',
        description: 'Escalate to human agent by creating a support ticket',
        parameters: {
          type: 'object',
          properties: {
            subject: { type: 'string' },
            priority: { type: 'string', enum: ['low', 'medium', 'high', 'urgent'] },
            category: { type: 'string' },
            summary: { type: 'string' },
          },
          required: ['subject', 'priority', 'summary'],
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'search_knowledge_base',
        description: 'Search the FAQ and documentation for answers',
        parameters: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Search query' },
          },
          required: ['query'],
        },
      },
    },
  ],
  fallbackBehavior: 'escalate',
};

/** Lead Qualification Agent — scores and qualifies inbound leads */
const leadQualificationAgent: AgentConfig = {
  id: 'lead-qualifier',
  name: 'Lead Qualification Agent',
  description: 'Analyzes and scores incoming leads based on fit criteria',
  model: 'gpt-4o-mini',
  temperature: 0.1,
  maxTokens: 300,
  systemPrompt: `You are a lead qualification specialist.

Analyze incoming leads and provide:
1. Lead score (0-100)
2. Grade (A/B/C/D)
3. Key buying signals detected
4. Recommended next action

SCORING CRITERIA:
- Company size: 1-10 (5pts), 11-50 (15pts), 51-200 (25pts), 200+ (30pts)
- Decision maker: C-level (25pts), Director (20pts), Manager (15pts), Other (5pts)
- Budget mentioned: Yes (15pts), Unclear (5pts), No (0pts)
- Urgency: Immediate (15pts), This quarter (10pts), Exploring (5pts)
- Industry fit: Target industry (15pts), Adjacent (10pts), Other (5pts)

OUTPUT FORMAT: JSON only`,
  tools: [
    {
      type: 'function',
      function: {
        name: 'enrich_company_data',
        description: 'Fetch additional company information from external APIs',
        parameters: {
          type: 'object',
          properties: {
            companyName: { type: 'string' },
            domain: { type: 'string' },
          },
        },
      },
    },
  ],
  fallbackBehavior: 'default_response',
};

/** Content Generation Agent — creates personalized emails and content */
const contentAgent: AgentConfig = {
  id: 'content-generator',
  name: 'Content Generation Agent',
  description: 'Generates personalized emails, proposals, and content',
  model: 'gpt-4o',
  temperature: 0.7,
  maxTokens: 1000,
  systemPrompt: `You are a professional business copywriter.

Create compelling, personalized content including:
- Follow-up emails
- Sales proposals
- Welcome messages
- WhatsApp messages

RULES:
- Match the brand voice: professional but approachable
- Personalize with available customer data
- Include clear call-to-actions
- Keep emails under 200 words
- Use the customer's language (Dutch for NL, English otherwise)

BRAND VOICE:
- Confident, not aggressive
- Helpful, not pushy
- Expert, not condescending`,
  tools: [],
  fallbackBehavior: 'retry',
};

// ─── Agent Engine ────────────────────────────────────────

export class AgentEngine {
  private openai: OpenAI;
  private toolHandlers: Map<string, (params: Record<string, unknown>) => Promise<unknown>>;

  constructor() {
    this.openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    this.toolHandlers = new Map();
  }

  /** Register a tool handler */
  registerTool(name: string, handler: (params: Record<string, unknown>) => Promise<unknown>) {
    this.toolHandlers.set(name, handler);
  }

  /** Run an agent with a user message */
  async run(agent: AgentConfig, userMessage: string, context?: string): Promise<AgentResponse> {
    const systemPrompt = context
      ? `${agent.systemPrompt}\n\nADDITIONAL CONTEXT:\n${context}`
      : agent.systemPrompt;

    const response = await this.openai.chat.completions.create({
      model: agent.model,
      temperature: agent.temperature,
      max_tokens: agent.maxTokens,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
      tools: agent.tools.length > 0 ? agent.tools : undefined,
    });

    const message = response.choices[0].message;
    const toolCalls: { name: string; result: unknown }[] = [];

    // Handle tool calls
    if (message.tool_calls) {
      for (const toolCall of message.tool_calls) {
        const handler = this.toolHandlers.get(toolCall.function.name);
        if (handler) {
          const params = JSON.parse(toolCall.function.arguments);
          const result = await handler(params);
          toolCalls.push({ name: toolCall.function.name, result });
        }
      }

      // If tools were called, get the final response
      if (toolCalls.length > 0) {
        const followUp = await this.openai.chat.completions.create({
          model: agent.model,
          temperature: agent.temperature,
          max_tokens: agent.maxTokens,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userMessage },
            message,
            ...toolCalls.map((tc) => ({
              role: 'tool' as const,
              content: JSON.stringify(tc.result),
              tool_call_id: message.tool_calls!.find(
                (t) => t.function.name === tc.name
              )!.id,
            })),
          ],
        });

        return {
          message: followUp.choices[0].message.content || '',
          toolCalls,
          confidence: 0.9,
          shouldEscalate: false,
        };
      }
    }

    const responseText = message.content || '';
    const shouldEscalate = responseText.toLowerCase().includes('connect you with')
      || responseText.toLowerCase().includes('menselijk')
      || responseText.toLowerCase().includes('escalate');

    return {
      message: responseText,
      toolCalls,
      confidence: shouldEscalate ? 0.3 : 0.8,
      shouldEscalate,
    };
  }
}

// ─── Usage Example ───────────────────────────────────────

async function example() {
  const engine = new AgentEngine();

  // Register tool handlers
  engine.registerTool('lookup_order', async (params) => {
    // Query database for order
    return { orderId: params.orderId, status: 'shipped', trackingUrl: 'https://...' };
  });

  engine.registerTool('search_knowledge_base', async (params) => {
    // Search your documentation
    return { results: [{ title: 'Return Policy', content: 'You can return within 30 days...' }] };
  });

  engine.registerTool('create_ticket', async (params) => {
    // Create support ticket in database
    return { ticketId: 'TKT-001', status: 'created' };
  });

  // Run the support agent
  const response = await engine.run(
    customerSupportAgent,
    'Hi, I ordered something last week but haven\'t received it yet. Order #12345',
    'Customer: Jan de Vries, Email: jan@example.nl, Plan: Pro'
  );

  console.log('Agent response:', response.message);
  console.log('Should escalate:', response.shouldEscalate);

  // Run the lead qualifier
  const leadScore = await engine.run(
    leadQualificationAgent,
    JSON.stringify({
      firstName: 'Maria',
      lastName: 'Bakker',
      email: 'maria@techbedrijf.nl',
      company: 'TechBedrijf BV',
      jobTitle: 'Operations Director',
      message: 'We need to automate our invoicing process. Budget around €10K.',
      employees: 45,
    })
  );

  console.log('Lead score:', leadScore.message);
}

export { customerSupportAgent, leadQualificationAgent, contentAgent };
