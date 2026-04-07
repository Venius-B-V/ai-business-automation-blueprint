# API Reference

> Complete API documentation for the AI Business Automation Blueprint.

## Base URL

```
Development: http://localhost:3000/api
Production:  https://your-domain.com/api
```

## Authentication

All API requests require a Bearer token:

```
Authorization: Bearer <supabase_access_token>
```

---

## Endpoints

### Contacts

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/contacts` | List all contacts |
| `GET` | `/contacts/:id` | Get contact by ID |
| `POST` | `/contacts` | Create new contact |
| `PATCH` | `/contacts/:id` | Update contact |
| `DELETE` | `/contacts/:id` | Delete contact |

#### Create Contact

```bash
POST /api/contacts
Content-Type: application/json

{
  "firstName": "John",
  "lastName": "Doe",
  "email": "john@example.com",
  "phone": "+31612345678",
  "company": "Acme Inc",
  "source": "website"
}
```

**Response:**

```json
{
  "id": "uuid",
  "firstName": "John",
  "lastName": "Doe",
  "email": "john@example.com",
  "status": "lead",
  "createdAt": "2024-01-01T00:00:00Z"
}
```

---

### Deals

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/deals` | List all deals |
| `GET` | `/deals/:id` | Get deal by ID |
| `POST` | `/deals` | Create new deal |
| `PATCH` | `/deals/:id` | Update deal |
| `PATCH` | `/deals/:id/stage` | Update deal stage |

---

### Workflows

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/workflows` | List workflows |
| `POST` | `/workflows` | Create workflow |
| `POST` | `/workflows/:id/execute` | Execute workflow |
| `GET` | `/workflows/:id/runs` | List workflow runs |

---

### Webhooks

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/webhooks/lead` | Receive new lead |
| `POST` | `/webhooks/stripe` | Stripe events |
| `POST` | `/webhooks/whatsapp` | WhatsApp messages |

---

### AI

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/ai/score-lead` | Score a lead with AI |
| `POST` | `/ai/classify` | Classify a message |
| `POST` | `/ai/generate` | Generate content |

---

## Error Handling

All errors follow this format:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Email is required",
    "details": {}
  }
}
```

| Status Code | Meaning |
|-------------|---------|
| `200` | Success |
| `201` | Created |
| `400` | Bad Request |
| `401` | Unauthorized |
| `404` | Not Found |
| `429` | Rate Limited |
| `500` | Server Error |

---

## Rate Limits

| Plan | Requests/minute |
|------|----------------|
| Free | 60 |
| Pro | 300 |
| Enterprise | Unlimited |

---

→ [System Overview](../architecture/system-overview.md) · [Full Blueprint](../../README.md)

*Built with ❤️ by [Venius B.V.](https://venius.nl)*
