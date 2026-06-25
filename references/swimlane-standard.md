# Swimlane Standard

Use a swimlane diagram to show process steps and ownership across roles, systems, or teams.

## Required semantics

- Each lane represents one responsible actor, team, system, or service.
- Every process node must belong to exactly one lane.
- Handoffs between lanes must be explicit arrows with labels.
- A lane label is an owner, not a phase.

## Lane selection

Good lanes:

- User
- Frontend
- Backend service
- Payment provider
- Operations
- Data warehouse

Poor lanes:

- Before payment
- Step 1
- Success case
- Miscellaneous

## Layout rules

- Use real swimlane partitions, not loose Mermaid `subgraph` clusters. In Feishu, render standard
  swimlanes through PlantUML partition syntax so lanes become stable responsibility bands.
- Use vertical partitions for compact cross-role handoff diagrams when the process has a clear
  left-to-right handoff sequence.
- Use horizontal lanes only when using a renderer that can preserve full-width lane bands and
  aligned stages.
- Keep each lane visually quiet: lane background, label, and owned nodes.
- Align related steps across lanes when they happen at the same stage.
- Put exception paths in the responsible lane, then route to recovery or end.
- Avoid long curved arrows that cross multiple lanes. If a handoff must jump far, split the flow or
  add an intermediate step in the responsible lane.
- Keep the main path monotonic: readers should scan the process from start to finish without
  following a line across the whole canvas.

## Quality checks

- Can a reviewer answer "who owns this step?"
- Are cross-lane handoffs labeled with the trigger or payload?
- Are external systems visually distinct from internal teams?
- Are manual steps separated from automated steps?
- Do the lane bands form a readable grid/partition instead of scattered grouped boxes?
- Do Feishu connectors query back with endpoint binding fields?

## Feishu rendering rule

- Standard swimlanes should use `scripts/render-feishu-plantuml.mjs` via the main entrypoint.
- Do not use Mermaid subgraph output for standard swimlanes; it can preserve connector binding but
  often produces non-standard floating groups and long curved arrows.
