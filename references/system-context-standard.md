# System Context and Service Dependency Standard

Use these diagrams to show system boundaries, external dependencies, and code/service relationships.

Do not use this diagram type for product/function panorama requests such as "功能全景图". Use
`capability-map` or `feature-overview` for those.

## System context

Use when explaining a product or platform boundary.

- Center the system being explained.
- Place users and external systems around it.
- Label each relationship with the capability or data exchanged.
- Mark external systems as external.
- Do not include internal implementation details unless needed.

## Service dependency

Use when analyzing codebases, repositories, modules, or deployed services.

- Nodes are services, packages, modules, databases, queues, or external APIs.
- Edges are dependencies, API calls, event subscriptions, imports, or data reads/writes.
- Direction points from caller/dependent to provider/dependency.
- Cluster by domain or runtime boundary when possible.
- If the graph has more than 14 nodes or more than 18 edges, summarize into domain clusters first or
  split into multiple diagrams.

## Code extraction hints

- API route files imply inbound capabilities.
- SDK clients, HTTP clients, queue publishers, and database adapters imply outbound dependencies.
- Environment variables often reveal external services.
- Shared packages should be shown only when they explain architecture, not every import.

## Common defects

- Mixing service dependencies with user journey steps.
- Drawing every low-level module import.
- Using a dependency graph to show a feature overview.
- Leaving edges unlabeled.
- Hiding the system boundary.
