# Environments

Paraphrased from [Environments](https://docs.solace.com/Cloud/environments.htm), verified
2026-11-30.

## What they are

Account-level containers that model the operational environments in an organization —
development, testing, staging, production — used to segregate resources by lifecycle
stage. A single environment is a legitimate choice for a small account.

They are also an infrastructure-separation boundary: Customer-Controlled and Dedicated
Cluster deployments assign their private regions to environments, so one private region
can serve staging and another production.

## The Default environment

- Every account starts with one environment named **Default**.
- It is the target for activities such as event broker service and modeled event mesh
  creation when no environment is specified.
- The name can be edited, and default status can be transferred to another environment.
- Exactly one default must always exist, and **the default environment cannot be deleted**
  — transfer default status first, then delete.

**The automation hazard:** creating a service via the REST API in a Public Cluster
*without* specifying the environment places it in the default environment. Omitting the
environment is not a no-op — it silently targets whatever is currently Default, which may
be production. Always pass `--env-name`.

## Environment type is immutable

At creation you choose Production or Non-Production. The documentation is explicit: "You
can't change this setting after you create the environment."

Production environments are intended to host live resources; non-production ones target
development and testing. Getting this wrong means deleting and recreating the environment
— so confirm with the user before running `sc platform env create --isProduction`.

```bash
sc platform env create --name=production --isProduction --org=<org-id>
```

## Constraints

| Constraint | Detail |
|---|---|
| Role required | Administrator, to create, modify, set default, or delete |
| Scope | Created at the Solace Cloud account level |
| Maximum | 50 per account |
| Naming | Each environment must have a unique name |
| Public Cluster toggle | An admin can clear "Allow service creation in all public regions" per environment in Advanced Settings |
| Micro-Integrations | Cannot cross environments — a service and its Micro-Integration must be in the same environment. If the service disappears, the Micro-Integration auto-undeploys into an Unable to Deploy state |

Note the common misreading: public cluster service creation is **allowed by default** and
can be selectively *disabled* per environment. It is not restricted to public regions.

## Assigning datacenters

Datacenters are **not** assigned through environment creation. Private regions are
assigned on the environment's **Private Regions** tab, and relocating a datacenter between
environments happens there too. Treat it as a separate operation with its own API surface,
not a creation parameter.

## Deletion

Before deleting an environment, remove all its datacenters and broker services. Deletion
can fail if a broker service deletion is still in flight or previously failed — the
documented guidance is to retry later, then contact Solace.

Deleting an environment also deletes every modeled event mesh inside it. Application
versions and associated objects in those meshes are *not* deleted from their application
domains.

## Event Portal interaction

Environments are first-class in Event Portal, and this is where they stop being a passive
label.

**Runtime configuration push mode**, set per environment:

| Mode | Behaviour |
|---|---|
| Automatic on Promotion | pushes configuration whenever an application update is promoted |
| On Demand | creates a config job on promotion, pushed later via the configuration-push-job API |
| Self-Managed | creates a job Event Portal never pushes — for your own CI/CD |
| Disabled | promote with no configuration push |

**Configuration templates.** An environment can *require* templates for queue
configurations or client profile names. Where required, you must use an allowed template
to promote an application into that environment. This directly constrains naming — check
for required templates before inventing queue or client profile names. See the
`naming-conventions` skill.

**Environment-scoped access.** Event Portal is the only area with environment-level RBAC;
Mission Control, Micro-Integrations, and Agent Meshes have no environment-based access
restrictions. Event Portal per-environment access levels are EP Runtime Viewer (view, and
may *request* promotion to Solace meshes with approval), EP Runtime Editor (promote
without approval), and EP Runtime Approver (also approves others' requests).
Administrators and Event Portal Managers reach all meshes in all environments.

## Automation checklist

1. Authenticate as an Administrator.
2. Set the environment type correctly — it is permanent.
3. Ensure names are unique; cap is 50.
4. Always specify the environment explicitly on service creation; never rely on Default.
5. Treat private-region assignment, runtime-config mode, template requirements, user
   access, and the public-region toggle as separate follow-up operations.
6. Build retry logic into teardown — deletion is sensitive to in-progress or failed
   service deletions.
