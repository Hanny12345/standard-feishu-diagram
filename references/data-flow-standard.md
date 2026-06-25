# Data-Flow Diagram Standard

Use a data-flow diagram to show data sources, transformations, stores, and destinations.

## Required semantics

- Data stores, processors, external sources, and sinks must be visually distinct.
- Every edge label must name the data moving through it.
- Transformations should be process nodes, not edge labels only.
- Sensitive, derived, or aggregated data should be marked when relevant.

## Node rules

- Source/sink: external actor or system.
- Processor: service, job, function, or manual process that changes data.
- Data store: database, table, bucket, queue, index, cache, or warehouse.
- Data object: optional label for payloads or files.

## Edge rules

- Label with nouns: `order payload`, `risk score`, `daily revenue aggregate`.
- Add `kind: data` for normal data movement.
- Add `kind: error` for rejected records, dead-letter queues, or manual review.
- Do not draw an unlabeled arrow between systems.

## Layout rules

- Sources on the left, sinks on the right, stores below processors.
- Keep raw data visually separate from derived data.
- Show storage points explicitly; do not hide them inside service nodes.
