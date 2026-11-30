# Queue and queue-template naming

> **Status: proposed convention.** Solace publishes no authoritative naming guidance for
> queues, unlike topics. What follows is this repo's recommendation, derived from the
> documented topic principles. If an organization already has a queue convention, follow
> theirs instead — consistency beats correctness here.

## Shape

```
<app>-<purpose>
```

Lowercase kebab-case. Examples:

```
orders-fulfillment
payments-settlement-retry
inventory-reconciliation
notifications-email-outbound
```

## Rules

**No environment prefix.** Not `prod-orders-fulfillment`. The environment is already
expressed by which broker and which Solace Cloud environment the queue lives in. Encoding
it in the name makes configuration non-portable across environments, which is precisely
why the topic documentation forbids the same practice for topics.

**Name the consumer's job, not the producer's topic.** A queue is a consumer's
subscription set plus its spool. `orders-fulfillment` says who consumes and why;
`finance-order-created-v1` just restates the topic it happens to subscribe to today, and
goes stale the moment the subscription set changes.

**One queue per consuming application per purpose.** If two applications need the same
events independently, give them separate queues — not a shared one — so each gets its own
spool, its own backlog, and its own access control.

**Make the relationship to the application obvious.** The `<app>` segment should match the
application name used elsewhere (in Event Portal, in the client username, in your
deployment manifests), so an operator looking at a queue list can tell who owns what.

## Suffixes worth standardizing

| Suffix | Use for |
|---|---|
| `-dmq` | dead message queue for the matching queue |
| `-retry` | queue in a retry/backoff chain |
| `-dlq` | only if the organization already says "DLQ" rather than Solace's "DMQ" |

Pair a dead message queue with its source queue by name:

```bash
sc broker queue create --name=orders-fulfillment-dmq
sc broker queue create --name=orders-fulfillment \
  --dead-msg-queue=orders-fulfillment-dmq --max-redelivery-count=5 --respect-ttl-enabled
```

## Queue templates

Queue templates apply configuration to queues created on demand by clients, matched by
name pattern. So the template name and its filter must be designed together:

```bash
sc broker queue-template create --name=orders-standard \
  --queue-name-filter='orders-*' \
  --access-type=non-exclusive --max-msg-spool-usage=2000 --max-redelivery-count=5
```

Name the template after the **policy** it applies (`orders-standard`,
`high-volume-exclusive`), not after any one queue. Then make sure your queue naming
convention actually supports the filter — `orders-*` only works if every orders queue
really starts with `orders-`. This is the main practical reason to keep the `<app>` segment
first and consistent.

## Access type is part of the design, not the name

Don't encode `exclusive`/`non-exclusive` in the name — it's visible in the configuration
and may legitimately change. Set it explicitly instead:

```bash
sc broker queue create --name=orders-fulfillment --access-type=non-exclusive
```

- `exclusive` — one active consumer, strict ordering preserved
- `non-exclusive` — multiple consumers share the load, ordering not preserved across them

## Verify after creating

```bash
sc broker queue list --all --json | jq -r '.data[] | "\(.queueName)\t\(.accessType)"'
sc broker queue display --name=orders-fulfillment --json
```
