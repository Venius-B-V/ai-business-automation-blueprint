# System Architecture Overview

> Technical architecture documentation for the AI Business Automation Blueprint.

## High-Level Architecture

The system follows a **modular, event-driven architecture** built on three core principles:

1. **Separation of concerns** — Each module handles one domain
2. **Event-driven communication** — Modules communicate via events, not direct calls
3. **Plugin-based integrations** — Easy to add/remove third-party services

---

## System Layers

```
┌─────────────────────────────────────────────────────────────┐
│                    PRESENTATION LAYER                       │
│                                                             │
│   Next.js App Router │ React Components │ Real-time UI      │
├─────────────────────────────────────────────────────────────┤
│                       API LAYER                             │
│                                                             │
│   REST API Routes │ Webhook Handlers │ WebSocket (Realtime) │
├─────────────────────────────────────────────────────────────┤
│                    BUSINESS LOGIC LAYER                     │
│                                                             │
│   ┌──────────┐ ┌──────────┐ ┌───────────┐ ┌─────────────┐  │
│   │   CRM    │ │ Workflow │ │    AI     │ │  Invoicing  │  │
│   │  Module  │ │  Engine  │ │  Agents   │ │   Module    │  │
│   └──────────┘ └──────────┘ └───────────┘ └─────────────┘  │
├─────────────────────────────────────────────────────────────┤
│                    DATA ACCESS LAYER                        │
│                                                             │
│   Supabase Client │ Query Builder │ Real-time Subscriptions │
├─────────────────────────────────────────────────────────────┤
│                  INFRASTRUCTURE LAYER                       │
│                                                             │
│   PostgreSQL │ Supabase Auth │ Edge Functions │ Storage      │
├─────────────────────────────────────────────────────────────┤
│                  EXTERNAL SERVICES                          │
│                                                             │
│   Stripe │ WhatsApp │ SMTP │ OpenAI │ Trigger.dev           │
└─────────────────────────────────────────────────────────────┘
```

---

## Core Modules

### 1. CRM Module

**Purpose:** Manage contacts, deals, and activities.

| Component | Responsibility |
|-----------|---------------|
| `contacts.ts` | CRUD operations for contacts |
| `deals.ts` | Pipeline and deal management |
| `activities.ts` | Activity logging and timeline |
| `segments.ts` | Contact segmentation and filtering |

### 2. Workflow Engine

**Purpose:** Execute automated multi-step workflows.

| Component | Responsibility |
|-----------|---------------|
| `engine.ts` | Core execution engine |
| `triggers.ts` | Event triggers (form, webhook, schedule) |
| `conditions.ts` | Conditional logic evaluation |
| `actions.ts` | Action execution (email, CRM update, API call) |
| `types.ts` | TypeScript interfaces for workflows |

### 3. AI Module

**Purpose:** Intelligent automation with LLMs.

| Component | Responsibility |
|-----------|---------------|
| `agent.ts` | AI agent configuration and execution |
| `scoring.ts` | Lead scoring with AI |
| `classification.ts` | Message and ticket classification |
| `generation.ts` | Content and email generation |

### 4. Invoicing Module

**Purpose:** Invoice generation, sending, and payment tracking.

| Component | Responsibility |
|-----------|---------------|
| `invoices.ts` | Invoice CRUD and generation |
| `payments.ts` | Stripe integration for payments |
| `reminders.ts` | Payment reminder automation |

---

## Data Model

```
┌────────────┐     ┌────────────┐     ┌────────────┐
│   users    │     │  contacts  │────▷│   deals    │
│            │◁────│            │     │            │
│ id         │     │ id         │     │ id         │
│ email      │     │ first_name │     │ title      │
│ role       │     │ last_name  │     │ value      │
│ team_id    │     │ email      │     │ stage      │
└────────────┘     │ company    │     │ contact_id │
                   │ status     │     │ assigned_to│
                   │ assigned_to│     └──────┬─────┘
                   └──────┬─────┘            │
                          │                  │
                   ┌──────▽─────┐     ┌──────▽─────┐
                   │ activities │     │  invoices  │
                   │            │     │            │
                   │ id         │     │ id         │
                   │ type       │     │ number     │
                   │ title      │     │ status     │
                   │ contact_id │     │ total      │
                   │ deal_id    │     │ deal_id    │
                   └────────────┘     └────────────┘
```

---

## Event System

All modules communicate via events:

```typescript
type SystemEvent =
  | { type: 'contact.created'; data: Contact }
  | { type: 'contact.updated'; data: Contact }
  | { type: 'deal.stage_changed'; data: { dealId: string; fromStage: string; toStage: string } }
  | { type: 'deal.won'; data: Deal }
  | { type: 'invoice.sent'; data: Invoice }
  | { type: 'invoice.paid'; data: Invoice }
  | { type: 'form.submitted'; data: FormSubmission }
  | { type: 'message.received'; data: Message };
```

---

## Security Architecture

| Layer | Measure |
|-------|---------|
| **Auth** | Supabase Auth with JWT |
| **API** | Rate limiting + CORS |
| **Database** | Row Level Security (RLS) |
| **Secrets** | Environment variables |
| **Webhooks** | Signature verification |
| **Data** | Encryption at rest + in transit |

---

## Deployment Architecture

```
     ┌──────────────┐
     │   Vercel      │ ← Next.js frontend + API routes
     └──────┬───────┘
            │
     ┌──────▽───────┐
     │   Supabase   │ ← Database + Auth + Realtime
     └──────┬───────┘
            │
     ┌──────▽───────┐
     │ Trigger.dev  │ ← Background jobs + Cron
     └──────────────┘
```

---

→ [Data Flow Documentation](./data-flow.md) · [API Reference](../api/README.md)

*Built with ❤️ by [Venius B.V.](https://venius.nl)*
