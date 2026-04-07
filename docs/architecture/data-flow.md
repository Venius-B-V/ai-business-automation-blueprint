# Data Flow Documentation

> How data moves through the AI Business Automation Blueprint system.

## Lead-to-Customer Flow

The complete journey from first contact to paying customer:

```
                          EXTERNAL
                       ┌─────────────┐
                       │ Website Form│
                       │ Social Media│
                       │ Ad Platforms│
                       └──────┬──────┘
                              │
                     ┌────────▽────────┐
                     │   LEAD CAPTURE  │
                     │   (Webhook API) │
                     └────────┬────────┘
                              │
                     ┌────────▽────────┐
                     │ DATA ENRICHMENT │
                     │ (AI + APIs)     │
                     └────────┬────────┘
                              │
                     ┌────────▽────────┐
                     │  LEAD SCORING   │
                     │  (AI: A/B/C/D)  │
                     └────────┬────────┘
                         ┌────┴────┐
                    Grade A/B    Grade C/D
                         │         │
                    ┌────▽───┐ ┌───▽─────┐
                    │ ASSIGN │ │ NURTURE │
                    │ TO REP │ │SEQUENCE │
                    └────┬───┘ └─────────┘
                         │
                    ┌────▽────────┐
                    │ SALES CYCLE │
                    │ (Pipeline)  │
                    └────┬────────┘
                    ┌────┴────┐
                   Won       Lost
                    │         │
               ┌────▽───┐ ┌──▽──────┐
               │INVOICE │ │FEEDBACK │
               │+ ONBOARD│ │SURVEY  │
               └────┬───┘ └─────────┘
                    │
               ┌────▽─────┐
               │ CUSTOMER │
               │ SUCCESS  │
               └──────────┘
```

---

## Workflow Execution Flow

```
1. TRIGGER fires (event, schedule, webhook)
        │
2. ENGINE loads workflow definition
        │
3. For each STEP:
   ├── CONDITION check → Skip if false
   ├── ACTION execute → Log result
   └── WAIT if configured → Resume after delay
        │
4. COMPLETE — Log results, notify if needed
```

---

## Real-time Data Sync

```
Browser ◄──── Supabase Realtime ────► Database
  │                                      ▲
  │         WebSocket Connection         │
  │                                      │
  └──── API Routes ─────────────────────┘
              │
        Trigger.dev ──── Background Jobs
```

---

## Integration Data Flow

| Integration | Direction | Data |
|------------|-----------|------|
| **Stripe** | Bidirectional | Invoices, payments, customers |
| **WhatsApp** | Bidirectional | Messages, templates, status |
| **SMTP** | Outbound | Emails, templates |
| **OpenAI** | Request/Response | Classification, generation, scoring |
| **Webhooks** | Inbound | Form data, events, notifications |

---

→ [System Overview](./system-overview.md) · [API Reference](../api/README.md)

*Built with ❤️ by [Venius B.V.](https://venius.nl)*
