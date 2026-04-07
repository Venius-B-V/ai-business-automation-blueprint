# Invoice Automation Guide

> Automate your entire invoicing pipeline — from offer generation to payment collection.

## Why Automate Invoicing?

Manual invoicing costs SMBs an average of **€15 per invoice** in processing time. With 100+ invoices/month, that's €1,500 wasted on data entry.

### Before vs After

| Metric | Manual | Automated |
|--------|--------|-----------|
| Invoice creation time | 15-30 min | 30 seconds |
| Payment reminders | Forgotten | Automatic |
| Error rate | 5-10% | < 0.5% |
| Days Sales Outstanding | 45+ days | 20 days |
| Monthly admin time | 20+ hours | 2 hours |

---

## Automation Pipeline

```
Deal Won → Generate Invoice → Send to Customer → Track Payment
    ↓              ↓                  ↓                ↓
CRM trigger   PDF template     Email + portal    Stripe webhook
                                                      ↓
                                              Payment received?
                                              ├── Yes → Record + Thank you
                                              └── No → Reminder sequence
```

---

## Database Schema

```sql
CREATE TABLE invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number TEXT UNIQUE NOT NULL,
  deal_id UUID REFERENCES deals(id),
  contact_id UUID REFERENCES contacts(id),
  status TEXT DEFAULT 'draft', -- draft, sent, paid, overdue, cancelled
  items JSONB NOT NULL,
  subtotal DECIMAL(12,2) NOT NULL,
  tax_rate DECIMAL(5,2) DEFAULT 21.00, -- BTW Netherlands
  tax_amount DECIMAL(12,2) NOT NULL,
  total DECIMAL(12,2) NOT NULL,
  currency TEXT DEFAULT 'EUR',
  due_date DATE NOT NULL,
  paid_at TIMESTAMPTZ,
  stripe_invoice_id TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE invoice_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID REFERENCES invoices(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  quantity DECIMAL(10,2) DEFAULT 1,
  unit_price DECIMAL(12,2) NOT NULL,
  total DECIMAL(12,2) NOT NULL
);
```

---

## Invoice Generation Service

```typescript
import Stripe from 'stripe';

interface InvoiceInput {
  dealId: string;
  contactId: string;
  items: {
    description: string;
    quantity: number;
    unitPrice: number;
  }[];
  dueInDays: number;
  notes?: string;
}

export async function generateInvoice(input: InvoiceInput) {
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

  // Calculate totals
  const subtotal = input.items.reduce(
    (sum, item) => sum + item.quantity * item.unitPrice, 0
  );
  const taxRate = 21; // BTW
  const taxAmount = subtotal * (taxRate / 100);
  const total = subtotal + taxAmount;

  // Generate invoice number
  const invoiceNumber = `INV-${new Date().getFullYear()}-${String(
    await getNextSequence()
  ).padStart(4, '0')}`;

  // Create in database
  const { data: invoice } = await supabase
    .from('invoices')
    .insert({
      invoice_number: invoiceNumber,
      deal_id: input.dealId,
      contact_id: input.contactId,
      items: input.items,
      subtotal,
      tax_rate: taxRate,
      tax_amount: taxAmount,
      total,
      due_date: addDays(new Date(), input.dueInDays),
      notes: input.notes,
    })
    .select()
    .single();

  // Create Stripe invoice for payment
  const contact = await getContact(input.contactId);
  const stripeInvoice = await stripe.invoices.create({
    customer: contact.stripeCustomerId,
    auto_advance: true,
    collection_method: 'send_invoice',
    days_until_due: input.dueInDays,
    metadata: { invoiceId: invoice.id },
  });

  // Add line items to Stripe
  for (const item of input.items) {
    await stripe.invoiceItems.create({
      customer: contact.stripeCustomerId,
      invoice: stripeInvoice.id,
      description: item.description,
      quantity: item.quantity,
      unit_amount: Math.round(item.unitPrice * 100),
      currency: 'eur',
    });
  }

  // Send the invoice
  await stripe.invoices.sendInvoice(stripeInvoice.id);

  // Update database
  await supabase
    .from('invoices')
    .update({
      stripe_invoice_id: stripeInvoice.id,
      status: 'sent',
    })
    .eq('id', invoice.id);

  return invoice;
}
```

---

## Payment Reminder Automation

### Reminder Schedule

| Trigger | Delay | Action |
|---------|-------|--------|
| Invoice sent | Immediate | Confirmation email |
| Due date - 3 days | Auto | Friendly reminder |
| Due date | Auto | Due today notification |
| Due date + 3 days | Auto | Overdue notice |
| Due date + 7 days | Auto | Final reminder |
| Due date + 14 days | Manual | Personal call / escalation |

```typescript
const PAYMENT_REMINDERS = [
  {
    trigger: 'due_date_minus_3',
    subject: 'Friendly reminder: Invoice {{invoiceNumber}} due in 3 days',
    tone: 'friendly',
  },
  {
    trigger: 'due_date',
    subject: 'Invoice {{invoiceNumber}} is due today',
    tone: 'neutral',
  },
  {
    trigger: 'due_date_plus_3',
    subject: 'Overdue: Invoice {{invoiceNumber}}',
    tone: 'firm',
  },
  {
    trigger: 'due_date_plus_7',
    subject: 'Action required: Invoice {{invoiceNumber}} — 7 days overdue',
    tone: 'urgent',
  },
];
```

---

## Stripe Webhook Handler

```typescript
export async function POST(request: NextRequest) {
  const sig = request.headers.get('stripe-signature')!;
  const body = await request.text();
  const event = stripe.webhooks.constructEvent(
    body, sig, process.env.STRIPE_WEBHOOK_SECRET!
  );

  switch (event.type) {
    case 'invoice.paid': {
      const invoice = event.data.object;
      await supabase
        .from('invoices')
        .update({ status: 'paid', paid_at: new Date().toISOString() })
        .eq('stripe_invoice_id', invoice.id);
      
      // Send thank you email
      await sendEmail(invoice.customer_email, 'payment_received');
      break;
    }

    case 'invoice.payment_failed': {
      const invoice = event.data.object;
      await notifyTeam(`Payment failed for ${invoice.number}`);
      break;
    }
  }

  return NextResponse.json({ received: true });
}
```

---

## Key Metrics

| Metric | Target |
|--------|--------|
| Days Sales Outstanding | < 20 days |
| On-time Payment Rate | > 90% |
| Invoice Error Rate | < 0.5% |
| Auto-collection Rate | > 80% |

---

## Get Started

1. Set up [Stripe](https://stripe.com) account
2. Configure webhook endpoints
3. Create invoice templates
4. Deploy reminder automation
5. Monitor with dashboard

→ [Full Blueprint](../../README.md) · [CRM Guide](./how-to-build-a-crm-system.md)

---

*Built with ❤️ by [Venius B.V.](https://venius.nl) — [Business Automation](https://venius.nl/bedrijfsautomatisering)*
