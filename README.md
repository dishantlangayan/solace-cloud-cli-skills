# Solace Cloud CLI Skills

Agent Skills that teach AI coding assistants how to drive the [Solace Cloud CLI](https://github.com/SolaceLabs/solace-cloud-cli)
(`sc`) correctly — which flags map to which API fields, which service class and region to
pick, and what to name queues, topics, and client objects.

These skills call the local `sc` CLI directly. No MCP server is required.

## Prerequisites

- The `sc` CLI installed and on your `PATH`:
  ```bash
  npm install -g @dishantlangayan/solace-cloud-cli
  sc --version
  ```
- A Solace Cloud API token. The `getting-started` skill walks through `sc account login`.

Some skills use `sc missionctrl service-class list`, `sc missionctrl datacenter list`, and
`sc missionctrl broker-version list`. If your installed CLI predates those commands, the
skills fall back to documented values and say so.

## Skills

| Skill | Use it when you want to… |
|---|---|
| `getting-started` | Sign in, manage orgs and aliases, connect to a broker, or fix an auth error |
| `choose-service-type` | Pick a service class, cloud provider, and region before creating a service |
| `create-service-and-environments` | Create an event broker service, or create and use environments |
| `naming-conventions` | Name topics, queues, client usernames, client profiles, or ACL profiles |
| `client-access-setup` | Give an application credentials and permissions on a broker |

## Install (Claude Code)

```bash
claude plugin marketplace add dishantlangayan/solace-cloud-cli-skills
claude plugin install solace-cloud-cli@solace-cloud-cli-skills
```

Or from inside a session:

```
/plugin marketplace add dishantlangayan/solace-cloud-cli-skills
/plugin install solace-cloud-cli@solace-cloud-cli-skills
```

Skills then activate on their own when a request matches, or you can invoke one directly
as `/solace-cloud-cli:getting-started`.

Auto-update is off by default for third-party marketplaces. Turn it on from `/plugin` →
Marketplaces, or pull updates with:

```bash
claude plugin update solace-cloud-cli@solace-cloud-cli-skills
```

## Install (other tools)

The skill files follow the open [Agent Skills](https://agentskills.io) specification, so
the Markdown bodies are not Claude-specific.

**VS Code + GitHub Copilot, OpenAI Codex** — these read `.agents/skills/`. Generate a copy
there:

```bash
node scripts/export-portable.mjs /path/to/your/project
```

That writes `.agents/skills/solace-<skill-name>/` for each skill (prefixed, because that
directory has no plugin namespace to keep names from colliding).

**Cursor and Kiro** use different formats — `.cursor/rules/*.mdc` and `.kiro/steering/*.md`
respectively, each with its own frontmatter vocabulary — so the Markdown body carries over
but the frontmatter needs rewriting. There is no automated conversion in this repo yet.

## Repo layout

```
.claude-plugin/        plugin.json + marketplace.json
skills/<name>/         SKILL.md and optional references/
evals/                 claude plugin eval cases (skill-activation tests)
scripts/               export-portable.mjs, check-cli-drift.mjs, check-evals.mjs
SOURCES.md             every docs.solace.com page cited, with the date it was verified
```

## Contributing

Offline checks — fast, free, run these before opening a PR:

```bash
# Manifests and skill frontmatter. Note `validate .` only checks the marketplace
# manifest, so all three targets are needed.
claude plugin validate . --strict
claude plugin validate .claude-plugin/plugin.json --strict
claude plugin validate skills --strict

# Every `sc` command and flag cited in the skills still exists
node scripts/check-cli-drift.mjs

# Eval cases are well-formed (catches cases that would silently fail to load)
node scripts/check-evals.mjs
```

`check-cli-drift.mjs` compares against whichever `sc` is on your `PATH`, so a flag added
in an unreleased CLI version shows up as missing. Point it at a checkout instead:

```bash
SC_BIN=../solace-cloud-cli/bin/run.js node scripts/check-cli-drift.mjs
```

Behavioural tests assert that the *right* skill activates for a given request, including
near-miss cases where a sibling skill should win and one case where none should fire.
These need Claude Code 2.1.269 or later and spend money on agent runs, so CI never runs
them automatically. Run them locally:

```bash
claude plugin eval . --no-publish --threshold 0.8 \
  --model claude-sonnet-5 --judge-model claude-haiku-4-5
```

or trigger the **Skill activation evals** workflow from the Actions tab (or
`gh workflow run evals.yml`). It needs an `ANTHROPIC_API_KEY` repository secret and
uploads the results as the `eval-results` artifact.

When you change anything a skill asserts about the CLI, verify it against the real CLI
(`sc <command> --help`) and update `SOURCES.md` if a documentation page moved or changed.
Keep skill frontmatter to the six Agent Skills spec fields (`name`, `description`,
`license`, `compatibility`, `metadata`, `allowed-tools`) so the files stay portable.

## A note on MCP

Everything here drives the `sc` CLI. If a Solace MCP server becomes available, the
read-heavy lookups (listing services, environments, datacenters) are the parts worth
revisiting — the pattern to follow is AWS's, whose CLI skills state that their procedures
"work with or without the MCP server" rather than requiring one.

## License

Apache-2.0. Documentation content is paraphrased from and linked to
[docs.solace.com](https://docs.solace.com) (© Solace Corporation); see `SOURCES.md`.
