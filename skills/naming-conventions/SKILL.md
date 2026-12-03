---
name: naming-conventions
description: Name Solace topics, queues, client usernames, client profiles, ACL profiles, event broker services, and Message VPNs. Use when designing a topic hierarchy or topic taxonomy, choosing a queue or subscription name, reviewing names someone already picked, or being asked what to call any of these objects — including when the request is phrased as "is this a good topic structure", "what should I call this queue", or "set up topics for <domain>". Enforces the documented hard limits (250-char topics, 128 levels, 26-char Message VPN names) and the Solace topic template Domain/Noun/Verb/Version/Properties. NOT for creating the objects once named (→ client-access-setup for client objects, create-service-and-environments for services), and NOT for choosing a service class (→ choose-service-type).
license: Apache-2.0
---

# Naming Solace objects

Two different kinds of rule are in play, and they must not be confused:

- **Hard limits** — enforced by the broker or the API. Violating one is an error, or
  worse, an irreversible mistake (a Message VPN name cannot be changed after creation).
  See [references/hard-limits.md](references/hard-limits.md).
- **Conventions** — Solace's documented topic best practices, plus this repo's proposed
  conventions for the objects Solace does not publish guidance for.

Always state which kind you are applying when you advise a user.

## Commands these names feed into

| Command | Names it takes |
|---|---|
| `sc broker queue create --name` | queue name |
| `sc broker queue subscriptions create --name --topic` | topic subscription on a queue |
| `sc broker queue-template create --name --queue-name-filter` | template name + queue name pattern |
| `sc broker client-username create --username` | client username |
| `sc broker client-profile create --name` | client profile name |
| `sc broker acl-profile create --name` | ACL profile name |
| `sc missionctrl broker create --name --msg-vpn-name` | service name + Message VPN name |
| `sc platform env create --name` | environment name |

## Never put the environment in a name

This is the single most consequential rule, and it is documented: do **not** embed `dev`,
`qa`, `staging`, or `prod` in topics. Solace's reasoning is that it forces code and
config changes when promoting between environments, and ripples into ACL profiles,
subscriptions, replay, replication, and distributed tracing — and it breaks Event
Portal's model of promoting one artifact unchanged across environments.

Apply the same reasoning to **queue names and client object names**. The environment is
already expressed by *which broker and which Solace Cloud environment the object lives
in*. Encoding it again in the name buys nothing and makes configuration
non-portable.

```
flight/wheelsUp/v1/jfk          # good
prod/flight/wheelsUp/v1/jfk     # wrong — breaks promotion
orders-fulfillment              # good queue name
prod-orders-fulfillment         # avoid
```

## Workflow

1. **Identify the object type**, then read the matching reference:
   - topics and subscriptions → [references/topic-naming.md](references/topic-naming.md)
   - queues and queue templates → [references/queue-naming.md](references/queue-naming.md)
   - client usernames, client profiles, ACL profiles →
     [references/client-naming.md](references/client-naming.md)
   - services and Message VPNs → [references/hard-limits.md](references/hard-limits.md)

2. **Check the hard limits** before proposing anything. For topics, count characters and
   levels; for a Message VPN, check 26 characters; for a service name, 50.

3. **Check whether the organization already has a convention.** Existing names are the
   strongest signal — a new name that contradicts them is worse than a slightly imperfect
   one that fits:
   ```bash
   sc broker queue list --all --json | jq -r '.data[].queueName'
   sc broker client-username list --all --json | jq -r '.data[].clientUsername'
   sc broker acl-profile list --all --json | jq -r '.data[].aclProfileName'
   ```

4. **Check for a required Event Portal configuration template.** An environment can
   *require* that queue configurations or client profile names come from an approved
   template; if one is required, a name invented outside it will be rejected at promotion
   time. Ask the user, or check the environment in the Cloud Console, before proposing
   names for an environment that uses Event Portal promotion.

5. **Propose the name with its reasoning**, then create it with the relevant command.
   For topics, also state the wildcard subscriptions the shape enables — that is the
   point of the hierarchy, and it is how the user can tell whether the ordering is right.

## Quick reference

| Object | Shape | Example |
|---|---|---|
| Topic | `domain/noun/verb/version/properties…` | `finance/payment/created/v1/eu/web` |
| Queue | `<app>-<purpose>` | `orders-fulfillment` |
| Client username | `cu-<app>`, shared only by instances of one app type | `cu-orders-publisher` |
| Client profile | `cp-<policy>`, shared by capability set | `cp-guaranteed-publisher` |
| ACL profile | `acl-<app>`, one per app type | `acl-orders-consumer` |
| Service | `<app-or-team>-<qualifier>` | `payments-primary` |
| Message VPN | ≤26 chars, immutable | `payments-primary` |

Topic levels use camelCase; the other object names use lowercase kebab-case. Pick one
convention per organization and apply it consistently — the docs are explicit that
consistency matters more than which convention you choose.
