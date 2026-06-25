# State-Machine Standard

Use a state-machine diagram to show the lifecycle of one object.

## Required semantics

- The diagram must name the object whose lifecycle is shown.
- Nodes are states, not actions.
- Edges are events or conditions that trigger transitions.
- Terminal states must be visually clear.
- Invalid transitions should be omitted unless the purpose is validation.

## State naming

Good:

- Pending payment
- Paid
- Fulfillment failed
- Refunded

Poor:

- User pays
- Call payment API
- Check status

## Transition rules

- Edge labels should be events: `payment_success`, `cancel_requested`, `refund_approved`.
- Add guards in brackets when needed: `timeout [unpaid for 30 min]`.
- Add actions after slash only when important: `payment_success / lock inventory`.

## Layout rules

- Start on the left or top.
- Terminal states on the right or bottom.
- Failure/canceled states should be separated from success states.
- Use loops sparingly and label them clearly.
