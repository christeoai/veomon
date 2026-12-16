<p align="center">
  <a href="https://www.medusajs.com">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://user-images.githubusercontent.com/59018053/229103275-b5e482bb-4601-46e6-8142-244f531cebdb.svg">
    <source media="(prefers-color-scheme: light)" srcset="https://user-images.githubusercontent.com/59018053/229103726-e5b529a3-9b3f-4970-8a1f-c6af37f087bf.svg">
    <img alt="Medusa logo" src="https://user-images.githubusercontent.com/59018053/229103726-e5b529a3-9b3f-4970-8a1f-c6af37f087bf.svg">
    </picture>
  </a>
</p>
<h1 align="center">
  Medusa DTC Starter
</h1>

<h4 align="center">
  <a href="https://docs.medusajs.com">Documentation</a> |
  <a href="https://www.medusajs.com">Website</a>
</h4>

<p align="center">
  Building blocks for digital commerce
</p>
<p align="center">
  <a href="https://github.com/medusajs/medusa/blob/develop/LICENSE">
    <img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="Medusa is released under the MIT license." />
  </a>
  <a href="https://circleci.com/gh/medusajs/medusa">
    <img src="https://circleci.com/gh/medusajs/medusa.svg?style=shield" alt="Current CircleCI build status." />
  </a>
  <a href="https://github.com/medusajs/medusa/blob/develop/CONTRIBUTING.md">
    <img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat" alt="PRs welcome!" />
  </a>
    <a href="https://www.producthunt.com/posts/medusa"><img src="https://img.shields.io/badge/Product%20Hunt-%231%20Product%20of%20the%20Day-%23DA552E" alt="Product Hunt"></a>
  <a href="https://discord.gg/xpCwq3Kfn8">
    <img src="https://img.shields.io/badge/chat-on%20discord-7289DA.svg" alt="Discord Chat" />
  </a>
  <a href="https://twitter.com/intent/follow?screen_name=medusajs">
    <img src="https://img.shields.io/twitter/follow/medusajs.svg?label=Follow%20@medusajs" alt="Follow @medusajs" />
  </a>
</p>

# Medusa DTC Starter

A production-ready monorepo starter for direct-to-consumer ecommerce stores powered by Medusa and Next.js. Includes a fully featured storefront with product browsing, cart, checkout, customer accounts, and order management.

## Features

- All of [Medusa's commerce features](https://docs.medusajs.com/resources/commerce-modules)
- Multi-region support with automatic country detection
- Product catalog with variant selection
- Cart with promotion codes
- Multi-step checkout with shipping and payment
- Customer accounts with order history and address management
- Order transfer between accounts

## Getting Started

### Deploy with Medusa Cloud

The fastest way to get started is deploying with [Medusa Cloud](https://cloud.medusajs.com):

1. [Create a Medusa Cloud account](https://cloud.medusajs.com)
2. Deploy this starter directly from your dashboard

### Local Installation

> **Prerequisites:**
>
> - [Node.js](https://nodejs.org/) v22.22+
> - [PostgreSQL](https://www.postgresql.org/) v15+
> - [pnpm](https://pnpm.io/) v10+

1. Clone the repository and install dependencies:

```bash
git clone https://github.com/medusajs/dtc-starter.git
cd dtc-starter
pnpm install
```

2. Set up environment variables for the backend:

```bash
cp apps/backend/.env.template apps/backend/.env
```

3. Set the database URL in `apps/backend/.env`:

```bash
# Replace with actual database URL, make sure the database exists.
DATABASE_URL=postgres://postgres:@localhost:5432/medusa-dtc-starter
```

4. Run migrations (this also seeds initial store data):

```bash
cd apps/backend
pnpm medusa db:migrate
```

5. Add admin user:

```bash
cd apps/backend
pnpm medusa user -e admin@test.com -p supersecret
```

6. Start Medusa backend:

```bash
cd apps/backend
pnpm dev
```

7. Open the admin dashboard at `localhost:9000/app` and log in. Retrieve your publishable API key at Settings > Publishable API key.

8. Set up environment variables for the storefront:

```bash
cp apps/storefront/.env.template apps/storefront/.env.local
```

9. Update `apps/storefront/.env.local` with your Medusa publishable API key:

```bash
NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_6c3...
```

10. Start the storefront:

```bash
cd apps/storefront
pnpm dev
```

The storefront runs on `http://localhost:8000`.

You can also start both the backend and storefront from the root:

```bash
pnpm dev
```

## Project Structure

```text
apps/
├── backend/      # Medusa application: API routes, workflows, modules, admin extensions
└── storefront/   # Next.js storefront (optional)
```

## Building with AI Agents

This repo is set up for AI coding agents such as Claude Code, Cursor, and Codex:

- [`AGENTS.md`](./AGENTS.md) holds the project's commands, conventions, and off-limits paths. `CLAUDE.md` points to it.
- Installed `@medusajs/*` packages ship their own `AGENTS.md` in `node_modules`, documenting the API of the exact version you have installed.
- Install the [Medusa agent skills](https://docs.medusajs.com/learn/introduction/build-with-llms-ai/agentic-skills) and [MCP server](https://docs.medusajs.com/learn/introduction/build-with-llms-ai/mcp-server) for documentation-backed answers:

```bash
claude mcp add --transport http medusa https://docs.medusajs.com/mcp
```

- If you deploy on [Medusa Cloud](https://cloud.medusajs.com), add the Medusa Cloud MCP server so your agent can inspect deployments, build and runtime logs, environment variables, and your store's data. It authenticates with your Medusa Cloud account:

```bash
claude mcp add --transport http medusa-cloud https://cloud.medusajs.com/mcp
```

## Configuration

The storefront is configured via environment variables in `apps/storefront/.env.local`:

| Variable | Description | Default |
|----------|-------------|---------|
| `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` | Publishable API key from your Medusa backend | — |
| `NEXT_PUBLIC_MEDUSA_BACKEND_URL` | URL of your Medusa backend | `http://localhost:9000` |
| `NEXT_PUBLIC_DEFAULT_REGION` | Default region country code | `dk` |
| `NEXT_PUBLIC_BASE_URL` | Base URL of the storefront | `https://localhost:8000` |
| `NEXT_PUBLIC_STRIPE_KEY` | Stripe publishable key (optional) | — |
| `NEXT_PUBLIC_MEDUSA_PAYMENTS_PUBLISHABLE_KEY` | Medusa Payments publishable key (optional) | — |
| `NEXT_PUBLIC_ADYEN_CLIENT_KEY` | Adyen client key (optional), when the Adyen payment provider is registered in the backend | — |
| `NEXT_PUBLIC_ADYEN_ENVIRONMENT` | Adyen environment, `test` or `live` (optional) | `test` |
| `NEXT_PUBLIC_MAKEPAY_CHECKOUT_ORIGIN` | Comma-separated origins the hosted MakePay checkout may redirect to (optional) | `https://makepay.io,https://www.makepay.io` |
| `MAKEPAY_CHECKOUT_ORIGIN` | Server-side copy of the same allowlist (optional) | — |
| `MEDUSA_BACKEND_URL` | Backend address used by server-side routes; falls back to `NEXT_PUBLIC_MEDUSA_BACKEND_URL` (optional) | — |
| `REVALIDATE_SECRET` | Shared secret for `POST /api/revalidate`; must match `STOREFRONT_REVALIDATE_SECRET` in the backend (optional) | — |
| `MEDUSA_CLOUD_S3_HOSTNAME` / `MEDUSA_CLOUD_S3_PATHNAME` | Allow `next/image` to load product images from an S3-compatible host (optional, set both) | — |

### Password reset

The storefront has a "Forgot your password?" flow at `/[countryCode]/reset-password`. It needs three things in the backend `.env`:

- `STOREFRONT_URL`: the public storefront origin. The reset link is built as `<STOREFRONT_URL>/reset-password?token=...`.
- `MAILER_SMTP_*`: the same SMTP settings used for order emails. Without them no reset email is sent.
- `PASSWORD_RESET_RATE_LIMIT_SECRET` (optional): fixes the HMAC key used by the in-memory throttle. Without it each process picks a random key.

The throttle is per process: the same email may request 3 links per 15 minutes (6 per 12 hours), and one IP may make 10 requests per 15 minutes (30 per 12 hours). A throttled request still answers 201 and sends no email. The values live in `apps/backend/src/lib/password-reset-rate-limit.ts`.

### Return and exchange requests

Customers ask for a return or exchange at `/[countryCode]/account/returns`. Only delivered orders inside the return window are eligible. The merchant reviews the requests in Admin > Returns.

Each new request emits `return-request.created`. A subscriber emails the merchant:

- `RETURN_REQUEST_NOTIFICATION_EMAIL`: one or more merchant addresses, separated by commas. Falls back to `MAILER_FROM_ADDRESS_1`.
- `MEDUSA_BACKEND_URL` plus `MEDUSA_ADMIN_PATH` (default `/app`) build the "Review the request" link. Without `MEDUSA_BACKEND_URL` the email has no link.
- `MAILER_SMTP_*`: the SMTP settings used for order emails. Without them the request is still saved and listed, but no email is sent.
- `RETURN_WINDOW_DAYS`: days after the order date in which a request is allowed. Defaults to 30.

### Account deletion

Customers delete their own account at `/[countryCode]/account/privacy`. The backend emails a one-time link, and the link runs the `erase-customer-data` workflow. Orders stay for accounting with placeholder values in place of the customer's details.

How it works, which data is kept, what the direct SQL step does, and the retention rules: [docs/account-deletion.md](docs/account-deletion.md).

## Resources

- [Medusa Documentation](https://docs.medusajs.com)
- [Medusa Cloud](https://cloud.medusajs.com)
- [Build with AI agents](https://docs.medusajs.com/learn/introduction/build-with-llms-ai)
- [Medusa docs for LLMs (`llms.txt`)](https://docs.medusajs.com/llms.txt)
