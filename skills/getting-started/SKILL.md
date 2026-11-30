---
name: getting-started
description: Authenticate the Solace Cloud CLI (sc) and manage organizations, aliases, and broker connections. Use when signing in to Solace Cloud, setting up or switching between orgs, connecting to an event broker for SEMP commands, running sc for the first time, or resolving an authentication failure — "no default organization set", "no organizations found", 401/403 from the Solace API, or a token that has expired. Also use before any other sc work when no org is configured yet. NOT for creating event broker services (→ create-service-and-environments), choosing a service class or region (→ choose-service-type), or naming broker objects (→ naming-conventions).
license: Apache-2.0
---

# Authenticating the Solace Cloud CLI

`sc` has two independent credential stores: **Cloud API** credentials (per organization,
used by `account`, `platform`, and `missionctrl` commands) and **broker SEMP**
credentials (per broker, used by every `broker` command). Signing in to one does not sign
you in to the other.

## Commands used

| Command | Purpose | Key flags |
|---|---|---|
| `sc account login` | Store a Cloud API token for an org | `--org`/`-o` (**required**), `--alias`/`-a`, `--set-default`/`-d`, `--base-url`, `--api-version`, `--no-prompt` |
| `sc account list` | Show stored orgs and which is default | none |
| `sc account logout` | Remove stored org credentials | `--org`/`-o`, `--all`/`-a`, `--no-prompt` |
| `sc broker login cloud` | Get SEMP creds for a Solace Cloud broker via the Cloud API | `--broker-name`/`-b` (**required**), `--org-name`/`-o`, `--set-default`/`-d`, `--no-prompt` |
| `sc broker login basic` | Store SEMP creds for any broker (incl. self-hosted) | `--broker-name`/`-b`, `--semp-url`/`-u`, `--semp-port`/`-p` (all **required**), `--msg-vpn-name`/`-v`, `--set-default`/`-d`, `--no-prompt` |
| `sc broker login list` | Show stored brokers | none |
| `sc broker logout` | Remove stored broker credentials | `--broker-name`/`-b`, `--all`/`-a`, `--no-prompt` |

## Agent safety

- **Always pass `--no-prompt` when logging in or out.** Without it, `sc account login`
  prompts for the token on stdin in raw hidden-input mode and will hang a
  non-interactive session.
- **`--no-prompt` means "read the secret from the environment"**, not "use no secret".
  `sc account login --no-prompt` requires `SC_ACCESS_TOKEN`; `sc broker login basic
  --no-prompt` requires `SC_SEMP_USERNAME` and `SC_SEMP_PASSWORD`. The command errors if
  they are unset.
- **Never pass a token as a command-line argument** and never write one into a file in the
  repository. There is no `--token` flag, by design — tokens arrive via environment
  variables or an interactive prompt only.
- **Logout is destructive and prompts by default.** `sc account logout` and
  `sc broker logout` need `--no-prompt` to run unattended — but confirm with the user
  first, because `--no-prompt` removes the only safety net.
- **Ask the user to run the interactive login themselves** if `SC_ACCESS_TOKEN` is not
  available. Do not try to obtain a token for them.
- Add `--json` to any command when you need to parse the result.

## Workflow

1. **Check what is already configured** before asking the user for anything:
   ```bash
   sc account list --json
   sc broker login list --json
   ```
   If an org is listed with `isDefault`, Cloud API commands will work with no further
   setup. If a broker is listed, `broker` commands will too.

2. **Sign in to the Cloud API** if no org is configured. The org ID comes from the Solace
   Cloud Console; the token is created there under Account → API Tokens.
   ```bash
   export SC_ACCESS_TOKEN='<token>'
   sc account login --org=<org-id> --set-default --no-prompt
   ```
   Use `--alias` when the user needs more than one token for the same org — for example a
   read-only token and an admin token, or separate tokens per environment:
   ```bash
   sc account login --org=<org-id> --alias=prod-admin --no-prompt
   ```
   Without an alias, only one token per org ID can be stored; logging in again to the
   same org replaces the stored token.

3. **Sign in to a broker** only if the task needs `sc broker ...` (queues, client
   usernames, ACL profiles, Message VPNs). For a Solace Cloud broker, let the CLI fetch
   the SEMP credentials from the Cloud API — this requires step 2 to be done first:
   ```bash
   sc broker login cloud --broker-name=<service-name> --set-default --no-prompt
   ```
   For a self-hosted or software broker, supply the endpoint yourself:
   ```bash
   export SC_SEMP_USERNAME='admin' SC_SEMP_PASSWORD='<password>'
   sc broker login basic --broker-name=<label> --semp-url=https://<host> --semp-port=943 \
     --msg-vpn-name=<vpn> --set-default --no-prompt
   ```
   `--msg-vpn-name` here sets the *default* VPN for that broker, so later commands can
   omit `-v`.

4. **Verify**, and treat this as the definition of done:
   ```bash
   sc account list --json
   sc missionctrl broker list --json     # proves the Cloud token actually works
   sc broker queue list --json           # proves the SEMP credentials actually work
   ```
   A successful `login` only means the credential was *stored*; it is not validated
   against the API until a real call is made.

## Targeting the right organization

`--org` and `--alias` are **mutually exclusive** and are declared per command rather than
inherited globally. Every Cloud API command accepts them:

```bash
sc missionctrl broker list --org=<org-id>
sc missionctrl broker list --alias=prod-admin
```

When neither is given, the command uses the **default** org. Pin the target explicitly for
anything that creates, updates, or deletes — relying on the default risks acting on the
wrong organization. Broker commands take `--broker-name`/`-b` or `--broker-id` the same
way, falling back to the default broker.

## Where credentials live

| What | Path |
|---|---|
| Org credentials | `~/.solace/sc/cli/orgs.json` |
| Broker credentials | `~/.solace/sc/cli/brokers.json` |

Both files are AES-encrypted with a key held in the OS keychain, so they are not readable
by hand and must not be edited. Default base URL is `https://api.solace.cloud`; override
with `--base-url` for other regional endpoints (Australia, EU, Singapore).

Environment variables the CLI reads: `SC_ACCESS_TOKEN`, `SC_BASE_URL`, `SC_API_VERSION`,
`SC_SEMP_USERNAME`, `SC_SEMP_PASSWORD`.

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `No organizations found` | Nothing stored. Run `sc account login`. |
| `No default organization set` | Orgs exist but none is default. Pass `--org`/`--alias`, or re-login with `--set-default`. |
| `SC_ACCESS_TOKEN environment variable is not set` | `--no-prompt` was used without exporting the token. |
| 401 / 403 from the Cloud API | Token expired, revoked, or missing a permission. Each command's `--help` lists its required token permissions — check those against the token in the Console. |
| Login appeared to succeed but commands fail | The token was stored without being validated. Confirm with a real call such as `sc missionctrl broker list`. |
| A `login` or `logout` hangs | A prompt is waiting on stdin. Re-run with `--no-prompt` and the relevant environment variables set. |
| Re-login asks to overwrite | Expected when the org or alias already exists; the prompt defaults to Yes and is not suppressed by `--no-prompt`. |

## Additional resources

- Cross-cutting CLI rules that apply to every `sc` command — global flags, the
  `--no-prompt` deletion trap, JSON output: [references/cli-safety.md](references/cli-safety.md)
