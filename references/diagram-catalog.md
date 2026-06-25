# Diagram Catalog and Recommendation Guide

Use this file when the user asks what diagram to use, asks what diagrams the skill can provide, or
gives an ambiguous requirement that needs diagram selection before drawing.

## How to Answer Users

Keep the user-facing answer short:

1. Recommend the smallest diagram set that answers the user's question.
2. Explain why in one sentence per diagram.
3. Mention one or two alternatives only when they are genuinely plausible.
4. If a requested diagram is not yet fully render-supported, say so and offer the closest supported
   standard expression.

Do not list every diagram unless the user asks what the skill can provide.

## Coverage Status

- `supported-bound`: The skill can draw this as editable Feishu whiteboard objects and verify
  connector binding.
- `supported-special`: The skill can draw it, but with an important Feishu limitation or alternate
  expression.
- `supported-svg`: The skill can draw it as editable Feishu SVG/raw shapes. Use this for layout-first
  diagrams where connector binding is not the core semantic contract.

## 1. Process and Path Diagrams

These answer: "How does something happen step by step?"

### Flowchart

- Use: general process steps, decisions, branches, retries, exception handling.
- Avoid: ownership analysis, API timing, database schema.
- Standard: start/end exist; actions are process nodes; decisions are questions; decision exits are
  labeled.
- Feishu: `supported-bound` with Mermaid flowchart.

### Decision Tree

- Use: rules, routing, eligibility, classification, approval/rejection decisions.
- Avoid: long operational workflows.
- Standard: each decision is a question; branch labels are conditions; leaves are outcomes.
- Feishu: `supported-bound` with Mermaid flowchart.

### Swimlane

- Use: process steps plus who/system owns each step.
- Avoid: pure API timing or data lineage where ownership is secondary.
- Standard: each lane is an owner; every process node belongs to one lane; handoffs are labeled;
  lanes form stable responsibility bands.
- Feishu: `supported-bound` with PlantUML partition. Do not use Mermaid subgraph as standard
  swimlane output.

### User Critical Path Flow

- Use: the shortest or most important user path to complete a product goal.
- Avoid: every edge case or backend dependency.
- Relationship: specialized flowchart focused on user value and conversion.
- Standard: one user goal, clear entry point, key user actions, success end state, only critical
  branches.
- Feishu: `supported-bound` by modeling as `flowchart`.

### Page Flow

- Use: page/screen navigation, entry/exit paths, redirects, auth gates.
- Avoid: business rules that are not visible in navigation.
- Relationship: specialized flowchart where nodes are pages/screens.
- Standard: page nodes use page names, edges use user actions or navigation triggers, decision nodes
  are gates such as login/permission/payment.
- Feishu: `supported-bound` by modeling as `flowchart`.

### User Journey Map

- Use: user stages, actions, touchpoints, pain points, emotions, opportunities.
- Avoid: precise system calls or database relationships.
- Relationship: broader UX analysis diagram; may include a user critical path as a slice.
- Standard: stages across time, user actions, touchpoints, pain points, opportunities.
- Feishu: `supported-svg` with user journey grid.

## 2. System Interaction and Architecture Diagrams

These answer: "What systems exist, and how do they interact?"

### System Context

- Use: one system's boundary, users, external systems, high-level integrations.
- Avoid: detailed module imports or feature panorama.
- Standard: central system is clear; external actors/systems are marked; edges explain capability or
  data exchanged.
- Feishu: `supported-bound` with Mermaid flowchart.

### Service Dependency

- Use: services/modules/packages/databases/queues and their dependencies.
- Avoid: user journey steps or product feature overview.
- Standard: nodes are runtime units or dependencies; edge direction is caller/dependent to
  provider/dependency; noisy low-level imports are merged.
- Feishu: `supported-bound` with Mermaid flowchart.

### Data-Flow Diagram

- Use: payloads, fields, ETL, sync, import/export, reports, stores, derived data.
- Avoid: responsibility handoffs where data content is secondary.
- Standard: data stores are explicit; edges name data objects; processors transform data.
- Feishu: `supported-bound` with Mermaid flowchart.

### Sequence Diagram

- Use: API calls, request/response, webhook, callback, async event, retry timing.
- Avoid: object lifecycle or broad product overview.
- Standard: participants are actors/services; time flows top to bottom; messages are concrete API
  calls/events; async/return messages are distinguished.
- Feishu: `supported-special`. Strict Mermaid/PlantUML sequence imports produce coordinate-only
  message lines in Feishu. If object-bound connectors are required, use Interaction Flow.

### Interaction Flow

- Use: API/call order when Feishu object-bound connectors are mandatory.
- Avoid: when strict lifeline notation is more important than connector binding.
- Relationship: sequence diagram content expressed as connected nodes with numbered edges.
- Standard: participants are systems/actors; edges are numbered; labels preserve call/event order.
- Feishu: `supported-bound` by modeling as `service-dependency`.

### UML Use Case Diagram

- Use: actors and the user-visible goals/use cases a system supports.
- Avoid: UI navigation, backend implementation, exact process order.
- Standard: actors outside system boundary; use cases are goals; include/extend only when needed.
- Feishu: `supported-svg` with actor/use-case boundary. Approximate as system-context only when
  connector binding is more important than UML notation.

### UML Component Diagram

- Use: software components and provided/required dependencies.
- Avoid: deployment infrastructure or database schema.
- Standard: components are deployable/logical units; interfaces/dependencies are labeled.
- Feishu: `supported-svg` with component/dependency layout. Approximate as service-dependency when
  connector binding matters.

### UML Deployment Diagram

- Use: runtime nodes, environments, deployed services, network boundaries.
- Avoid: code-level class/domain modeling.
- Standard: nodes are devices/environments/containers; artifacts/services are deployed onto nodes.
- Feishu: `supported-svg` with deployment/component layout. Approximate as system-context or
  service-dependency when connector binding matters.

## 3. Data and Model Diagrams

These answer: "What objects, data, or states exist, and how are they related?"

### ER Diagram

- Use: database schema, domain entities, table relations, cardinality.
- Avoid: runtime calls or business workflow.
- Standard: nodes are entities; relationships show cardinality; fields are necessary and concise.
- Feishu: `supported-bound` with Mermaid ER.

### UML Class Diagram

- Use: classes, attributes, methods, inheritance, composition, dependency.
- Avoid: database-first schema unless class model matters.
- Standard: class names are nouns; relationships distinguish inheritance/composition/association.
- Feishu: `supported-svg` with UML class cards and relationship labels.

### State Machine

- Use: statuses/lifecycle of one object, events that trigger transitions.
- Avoid: multi-actor process steps or API timing.
- Standard: nodes are states, not actions; edges are events/conditions; terminal states are clear.
- Feishu: `supported-bound` with Mermaid state diagram.

## 4. Product Structure and Knowledge Diagrams

These answer: "What exists, and how is it grouped?"

### Capability Map / Feature Overview

- Use: 功能全景图, 功能地图, product/module landscape, capability grouping.
- Avoid: exact call order or every service dependency.
- Standard: capabilities are grouped by domain/layer/role; relationships are sparse; central
  platform/core domain is clear.
- Feishu: `supported-bound` for sparse relationships with Mermaid subgraph flowchart.

### Information Architecture / Sitemap

- Use: content/page hierarchy, navigation structure, site/app sections.
- Avoid: process logic or backend dependencies.
- Standard: hierarchy is clear; page groups are meaningful; cross-links are limited and labeled.
- Feishu: `supported-svg` with hierarchy layout; can also be modeled as page flow when transitions
  matter.

### Mind Map

- Use: concept exploration, topic hierarchy, brainstorming, knowledge organization.
- Avoid: precise process order or system dependencies.
- Standard: one central topic, branches are parallel dimensions, depth is limited.
- Feishu: `supported-svg` with radial/hierarchy layout.

### Org Chart

- Use: reporting structure, team ownership, role hierarchy.
- Avoid: process or system dependencies.
- Standard: one reporting relation per edge; matrix reporting is marked explicitly.
- Feishu: `supported-svg` with hierarchy layout.

## 5. Planning and Roadmap Diagrams

These answer: "When does something happen?"

### Timeline / Milestone

- Use: key events, launches, decisions, deadlines in time order.
- Avoid: detailed task dependencies.
- Standard: events are dated/ordered; milestones are outcomes, not vague activities.
- Feishu: `supported-svg` with timeline layout.

### Gantt Chart

- Use: tasks over time, dependencies, owners, progress.
- Avoid: high-level product vision without task schedule.
- Standard: task name, start/end, dependency, owner/status when known.
- Feishu: `supported-svg` with Gantt bar layout.

### Product Roadmap

- Use: product phases, themes, releases, goals, milestones.
- Avoid: implementation task scheduling when a Gantt chart is needed.
- Standard: grouped by time horizon or release; each item has outcome/value; dependencies are sparse.
- Feishu: `supported-svg` with roadmap columns.

## 6. Analysis and Decision Diagrams

These answer: "How should we compare, decide, or diagnose?"

### Matrix / Four-Quadrant

- Use: compare items on two dimensions such as value/cost, impact/effort, certainty/risk.
- Avoid: process order or dependency graph.
- Standard: axes are named and directional; each item has a position; quadrants have clear meaning.
- Feishu: `supported-svg`; connector binding is not central.

### Priority Matrix

- Use: product prioritization, roadmap tradeoffs, backlog triage.
- Avoid: task scheduling over time.
- Standard: axes match decision criteria; items are comparable; recommended quadrant is named.
- Feishu: `supported-svg` with priority matrix layout.

### Fishbone / Cause-and-Effect

- Use: root-cause analysis and grouped causes.
- Avoid: process execution order.
- Standard: problem statement at head; cause categories on ribs; causes are specific and testable.
- Feishu: `supported-svg` with fishbone layout.

## Recommendation Rules

- If the user asks "what should I draw?", infer the main question first, then recommend one diagram.
- If the request mixes multiple questions, recommend multiple diagrams instead of overloading one.
- If both ownership and order matter, recommend Swimlane.
- If both API timing and Feishu connector binding matter, recommend Interaction Flow; offer strict
  Sequence only if lifeline notation is more important than binding.
- If the user asks for overview or "全景图", recommend Capability Map unless the question is about
  runtime dependencies.
- If the user asks about pages/screens, recommend Page Flow for navigation, Information
  Architecture for hierarchy, User Journey for experience and pain points.
- If the user asks about code structure, recommend Service Dependency or System Context.
- If the user asks about data fields moving through systems, recommend Data-Flow.
- If the user asks about statuses/lifecycle, recommend State Machine.
- If the user asks about database tables/domain objects, recommend ER Diagram.
- If the user asks about dates/releases/tasks, choose Product Roadmap, Timeline, or Gantt by whether
  they care about product direction, events, or scheduled task execution.
- If the user asks about comparison/prioritization, recommend Matrix/Four-Quadrant/Priority Matrix.
