# Code Extraction

Use this reference when the input is a repository, file tree, API implementation, service code, or
module set. The goal is not to draw every import. The goal is to extract the relationships a human
reviewer needs to understand.

## Extraction goals

1. Identify runtime units: apps, services, packages, modules, API routes, workers, jobs, adapters.
2. Identify external dependencies: databases, queues, payment providers, identity providers, storage,
   analytics, AI APIs, maps, email/SMS, Feishu/Lark, and other SaaS tools.
3. Identify relationship types: import, HTTP call, SDK call, database read/write, queue publish,
   queue consume, webhook, scheduled job, file/storage access.
4. Decide the best diagram:
   - Service/module imports: `service-dependency`
   - External systems and users: `system-context`
   - API call order: `sequence`
   - Data movement through jobs/stores: `data-flow`

## What to include

- Public API boundaries: route files, controllers, handlers, RPC procedures.
- Infrastructure adapters: database clients, queues, object storage, external SDK clients.
- Domain services that orchestrate meaningful business behavior.
- Background workers, cron jobs, event consumers, webhook handlers.
- Shared packages only when they are architectural boundaries.

## What to omit

- UI component-to-component imports unless the user asks for frontend architecture.
- Utility helpers, constants, pure types, styles, tests, generated files, build output.
- Every table/model in a database unless the diagram is an ER diagram.
- Every package dependency from `package.json`; include only dependencies that represent systems or
  architectural coupling.

## Extraction heuristics

- `routes`, `api`, `controllers`, `handlers`, `pages/api`, `app/api` imply inbound APIs.
- `workers`, `jobs`, `cron`, `queue`, `consumer`, `subscriber` imply asynchronous processing.
- `db`, `database`, `prisma`, `sequelize`, `typeorm`, `knex`, `supabase` imply data stores.
- `stripe`, `paypal`, `wechat`, `alipay`, `sendgrid`, `twilio`, `openai`, `anthropic`, `lark`,
  `feishu`, `s3`, `oss`, `redis`, `kafka`, `rabbit`, `sqs` imply external systems.
- `fetch`, `axios`, `got`, `ky`, `request` imply HTTP dependencies; inspect nearby URL/env names.
- Environment variables often reveal external systems. Convert `STRIPE_SECRET_KEY` to `Stripe`,
  `SUPABASE_URL` to `Supabase`, and so on.

## Labeling rules

- Import edges: `imports`.
- HTTP edges: `calls HTTP API`.
- SDK edges: `uses SDK`.
- Database edges: `reads/writes`.
- Queue edges: `publishes event` or `consumes event`.
- Webhook edges: `receives webhook`.
- Env-only edges: `configured dependency`.

## Model rules

- Use one node per meaningful runtime unit or external dependency.
- Set `external: true` for SaaS, third-party systems, and managed infrastructure.
- Use `type: database` for databases, caches, indexes, buckets, and durable stores.
- Use `type: queue` for message brokers and event streams.
- Use `kind: dependency` for import or SDK dependencies.
- Use `kind: data` for database/storage movement.
- Use `kind: async` for events, queues, jobs, and webhooks.

## Human review pass

After automated extraction, inspect the model and improve it:

- Merge noisy modules into domain-level nodes.
- Rename files and packages into business-readable names.
- Remove helper imports.
- Add missing labels for data, API names, events, or ownership.
- Split diagrams if the graph has more than 18 nodes or 28 edges.
