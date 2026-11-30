# Hard limits

Enforced by the broker or the Solace Cloud API. These are not style preferences — exceed
one and the operation fails, or you are stuck with the result.

Verified 2026-11-30 against `create-service.htm` and
`Topic-Architecture-Best-Practices.htm` (documentation set `2026.11.26.0001`).

## Topics

| Limit | Value |
|---|---|
| Maximum topic length | **250 characters** |
| Maximum topic levels | **128** |
| Characters never to publish | `*`, `>`, `!` |

`*` and `>` are wildcards and `!` negates, in *subscriptions*. They are legal literal
characters in a published topic, which is exactly the problem: an event published to a
topic containing one is extremely difficult to subscribe to. Never generate one.

Also avoid spaces and non-alphanumeric characters in topic levels — they are harder to
read, consume the 250-character budget, and reduce reuse.

The 250 characters are a real budget, not a theoretical ceiling. A rich hierarchy plus
dynamic property values adds up; check the longest realistic value for each level, not
the example value.

## Message VPN name — immutable

| Limit | Value |
|---|---|
| Maximum length | **26 characters** |
| Allowed characters | alphanumerics, dashes, underscores |
| When settable | **at service creation only** |
| Changeable afterwards | **No** |

If `--msg-vpn-name` is omitted on `sc missionctrl broker create`, the VPN name defaults to
the service name, **truncated to 26 characters**. Since the name can never be changed,
truncation produces a permanently awkward VPN name — so set `--msg-vpn-name` explicitly
whenever the service name exceeds 26 characters.

A management account named `<msg-vpn-name>-admin` is generated from it, so the VPN name
also determines that account's name.

Each event broker service has exactly one accessible Message VPN.

## Event broker service name

| Limit | Value |
|---|---|
| Maximum length | **50 characters** |
| Allowed characters | alphanumerics, dashes, underscores |
| Uniqueness | must be unique |

## DMR cluster name

| Limit | Value |
|---|---|
| Length | **1–64 characters** |
| Allowed characters | alphanumerics, dashes, underscores |

## Environment name

| Limit | Value |
|---|---|
| Uniqueness | must be unique within the account |
| Maximum environments | **50 per account** |

The environment **type** (production vs non-production) is immutable after creation — a
naming-adjacent trap, since fixing a wrong choice means deleting and recreating the
environment.

## Checking before you commit

```bash
# Topic length and level count
topic='finance/payment/created/v1/eu/web'
printf '%s' "$topic" | wc -c                      # must be <= 250
printf '%s' "$topic" | tr '/' '\n' | wc -l        # must be <= 128

# Message VPN name length
printf '%s' 'payments-primary' | wc -c            # must be <= 26
```

Names must also be unique, and the CLI does not check locally — list first:

```bash
sc missionctrl broker list --all --json | jq -r '.data[].name'
sc platform env list --all --json | jq -r '.data[].name'
sc broker queue list --all --json | jq -r '.data[].queueName'
```
