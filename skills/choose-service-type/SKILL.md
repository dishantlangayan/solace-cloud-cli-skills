---
name: choose-service-type
description: Choose the service class, cloud provider, region, and broker version for a Solace event broker service, and resolve them to the --service-class-id, --datacenter-id, and --version values that sc missionctrl broker create needs. Use when sizing a new event broker service, deciding between Developer and Enterprise, picking HA versus Standalone, choosing AWS/Azure/Google or a private cloud, selecting a region, picking LTS versus Rolling, or asking "which service class do I need for N connections". Also use when an invalid service class or datacenter id was rejected by the API. NOT for actually creating the service (→ create-service-and-environments) and NOT for signing in (→ getting-started).
license: Apache-2.0
---

# Choosing a service type, provider, and region

Three independent decisions feed `sc missionctrl broker create`:

| Decision | Flag | How to resolve it |
|---|---|---|
| Capacity | `--service-class-id` | size from connections + throughput + queues, then map to an ID |
| Where it runs | `--datacenter-id` | provider + region, filtered to ones supporting that class |
| Which broker build | `--version` (optional) | LTS vs Rolling |

## Commands used

| Command | Purpose |
|---|---|
| `sc missionctrl service-class list --json` | Service classes **available in this account**, with connection and spool limits |
| `sc missionctrl datacenter list --json` | Datacenter IDs, provider, region, and `supportedServiceClasses` |
| `sc missionctrl broker-version list --json` | Available broker versions, release channel, support dates |
| `sc missionctrl broker create` | Consumes the three resolved values |

Query these rather than relying on remembered values. Service class availability is
account-specific (Standalone classes must be enabled for your account), datacenter IDs
change, and version lists change every two weeks.

If the installed CLI does not have these commands, fall back to the documented
`ServiceClassId` values in [references/service-classes.md](references/service-classes.md)
and tell the user the values could not be verified against their account.

## Step 1 — size the service class

Solace's documented sizing questions:

1. **Peak concurrent client connections.** Usually the binding constraint — service
   classes are named for it.
2. **Combined maximum throughput** — message size × volume over a period.
3. **Direct or Guaranteed messaging?** Guaranteed needs spool, and makes queue count
   relevant.
4. **How many queues**, if using Guaranteed messaging.

Then:

```bash
sc missionctrl service-class list --json \
  | jq -r '.data[] | "\(.id)\t\(.vpnConnections) conns\t\(.vpnMaxSpoolSize) GB\tHA=\(.highAvailabilityCapable)"'
```

Pick the smallest class that clears the peak, then **plan for growth** — a service can be
upscaled to a higher class later, so do not oversize on day one.

Two caveats that are easy to miss:

- **Internal features consume the published limits.** Config-Sync, DMR, Replication, and
  VPN bridges draw from the same connection count. The documented example: on an
  Enterprise 1K, if a feature uses nine connections, 991 remain for clients.
- **Developer is capped at 100 connections** and is not for production — no HA.

## Step 2 — HA or Standalone

| | HA | Standalone |
|---|---|---|
| Redundancy | yes | none |
| Restarts and upgrades | no outage | **15–30 minute outage** |
| Availability | always offered | only if added to your account's Service Limits |
| Convertible later | — | **cannot** be converted to HA |

Standalone→HA is impossible after creation, so if production is a possibility, choose HA.
Recommend Standalone only for development, test, or explicitly disposable services.

The service class ID encodes this choice: `ENTERPRISE_1K_HIGHAVAILABILITY` vs
`ENTERPRISE_1K_STANDALONE`.

## Step 3 — provider and region

Provider choice follows how client applications will connect:

| Deployment type | Providers | Use when |
|---|---|---|
| **Public Cluster** | AWS (EKS), Google (GKE), Azure (AKS) | clients reach the broker over the public internet; least setup |
| **Dedicated Cluster** | AWS, GCP, Azure | Solace-managed clusters dedicated to you; public *and* private connectivity |
| **Customer-Controlled** | your own Kubernetes (OpenShift, RKE2, EKS, AKS/ARO, GKE, OKE, and others) | you need private IP addressing, on-prem, or an unsupported cloud |

Region choice has two documented drivers: **latency** (co-locate with the applications
that connect) and **data residency** (pick regions that satisfy sovereignty obligations).
For disaster recovery, use multiple regions linked with an event mesh.

Resolve to an actual datacenter ID, filtered to ones that support your chosen class:

```bash
sc missionctrl datacenter list --all --json --provider=eks --datacenter-type=SolacePublic \
  | jq -r '.data[] | select(.supportedServiceClasses[]? == "ENTERPRISE_1K_HIGHAVAILABILITY")
           | "\(.id)\t\(.name)\t\(.operState)"'
```

Check `operState` is `up` and `available` is true — a region "Under Maintenance" cannot be
used. See [references/datacenters-and-regions.md](references/datacenters-and-regions.md).

## Step 4 — broker version (optional)

Omit `--version` to get the newest release in the chosen channel, which is the documented
recommendation (current security fixes and features). Specify one only when a particular
version is required.

| Channel | Cadence | Support window |
|---|---|---|
| **LTS** | annual (June), maintenance releases every two weeks | two years from release |
| **Rolling** | every two weeks, new features | until the next LTS ships (10.26.8+) |

Rolling releases get no maintenance releases of their own — a security fix arrives in a
*later* rolling release, meaning an upgrade. Choose LTS for anything long-lived.

```bash
sc missionctrl broker-version list --json --recommended --release-channel=LTS
# compatible with a specific datacenter:
sc missionctrl broker-version list --json \
  --datacenter-id=eks-ca-central-1a --filter-incompatible-versions
```

Broker version cannot be changed after creation (the service can be upgraded later).

## Putting it together

```bash
sc missionctrl broker create \
  --name=payments-primary \
  --service-class-id=ENTERPRISE_1K_HIGHAVAILABILITY \
  --datacenter-id=eks-ca-central-1a \
  --env-name=production \
  --org=<org-id>
```

Hand off to the `create-service-and-environments` skill for the rest of the creation
decisions (environment, Message VPN name, spool size) — several of them are also
irreversible.

## Additional resources

- Service class IDs, the display-name mapping, and limits:
  [references/service-classes.md](references/service-classes.md)
- Datacenter and region selection, and why IDs must be queried:
  [references/datacenters-and-regions.md](references/datacenters-and-regions.md)
