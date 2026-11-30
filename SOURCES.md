# Sources

Every external source the skills in this repo draw on, with the date it was last
verified. Documentation content is paraphrased and linked rather than copied; Solace
documentation is © Solace Corporation.

When you update a skill's factual claims, re-verify the relevant page and update the date
here. When a page's content has changed materially, say so in the Notes column.

**Solace documentation set version at last verification:** `2026.11.26.0001`
(documentation last updated 2026-11-26).

## Solace documentation

| Page | URL | Verified | Used by | Notes |
|---|---|---|---|---|
| Picking a Service Type | https://docs.solace.com/Cloud/ght_pick_service_type.htm | 2026-11-30 | `choose-service-type` | Decision framing only — contains **no** service class names, IDs, or limits |
| Service Class Options for Event Broker Services | https://docs.solace.com/Cloud/service-class-limits.htm | 2026-11-30 | `choose-service-type` | Limits tables. Lists display names only (no API IDs), tops out at 100K, and does not list the Developer class |
| Choosing the Right Cloud Provider | https://docs.solace.com/Cloud/choose-cloud-provider.htm | 2026-11-30 | `choose-service-type` | Public / Dedicated / Customer-Controlled cluster types |
| Choosing the Right Cloud Region | https://docs.solace.com/Cloud/ght_regions.htm | 2026-11-30 | `choose-service-type` | Region tables are explicitly examples, not exhaustive |
| Upscaling Event Broker Services | https://docs.solace.com/Cloud/scaling_services.htm | not yet verified | `choose-service-type` | Linked for scale-up guidance; verify before citing specifics |
| Creating Event Broker Services | https://docs.solace.com/Cloud/create-service.htm | 2026-11-30 | `create-service-and-environments`, `naming-conventions`, `client-access-setup` | Service name / message VPN name limits; auto-created default objects |
| Environments | https://docs.solace.com/Cloud/environments.htm | 2026-11-30 | `create-service-and-environments` | Production flag immutable; max 50; default-environment behaviour |
| Topic Architecture Best Practices | https://docs.solace.com/Messaging/Topic-Architecture-Best-Practices.htm | 2026-11-30 | `naming-conventions` | Topic template, 250-char / 128-level limits, anti-patterns |
| Version Adoption in Solace Cloud | https://docs.solace.com/Cloud/understand-event-broker-releases.htm | 2026-11-30 | `create-service-and-environments` | LTS vs Rolling support windows |
| Release and Versioning Scheme | https://docs.solace.com/Cloud/broker-version-conventions.htm | 2026-11-30 | `create-service-and-environments` | A.B.C.D(-E) scheme. Does **not** define "family version" despite the API spec linking here for it |

### Known-bad URL

`https://docs.solace.com/Cloud/ght_pick_cloud_provider.htm` returns a 404. The correct
page is `choose-cloud-provider.htm`. Verify any documentation URL with a real fetch before
putting it in a skill.

## Solace Cloud API specifications

| API | URL | Verified | Used for |
|---|---|---|---|
| Mission Control | https://api.solace.dev/cloud/openapi/mission-control.json | 2026-11-30 | `ServiceClassId` enum, datacenter/version/service-class list operations |
| Platform | https://api.solace.dev/cloud/openapi/platform.json | not re-verified | Environment operations (sourced via the CLI commands themselves) |
| Spec index | https://api.solace.dev/cloud/page/openapi-specifications | 2026-11-30 | Locating the above |

The `ServiceClassId` enum as of the 2026-11-30 spec (15 values, authoritative over the
documentation's display-name tables):

```
DEVELOPER
ENTERPRISE_250_STANDALONE          ENTERPRISE_250_HIGHAVAILABILITY
ENTERPRISE_1K_STANDALONE           ENTERPRISE_1K_HIGHAVAILABILITY
ENTERPRISE_5K_STANDALONE           ENTERPRISE_5K_HIGHAVAILABILITY
ENTERPRISE_10K_STANDALONE          ENTERPRISE_10K_HIGHAVAILABILITY
ENTERPRISE_50K_STANDALONE          ENTERPRISE_50K_HIGHAVAILABILITY
ENTERPRISE_100K_STANDALONE         ENTERPRISE_100K_HIGHAVAILABILITY
ENTERPRISE_200K_STANDALONE         ENTERPRISE_200K_HIGHAVAILABILITY
```

## CLI behaviour

Facts about the CLI itself were read from source in
[SolaceLabs/solace-cloud-cli](https://github.com/SolaceLabs/solace-cloud-cli) and
`sc-plugin-broker` at CLI version 0.7.0 (2026-11-30), not from documentation:

- `--json` is enabled globally on the `ScCommand` base class.
- `--org` / `--alias` are declared per command and are mutually exclusive.
- `delete` and `logout` commands prompt interactively unless `--no-prompt` is passed, and
  a failed prompt in a non-TTY exits 0 without performing the action.
- Credentials are stored in `~/.solace/sc/cli/orgs.json` and `brokers.json`.
