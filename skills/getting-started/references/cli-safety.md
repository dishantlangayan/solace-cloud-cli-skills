# Cross-cutting `sc` CLI rules

These apply to every `sc` command regardless of topic. They are properties of the CLI
itself, verified against the source at CLI version 0.7.0, not documentation guidance.

## `--json` is global

`--json` is enabled on the shared `ScCommand` base class, so every command supports it —
there is no per-command opt-in and no `--output` flag. Every command returns the raw API
response as JSON, and prints a human-readable table separately.

Use `--json` whenever you intend to parse, filter, or chain the result:

```bash
sc missionctrl broker list --json | jq -r '.data[].name'
sc platform env list --json | jq -r '.data[] | select(.isProduction) | .name'
```

Without it you get a rendered table whose column widths and wrapping vary with terminal
width and TTY state — never parse that.

`--log-level` (`debug`, `trace`, `info`, `warn`, `error`) is the only other truly global
flag. `--log-level=debug` is the first thing to reach for when a call fails for an unclear
reason.

## Deletion prompts, and the silent no-op

Every `delete` command, plus `account logout` and `broker logout`, asks for interactive
confirmation before acting. The flag to skip it is **`--no-prompt`** — not `--force`,
`--yes`, or `--confirm`.

The failure mode to understand:

> When stdin is not a TTY, the confirmation prompt throws, the error is caught, and the
> command **exits 0 having deleted nothing**.

So a delete run without `--no-prompt` in a non-interactive session looks like success and
silently does nothing. Always:

1. Confirm the intent with the user in conversation first.
2. Pass `--no-prompt` so the command actually executes.
3. Verify afterwards with the matching `list` or `display`.

```bash
# Wrong: may exit 0 without deleting
sc broker queue delete --name=orders-q

# Right: explicit, actually executes, then verified
sc broker queue delete --name=orders-q --no-prompt
sc broker queue list --json | jq -e '.data[] | select(.queueName=="orders-q")' && echo "STILL EXISTS"
```

Note the inconsistency on `sc account login`: it also uses `--no-prompt`, but there it
means "read the token from `SC_ACCESS_TOKEN`". The overwrite-confirmation prompt on
re-login is *not* suppressed by it; that prompt defaults to Yes.

## Pinning the target

| Scope | Flags | Default when omitted |
|---|---|---|
| Organization | `--org`/`-o` or `--alias`/`-a` (mutually exclusive) | the default org |
| Broker | `--broker-name`/`-b` or `--broker-id` | the default broker |
| Message VPN | `--msg-vpn-name`/`-v` | the broker's stored default VPN |

`--org`/`--alias` are declared per command, not inherited, but every Cloud API command has
them. Pin the target explicitly for any create, update, or delete — the cost of a mistake
is an unintended change in the wrong organization or broker.

## Preflight before create

The CLI does not validate most identifiers locally; invalid values fail at the API. So
check first:

```bash
# Names must be unique — list before creating
sc platform env list --json | jq -r '.data[].name'
sc missionctrl broker list --json | jq -r '.data[].name'

# Enumerate valid values instead of guessing
sc missionctrl service-class list --json
sc missionctrl datacenter list --json
sc missionctrl broker-version list --json
```

`--service-class-id` and `--datacenter-id` on `sc missionctrl broker create` are plain
string flags with no local validation, so a typo surfaces only as an API error.

## Guard production

Environments carry an immutable `isProduction` flag. Before mutating anything in an
environment, check it and surface the result to the user:

```bash
sc platform env display --name=<env> --json | jq '{name, isProduction}'
```

## Pagination

List commands take `--page-number`/`-p`, `--page-size`/`-s` (max 100), and `--all`.
`--all` follows every page client-side and is mutually exclusive with `--page-number`.

Prefer `--all --json` when you need a complete set to reason over; the default page size
is only 10 and a partial list is a common source of wrong conclusions.

```bash
sc missionctrl broker list --all --json | jq '.data | length'
```

Legacy `--pageSize`/`--pageNumber` (camelCase) were replaced by the kebab-case forms and
are now rejected.

## Flag naming

CLI flags are kebab-case; the API fields they map to are camelCase
(`--datacenter-id` → `datacenterId`, `--max-spool-usage` → `maxSpoolUsage`). A few early
flags are grandfathered exceptions and remain camelCase: `--isDefault`, `--isProduction`,
`--locked`.

When a flag is not accepted, check `sc <topic> <subtopic> <verb> --help` rather than
guessing a variant — `--help` is generated from the flag definitions and is authoritative.
