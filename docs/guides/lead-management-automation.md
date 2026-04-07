# Lead Management Automation

> Build an automated lead pipeline that captures, qualifies, routes, and follows up — without manual work.

## The Lead Problem

**78% of leads go to the first company that responds.** Average response time? **42 hours.**

Without automation:
```
Lead → Inbox → Someone notices (maybe) → Spreadsheet → Forget → Cold → Lost
```

With automation:
```
Lead → CRM (instant) → AI scores → Auto-routed → Email in 30sec → Sequence starts → Deal
```

---

## Pipeline Architecture

```
LEAD SOURCES (Website, Ads, Social, Email, Referral)
        ↓
CAPTURE LAYER (Webhooks / API)
        ↓
DATA ENRICHMENT (AI + External APIs)
        ↓
LEAD SCORING (AI Classification: A/B/C/D)
        ↓
ROUTING (Rules + Round Robin)
        ↓
FOLLOW-UP AUTOMATION (Email Sequences)
        ↓
CRM (Dashboard + Analytics)
```

---

## Lead Capture API

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

interface LeadPayload {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  company?: string;
  source: string;
  message?: string;
}

export async function POST(request: NextRequest) {
  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  );
  const payload: LeadPayload = await request.json();

  if (!payload.email || !payload.firstName) {
    return NextResponse.json({ error: 'Email and name required' }, { status: 400 });
  }

  // Check duplicates
  const { data: existing } = await supabase
    .from('contacts').select('id').eq('email', payload.email).single();

  if (existing) {
    await supabase.from('activities').insert({
      type: 'form_submission',
      title: `New submission from ${payload.source}`,
      contact_id: existing.id,
    });
    return NextResponse.json({ status: 'updated', leadId: existing.id });
  }

  // Create lead
  const { data: lead, error } = await supabase
    .from('contacts')
    .insert({
      first_name: payload.firstName,
      last_name: payload.lastName,
      email: payload.email,
      phone: payload.phone,
      company: payload.company,
      source: payload.source,
      status: 'lead',
    })
    .select().single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Trigger automation pipeline
  await triggerLeadPipeline(lead.id, payload);
  return NextResponse.json({ status: 'created', leadId: lead.id });
}
```

---

## AI Lead Scoring

```typescript
import OpenAI from 'openai';

interface LeadScore {
  score: number;
  grade: 'A' | 'B' | 'C' | 'D';
  reasoning: string;
  buyingSignals: string[];
  recommendedAction: string;
}

async function scoreLeadWithAI(leadData: Record<string, unknown>): Promise<LeadScore> {
  const openai = new OpenAI();
  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    temperature: 0.1,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content: `Score this lead 0-100. Grade A/B/C/D. Analyze: company size,
        job title seniority, industry fit, engagement level, budget indicators, urgency.
        Return JSON: {score, grade, reasoning, buyingSignals[], recommendedAction}`,
      },
      { role: 'user', content: JSON.stringify(leadData) },
    ],
  });
  return JSON.parse(response.choices[0].message.content!) as LeadScore;
}
```

### Score-Based Actions

| Score | Grade | Action |
|-------|-------|--------|
| 80-100 | A | 🔥 Immediate call + senior rep |
| 60-79 | B | 📧 Personal email + schedule demo |
| 40-59 | C | 📋 Nurture sequence |
| 0-39 | D | 📚 Send resources, monitor |

---

## Automated Follow-up Sequences

### Hot Lead Sequence (Grade A)

| Step | Delay | Channel | Template |
|------|-------|---------|----------|
| 1 | Immediate | Email | Personalized intro |
| 2 | 30 min | WhatsApp | Quick hello |
| 3 | 24 hours | Email | Case study |
| 4 | 72 hours | Email | Demo offer |
| 5 | 1 week | Email | Last touch |

### Nurture Sequence (Grade C/D)

| Step | Delay | Channel | Template |
|------|-------|---------|----------|
| 1 | 1 hour | Email | Welcome + resource |
| 2 | 1 week | Email | Educational content |
| 3 | 2 weeks | Email | More resources |
| 4 | 1 month | Email | Check-in |

---

## Pipeline Analytics

| Metric | Formula | Target |
|--------|---------|--------|
| Response Time | Avg first contact time | < 5 min |
| Lead-to-Qualified | Qualified / Total × 100 | 35%+ |
| Cost Per Lead | Ad spend / Leads | < €25 |
| Sequence Reply Rate | Replies / Sent × 100 | 30%+ |

---

## Get Started

1. Set up [Supabase](https://supabase.com) database
2. Deploy the webhook handler
3. Connect your lead sources
4. Configure AI scoring
5. Set up follow-up sequences

→ [Full CRM Guide](./how-to-build-a-crm-system.md)
→ [AI Automation Guide](./how-to-automate-your-business-with-ai.md)

---

*Built with ❤️ by [Venius B.V.](https://venius.nl) — [Business Automation](https://venius.nl/bedrijfsautomatisering) · [CRM for SMB](https://venius.nl/crm-systemen-mkb)*
