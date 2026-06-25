# Flowchart Standard

Use a flowchart to explain the order of steps, decisions, loops, and exception paths.

## Required semantics

- Start and end nodes must exist.
- A process node describes one action with a verb.
- A decision node asks one question that can branch.
- Every edge leaving a decision must be labeled with a condition such as `yes`, `no`, `approved`, `failed`, or a domain-specific condition.
- Exception paths must be shown, usually below or to the right of the main path.
- Edge labels belong on or beside the connector line as plain text, not inside floating label cards.
- Connectors must touch the actual node boundary. For decision diamonds, vertical connectors touch
  the top/bottom diamond vertices and branch connectors touch the left/right vertices.
- In Feishu output, connector association must be verified from the generated whiteboard raw JSON.
  Visual contact is not enough when the user expects editable, object-bound connectors.
- Standard Feishu flowcharts must be written through the skill main entrypoint's bound connector
  route. Do not use the SVG/raw route for flowcharts unless the user explicitly accepts visual-only
  coordinate connectors.

## Shape rules

- Start/end: rounded pill or ellipse.
- Process: rectangle or rounded rectangle.
- Decision: diamond. If the target renderer cannot make diamonds editable, use a rotated square group or a visually distinct decision card.
- Arrowheads: use simple filled triangular arrowheads. Avoid oversized hollow arrowheads.
- Manual operation: rectangle with a small corner marker or a distinct muted color.
- Document/output: rectangle with a document label; avoid decorative wave bottoms in Feishu.

## Layout rules

- Default to a **vertical main path** for user-facing or review-facing flowcharts. Use left-to-right
  only for short flows with 7 or fewer nodes and no return loops.
- Keep the happy path straight.
- Put negative/error branches to the right of the responsible decision or process node.
- Keep return loops short. If a branch returns to an earlier step, show the branch node beside the
  source and omit the long return edge unless it is essential; describe the return in the edge label.
- Avoid ultra-wide canvases. If a flow needs more than 1800px width, switch to vertical main path or split the diagram.
- Avoid crossing connectors; duplicate a small connector label if needed.
- Branch labels such as `是` / `否` should sit on the branch line near the decision, not inside a separate card.
- Split the flow when more than 15 nodes or more than 4 decisions exist.

## Common defects

- Unlabeled branches from decisions.
- Nodes named as systems instead of actions.
- Arrows labeled only `next`, `call`, or `process`.
- Exception handling hidden in prose instead of shown as nodes and edges.
- One-line "railroad" layouts where nodes are too small to read.
- Long horizontal canvases that require zooming out below readable text size.
- Hollow arrowheads or decorative arrow glyphs.
- Decision diamonds that visually sit on top of a line instead of being connected as graph nodes.
- Feishu connectors that are only coordinate-aligned and do not stay associated with moved nodes.
- Running `create-feishu-diagram.mjs` with `--svg-route` for a standard Feishu flowchart.
