---
name: create-service-and-environments
description: Create, update, and delete Solace Cloud event broker services and environments with the sc CLI, and track creation progress. Use when creating or deleting an event broker service, setting up dev/staging/production environments, assigning a service to an environment, setting the default or production environment, checking whether a service finished provisioning, or asking "how do I spin up a broker". Covers the decisions that cannot be changed after creation — environment type, broker version, HA versus Standalone, and the Message VPN name. NOT for choosing which service class or region to use (→ choose-service-type), NOT for naming rules (→ naming-conventions), and NOT for broker-side objects like queues and client usernames (→ client-access-setup).
license: Apache-2.0
---

# Creating event broker services and environments

An environment is an account-level container for services (dev, staging, production). A
service lives in exactly one environment and has exactly one Message VPN.

## Commands used

| Command | Purpose | Key flags |
|---|---|---|
| `sc platform env create` | Create an environment | `--name`/`-n` (**required**), `--description`/`-d`, `--isDefault`, `--isProduction`, `--org`/`-o`, `--alias`/`-a` |
| `sc platform env list` / `display` / `update` / `delete` | Manage environments | `--name`/`-n`, `--env-id`/`-e`, `--no-prompt` (delete) |
| `sc missionctrl broker create` | Create a service | `--name`/`-n`, `--service-class-id`/`-c`, `--datacenter-id`/`-d` (**all required**), `--env-name`/`-e`, `--msg-vpn-name`/`-m`, `--max-spool-usage`/`-s`, `--version`/`-v`, `--locked`/`-l`, `--redundancy-group-ssl-enabled`/`-r` |
| `sc missionctrl broker list` / `display` / `update` / `delete` | Manage services | `--name`/`-n`, `--no-prompt` (delete) |
| `sc missionctrl broker opstatus` / `state` | Watch provisioning progress and lifecycle state | |

## Agent safety

- **Decisions marked irreversible below cannot be fixed by an update.** Confirm each with
  the user before creating, not after.
- **Never rely on the default environment.** Omitting `--env-name` silently creates the
  service in whichever environment is currently Default — which may be production. Always
  pass it explicitly.
- **Check the production flag before mutating anything** in an environment, and tell the
  user what you found.
- **Preflight for name collisions**: service and environment names must be unique.
- **`delete` needs `--no-prompt` to actually run**, and without it may exit 0 having done
  nothing. Confirm intent with the user first.
- **Creating a service costs money.** Confirm service class and region with the user
  before running `create`.
- Requires the Administrator or Mission Control Manager role; environment management
  requires Administrator.

## Irreversible decisions

| Decision | Flag | Why it matters |
|---|---|---|
| Environment type (production) | `--isProduction` on env create | **Immutable.** Fixing it means deleting and recreating the environment |
| HA vs Standalone | encoded in `--service-class-id` | Standalone can never be converted to HA |
| Broker version | `--version` | Cannot be changed; the service can be upgraded later |
| Message VPN name | `--msg-vpn-name` | Settable only at creation, max 26 chars; defaults to the service name truncated to 26 |
| Datacenter / region | `--datacenter-id` | Moving regions means a new service |

Service class *can* be upscaled later, and spool size *can* be expanded later — so those
are the two decisions not to agonize over.

## Workflow

### 1. Create or choose an environment

```bash
sc platform env list --json | jq -r '.data[] | "\(.name)\tdefault=\(.isDefault)\tprod=\(.isProduction)"'
```

To create one — and note `--isProduction` is permanent:

```bash
sc platform env create --name=staging --description="Pre-production verification" --org=<org-id>
sc platform env create --name=production --isProduction --org=<org-id>
```

Constraints: names must be unique, maximum 50 environments per account, Administrator
role required. Exactly one environment is the default and the default cannot be deleted —
transfer default status elsewhere first.

Private regions (Dedicated / Customer-Controlled) are assigned to an environment through
the Private Regions tab in the Cloud Console, **not** at environment creation and not via
this CLI. A new environment has no private regions until that is done.

### 2. Resolve the service class, datacenter, and version

Use the `choose-service-type` skill. Summary:

```bash
sc missionctrl service-class list --json
sc missionctrl datacenter list --all --json --provider=eks --datacenter-type=SolacePublic
sc missionctrl broker-version list --json --recommended --release-channel=LTS
```

### 3. Create the service

```bash
sc missionctrl broker create \
  --name=payments-primary \
  --service-class-id=ENTERPRISE_1K_HIGHAVAILABILITY \
  --datacenter-id=eks-ca-central-1a \
  --env-name=production \
  --msg-vpn-name=payments-primary \
  --org=<org-id>
```

Set `--msg-vpn-name` explicitly whenever the service name is longer than 26 characters,
otherwise you inherit a permanent truncation. Add `--locked` to protect a production
service from deletion. Omit `--version` to get the current recommended release.

### 4. Wait for provisioning and verify

Creation is asynchronous — the create call returns before the service is usable.

```bash
sc missionctrl broker opstatus --name=payments-primary --json
sc missionctrl broker display --name=payments-primary --json \
  | jq '{name, creationState, serviceClassId, datacenterId, environmentId, msgVpnName}'
```

Wait for `creationState` to reach `COMPLETED` before attempting `sc broker login cloud` or
any broker-side configuration.

### 5. Connect to it

```bash
sc broker login cloud --broker-name=payments-primary --set-default --no-prompt
```

See the `getting-started` skill for broker authentication, and `client-access-setup` for
application credentials.

## What gets created automatically

A new service already contains these — do not try to recreate them:

| Object | Notes |
|---|---|
| `default` client profile | cannot be removed |
| `default` ACL profile, plus `#acl-profile` | |
| client username `#client-username` | enabled |
| client username `default` | **disabled** |
| client username `solace-cloud-client` | enabled — console convenience, not for applications |
| `<msg-vpn-name>-admin` management account | granted the Mission Control Manager role |

Also applied by default: Basic Authentication enabled, secure ports enabled, plain-text
ports (including plain-text SEMP) disabled.

## Deleting

```bash
# Check first — is this production?
sc missionctrl broker display --name=<service> --json | jq '{name, environmentId, locked}'
sc missionctrl broker delete --name=<service> --no-prompt
```

A `--locked` service must be unlocked with `sc missionctrl broker update` before it can be
deleted. To delete an environment, first remove all its services and datacenters; deletion
can fail if a service deletion is still in flight, in which case retry later. Deleting an
environment also deletes every modeled event mesh inside it.

## Additional resources

- Environment semantics, Event Portal interaction, and automation constraints:
  [references/environments.md](references/environments.md)
- Pre-flight checklist of irreversible choices and defaults:
  [references/service-creation-checklist.md](references/service-creation-checklist.md)
