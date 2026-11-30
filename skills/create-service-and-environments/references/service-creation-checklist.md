# Service creation checklist

Run through this before `sc missionctrl broker create`. Facts verified 2026-11-30 against
[Creating Event Broker Services](https://docs.solace.com/Cloud/create-service.htm).

## Irreversible — confirm with the user

| # | Decision | Flag | Consequence of getting it wrong |
|---|---|---|---|
| 1 | Environment type of the target environment | `--isProduction` at env create | Immutable; requires deleting and recreating the environment |
| 2 | HA vs Standalone | within `--service-class-id` | Standalone can never become HA; restarts and upgrades cause a 15–30 minute outage |
| 3 | Broker version / release channel | `--version` | Cannot be changed; only upgraded later |
| 4 | Message VPN name | `--msg-vpn-name` | Settable at creation only, never changeable; max 26 chars |
| 5 | Datacenter / region | `--datacenter-id` | Changing region means creating a new service |
| 6 | Service name | `--name` | Max 50 chars, must be unique; also the default basis for the VPN name |

## Changeable later — don't agonize

| Decision | How to change it |
|---|---|
| Service class | upscale to a higher class |
| Message spool size | scalable message spool sizing, with the right permissions |
| Deletion lock | `sc missionctrl broker update` to toggle `--locked` |
| Broker version | upgrade the service |

## Prerequisites

- **Role**: Mission Control Manager or Administrator.
- **Service limits**: how many services you may create depends on account limits;
  exceeding them requires requesting more capacity.
- **Standalone availability**: Standalone only appears once at least one standalone
  service has been added to your Service Limits — otherwise contact Solace.
- **Environment**: your environment choice constrains which clouds and regions are
  offered. If you intend to model the service in an existing modeled event mesh, create it
  in the same environment as that mesh.

## Naming constraints

| Field | Limit |
|---|---|
| Service name | ≤50 chars, alphanumerics/dashes/underscores, unique |
| Message VPN name | ≤26 chars, alphanumerics/dashes/underscores, **immutable** |
| DMR cluster name | 1–64 chars, alphanumerics/dashes/underscores |

The VPN name defaults to the service name truncated at 26 characters. A management account
`<msg-vpn-name>-admin` is generated from it and granted the Mission Control Manager role.

## Preflight commands

```bash
# Name collisions
sc missionctrl broker list --all --json | jq -r '.data[].name'

# Target environment — is it production?
sc platform env list --json | jq -r '.data[] | "\(.name)\tdefault=\(.isDefault)\tprod=\(.isProduction)"'

# Valid values
sc missionctrl service-class list --json | jq -r '.data[].id'
sc missionctrl datacenter list --all --json \
  | jq -r '.data[] | select(.operState=="up") | "\(.id)\t\(.provider)\t\(.datacenterType)"'
sc missionctrl broker-version list --json --recommended
```

## Defaults applied at creation

Objects created automatically — never try to recreate these:

- `default` client profile (not removable)
- `default` ACL profile and `#acl-profile`
- client usernames `#client-username` (enabled), `default` (disabled),
  `solace-cloud-client` (enabled)
- `<msg-vpn-name>-admin` management account

Configuration defaults:

- Basic Authentication enabled
- Secure ports enabled; plain-text ports, including plain-text SEMP, disabled
- Secured management (SEMP) defaults to port 943; CLI access off
- Mate-link encryption on by default for Enterprise, and unused for Enterprise-100
  Standalone and other standalone services
- The initial generated hostname is flagged Default and becomes the primary Broker Manager
  URL

## DMR default depends on version

- At LTS 10.26.0.9000-18 / Rolling 10.26.8.13158-17 or newer: DMR is **off** by default
  and must be enabled explicitly.
- On earlier versions: DMR is **on** by default with an auto-generated cluster name.

Horizontal scaling within one cluster requires matching cluster names plus manually
created internal links. Mesh Manager handles external links between clusters with
differing names.

## Post-creation verification

```bash
sc missionctrl broker opstatus --name=<service> --json
sc missionctrl broker display --name=<service> --json \
  | jq '{name, creationState, serviceClassId, datacenterId, environmentId, msgVpnName, locked}'
```

Do not proceed to broker-side configuration until `creationState` is `COMPLETED`.
