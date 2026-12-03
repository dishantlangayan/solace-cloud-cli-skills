---
name: client-access-setup
description: Set up application credentials and permissions on a Solace event broker using sc broker commands — ACL profiles, client profiles, client usernames, and topic publish/subscribe exceptions. Use when giving an application access to a broker, creating a client username or password, restricting which topics a client may publish or subscribe to, granting or revoking an app's permissions, setting up least-privilege messaging access, hardening the default client username / client profile / ACL profile for a production, UAT, QA, or test broker, spinning up quick permissive access for local or dev testing, or asking "how do I let my service connect to the broker". Also covers queues and subscriptions an application needs. NOT for signing the CLI in to the broker itself (→ getting-started), NOT for topic or queue naming (→ naming-conventions), and NOT for creating the broker service (→ create-service-and-environments).
license: Apache-2.0
---

# Setting up client access on a broker

Three objects combine to give an application access. They must be created in dependency
order, because a client username references the other two:

```
acl-profile      which topics may be published / subscribed   ─┐
client-profile   which messaging capabilities are permitted    ├─→ client-username
                                                               ─┘
```

## Commands used

| Command | Purpose | Key flags |
|---|---|---|
| `sc broker acl-profile create` / `update` | Authorization policy | `--name`/`-n` (**required**), `--client-connect-default-action`, `--publish-topic-default-action`, `--subscribe-topic-default-action`, `--subscribe-share-name-default-action` (each `allow`\|`disallow`) |
| `sc broker acl-profile publish-topic-exceptions create` | Allow/deny a publish topic | `--name`/`-n`, `--syntax`/`-x` (`smf`\|`mqtt`), `--topic`/`-t` — **all required** |
| `sc broker acl-profile subscribe-topic-exceptions create` | Allow/deny a subscribe topic | same as above |
| `sc broker acl-profile subscribe-share-name-exceptions create` | Shared-subscription names | same as above |
| `sc broker acl-profile client-connect-exceptions create` | Restrict connecting addresses | `--name`/`-n`, `--address`/`-a` — both required |
| `sc broker client-profile create` / `update` | Capabilities | `--name`/`-n` (**required**), `--allow-guaranteed-msg-send-enabled`, `--allow-guaranteed-msg-receive-enabled`, `--allow-guaranteed-endpoint-create-enabled`, `--allow-guaranteed-endpoint-create-durability` (`all`\|`durable`\|`non-durable`), `--allow-shared-subscriptions-enabled`, `--allow-transacted-sessions-enabled`, `--allow-bridge-connections-enabled`, `--compression-enabled`, `--eliding-enabled`, `--eliding-delay`, `--tls-allow-downgrade-to-plain-text-enabled`. The boolean flags accept a `--no-` form (`--no-allow-guaranteed-msg-send-enabled`) to turn a capability off |
| `sc broker client-username create` / `update` | The identity | `--username`/`-u` (**required**), `--acl-profile-name`, `--client-profile-name`, `--password`, `--enabled`, `--subscription-manager-enabled`, `--guaranteed-endpoint-permission-override-enabled` |
| `sc broker queue create` | Queue for Guaranteed consumption | `--name`/`-n` (**required**), `--access-type`/`-a`, `--permission`/`-p`, `--owner`/`-o`, `--max-msg-spool-usage`/`-s`, `--max-ttl`, `--max-redelivery-count`, `--dead-msg-queue` |
| `sc broker queue subscriptions create` | Attract topics into a queue | `--name`/`-n`, `--topic`/`-t` — both required |

All `broker` commands also accept `--broker-name`/`-b` or `--broker-id`, and
`--msg-vpn-name`/`-v`.

## Before you start: establish the environment and messaging pattern

The right setup depends on two things. Get both before creating anything:

1. **Which environment tier is this broker?** The rules split in two:

   | Tier | Examples | Approach |
   |---|---|---|
   | Local / dev | a laptop broker, a shared developer sandbox | permissive is acceptable — use the "Quick dev setup" section if the user wants speed |
   | Controlled | UAT, QA, Test, Staging, Prod | least privilege: harden the defaults (step 1), then dedicated, deny-by-default objects per application type |

   If the user doesn't say, ask. If you can't ask, assume a controlled tier — it is the
   safe default.

2. **Does the application use Guaranteed messaging?** If the request doesn't make it
   clear, ask whether the application should **publish** Guaranteed messages, **receive**
   them, or **both**. The answer decides which client profile it gets (step 4), and
   whether it needs a queue at all. If you can't ask, state the assumption you're making
   in the response.

## Naming

| Object | Prefix | Example |
|---|---|---|
| Client username | `cu-` | `cu-orders-consumer` |
| Client profile | `cp-` | `cp-guaranteed-consumer` |
| ACL profile | `acl-` | `acl-orders-consumer` |

- **Never start any username or profile name with `#`.** That prefix is reserved for the
  broker's internal objects (`#client-username`, `#acl-profile`).
- Use lowercase kebab-case, with no environment segment. The broker already identifies
  the environment, and leaving it out lets the same object definitions be promoted
  unchanged.
- If the organization already has a naming convention, follow it instead. See the
  `naming-conventions` skill for topic and queue names.

## Agent safety

- **Never put a real password in a command you run.** `--password` would land in shell
  history and process listings. Prefer client certificate or OAuth authentication; if
  Basic auth is required, ask the user to set the password themselves, or generate one and
  hand it over through a secure channel rather than echoing it into a transcript.
- **In controlled tiers, deny by default, then add exceptions.** This fails closed, and
  the exception list documents what the application actually touches. The allow-all
  defaults of the "Quick dev setup" section are only for local and dev brokers.
  Never use them on a broker the user has identified as UAT, QA, Test, or Prod.
- **Never widen the `default` client profile or `default` ACL profile.** Anything without
  an explicit profile gets them, so widening them widens access for every such client. In
  dev, leave them as they are and create new `cp-`/`acl-` objects. In controlled tiers,
  **narrowing** them is the recommended hardening (step 1). Confirm with the user first:
  narrowing breaks any client that still relies on them.
- **Leave the `default` client username disabled.** Do not enable it in any tier. An
  application gets its own `cu-` username instead.
- **Do not reuse `solace-cloud-client`** for an application — it exists for console
  convenience and is broadly permissioned.
- **Never create objects whose names start with `#`**, and do not modify the existing
  `#` objects. They are reserved for broker internals.
- **`delete` requires `--no-prompt`** to actually execute, and may otherwise exit 0 having
  done nothing. Confirm with the user first; removing a client username breaks a running
  application immediately.
- **Verify with `list`/`display --json`** after each step. A client username that
  references a non-existent profile is a common silent misconfiguration.

## Workflow (UAT, QA, Test, Prod)

### 0. See what already exists

Reuse beats creating near-duplicates. Check which usernames are bound to the `default`
profiles — those are the clients that step 1 would affect:

```bash
sc broker client-profile list --all --json | jq -r '.data[].clientProfileName'
sc broker acl-profile list --all --json | jq -r '.data[].aclProfileName'
sc broker client-username list --all --json \
  | jq -r '.data[] | "\(.clientUsername)\t\(.enabled)\t\(.clientProfileName)\t\(.aclProfileName)"'
```

### 1. Harden the default objects (controlled tiers only)

On a UAT, QA, Test, or Prod broker, the defaults should grant nothing. That way, a client
that ends up on them by mistake can do nothing.

```bash
# default client profile: no Guaranteed messaging
sc broker client-profile update --name=default \
  --no-allow-guaranteed-msg-send-enabled \
  --no-allow-guaranteed-msg-receive-enabled \
  --no-allow-guaranteed-endpoint-create-enabled

# default ACL profile: deny connect, publish, and subscribe
sc broker acl-profile update --name=default \
  --client-connect-default-action=disallow \
  --publish-topic-default-action=disallow \
  --subscribe-topic-default-action=disallow

# default client username: must already be disabled
sc broker client-username display --username=default --json | jq '{clientUsername, enabled}'
```

Step 0 lists every username still bound to `default`. Move each one to dedicated profiles
before narrowing the defaults, or it loses access. If the `default` username shows
`enabled: true`, tell the user and have them disable it in the Cloud Console. The CLI
can't currently set `enabled` to false (see "Revoking access").

### 2. Decide what each application type gets

| Object | Cardinality in controlled tiers |
|---|---|
| Client username | **dedicated per application type.** Instances of the same type that do the same job can share one, e.g. three load-balanced subscribers with the same subscriptions all use `cu-orders-consumer`. Different application types never share. |
| ACL profile | **dedicated per application type**, because each type touches different topics |
| Client profile | **shared** across application types with the same capability set. Split it as soon as the needs diverge: if publishers may no longer receive Guaranteed messages, they get their own `cp-guaranteed-publisher`, separate from the subscribers' `cp-guaranteed-consumer`. |

### 3. Create the ACL profile (authorization)

Default-deny everything except connecting, then grant exactly the topics that are needed:

```bash
sc broker acl-profile create --name=acl-orders-consumer \
  --client-connect-default-action=allow \
  --publish-topic-default-action=disallow \
  --subscribe-topic-default-action=disallow

sc broker acl-profile subscribe-topic-exceptions create \
  --name=acl-orders-consumer --syntax=smf --topic='finance/order/>'
```

`--syntax` is required: `smf` for Solace/JMS/AMQP clients, `mqtt` for MQTT clients. If an
application connects over both, add the exception twice, once per syntax.

For a publisher, put the exception on the publish side:

```bash
sc broker acl-profile create --name=acl-orders-publisher \
  --client-connect-default-action=allow \
  --publish-topic-default-action=disallow \
  --subscribe-topic-default-action=disallow
sc broker acl-profile publish-topic-exceptions create \
  --name=acl-orders-publisher --syntax=smf --topic='finance/order/created/v1/>'
```

This is where a consistent topic hierarchy pays off — one exception can grant a whole
domain. Because topics must not contain environment names, the same ACL profile is
portable across environments unchanged.

### 4. Create the client profile (capabilities)

Grant only what the Guaranteed-messaging answer from the start calls for. Reuse an
existing `cp-` profile when it already matches:

```bash
# Receives Guaranteed messages from existing queues, uses shared subscriptions
sc broker client-profile create --name=cp-guaranteed-consumer \
  --allow-guaranteed-msg-receive-enabled \
  --allow-shared-subscriptions-enabled

# Publishes Guaranteed messages, may not receive them or create endpoints
sc broker client-profile create --name=cp-guaranteed-publisher \
  --allow-guaranteed-msg-send-enabled

# Both
sc broker client-profile create --name=cp-guaranteed-pubsub \
  --allow-guaranteed-msg-send-enabled \
  --allow-guaranteed-msg-receive-enabled
```

A Direct-messaging-only application needs none of these flags.

In controlled tiers, leave `--allow-guaranteed-endpoint-create-enabled` off unless the
application really does create its own queues at runtime. Queues provisioned ahead of
time (step 6) are easier to govern. When endpoint creation is needed, limit it with
`--allow-guaranteed-endpoint-create-durability=durable`.

### 5. Create the client username (identity)

```bash
sc broker client-username create --username=cu-orders-consumer \
  --client-profile-name=cp-guaranteed-consumer \
  --acl-profile-name=acl-orders-consumer \
  --enabled
```

Both profiles must already exist. Never bind an application to the `default` profiles.
Omit `--password` and arrange credentials out of band. Add
`--subscription-manager-enabled` only if the application manages subscriptions on behalf
of other clients.

### 6. Provision the queue, if using Guaranteed messaging

```bash
sc broker queue create --name=orders-fulfillment-dmq
sc broker queue create --name=orders-fulfillment \
  --access-type=non-exclusive --permission=consume \
  --dead-msg-queue=orders-fulfillment-dmq \
  --max-redelivery-count=5 --respect-ttl-enabled

sc broker queue subscriptions create --name=orders-fulfillment \
  --topic='finance/order/created/v1/>'
```

Quote topics — `>`, `*`, and `!` are shell metacharacters. Use `--access-type=exclusive`
when strict ordering matters and only one consumer should be active. `non-exclusive` is
what lets several instances that share a `cu-` username share the load.

### 7. Verify

```bash
sc broker client-username display --username=cu-orders-consumer --json \
  | jq '{clientUsername, enabled, clientProfileName, aclProfileName}'
sc broker acl-profile subscribe-topic-exceptions list --name=acl-orders-consumer --json
sc broker queue display --name=orders-fulfillment --json \
  | jq '{queueName, accessType, egressEnabled, ingressEnabled}'
```

Confirm the username is `enabled` and both profile names resolve to profiles that exist.

## Quick dev setup

Use this only for local or dev brokers, and only when the user wants something fast
rather than least privilege. It grants the full Guaranteed-messaging feature set and lets
the client publish and subscribe to any topic:

```bash
sc broker client-profile create --name=cp-permissive \
  --allow-guaranteed-msg-send-enabled \
  --allow-guaranteed-msg-receive-enabled \
  --allow-guaranteed-endpoint-create-enabled \
  --allow-guaranteed-endpoint-create-durability=all \
  --allow-shared-subscriptions-enabled \
  --allow-transacted-sessions-enabled \
  --allow-bridge-connections-enabled

sc broker acl-profile create --name=acl-allow-all \
  --client-connect-default-action=allow \
  --publish-topic-default-action=allow \
  --subscribe-topic-default-action=allow

sc broker client-username create --username=cu-orders-svc \
  --client-profile-name=cp-permissive \
  --acl-profile-name=acl-allow-all \
  --enabled
```

The rest of the agent-safety rules still apply here: no password on the command line, the
`default` objects are left untouched, and the `cu-`/`cp-`/`acl-` prefixes still apply. Tell
the user that this setup must not be promoted to a controlled tier. There, the
application needs the dedicated, deny-by-default objects from the workflow above.

## Auto-created objects

Every new Solace Cloud service already has these:

| Object | Notes |
|---|---|
| `default` client profile | cannot be removed; never widen. Narrow it in controlled tiers (step 1) |
| `default` ACL profile | never widen. Narrow it in controlled tiers (step 1) |
| `#acl-profile`, `#client-username` | reserved for broker internals; leave alone |
| `default` client username | disabled — keep it disabled in every tier |
| `solace-cloud-client` | enabled; console convenience, not for applications |
| `<msg-vpn-name>-admin` | management account with the Mission Control Manager role |

## Revoking access

Disabling a username is reversible and takes effect immediately, so it's better than
deleting. However, `sc broker client-username update` can currently only set `--enabled`
to true; there is no `--no-enabled` form. To disable a username, use the Cloud Console,
or cut off its connect access through its dedicated ACL profile:

```bash
sc broker acl-profile update --name=acl-orders-consumer \
  --client-connect-default-action=disallow
sc broker client-username delete --username=cu-orders-consumer --no-prompt   # irreversible
```

The ACL route only works when the profile is dedicated to that application type. On a
shared profile, it would disconnect the other applications too. Removing a topic exception
narrows access without touching the identity, which is usually the safer corrective
action.
