# Capability Map and Feature Overview Standard

Use this diagram when the user asks for a product/project feature panorama, function overview,
capability map, module landscape, or "全景图". This is not a flowchart and not a dependency graph.

## Purpose

Answer: "What exists, how is it grouped, and what is central or foundational?"

Do not answer: "What exact call sequence happens?" or "Which service imports which module?" Use
sequence, flowchart, or service dependency diagrams for those.

## Required semantics

- Group capabilities by domain, user role, layer, or product area.
- Show 5-9 top-level capabilities when possible.
- Use short descriptions inside each card.
- Use edges only for essential relationships. A capability map with more than `nodes * 0.7` edges is
  usually the wrong diagram.
- Split into a second diagram when detailed flows or dependencies matter.

## Recommended groups

For SaaS or AI products:

- Users and roles
- Core platform
- Operations and management
- AI / automation
- Data and governance
- External integrations
- Infrastructure

For technical architecture:

- Entry points
- Application services
- Domain capabilities
- Data stores
- Asynchronous processing
- External systems
- Platform foundations

## Layout rules

- Use grouped regions or columns, not a free graph.
- Put central platform or core domain in the center.
- Put users/entry points on the left.
- Put external integrations on the right.
- Put infrastructure/foundation along the bottom.
- Use subtle group backgrounds and consistent cards.
- Avoid line crossings. If a relationship would cross the map, omit it or create a separate dependency diagram.

## Edge rules

- Edges are optional.
- Keep only relationships that explain the overview:
  - user entry -> core platform
  - core platform -> AI/data/external system
  - operations -> governance/data
- Do not draw every possible interaction.
- Use no more than 8 edges in one overview unless the user explicitly wants a dependency map.
- Omit long-distance cross-map edges. Put those relationships in a separate service dependency,
  sequence, or data-flow diagram.

## Common defects

- Spiderweb lines across the whole canvas.
- Arrowheads landing in the middle of unrelated cards.
- Edge labels floating over nodes.
- Mixing role cards, modules, data stores, and steps with no group semantics.
- Treating a panorama as a call-flow diagram.
