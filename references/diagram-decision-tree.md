# Diagram Decision Tree

Pick the diagram type by the question the user needs answered.

For user-facing explanations and "what can you draw?" answers, use `diagram-catalog.md`. This file
is the fast routing rule; `diagram-catalog.md` is the fuller knowledge base.

## Primary choices

- **Flowchart**: "What steps happen, and what branches exist?"
  - Triggers: first, then, if, otherwise, approve, reject, retry, manual handling.
  - Use when the focus is process order, business rules, or exception handling.
- **User critical path flow**: "What is the shortest important user path to success?"
  - Triggers: critical path, conversion path, key path, main user path, 用户关键路径.
  - Use when the diagram should ignore non-critical branches and focus on the user's value path.
  - Render as `user-critical-path`, which normalizes to a bound Feishu flowchart.
- **Page flow**: "How do pages or screens connect?"
  - Triggers: page, screen, route, navigation, redirect, login gate, 页面流程.
  - Use when nodes are pages/screens and edges are user actions or navigation triggers.
  - Render as `page-flow`, which normalizes to a bound Feishu flowchart.
- **Swimlane**: "Who or which system owns each step?"
  - Triggers: user, frontend, backend, operations, finance, third-party provider, handoff.
  - Use when accountability is as important as step order.
- **Sequence**: "What calls happen in what order?"
  - Triggers: API, request, response, callback, webhook, async message, timeout, retry.
  - Use when timing, direction, and protocol matter.
  - Feishu limitation: strict sequence imports may not preserve bound connectors.
- **Interaction flow**: "What calls happen in order, but every connector must stay bound?"
  - Triggers: API order plus editable/bound Feishu connectors, sequence content but movable nodes.
  - Use when connector binding is more important than strict lifeline notation.
  - Render as `interaction-flow`, which normalizes to `service-dependency` with numbered edges.
- **Data-flow**: "What data moves, transforms, or gets stored?"
  - Triggers: fields, payload, sync, ETL, import/export, report, tracking, risk data.
  - Use when the content of movement is more important than step ownership.
- **State-machine**: "What states can an object enter, and what transitions cause them?"
  - Triggers: status, lifecycle, pending, approved, canceled, failed, completed.
  - Use for orders, tickets, tasks, approvals, payments, jobs, and subscriptions.
- **Capability map / feature overview**: "What capabilities exist, and how are they grouped?"
  - Triggers: 全景图, 功能全景, 功能地图, capability, feature map, module overview, product landscape.
  - Use when the user wants a project/product overview. Prefer grouped cards and sparse relationships,
    not a dependency graph.
- **System context / service dependency**: "What systems exist, and how are they connected?"
  - Triggers: architecture, boundary, dependency, module, service, external system.
  - Use for high-level architecture and codebase relationship maps.
- **ER diagram**: "What entities exist, and how do they relate?"
  - Triggers: table, schema, entity, relation, primary key, foreign key, cardinality.
  - Use for data modeling and domain object relationships.
- **UML class diagram**: "What classes/types exist, and what object relationships exist?"
  - Triggers: class, interface, inheritance, composition, method, attribute.
  - Use for object-oriented domain/code models. Render through editable SVG/raw class cards.
- **UML use case diagram**: "What goals can each actor accomplish?"
  - Triggers: actor, use case, include, extend, system boundary.
  - Use for actor-goal coverage, not process order. Approximate as system context if binding matters.
- **UML component/deployment diagram**: "What components or runtime nodes exist?"
  - Triggers: component, interface, container, environment, deployment, cluster, node.
  - Use component for software parts; use deployment for runtime infrastructure. Approximate as service dependency/system context if binding matters.
- **Information architecture / sitemap**: "How is content or navigation hierarchy organized?"
  - Triggers: sitemap, IA, navigation, menu, content hierarchy, 信息架构.
  - Use hierarchy for structure; use page flow when actual transitions matter.
- **Mind map**: "How should ideas or knowledge be grouped around one topic?"
  - Triggers: brainstorm, mind map, topic, concept, 思维导图.
  - Use for exploration and topic hierarchy. Render through editable SVG/raw hierarchy layout.
- **Timeline / milestone**: "What events happen in time order?"
  - Triggers: milestone, launch date, event sequence, 时间线, 里程碑.
  - Use for dated events, not task duration.
- **Gantt chart**: "What tasks run over time with dependencies?"
  - Triggers: task schedule, start/end date, duration, dependency, owner, 甘特图.
  - Use for execution planning. Render through editable SVG/raw Gantt bars.
- **Product roadmap**: "What product themes or releases happen across horizons?"
  - Triggers: roadmap, version plan, quarter, release, 产品路线图.
  - Use for product direction and outcomes, not detailed task scheduling.
- **Matrix / priority matrix**: "How should items be compared on dimensions?"
  - Triggers: matrix, quadrant, impact/effort, value/cost, priority, 矩阵.
  - Use for tradeoff decisions. Connector binding is usually irrelevant.
- **Fishbone / cause-and-effect**: "What causes contribute to a problem?"
  - Triggers: root cause, fishbone, cause analysis, Ishikawa, 鱼骨图.
  - Use for diagnosis, not process order.

## When to split diagrams

Split instead of cramming when:

- More than 15 process nodes exist in one flowchart.
- More than 6 lanes exist in one swimlane.
- More than 8 participants exist in one sequence diagram.
- More than 12 capabilities exist in one capability map; split by domain or show level-1 domains first.
- A feature overview has many relationships; keep the overview grouped and create a second dependency or flow diagram.
- One diagram mixes lifecycle states with API call timing.
- A diagram needs both "who owns each step" and "what API calls happen"; create a swimlane plus a sequence diagram.
- A product planning request mixes themes, milestones, and task execution; create roadmap plus Gantt or timeline.
- A UX request mixes navigation, emotion/pain points, and backend calls; create page flow plus user journey or system interaction flow.

## Fallback

When uncertain, create a capability map first if the user asks for an overview or "全景图". Create a
flowchart first only if the user cares about steps. Create a system context diagram first if the user
cares about systems. State the assumption in the chat reply.

If the user specifically requires Feishu object-bound connectors and asks for a sequence diagram,
use a numbered interaction/service flow unless they explicitly prefer strict lifelines over connector
binding.

If the selected type is `supported-svg` in `diagram-catalog.md`, draw it through the editable SVG/raw
route. Do not claim object-bound connector behavior unless the diagram is a relationship diagram and
passes the connector check.
