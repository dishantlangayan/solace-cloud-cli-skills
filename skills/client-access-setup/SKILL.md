---
name: client-access-setup
description: Set up application credentials and permissions on a Solace event broker using sc broker commands — ACL profiles, client profiles, client usernames, and topic publish/subscribe exceptions. Use when giving an application access to a broker, creating a client username or password, restricting which topics a client may publish or subscribe to, granting or revoking an app's permissions, setting up least-privilege messaging access, or asking "how do I let my service connect to the broker". Also covers queues and subscriptions an application needs. NOT for signing the CLI in to the broker itself (→ getting-started), NOT for choosing the names (→ naming-conventions), and NOT for creating the broker service (→ create-service-and-environments).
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
| `sc broker acl-profile create` | Authorization policy | `--name`/`-n` (**required**), `--client-connect-default-action`, `--publish-topic-default-action`, `--subscribe-topic-default-action`, `--subscribe-share-name-default-action` (each `allow`\|`disallow`) |
| `sc broker acl-profile publish-topic-exceptions create` | Allow/deny a publish topic | `--name`/`-n`, `--syntax`/`-x` (`smf`\|`mqtt`), `--topic`/`-t` — **all required** |
| `sc broker acl-profile subscribe-topic-exceptions create` | Allow/deny a subscribe topic | same as above |
| `sc broker acl-profile subscribe-share-name-exceptions create` | Shared-subscription names | same as above |
| `sc broker acl-profile client-connect-exceptions create` | Restrict connecting addresses | `--name`/`-n`, `--address`/`-a` — both required |
| `sc broker client-profile create` | Capabilities | `--name`/`-n` (**required**), `--allow-guaranteed-msg-send-enabled`, `--allow-guaranteed-msg-receive-enabled`, `--allow-guaranteed-endpoint-create-enabled`, `--allow-guaranteed-endpoint-create-durability` (`all`\|`durable`\|`non-durable`), `--allow-shared-subscriptions-enabled`, `--allow-transacted-sessions-enabled`, `--allow-bridge-connections-enabled`, `--compression-enabled`, `--eliding-enabled`, `--eliding-delay`, `--tls-allow-downgrade-to-plain-text-enabled` |
| `sc broker client-username create` | The identity | `--username`/`-u` (**required**), `--acl-profile-name`, `--client-profile-name`, `--password`, `--enabled`, `--subscription-manager-enabled`, `--guaranteed-endpoint-permission-override-enabled` |
| `sc broker queue create` | Queue for Guaranteed consumption | `--name`/`-n` (**required**), `--access-type`/`-a`, `--permission`/`-p`, `--owner`/`-o`, `--max-msg-spool-usage`/`-s`, `--max-ttl`, `--max-redelivery-count`, `--dead-msg-queue` |
| `sc broker queue subscriptions create` | Attract topics into a queue | `--name`/`-n`, `--topic`/`-t` — both required |

All `broker` commands also accept `--broker-name`/`-b` or `--broker-id`, and
`--msg-vpn-name`/`-v`.

## Agent safety

- **Never put a real password in a command you run.** `--password` would land in shell
  history and process listings. Prefer client certificate or OAuth authentication; if
  Basic auth is required, ask the user to set the password themselves, or generate one and
  hand it over through a secure channel rather than echoing it into a transcript.
- **Deny by default, then add exceptions.** Fails closed, and the exception list documents
  what the application actually touches.
- **Do not modify the `default` client profile or `default` ACL profile.** They are
  applied to anything without an explicit profile; widening them widens access for every
  client. Create new profiles instead.
- **Do not reuse `solace-cloud-client`** for an application — it exists for console
  convenience and is broadly permissioned.
- **`delete` requires `--no-prompt`** to actually execute, and may otherwise exit 0 having
  done nothing. Confirm with the user first; removing a client username breaks a running
  application immediately.
- **Verify with `list`/`display --json`** after each step. A client username that
  references a non-existent profile is a common silent misconfiguration.

## Workflow

### 1. See what already exists

Reuse beats creating near-duplicates — profiles are meant to be shared.

```bash
sc broker client-profile list --all --json | jq -r '.data[].clientProfileName'
sc broker acl-profile list --all --json | jq -r '.data[].aclProfileName'
sc broker client-username list --all --json \
  | jq -r '.data[] | "\(.clientUsername)\t\(.clientProfileName)\t\(.aclProfileName)"'
```

### 2. Create the ACL profile (authorization)

Default-deny for topics, allow connections, then grant exactly what is needed:

```bash
sc broker acl-profile create --name=orders-consumer \
  --client-connect-default-action=allow \
  --publish-topic-default-action=disallow \
  --subscribe-topic-default-action=disallow

sc broker acl-profile subscribe-topic-exceptions create \
  --name=orders-consumer --syntax=smf --topic='finance/order/>'
```

`--syntax` is required: `smf` for Solace/JMS/AMQP clients, `mqtt` for MQTT clients. If an
application connects over both, add the exception twice, once per syntax.

For a publisher, invert it:

```bash
sc broker acl-profile create --name=orders-publisher \
  --client-connect-default-action=allow \
  --publish-topic-default-action=disallow \
  --subscribe-topic-default-action=disallow
sc broker acl-profile publish-topic-exceptions create \
  --name=orders-publisher --syntax=smf --topic='finance/order/created/v1/>'
```

This is where a consistent topic hierarchy pays off — one exception can grant a whole
domain. Because topics must not contain environment names, the same ACL profile is
portable across environments unchanged.

### 3. Create the client profile (capabilities)

Grant only the capabilities the application uses:

```bash
# A consumer that binds to existing queues and uses shared subscriptions
sc broker client-profile create --name=standard-consumer \
  --allow-guaranteed-msg-receive-enabled \
  --allow-shared-subscriptions-enabled

# A publisher of Guaranteed messages, not allowed to create endpoints
sc broker client-profile create --name=standard-publisher \
  --allow-guaranteed-msg-send-enabled
```

Leave `--allow-guaranteed-endpoint-create-enabled` off unless the application genuinely
creates its own queues at runtime; provisioning queues ahead of time is easier to govern.
When it is needed, constrain durability with
`--allow-guaranteed-endpoint-create-durability=durable`.

### 4. Create the client username (identity)

One per application per role:

```bash
sc broker client-username create --username=orders-svc-consumer \
  --client-profile-name=standard-consumer \
  --acl-profile-name=orders-consumer \
  --enabled
```

Both profiles must already exist. Omit `--password` and arrange credentials out of band.
Add `--subscription-manager-enabled` only if the application manages subscriptions on
behalf of other clients.

### 5. Provision the queue, if using Guaranteed messaging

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
when strict ordering matters and only one consumer should be active.

### 6. Verify

```bash
sc broker client-username display --username=orders-svc-consumer --json \
  | jq '{clientUsername, enabled, clientProfileName, aclProfileName}'
sc broker acl-profile subscribe-topic-exceptions list --name=orders-consumer --json
sc broker queue display --name=orders-fulfillment --json \
  | jq '{queueName, accessType, egressEnabled, ingressEnabled}'
```

Confirm the username is `enabled` and both profile names resolve to profiles that exist.

## Auto-created objects to leave alone

Every new Solace Cloud service already has these:

| Object | Notes |
|---|---|
| `default` client profile | cannot be removed; do not widen |
| `default` ACL profile, `#acl-profile` | do not widen |
| `#client-username` | enabled, internal |
| `default` client username | disabled — leave disabled |
| `solace-cloud-client` | enabled; console convenience, not for applications |
| `<msg-vpn-name>-admin` | management account with the Mission Control Manager role |

## Revoking access

Disabling is reversible and immediate; prefer it to deletion:

```bash
sc broker client-username update --username=orders-svc-consumer --enabled=false
sc broker client-username delete --username=orders-svc-consumer --no-prompt   # irreversible
```

Removing a topic exception narrows access without touching the identity, which is usually
the safer corrective action.
