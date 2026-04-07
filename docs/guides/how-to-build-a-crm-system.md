# How to Build a CRM System for Small Business

> A comprehensive, step-by-step guide to building a custom CRM system tailored for small and medium-sized businesses (SMBs).

## Table of Contents

- [Introduction](#introduction)
- [Why Build a Custom CRM?](#why-build-a-custom-crm)
- [Core CRM Features](#core-crm-features)
- [Database Design](#database-design)
- [Building the Contact Management Module](#building-the-contact-management-module)
- [Deal Pipeline Management](#deal-pipeline-management)
- [Automated Follow-ups](#automated-follow-ups)
- [Reporting & Analytics](#reporting--analytics)
- [Integration Points](#integration-points)
- [Deployment & Scaling](#deployment--scaling)
- [Next Steps](#next-steps)

---

## Introduction

A **Customer Relationship Management (CRM) system** is the backbone of any growing business. It helps you track every interaction with prospects and customers, manage your sales pipeline, and automate follow-up communication.

While tools like Salesforce, HubSpot, and Pipedrive exist, they often:
- Cost too much for small businesses
- Include features you don't need
- Lack customization for your specific workflow
- Don't integrate well with your existing tools

**This guide shows you how to build a CRM system that fits your business perfectly.**

---

## Why Build a Custom CRM?

### Cost Comparison

| Solution | Monthly Cost (10 users) | Customization | Data Ownership |
|----------|------------------------|---------------|----------------|
| Salesforce | $750+ | Limited | Cloud (their servers) |
| HubSpot Pro | $450+ | Moderate | Cloud (their servers) |
| Pipedrive | $150+ | Limited | Cloud (their servers) |
| **Custom CRM** | **$25–50** (hosting) | **Unlimited** | **You own it** |

### Benefits of Custom

1. **Full control** over features and data
2. **No per-user pricing** — add unlimited team members
3. **Custom integrations** with your existing tools
4. **Business-specific workflows** that off-the-shelf CRMs don't support
5. **Complete data ownership** — no vendor lock-in

---

## Core CRM Features

Every effective CRM system needs these core modules:

### 1. Contact Management
- Store contact details (name, email, phone, company)
- Track interaction history
- Tag and segment contacts
- Import/export functionality

### 2. Deal Pipeline
- Visual pipeline with drag-and-drop stages
- Deal value tracking
- Win probability scoring
- Stage-specific automation

### 3. Activity Tracking
- Log calls, emails, meetings
- Task management with deadlines
- Activity timeline per contact
- Team activity overview

### 4. Communication
- Email integration (send/receive)
- Email templates
- Automated sequences
- WhatsApp Business integration

### 5. Reporting
- Pipeline analytics
- Revenue forecasting
- Team performance metrics
- Conversion rate tracking

---

## Database Design

A well-designed database is critical for CRM performance. Here's the recommended schema:

### Core Tables

```sql
-- Contacts table
CREATE TABLE contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  email TEXT UNIQUE,
  phone TEXT,
  company TEXT,
  job_title TEXT,
  source TEXT, -- 'website', 'referral', 'social_media', 'cold_outreach'
  status TEXT DEFAULT 'lead', -- 'lead', 'prospect', 'customer', 'churned'
  tags TEXT[],
  custom_fields JSONB DEFAULT '{}',
  assigned_to UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Deals table
CREATE TABLE deals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  value DECIMAL(12,2),
  currency TEXT DEFAULT 'EUR',
  stage TEXT DEFAULT 'new', -- 'new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'
  probability INTEGER DEFAULT 10,
  contact_id UUID REFERENCES contacts(id),
  assigned_to UUID REFERENCES users(id),
  expected_close_date DATE,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Activities table
CREATE TABLE activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL, -- 'call', 'email', 'meeting', 'note', 'task'
  title TEXT NOT NULL,
  description TEXT,
  contact_id UUID REFERENCES contacts(id),
  deal_id UUID REFERENCES deals(id),
  user_id UUID REFERENCES users(id),
  scheduled_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Email sequences
CREATE TABLE email_sequences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  steps JSONB NOT NULL, -- Array of {delay_days, subject, body_template}
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### Indexes for Performance

```sql
-- Essential indexes
CREATE INDEX idx_contacts_email ON contacts(email);
CREATE INDEX idx_contacts_status ON contacts(status);
CREATE INDEX idx_contacts_assigned ON contacts(assigned_to);
CREATE INDEX idx_deals_stage ON deals(stage);
CREATE INDEX idx_deals_contact ON deals(contact_id);
CREATE INDEX idx_activities_contact ON activities(contact_id);
CREATE INDEX idx_activities_type ON activities(type);
CREATE INDEX idx_activities_scheduled ON activities(scheduled_at);
```

---

## Building the Contact Management Module

### Contact Service

```typescript
import { createClient } from '@supabase/supabase-js';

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
}

interface ContactFilters {
  status?: string;
  source?: string;
  assignedTo?: string;
  tags?: string[];
  search?: string;
}

export class ContactService {
  constructor(private supabase: ReturnType<typeof createClient>) {}

  async createContact(data: Omit<Contact, 'id'>): Promise<Contact> {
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
        status: data.status,
        tags: data.tags,
        custom_fields: data.customFields,
        assigned_to: data.assignedTo,
      })
      .select()
      .single();

    if (error) throw new Error(`Failed to create contact: ${error.message}`);
    return this.mapContact(contact);
  }

  async getContacts(filters: ContactFilters = {}): Promise<Contact[]> {
    let query = this.supabase.from('contacts').select('*');

    if (filters.status) query = query.eq('status', filters.status);
    if (filters.source) query = query.eq('source', filters.source);
    if (filters.assignedTo) query = query.eq('assigned_to', filters.assignedTo);
    if (filters.tags?.length) query = query.overlaps('tags', filters.tags);
    if (filters.search) {
      query = query.or(
        `first_name.ilike.%${filters.search}%,last_name.ilike.%${filters.search}%,email.ilike.%${filters.search}%,company.ilike.%${filters.search}%`
      );
    }

    const { data, error } = await query.order('created_at', { ascending: false });
    if (error) throw new Error(`Failed to fetch contacts: ${error.message}`);
    return data.map(this.mapContact);
  }

  async updateContactStatus(id: string, status: Contact['status']): Promise<void> {
    const { error } = await this.supabase
      .from('contacts')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id);

    if (error) throw new Error(`Failed to update contact: ${error.message}`);
  }

  private mapContact(row: Record<string, unknown>): Contact {
    return {
      id: row.id as string,
      firstName: row.first_name as string,
      lastName: row.last_name as string,
      email: row.email as string,
      phone: row.phone as string | undefined,
      company: row.company as string | undefined,
      jobTitle: row.job_title as string | undefined,
      source: row.source as string,
      status: row.status as Contact['status'],
      tags: row.tags as string[],
      customFields: row.custom_fields as Record<string, unknown>,
      assignedTo: row.assigned_to as string | undefined,
    };
  }
}
```

---

## Deal Pipeline Management

### Pipeline Stages

A typical sales pipeline for SMBs:

```
New Lead → Qualified → Proposal Sent → Negotiation → Won / Lost
  10%        25%          50%            75%        100% / 0%
```

### Pipeline Service

```typescript
interface DealStage {
  name: string;
  probability: number;
  color: string;
  actions: string[]; // Automated actions when entering this stage
}

const PIPELINE_STAGES: DealStage[] = [
  {
    name: 'new',
    probability: 10,
    color: '#6366f1',
    actions: ['send_welcome_email', 'assign_to_sales_rep'],
  },
  {
    name: 'qualified',
    probability: 25,
    color: '#8b5cf6',
    actions: ['schedule_discovery_call', 'enrich_company_data'],
  },
  {
    name: 'proposal',
    probability: 50,
    color: '#a855f7',
    actions: ['generate_proposal', 'notify_manager'],
  },
  {
    name: 'negotiation',
    probability: 75,
    color: '#d946ef',
    actions: ['create_contract_draft'],
  },
  {
    name: 'won',
    probability: 100,
    color: '#22c55e',
    actions: ['send_invoice', 'start_onboarding', 'celebrate'],
  },
  {
    name: 'lost',
    probability: 0,
    color: '#ef4444',
    actions: ['send_feedback_survey', 'add_to_nurture_sequence'],
  },
];
```

---

## Automated Follow-ups

### Sequence Engine

Automate follow-up emails based on triggers:

```typescript
interface SequenceStep {
  delayDays: number;
  subject: string;
  bodyTemplate: string;
  condition?: {
    field: string;
    operator: 'equals' | 'not_equals' | 'contains';
    value: string;
  };
}

const NEW_LEAD_SEQUENCE: SequenceStep[] = [
  {
    delayDays: 0,
    subject: 'Welcome, {{firstName}}!',
    bodyTemplate: `
      Hi {{firstName}},

      Thanks for your interest in {{company}}.
      I'd love to learn more about your business and how we can help.

      Would you be open to a quick 15-minute call this week?

      Best regards,
      {{senderName}}
    `,
  },
  {
    delayDays: 3,
    subject: 'Quick follow-up — {{firstName}}',
    bodyTemplate: `
      Hi {{firstName}},

      Just wanted to follow up on my previous email.
      I noticed that {{companyName}} is in the {{industry}} space —
      we've helped similar companies automate their workflows.

      Here's a quick case study: [link]

      Happy to chat whenever works for you.

      {{senderName}}
    `,
    condition: {
      field: 'email_opened',
      operator: 'equals',
      value: 'false',
    },
  },
  {
    delayDays: 7,
    subject: 'Last touch — valuable resource for {{companyName}}',
    bodyTemplate: `
      Hi {{firstName}},

      I don't want to clog your inbox, so this will be my last email.

      Before I go, here's a free guide on business automation
      that I think could be genuinely useful: [link]

      If you ever want to chat, I'm just a reply away.

      All the best,
      {{senderName}}
    `,
  },
];
```

---

## Reporting & Analytics

### Key Metrics to Track

| Metric | Formula | Target |
|--------|---------|--------|
| **Conversion Rate** | Won Deals / Total Deals × 100 | 20-30% |
| **Average Deal Size** | Total Revenue / Won Deals | Varies |
| **Sales Cycle Length** | Avg days from New → Won | < 30 days |
| **Pipeline Velocity** | (Deals × Avg Value × Win Rate) / Cycle Length | Increasing |
| **Lead Response Time** | Time from lead creation to first contact | < 5 min |
| **Follow-up Rate** | Contacts with ≥3 touches / Total | > 80% |

### Revenue Forecasting

```typescript
interface PipelineForecast {
  stage: string;
  dealCount: number;
  totalValue: number;
  weightedValue: number; // value × probability
}

function calculateForecast(deals: Deal[]): PipelineForecast[] {
  const stageGroups = deals.reduce((acc, deal) => {
    const stage = deal.stage;
    if (!acc[stage]) {
      acc[stage] = { stage, dealCount: 0, totalValue: 0, weightedValue: 0 };
    }
    acc[stage].dealCount++;
    acc[stage].totalValue += deal.value;
    acc[stage].weightedValue += deal.value * (deal.probability / 100);
    return acc;
  }, {} as Record<string, PipelineForecast>);

  return Object.values(stageGroups);
}
```

---

## Integration Points

### Recommended Integrations

| Integration | Purpose | Priority |
|-------------|---------|----------|
| **Stripe** | Payment processing, invoicing | High |
| **WhatsApp Business** | Customer communication | High |
| **Google Calendar** | Meeting scheduling | Medium |
| **Slack** | Team notifications | Medium |
| **Mailgun / SendGrid** | Email delivery | High |
| **Google Sheets** | Data export, reporting | Low |
| **Zapier / Make** | Third-party connections | Low |

---

## Deployment & Scaling

### Recommended Hosting

| Provider | Cost | Best For |
|----------|------|----------|
| **Vercel** | Free–$20/mo | Next.js frontend |
| **Supabase** | Free–$25/mo | Database + Auth |
| **Railway** | $5/mo | Background jobs |

### Performance Tips

1. **Use database indexes** on frequently queried columns
2. **Implement pagination** for contact and deal lists
3. **Cache dashboard data** with ISR (Incremental Static Regeneration)
4. **Use Supabase Realtime** for live pipeline updates
5. **Optimize images** and assets for fast page loads

---

## Next Steps

1. **Clone the blueprint** — [Get started here](../../README.md#-getting-started)
2. **Set up your database** — Run the SQL migrations above
3. **Customize your pipeline** — Adjust stages to match your sales process
4. **Configure automations** — Set up email sequences and triggers
5. **Deploy to production** — Follow the deployment guide

---

## Resources

- 📖 [Full Architecture Overview](../architecture/system-overview.md)
- 🔗 [CRM Systems for SMB — Venius](https://venius.nl/crm-systemen-mkb)
- 🔗 [Business Automation Solutions — Venius](https://venius.nl/bedrijfsautomatisering)

---

*Built with ❤️ by [Venius B.V.](https://venius.nl) — Custom automation systems for growing businesses.*
