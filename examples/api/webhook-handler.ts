/**
 * Webhook Handler Example
 *
 * TypeScript patterns for handling incoming webhooks from various sources.
 * Includes signature verification, event processing, and error handling.
 *
 * @author Venius B.V. (https://venius.nl)
 */

import { NextRequest, NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'crypto';

// ─── Types ───────────────────────────────────────────────

interface WebhookEvent {
  id: string;
  type: string;
  source: string;
  timestamp: string;
  data: Record<string, unknown>;
}

interface WebhookHandler {
  eventType: string;
  handler: (event: WebhookEvent) => Promise<void>;
}

// ─── Webhook Router ──────────────────────────────────────

const webhookHandlers: WebhookHandler[] = [
  {
    eventType: 'form.submitted',
    handler: async (event) => {
      console.log('New form submission:', event.data);
      // Trigger lead intake workflow
      await triggerWorkflow('lead-intake', event.data);
    },
  },
  {
    eventType: 'payment.received',
    handler: async (event) => {
      console.log('Payment received:', event.data);
      await updateInvoiceStatus(event.data.invoiceId as string, 'paid');
      await sendThankYouEmail(event.data.customerEmail as string);
    },
  },
  {
    eventType: 'message.received',
    handler: async (event) => {
      console.log('New message:', event.data);
      await routeToSupportAgent(event.data);
    },
  },
];

// ─── Main Webhook Endpoint ───────────────────────────────

export async function POST(request: NextRequest) {
  try {
    // 1. Verify webhook signature
    const signature = request.headers.get('x-webhook-signature');
    const body = await request.text();

    if (!verifySignature(body, signature)) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    // 2. Parse event
    const event: WebhookEvent = JSON.parse(body);

    // 3. Idempotency check (prevent duplicate processing)
    const isProcessed = await checkIdempotency(event.id);
    if (isProcessed) {
      return NextResponse.json({ status: 'already_processed' });
    }

    // 4. Find and execute handler
    const handler = webhookHandlers.find((h) => h.eventType === event.type);

    if (!handler) {
      console.warn(`No handler for event type: ${event.type}`);
      return NextResponse.json({ status: 'unhandled_event' });
    }

    await handler.handler(event);

    // 5. Mark as processed
    await markProcessed(event.id);

    return NextResponse.json({ status: 'processed' });
  } catch (error) {
    console.error('Webhook processing error:', error);
    return NextResponse.json(
      { error: 'Internal processing error' },
      { status: 500 }
    );
  }
}

// ─── Stripe Webhook Handler ──────────────────────────────

export async function handleStripeWebhook(request: NextRequest) {
  const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
  const sig = request.headers.get('stripe-signature')!;
  const body = await request.text();

  let event;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (err) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  switch (event.type) {
    case 'invoice.paid':
      await handleInvoicePaid(event.data.object);
      break;
    case 'invoice.payment_failed':
      await handlePaymentFailed(event.data.object);
      break;
    case 'customer.subscription.updated':
      await handleSubscriptionUpdate(event.data.object);
      break;
    default:
      console.log(`Unhandled Stripe event: ${event.type}`);
  }

  return NextResponse.json({ received: true });
}

// ─── WhatsApp Webhook Handler ────────────────────────────

export async function handleWhatsAppWebhook(request: NextRequest) {
  const body = await request.json();

  // WhatsApp verification challenge
  if (request.method === 'GET') {
    const mode = new URL(request.url).searchParams.get('hub.mode');
    const token = new URL(request.url).searchParams.get('hub.verify_token');
    const challenge = new URL(request.url).searchParams.get('hub.challenge');

    if (mode === 'subscribe' && token === process.env.WHATSAPP_VERIFY_TOKEN) {
      return new NextResponse(challenge, { status: 200 });
    }
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  // Process incoming messages
  const entry = body.entry?.[0];
  const changes = entry?.changes?.[0];
  const value = changes?.value;

  if (value?.messages) {
    for (const message of value.messages) {
      await processWhatsAppMessage({
        from: message.from,
        text: message.text?.body || '',
        type: message.type,
        timestamp: message.timestamp,
      });
    }
  }

  return NextResponse.json({ status: 'ok' });
}

// ─── Utility Functions ───────────────────────────────────

function verifySignature(body: string, signature: string | null): boolean {
  if (!signature || !process.env.WEBHOOK_SECRET) return false;

  const expected = createHmac('sha256', process.env.WEBHOOK_SECRET)
    .update(body)
    .digest('hex');

  const sig = Buffer.from(signature);
  const exp = Buffer.from(expected);

  return sig.length === exp.length && timingSafeEqual(sig, exp);
}

async function checkIdempotency(eventId: string): Promise<boolean> {
  // Check if event was already processed (using database or cache)
  const { data } = await supabase
    .from('processed_webhooks')
    .select('id')
    .eq('event_id', eventId)
    .single();

  return !!data;
}

async function markProcessed(eventId: string): Promise<void> {
  await supabase
    .from('processed_webhooks')
    .insert({ event_id: eventId, processed_at: new Date().toISOString() });
}

// Placeholder implementations
async function triggerWorkflow(name: string, data: unknown) { /* ... */ }
async function updateInvoiceStatus(id: string, status: string) { /* ... */ }
async function sendThankYouEmail(email: string) { /* ... */ }
async function routeToSupportAgent(data: unknown) { /* ... */ }
async function handleInvoicePaid(invoice: unknown) { /* ... */ }
async function handlePaymentFailed(invoice: unknown) { /* ... */ }
async function handleSubscriptionUpdate(subscription: unknown) { /* ... */ }
async function processWhatsAppMessage(message: unknown) { /* ... */ }
