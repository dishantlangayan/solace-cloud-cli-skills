# Datacenters and regions

## Always query; never hardcode

Datacenter IDs are deployment identifiers (for example `eks-ca-central-1a`), not stable
public names. They differ per account, change as regions are added and retired, and the
documentation's region tables are explicitly described as examples rather than an
exhaustive list.

```bash
# everything available to this account
sc missionctrl datacenter list --all --json

# public AWS regions only
sc missionctrl datacenter list --all --json --provider=eks --datacenter-type=SolacePublic

# only datacenters that support the class you chose
sc missionctrl datacenter list --all --json \
  | jq -r '.data[] | select(.supportedServiceClasses[]? == "ENTERPRISE_1K_HIGHAVAILABILITY")
           | "\(.id)\t\(.name)\t\(.provider)\t\(.operState)"'

# a private region assigned to one environment
sc missionctrl datacenter list --all --json --environment-id=<env-id>
```

Check before using one:

| Field | Requirement |
|---|---|
| `operState` | must be `up` — a region Under Maintenance cannot be used |
| `available` | must be true |
| `supportedServiceClasses` | must contain your chosen service class ID |

If a region the user needs is absent entirely, the documented answer is to contact Solace.

## Filter values

`--provider` (Kubernetes provider):

| Value | Meaning |
|---|---|
| `eks` | AWS Elastic Kubernetes Service |
| `aks` | Azure Kubernetes Service |
| `gcp` | Google Kubernetes Engine |
| `k8s` | other Kubernetes |
| `container` | customer-managed host for Customer-Controlled Containers |
| `aws`, `azure` | **deprecated** VM-based deployments |

`--datacenter-type` (ownership model):

| Value | Meaning |
|---|---|
| `SolacePublic` | Public Regions — cloud-based, managed, shared between customers |
| `SolaceDedicated` | Dedicated Regions — managed, single-customer |
| `CustomerCloud` | Customer-Controlled Regions in a cloud |
| `CustomerOnPrem` | Customer-Controlled Regions on premises |
| `Unknown` | type not set |

Note the enum value is `CustomerCloud`, even though the documentation prose says
"CustomerControlled".

## Choosing a region

Two documented drivers:

**Latency / proximity.** Choose a region physically close to where the microservices or
client applications run. Latency depends on both provider and region. The documented
ideal is broker services co-located with the applications and networked together with an
event mesh. The documentation gives no measurement method — if latency is critical,
recommend the user measure from their actual workload location.

**Data residency.** Where sovereignty laws apply, pick regions that satisfy the
obligations for customer data.

**Availability.** For disaster recovery, use multiple regions linked with an event mesh.
One documented caveat: AWS US West (Northern California) is limited to two availability
zones, which affects HA deployment options.

## Private regions and environments

Private regions (Dedicated and Customer-Controlled clusters) are **assigned to
environments**, and that assignment is a separate operation from both environment
creation and service creation — it is done on the environment's Private Regions tab, not
through `sc platform env create`.

Consequences when automating:

- A newly created environment has no private regions until they are assigned.
- `--environment-id` on the datacenter list filter does not apply to public datacenters.
- An environment can have "Allow service creation in all public regions" cleared by an
  administrator, which restricts which public regions are offered for it.

## Provider deployment types

| Type | Providers | Connectivity | Setup |
|---|---|---|---|
| Public Cluster | AWS, Google, Azure | public internet | least |
| Dedicated Cluster | AWS, GCP, Azure | public and private | more |
| Customer-Controlled | OpenShift, RKE2, EKS, AKS, ARO, GKE, OKE, STACKIT SKE, Alibaba ACK, Huawei CCE, others | public and private | most |

Use a private option when connectivity requires private IP addressing rather than the
public internet, when the workload must stay on infrastructure you own, or when the cloud
provider is not among the public three. Huawei CCE and Alibaba ACK are available on
request.
