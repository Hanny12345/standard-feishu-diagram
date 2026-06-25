# Diagram Model

Use this neutral JSON format before rendering. The model is the source of truth; Mermaid or SVG is
only a rendering target.

## Minimal schema

```json
{
  "title": "Refund handling flow",
  "diagramType": "flowchart",
  "direction": "LR",
  "nodes": [
    {
      "id": "submit",
      "type": "start",
      "label": "User submits refund request"
    }
  ],
  "edges": [
    {
      "from": "submit",
      "to": "check",
      "label": "Create request"
    }
  ]
}
```

## Supported diagramType values

These values are accepted by the scripts today.

- `flowchart`
- `user-critical-path` (normalized to `flowchart`)
- `page-flow` (normalized to `flowchart`)
- `swimlane`
- `sequence`
- `interaction-flow` (normalized to `service-dependency`)
- `data-flow`
- `state-machine`
- `system-context`
- `capability-map`
- `feature-overview`
- `service-dependency`
- `er`
- `decision-tree`
- `user-journey`
- `information-architecture`
- `sitemap`
- `mind-map`
- `org-chart`
- `timeline`
- `gantt`
- `product-roadmap`
- `matrix`
- `priority-matrix`
- `fishbone`
- `uml-use-case`
- `uml-class`
- `uml-component`
- `uml-deployment`

## Renderer classes

- Bound connector route: relationship diagrams such as flowchart, swimlane, data-flow,
  state-machine, system-context, service-dependency, capability-map, feature-overview, ER,
  UML use case, UML class, information architecture, sitemap, mind map, org chart, and their
  supported aliases. These should query back with object-bound connector endpoints in Feishu.
- SVG editable route: layout-first diagrams such as user journey, IA/sitemap, mind map, org chart,
  timeline, Gantt, roadmap, matrix, priority matrix, fishbone, and UML subtypes. These render as
  editable Feishu shapes through SVG/raw. Connector binding is not the primary semantic contract for
  matrix/timeline/roadmap/journey layouts.

## Node fields

- `id`: Stable ASCII identifier. Required.
- `type`: Semantic type. Required.
- `label`: Human-readable text. Required.
- `lane`: Optional swimlane id.
- `system`: Optional system or boundary name.
- `description`: Optional secondary text.
- `fields`: Optional array for ER entities.
- `external`: Optional boolean for outside systems.
- `critical`: Optional boolean for primary or risky nodes.
- `group`: Optional group id for capability maps and grouped overview diagrams.

## Common node types

- Process diagrams: `start`, `end`, `process`, `decision`, `manual`, `document`, `event`
- Page and UX flow diagrams: `page`, `screen`, `entry`, `exit`, `gate`, `action`
- System diagrams: `actor`, `system`, `service`, `database`, `queue`, `external`
- Capability maps: `capability`, `feature`, `module`, `platform`, `foundation`
- Data-flow diagrams: `source`, `processor`, `data-store`, `sink`, `data-object`
- State diagrams: `state`, `terminal`
- ER diagrams: `entity`
- Planning and analysis diagrams: `milestone`, `task`, `release`, `axis`, `quadrant`, `item`
- UML-like diagrams: `use-case`, `class`, `component`, `deployment-node`, `interface`

## Edge fields

- `from`: Source node id. Required except for sequence messages that use `source`.
- `to`: Target node id. Required except for sequence messages that use `target`.
- `label`: Action, condition, event, data, or dependency. Required.
- `kind`: Optional. Use `sync`, `async`, `return`, `data`, `condition`, `error`, `dependency`.
- `condition`: Optional branch condition. Required for edges leaving decision nodes when label is not explicit.

## Swimlane fields

```json
{
  "lanes": [
    { "id": "user", "label": "User" },
    { "id": "backend", "label": "Backend service" }
  ]
}
```

Each node in a swimlane diagram must reference a valid `lane`.

## Group fields

Capability maps and feature overviews should use groups:

```json
{
  "groups": [
    { "id": "users", "label": "Users and roles" },
    { "id": "operations", "label": "Operations platform" }
  ]
}
```

Each capability node should reference a valid `group`. Edges are optional and should be sparse.

## Sequence fields

Sequence diagrams may use `participants` and `messages` instead of nodes and edges:

```json
{
  "diagramType": "sequence",
  "participants": [
    { "id": "app", "label": "App" },
    { "id": "api", "label": "API" }
  ],
  "messages": [
    { "from": "app", "to": "api", "label": "POST /orders", "kind": "sync" }
  ]
}
```

## Model discipline

- Keep labels concise. Put details in `description`.
- Put actions on edges and nouns on nodes.
- For `user-critical-path`, include only the path and branches that materially affect the target user goal.
- For `page-flow`, nodes must be pages/screens and edges must be navigation actions, redirects, or gates.
- For `interaction-flow`, preserve call order with numbered edge labels such as `1. Submit request`.
- Use `kind: error` for exception paths, retries, rollbacks, compensations, and manual intervention.
- Prefer two simple diagrams over one overloaded diagram.
- Do not use a dense graph to express "what exists"; use `capability-map` / `feature-overview`.
