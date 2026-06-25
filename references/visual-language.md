# Visual Language

The visual language must encode meaning, not decoration.

## Semantic colors

Use a restrained default palette unless the user gives brand colors.

- Primary process/system: blue
- Data/store: green
- Decision/condition: amber
- Error/exception: red
- External/third-party: purple
- Manual/human operation: neutral gray
- Background/lane/boundary: pale neutral

## Shape semantics

- Rounded pill: start, end, event.
- Rounded rectangle: process, service, system.
- Diamond or decision card: decision.
- Cylinder-like card or database icon substitute: data store. In Feishu SVG, use a rounded rectangle labeled `DB` or `Store`; avoid path-heavy cylinder art.
- Large background rectangle: lane, group, boundary.
- Dashed boundary: external or optional area, when supported by the renderer.

## Text rules

- Node labels should fit on 1-3 lines.
- Edge labels should be short but specific.
- Use verbs for actions, nouns for systems/states/entities.
- Avoid tiny text below 16px.
- Do not put prompts, source notes, tool names, or internal reasoning on the canvas.

## Layout rules

- Main story should be readable in 5 seconds.
- Use alignment and spacing before adding color.
- Keep connector bends consistent.
- Avoid crossing lines; route around groups.
- Group related nodes with whitespace first, background only when it clarifies meaning.
