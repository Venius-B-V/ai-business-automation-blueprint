# Customer Communication Automation

> Automate multi-channel customer communication with Email, WhatsApp, and AI agents.

## The Communication Challenge

Modern customers expect:
- ⚡ **Instant responses** (< 5 minutes)
- 📱 **Multi-channel** support (email, WhatsApp, chat)
- 🎯 **Personalized** interactions
- 🕐 **24/7 availability**

Most businesses deliver:
- ❌ 4+ hour response times
- ❌ Single channel (email only)
- ❌ Copy-paste templates
- ❌ Business hours only

**This guide bridges that gap with automation.**

---

## Multi-Channel Architecture

```
                    ┌──────────────┐
                    │   CUSTOMER   │
                    └──────┬───────┘
          ┌────────────────┼────────────────┐
          ▼                ▼                ▼
    ┌──────────┐    ┌──────────┐    ┌──────────┐
    │  Email   │    │ WhatsApp │    │ Website  │
    │          │    │ Business │    │   Chat   │
    └────┬─────┘    └────┬─────┘    └────┬─────┘
         └───────────────┼───────────────┘
                         ▼
              ┌──────────────────┐
              │  UNIFIED INBOX   │
              │  (Message Queue) │
              └────────┬─────────┘
                       ▼
              ┌──────────────────┐
              │   AI TRIAGE &    │
              │   CLASSIFICATION │
              └────────┬─────────┘
                ┌──────┴──────┐
                ▼             ▼
         ┌──────────┐  ┌──────────┐
         │ AI Auto- │  │  Human   │
         │ Response │  │  Agent   │
         └──────────┘  └──────────┘
```

---

## Email Automation

### Template Engine

```typescript
interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  variables: string[];
}

const EMAIL_TEMPLATES: EmailTemplate[] = [
  {
    id: 'welcome',
    name: 'Welcome Email',
    subject: 'Welcome to {{companyName}}, {{firstName}}!',
    body: `Hi {{firstName}},

Thanks for reaching out to {{companyName}}!

We received your message and our team will get back to you within 24 hours.

In the meantime, here are some resources that might help:
- {{resourceLink1}}
- {{resourceLink2}}

Best regards,
{{senderName}}
{{companyName}}`,
    variables: ['firstName', 'companyName', 'resourceLink1', 'resourceLink2', 'senderName'],
  },
  {
    id: 'follow_up',
    name: 'Follow-up',
    subject: 'Following up — {{firstName}}',
    body: `Hi {{firstName}},

Just checking in to see if you had any questions about {{topic}}.

I'd love to help you {{desiredOutcome}}. Would you be open to a quick call this week?

Here's my calendar: {{calendarLink}}

{{senderName}}`,
    variables: ['firstName', 'topic', 'desiredOutcome', 'calendarLink', 'senderName'],
  },
];

async function sendTemplatedEmail(
  templateId: string,
  recipientEmail: string,
  variables: Record<string, string>
) {
  const template = EMAIL_TEMPLATES.find((t) => t.id === templateId);
  if (!template) throw new Error(`Template ${templateId} not found`);

  let subject = template.subject;
  let body = template.body;

  for (const [key, value] of Object.entries(variables)) {
    const placeholder = `{{${key}}}`;
    subject = subject.replaceAll(placeholder, value);
    body = body.replaceAll(placeholder, value);
  }

  await sendEmail({ to: recipientEmail, subject, html: body });
}
```

---

## WhatsApp Business Integration

### Setup

```typescript
interface WhatsAppConfig {
  apiUrl: string;
  accessToken: string;
  phoneNumberId: string;
  businessAccountId: string;
}

async function sendWhatsAppMessage(
  config: WhatsAppConfig,
  to: string,
  templateName: string,
  variables: string[]
) {
  const response = await fetch(
    `${config.apiUrl}/${config.phoneNumberId}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to,
        type: 'template',
        template: {
          name: templateName,
          language: { code: 'nl' },
          components: [
            {
              type: 'body',
              parameters: variables.map((v) => ({ type: 'text', text: v })),
            },
          ],
        },
      }),
    }
  );

  return response.json();
}

// Webhook handler for incoming messages
async function handleWhatsAppWebhook(payload: any) {
  const message = payload.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
  if (!message) return;

  const from = message.from;
  const text = message.text?.body || '';

  // Log to CRM
  await logActivity({
    type: 'whatsapp_message',
    contactPhone: from,
    content: text,
    direction: 'incoming',
  });

  // AI classification
  const intent = await classifyMessage(text);

  switch (intent.category) {
    case 'question':
      await handleWithAI(from, text);
      break;
    case 'complaint':
      await escalateToHuman(from, text, 'high');
      break;
    case 'order_status':
      await sendOrderStatus(from, intent.orderId);
      break;
    default:
      await escalateToHuman(from, text, 'normal');
  }
}
```

---

## AI Customer Support Agent

```typescript
import OpenAI from 'openai';

interface SupportContext {
  customerName: string;
  customerHistory: string[];
  knowledgeBase: string;
  openTickets: string[];
}

async function handleWithAI(customerPhone: string, message: string) {
  const openai = new OpenAI();
  const context = await buildCustomerContext(customerPhone);

  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    temperature: 0.3,
    messages: [
      {
        role: 'system',
        content: `You are a customer support agent for {{companyName}}.
        
Rules:
- Be helpful, professional, and empathetic
- Answer from the knowledge base only
- If unsure, offer to connect with a human agent
- Keep responses concise (max 3 sentences for WhatsApp)
- Use the customer's language (Dutch/English)

Customer: ${context.customerName}
Previous interactions: ${context.customerHistory.join('; ')}

Knowledge base:
${context.knowledgeBase}`,
      },
      { role: 'user', content: message },
    ],
  });

  const reply = response.choices[0].message.content!;

  // Check confidence — escalate if low
  if (reply.includes('connect you with') || reply.includes('niet zeker')) {
    await escalateToHuman(customerPhone, message, 'normal');
    return;
  }

  await sendWhatsAppMessage(config, customerPhone, 'text_reply', [reply]);

  // Log the interaction
  await logActivity({
    type: 'ai_response',
    contactPhone: customerPhone,
    content: reply,
    direction: 'outgoing',
    aiGenerated: true,
  });
}
```

---

## Message Classification

```typescript
type MessageCategory =
  | 'question'
  | 'complaint'
  | 'order_status'
  | 'pricing'
  | 'feedback'
  | 'spam'
  | 'other';

async function classifyMessage(text: string): Promise<{
  category: MessageCategory;
  confidence: number;
  sentiment: 'positive' | 'neutral' | 'negative';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  orderId?: string;
}> {
  const openai = new OpenAI();

  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    temperature: 0,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content: `Classify this customer message. Return JSON:
        {category, confidence (0-1), sentiment, priority, orderId (if mentioned)}
        Categories: question, complaint, order_status, pricing, feedback, spam, other`,
      },
      { role: 'user', content: text },
    ],
  });

  return JSON.parse(response.choices[0].message.content!);
}
```

---

## Communication Analytics

| Metric | Target |
|--------|--------|
| First Response Time | < 2 minutes |
| AI Resolution Rate | > 60% |
| Customer Satisfaction | > 4.5/5 |
| Escalation Rate | < 30% |
| Messages Per Resolution | < 4 |

---

## Get Started

1. Set up email provider (SendGrid / Mailgun)
2. Apply for [WhatsApp Business API](https://business.whatsapp.com/)
3. Configure AI agent with your knowledge base
4. Deploy webhook handlers
5. Monitor and optimize

→ [Full Blueprint](../../README.md) · [AI Automation Guide](./how-to-automate-your-business-with-ai.md)

---

*Built with ❤️ by [Venius B.V.](https://venius.nl) — [Business Automation](https://venius.nl/bedrijfsautomatisering)*
