# Client username, client profile, and ACL profile naming

> **Status: proposed convention.** Solace publishes no authoritative naming guidance for
> these objects. What follows is this repo's recommendation. Follow an organization's
> existing convention in preference to this one.

The three objects play different roles, and that difference drives how they should be
named:

| Object | Prefix | What it is | Cardinality |
|---|---|---|---|
| Client username | `cu-` | an identity an application authenticates as | **one per application type**; instances of that type may share it |
| Client profile | `cp-` | *capabilities* — what messaging features the client may use | **shared** across application types with the same needs |
| ACL profile | `acl-` | *authorization* — which topics it may publish to and subscribe to | **one per application type** |

The prefix makes the object type obvious wherever the name appears, such as in logs,
SEMP output, or a client username's profile references.

**Never start any of these names with `#`.** That prefix is reserved for the broker's
internal objects (`#client-username`, `#acl-profile`).

## Client usernames: `cu-<app>`

Names an identity, so it should name *who* is connecting, and *in what capacity* when an
application has more than one role:

```
cu-orders-publisher
cu-orders-consumer
cu-inventory-sync
cu-analytics-reader
```

Rules:

- **One username per application type.** If an application both publishes and consumes
  with different permissions, give each role its own username. That is what makes a
  least-privilege ACL profile possible, and it makes an audit trail meaningful.
- **Share a username only between instances of the same application type** doing the
  same job. For example, three load-balanced subscribers with identical subscriptions can
  all connect as `cu-orders-consumer`.
- **Never share a username across different application types.** Shared credentials
  can't be rotated or revoked independently, and connection counts become impossible to
  attribute.
- **No environment prefix.** The broker already determines the environment.
- **Never a person's name.** These are service identities; human access is a Cloud
  Console / RBAC concern, not a client username.

Do not reuse the auto-created `solace-cloud-client` username for an application. It exists
for console convenience and has broad permissions.

## Client profiles: `cp-<policy>`

A client profile controls *capabilities* — guaranteed messaging, shared subscriptions,
transacted sessions, endpoint creation, compression, eliding. Applications with identical
capability needs should share one profile, so name it after the policy:

```
cp-guaranteed-publisher     guaranteed send, no endpoint creation
cp-guaranteed-consumer      guaranteed receive, shared subscriptions
cp-endpoint-manager         may create durable endpoints
cp-bridge-connector         bridge connections permitted
cp-permissive               everything on — local/dev brokers only
```

Creating one profile per application is the common anti-pattern: it multiplies objects
without adding control, and drifts over time until no two are alike. Only create a new
profile when the *capability set* really differs. For example, once publishers must no
longer receive Guaranteed messages, they need their own `cp-guaranteed-publisher` rather
than sharing a profile with the subscribers.

```bash
sc broker client-profile create --name=cp-guaranteed-consumer \
  --allow-guaranteed-msg-receive-enabled \
  --allow-shared-subscriptions-enabled \
  --no-allow-guaranteed-endpoint-create-enabled
```

## ACL profiles: `acl-<app>`

An ACL profile controls *which topics* may be published and subscribed, via default
actions plus exceptions. Each application type touches its own set of topics, so give
each type its own profile, named after the application:

```
acl-orders-consumer         may subscribe to finance/order/>, may not publish
acl-orders-publisher        may publish finance/order/created/v1/>
acl-allow-all               everything allowed — local/dev brokers only
```

In UAT, QA, Test, and Prod, use **deny by default plus explicit exceptions**. It fails
closed, and the exception list doubles as documentation of what the application actually
touches:

```bash
sc broker acl-profile create --name=acl-orders-consumer \
  --client-connect-default-action=allow \
  --publish-topic-default-action=disallow \
  --subscribe-topic-default-action=disallow

sc broker acl-profile subscribe-topic-exceptions create \
  --name=acl-orders-consumer --syntax=smf --topic='finance/order/>'
```

Because the exceptions reference topics, an ACL profile is only as concise as the topic
hierarchy is consistent — another reason the topic convention matters. If your topics
start with the application domain, an ACL profile can grant a whole domain with one
exception.

Keep in mind that topics must not contain environment names, so an ACL profile written
against `finance/order/>` is portable across every environment unchanged. That is the
payoff for the no-environment-in-topics rule.

## Shape summary

| Object | Convention | Shared? |
|---|---|---|
| Client username | `cu-<app>` | only by instances of the same application type |
| Client profile | `cp-<policy>` (`cp-guaranteed-consumer`) | yes, by capability set |
| ACL profile | `acl-<app>` (`acl-orders-consumer`) | no, one per application type |

All lowercase kebab-case, no environment segment, never a leading `#`.

## Verify after creating

```bash
sc broker client-username list --all --json \
  | jq -r '.data[] | "\(.clientUsername)\t\(.clientProfileName)\t\(.aclProfileName)"'
sc broker client-profile list --all --json | jq -r '.data[].clientProfileName'
sc broker acl-profile list --all --json | jq -r '.data[].aclProfileName'
```
