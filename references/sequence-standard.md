# Sequence Diagram Standard

Use a sequence diagram to show time-ordered interactions between participants.

## Required semantics

- Participants are actors, clients, services, databases, queues, or external providers.
- Messages are calls, responses, events, webhooks, retries, or timeouts.
- Time flows from top to bottom.
- Participants are arranged left to right from initiator to deepest dependency when possible.

## Message rules

- Synchronous request: solid arrow, label with API/action.
- Asynchronous event: dashed or visually distinct arrow, label with event name.
- Return/response: thin or dashed arrow, label with response only when it adds meaning.
- Retry: show the retry condition and retry policy if known.
- Timeout/failure: mark with `kind: error` and route to fallback.

## Label rules

- Prefer `POST /orders`, `PaymentSucceeded webhook`, `Publish order.created`.
- Avoid vague labels like `call`, `notify`, `send data`.
- Include payload names only when they affect understanding.

## Common defects

- Treating states as participants.
- Showing database tables as active participants unless the interaction matters.
- Omitting asynchronous delivery or callback paths.
- Overloading one sequence with unrelated scenarios.
