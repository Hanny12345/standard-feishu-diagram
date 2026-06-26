# Feishu Whiteboard Primitives

Render diagrams as editable Feishu/Lark whiteboard components whenever possible.

## Safe SVG primitives

- `rect` with optional `rx`
- `circle`
- `ellipse`
- `line`
- `polyline`
- `text` and `tspan`
- `defs` with simple arrow `marker`

## Avoid

- Gradients, filters, masks, clip paths, patterns, blur.
- Opacity and fill-opacity. Use solid lighter colors instead.
- Text converted to paths.
- Decorative freeform paths.
- Separate hand-drawn arrowheads as polygons.
- Complex SVG icons that may flatten into images.

## Arrow rule

Use `marker-end` on the connector. Do not draw arrowheads manually.

```svg
<defs>
  <marker id="arrow" markerWidth="12" markerHeight="12" refX="9" refY="4"
          orient="auto" markerUnits="strokeWidth">
    <path d="M0 0 L10 4 L0 8 z"/>
  </marker>
</defs>
<line x1="100" y1="80" x2="360" y2="80" stroke="#2563EB" stroke-width="3" marker-end="url(#arrow)"/>
```

## Write to Feishu

The normal path is:

```bash
export FEISHU_WHITEBOARD_TOKEN="your_whiteboard_block_token"
node scripts/create-feishu-diagram.mjs diagram.json --write --overwrite
```

For relationship diagram models, the normal path defaults to Feishu Mermaid import with object-bound
connectors when the diagram type is supported. Do not use SVG/raw output for standard relationship
diagrams unless the user explicitly accepts visual-only connectors.

Or pass the token explicitly:

```bash
node scripts/create-feishu-diagram.mjs diagram.json --write --overwrite --token "your_whiteboard_block_token"
```

For local debugging without writing to Feishu:

```bash
node scripts/create-feishu-diagram.mjs diagram.json
```

For local debugging when `@larksuite/whiteboard-cli` cannot be downloaded:

```bash
node scripts/create-feishu-diagram.mjs diagram.json --svg-only
```

Query an image preview after writing:

```bash
lark-cli whiteboard +query --whiteboard-token "$WHITEBOARD_TOKEN" --output_as image --output . --as user
```

## Connector association

There are two different connector qualities:

- Visual connector: the line endpoint is placed at the same coordinate as a node boundary.
- Object-bound connector: the line endpoint is attached to a node object and should move with it in
  Feishu.

The SVG conversion route can produce editable connector objects, but they may be coordinate-only.
Coordinate-only connectors usually contain `connector.specified_coordinate: true`, and their
`start` / `end` endpoints contain `position` only. This means the diagram can look correct while
the components are not truly associated.

For supported relationship diagrams, the bound connector route is mandatory for standard output:

```bash
node scripts/create-feishu-diagram.mjs diagram.json --write --overwrite --token "$WHITEBOARD_TOKEN" --bound-connectors
```

The main entrypoint uses this route automatically for `flowchart`, `decision-tree`, `swimlane`,
`data-flow`, `state-machine`, `system-context`, `service-dependency`, `capability-map`,
`feature-overview`, `er`, `uml-use-case`, `uml-class`, `information-architecture`, `sitemap`,
`mind-map`, and `org-chart`; the flag is only needed when forcing the route explicitly. This
renders the Diagram Model to Mermaid or PlantUML and uses Feishu's code import path. A successful
round-trip query should show connector endpoints with `attached_object`, `start_object`, or
`end_object` fields. Decision nodes should query back as `composite_shape.type = diamond`.

Strict Mermaid/PlantUML sequence diagrams are an exception: Feishu imports them as standard
lifeline diagrams, but message lines query back as coordinate-only connectors. When object-bound
connectors are required, express the same call order as a numbered interaction flow using
`service-dependency`.

Always check the generated raw JSON:

```bash
node scripts/check-whiteboard-connectors.mjs path/to/diagram.whiteboard.json
```

If the check reports coordinate-only or partially unbound connectors:

- Do not tell the user that shapes and connectors are truly linked.
- Do not treat this as a standard-compliant bound Feishu flowchart.
- If this is a supported relationship diagram, rerun with the default main entrypoint or with
  explicit `--bound-connectors`; do not deliver the SVG/raw result.
- If this is a strict sequence diagram, convert it to a numbered interaction/service flow when the
  user's priority is connector binding.
- For layout-first SVG/raw diagram types, do not fail the diagram merely because connector binding
  is not present. Standard compliance means the layout semantics are correct and the canvas uses
  editable primitive shapes.

Layout-first diagrams intentionally use the editable SVG/raw route: `user-journey`, `timeline`,
`gantt`, `product-roadmap`, `matrix`, `priority-matrix`, `fishbone`, `uml-component`, and
`uml-deployment`. `information-architecture`, `sitemap`, `mind-map`, `org-chart`, `uml-use-case`,
and `uml-class` can be rendered either as layout-first SVG or as bound Mermaid; choose bound Mermaid
when connector association matters. Only require bound connector checks for relationship diagrams
whose meaning depends on connected node endpoints.

## Verification

Always inspect the rendered preview and fix:

- Text overflow.
- Labels touching node edges.
- Crossed connectors.
- Missing branch labels.
- Flattened images where editable shapes were expected.
- Coordinate-only connectors when object-bound connector behavior is required.
