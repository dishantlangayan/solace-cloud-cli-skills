# Service classes

## Prefer querying over this file

```bash
sc missionctrl service-class list --json
```

Service class availability is **account-specific** — Standalone classes appear only after
they have been added to your account's Service Limits. This file is the fallback for when
that command is unavailable, and the reference for the one thing the API gives you but the
documentation does not: the ID strings.

## The ID values

`--service-class-id` takes one of these 15 values. The enum is closed (Mission Control API
spec, verified 2026-11-30):

```
DEVELOPER
ENTERPRISE_250_STANDALONE       ENTERPRISE_250_HIGHAVAILABILITY
ENTERPRISE_1K_STANDALONE        ENTERPRISE_1K_HIGHAVAILABILITY
ENTERPRISE_5K_STANDALONE        ENTERPRISE_5K_HIGHAVAILABILITY
ENTERPRISE_10K_STANDALONE       ENTERPRISE_10K_HIGHAVAILABILITY
ENTERPRISE_50K_STANDALONE       ENTERPRISE_50K_HIGHAVAILABILITY
ENTERPRISE_100K_STANDALONE      ENTERPRISE_100K_HIGHAVAILABILITY
ENTERPRISE_200K_STANDALONE      ENTERPRISE_200K_HIGHAVAILABILITY
```

## Console wording → API ID

The Cloud Console asks three separate questions; the API wants one ID. The mapping:

| Console | API ID |
|---|---|
| Service Type **Developer** | `DEVELOPER` |
| Service Type **Enterprise** + Connections **1,000** + **HA Group** | `ENTERPRISE_1K_HIGHAVAILABILITY` |
| Service Type **Enterprise** + Connections **1,000** + **Standalone** | `ENTERPRISE_1K_STANDALONE` |

So: `ENTERPRISE_` + connection tier (`250`, `1K`, `5K`, `10K`, `50K`, `100K`, `200K`) +
`_HIGHAVAILABILITY` or `_STANDALONE`. Developer has no variants and is capped at 100
connections.

## Documented limits

From [Service Class Options](https://docs.solace.com/Cloud/service-class-limits.htm),
verified 2026-11-30 (documentation set `2026.11.26.0001`).

**Mind the gaps between this table and the API:** the documentation page lists display
names only, stops at 100K, and does not include Developer. The API enum above is
authoritative for what you can actually pass; this table is for sizing.

| Class | Connections | Default spool | HA | Broker tier |
|---|---|---|---|---|
| Enterprise-100 Standalone | 100 | 25 GB | No | 1K |
| Enterprise 250 | 250 | 50 GB | Yes | 1K |
| Enterprise 250 Standalone | 250 | 50 GB | No | 1K |
| Enterprise 1K | 1,000 | 200 GB | Yes | 1K |
| Enterprise 1K Standalone | 1,000 | 200 GB | No | 1K |
| Enterprise 5K | 5,000 | 400 GB | Yes | 10K |
| Enterprise 5K Standalone | 5,000 | 400 GB | No | 10K |
| Enterprise 10K | 10,000 | 600 GB | Yes | 10K |
| Enterprise 10K Standalone | 10,000 | 600 GB | No | 10K |
| Enterprise 50K | 50,000 | 800 GB | Yes | 100K |
| Enterprise 50K Standalone | 50,000 | 800 GB | No | 100K |
| Enterprise 100K | 100,000 | 1,000 GB | Yes | 100K |
| Enterprise 100K Standalone | 100,000 | 1,000 GB | No | 100K |

### Queues and endpoints, by tier

| Tier | Queues + topic endpoints | Max queue messages | Partitioned queues |
|---|---|---|---|
| 100 / 250 / 1K | 100 / 250 / 1,000 | 240 million | 50 |
| 5K / 10K | 5,000 / 10,000 | 3 billion | 500 |
| 50K / 100K | 50,000 / 100,000 | 3 billion | 1,000 |

### Flows and transactions

| Class | Flows (each way) | Transacted sessions | Transactions |
|---|---|---|---|
| Ent-100 | 100 | 100 | 500 |
| Ent 250 | 250 | 500 | 2,500 |
| Ent 1K | 1,000 | 1,000 | 5,000 |
| Ent 5K | 5,000 | 5,000 | 25,000 |
| Ent 10K | 10,000 | 10,000 | 50,000 |
| Ent 50K | 50,000 | 10,000 | 50,000 |
| Ent 100K | 100,000 | 10,000 | 50,000 |

### Version-dependent variations

Some limits change with broker version, so check the live values for a specific version:

- **Max message size** — Enterprise 1K goes 10 MB → 30 MB at 10.25.8.3179-20 and later.
  Enterprise-100 and 250 stay at 10 MB; 5K and above are 30 MB.
- **VPN bridges** — 50K/100K go 500 → 5,000 after LTS 10.26.0.8894-14 / Rolling
  10.26.6.12130-13.
- **Unique local-only subscriptions** — 50K goes 2.5M → 5M across that boundary.
- **IoT connections** — 50K/100K go 30,000 → 50,000/100,000.

## Things that catch people out

- **Internal features consume the connection limit.** Config-Sync, DMR, Replication, and
  VPN bridges all draw from it.
- **Message VPN limits take precedence** over what Broker Manager displays.
- **One Message VPN per service**, auto-named from the service name in lowercase with
  hyphens replacing spaces (and truncated to 26 characters).
- **Spool size is adjustable** on an existing service via scalable message spool sizing,
  given the right permissions — so spool is a weaker reason to oversize than connections.
- **Legacy names** still appear in older material: 250→Nano, 1K→Kilo, 5K→Mega, 10K→Giga,
  50K→Tera 50K, 100K→Tera 100K.
