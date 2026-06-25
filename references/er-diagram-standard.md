# ER Diagram Standard

Use an ER diagram to explain entities, fields, and relationships.

## Required semantics

- Entity nodes are nouns.
- Each entity should include primary fields when known.
- Relationships must show cardinality when known.
- Relationship labels should be business-readable.

## Entity rules

- Put primary key first.
- Mark foreign keys with `FK` in the field label when useful.
- Include only fields needed for understanding unless the user requests full schema.

## Edge labels

Use cardinality and relationship meaning:

- `1 -> many orders`
- `many -> 1 belongs to user`
- `1 -> 1 profile`
- `many -> many through memberships`

## Layout rules

- Put core entities near the center.
- Put lookup/config tables at the edge.
- Put join tables between the entities they join.
- Split large schemas by domain.
