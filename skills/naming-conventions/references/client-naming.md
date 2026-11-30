# Client username, client profile, and ACL profile naming

> **Status: proposed convention.** Solace publishes no authoritative naming guidance for
> these objects. What follows is this repo's recommendation. Follow an organization's
> existing convention in preference to this one.

The three objects play different roles, and that difference drives how they should be
named:

| Object | What it is | Cardinality |
|---|---|---|
| Client username | an identity an application authenticates as | **one per application per role** |
| Client profile | *capabilities* — what messaging features the client may use | **shared** across applications with the same needs |
| ACL profile | *authorization* — which topics it may publish to and subscribe to | **shared**, or per-application when topics differ |

## Client usernames: `<app>-<role>`

Names an identity, so it should name *who* is connecting and *in what capacity*:

```
orders-svc-publisher
orders-svc-consumer
inventory-sync-consumer
analytics-reader
```

Rules:

- **One username per application per role.** Separate publisher and consumer identities
  for the same application when their permissions differ — that is what makes a
  least-privilege ACL profile possible, and it makes an audit trail meaningful.
- **Never share a username across applications.** Shared credentials cannot be rotated or
  revoked independently, and connection counts become impossible to attribute.
- **No environment prefix.** The broker already determines the environment.
- **Never a person's name.** These are service identities; human access is a Cloud
  Console / RBAC concern, not a client username.

Do not reuse the auto-created `solace-cloud-client` username for an application. It exists
for console convenience and has broad permissions.

## Client profiles: name the policy

A client profile controls *capabilities* — guaranteed messaging, shared subscriptions,
transacted sessions, endpoint creation, compression, eliding. Applications with identical
capability needs should share one profile, so name it after the policy:

```
standard-publisher          guaranteed send, no endpoint creation
standard-consumer           guaranteed receive, shared subscriptions
endpoint-manager            may create durable endpoints
bridge-connector            bridge connections permitted
```

Creating one profile per application is the common anti-pattern: it multiplies objects
without adding control, and drifts over time until no two are alike. Only create a new
profile when the *capability set* genuinely differs.

```bash
sc broker client-profile create --name=standard-consumer \
  --allow-guaranteed-msg-receive-enabled \
  --allow-shared-subscriptions-enabled \
  --allow-guaranteed-endpoint-create-enabled=false
```

## ACL profiles: name the access they grant

An ACL profile controls *which topics* may be published and subscribed, via default
actions plus exceptions. Name it after the scope of access:

```
orders-readonly             may subscribe to finance/order/>, may not publish
orders-publisher            may publish finance/order/>
restricted-default-deny     deny-by-default baseline
```

Prefer **deny by default plus explicit exceptions** — it fails closed, and the exception
list doubles as documentation of what the application actually touches:

```bash
sc broker acl-profile create --name=orders-readonly \
  --client-connect-default-action=allow \
  --publish-topic-default-action=disallow \
  --subscribe-topic-default-action=disallow

sc broker acl-profile subscribe-topic-exceptions create \
  --name=orders-readonly --syntax=smf --topic='finance/order/>'
```

Because the exceptions reference topics, an ACL profile is only as reusable as the topic
hierarchy is consistent — another reason the topic convention matters. If your topics
start with the application domain, an ACL profile can grant a whole domain with one
exception.

Keep in mind that topics must not contain environment names, so an ACL profile written
against `finance/order/>` is portable across every environment unchanged. That is the
payoff for the no-environment-in-topics rule.

## Shape summary

| Object | Convention | Shared? |
|---|---|---|
| Client username | `<app>-<role>` | never |
| Client profile | policy name (`standard-consumer`) | yes, by capability set |
| ACL profile | access name (`orders-readonly`) | yes, by topic scope |

All lowercase kebab-case, no environment segment.

## Verify after creating

```bash
sc broker client-username list --all --json \
  | jq -r '.data[] | "\(.clientUsername)\t\(.clientProfileName)\t\(.aclProfileName)"'
sc broker client-profile list --all --json | jq -r '.data[].clientProfileName'
sc broker acl-profile list --all --json | jq -r '.data[].aclProfileName'
```
