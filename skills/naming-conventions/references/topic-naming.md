# Topic naming and architecture

Paraphrased from [Topic Architecture Best Practices](https://docs.solace.com/Messaging/Topic-Architecture-Best-Practices.htm),
verified 2026-11-30. This is documented Solace guidance, not a local invention.

## The template

```
<dataSystem>/<applicationDomain>/<noun>/<verb>/<version>/<property1>/<property2>/…
└──────────── event topic root ──────────────────────────┘└──── topic properties ────┘
```

- **Event topic root** — static levels that identify the event type. One root maps to one
  data schema. Use literal values here.
- **Topic properties** — levels populated per event from the event's own data.

Shorthand the docs use for the core idea: `Noun/Verb/Properties`, expanded with domain
and version.

### Domain

Layered as `dataSystem/applicationDomain` — e.g. `finance/payroll`. Optionally prefix the
organization name to survive mergers, acquisitions, and multi-vendor environments.

Keep `dataSystem` **as wide as possible to enable event reuse**. The docs warn
specifically against being too specific too early: it produces confusing topics and makes
merging systems painful later. Don't skimp on the root.

### Noun

The type of object acted upon: `customer`, `order`, `inventory`, `payment`.

### Verb

The action or state change, normally **past tense**: `created`, `deleted`, `paid`,
`pickedUp`. Verbs are *required* — a topic without one does not describe an event.

### Version

Version every distinct event, as `v1`, `v2`, … placed after the verb. This is what makes
blue/green and canary deployments possible: production consumers stay on `v1` while a
canary subscribes to `v2`, so non-backward-compatible changes become safe.

(If different encodings need independent version lifecycles — JSON changing without
affecting protobuf — a handling-instruction level may be promoted ahead of the version.)

### Properties — order by cardinality

Order properties **least specific to most specific**. The documented examples:

- `routeNumber` → `busNumber` → `location` (more buses than routes, more locations than buses)
- city/locality before order ID (more orders than cities)
- coarse location (country code) early, fine-grained (lat/long) late

Getting this order right is what makes useful wildcard subscriptions possible.

## The inclusion test

Add a level **only if it serves routing, filtering, or access control/governance.** This
test applies to IDs, handling instructions, and properties alike.

Duplicating a field that also appears in the payload is fine — but only routing-,
filtering-, or governance-relevant fields belong in the topic.

## Wildcards

Design levels so that wildcard subscriptions are meaningful:

```
flight/wheelsUp/*/jfk/>     departures from JFK
flight/delayed/>            all delays
flight/*/ea1010/>           one specific flight
```

Use levels **consistently**: a level must mean the same thing across every topic in an
object-type domain, or routing and filtering return inconsistent results.

Negative subscriptions (`!` prefix) can carve an exception out of a broader subscription —
`flight/*` plus `!flight/ex1234` — but only with Guaranteed messaging. If the special
handling is permanent, encode it as its own topic level instead, and enable
`reject-msg-to-sender-on-no-subscription-match` on the relevant client profiles.

## Characters

- **camelCase or PascalCase.** Avoid `snake_case` — separator characters waste the
  250-character budget.
- No spaces, no non-alphanumeric characters.
- Never publish a topic containing `*`, `>`, or `!`.
- Apply one convention organization-wide and document the choice.

## Null and missing values

1. First ask whether the level is needed at all. If it isn't useful, drop it.
2. Otherwise choose a sentinel: `0` for numerics, a default enum member, customer ID
   `0000` when nobody is signed in.
3. For free-form strings, `_null_` is a reasonable start — but only if `_` cannot occur
   naturally in that field, and validate input so it cannot collide.
4. Avoid SMF special characters (`#`, `_`, `*`, `>`) inside the sentinel, and document
   whatever you pick.

## Anti-patterns

| Don't | Why |
|---|---|
| Embed environment names (`dev`, `qa`, `prod`) | Forces code/config changes on promotion; ripples into ACLs, subscriptions, replay, replication, tracing; breaks Event Portal's single-artifact promotion |
| Put tracing data (TraceID, SpanID) in topics | Arbitrary per-message values, useless for routing, wastes topic space — use Distributed Tracing |
| Filter with message properties / JMS selectors | Mixes filtering with event content, bloats the schema, and cannot drive access control, routing, or governance |
| Be too specific too early | Confusing topics, painful system merges |
| Add a handling-instruction level that only tells consumers how to process | Use a message property instead, unless a connector cannot read message properties |

## Document the value space

Define the value space of **every** level — integer, float, enumeration, or string format.
For enumerations (airport codes, country codes), either enumerate the values or link to an
authoritative source of truth. Catalog the events in Event Portal / Designer for
discovery and reuse.

## Creating subscriptions

Topics are not standalone objects on the broker — a topic becomes concrete as a
subscription on a queue:

```bash
sc broker queue subscriptions create --name=orders-fulfillment \
  --topic='finance/order/created/v1/>'
```

Quote the topic in a shell: `>`, `*`, and `!` are shell metacharacters. Wildcards are
valid here (this is a subscription), unlike in a published topic.
