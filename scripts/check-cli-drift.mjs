#!/usr/bin/env node
// Verifies that every `sc` command and flag cited in skills/**/*.md actually exists in
// the installed CLI. This is the main defence against skills drifting from the CLI as it
// changes.
//
// Reads the command inventory from `sc commands --json` (oclif), then scans the skill
// Markdown for `sc <topic> <subtopic> <verb>` invocations and `--flag` tokens.
//
// Usage:
//   node scripts/check-cli-drift.mjs            # check against the installed `sc`
//   node scripts/check-cli-drift.mjs --list     # print the parsed inventory and exit
//   SC_BIN=../solace-cloud-cli/bin/run.js node scripts/check-cli-drift.mjs
//
// Results depend on which CLI version is inspected: a flag added in an unreleased
// version will be reported as missing against an older global install. Point SC_BIN at a
// checkout's ./bin/run.js to check against that working copy instead.
//
// Exit codes: 0 = no drift, 1 = drift found or the CLI could not be inspected.

import {execFile} from 'node:child_process'
import {readdir, readFile} from 'node:fs/promises'
import {dirname, join, resolve} from 'node:path'
import {promisify} from 'node:util'
import {fileURLToPath} from 'node:url'

const execFileAsync = promisify(execFile)

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const skillsDir = join(repoRoot, 'skills')

// Flags supplied by the ScCommand base class, so present on every command.
const GLOBAL_FLAGS = new Set(['json', 'log-level', 'help', 'version'])

// Commands added to the CLI after the last published release. Cited deliberately; the
// skills tell the reader they may not exist yet. Remove an entry once it ships.
const PENDING_COMMANDS = new Set([
  'missionctrl:service-class:list',
  'missionctrl:datacenter:list',
  'missionctrl:broker-version:list',
])

async function loadInventory() {
  // SC_BIN may name an executable on PATH or a path to a checkout's bin/run.js.
  const scBin = process.env.SC_BIN ?? 'sc'
  const [command, ...prefixArgs] = scBin.endsWith('.js') ? [process.execPath, scBin] : [scBin]

  let stdout
  try {
    ;({stdout} = await execFileAsync(command, [...prefixArgs, 'commands', '--json'], {
      maxBuffer: 20 * 1024 * 1024,
    }))
  } catch (error) {
    console.error(`Could not run \`${scBin} commands --json\`. Is the sc CLI installed and on PATH?`)
    console.error(error.message)
    process.exit(1)
  }

  const commands = JSON.parse(stdout)
  const inventory = new Map()
  for (const command of commands) {
    inventory.set(command.id, new Set(Object.keys(command.flags ?? {})))
  }

  return inventory
}

async function markdownFiles(dir) {
  const out = []
  for (const entry of await readdir(dir, {withFileTypes: true})) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...(await markdownFiles(full)))
    else if (entry.name.endsWith('.md')) out.push(full)
  }

  return out
}

/**
 * Finds `sc ...` invocations in Markdown and returns the command id plus the flags used
 * with it. Only lines inside fenced code blocks or inline code are considered, so prose
 * mentioning a flag in passing is not treated as an invocation.
 */
function extractInvocations(markdown) {
  const found = []
  // `sc` followed by 1-3 lowercase/hyphenated words, then the rest of the invocation.
  const pattern = /\bsc ((?:[a-z][a-z-]*)(?: [a-z][a-z-]*){0,2})((?:[^\n`]|\\\n)*)/g

  for (const match of markdown.matchAll(pattern)) {
    const parts = match[1].trim().split(/\s+/)
    const tail = match[2] ?? ''
    const flags = [...tail.matchAll(/--([a-zA-Z][a-zA-Z0-9-]*)/g)].map((m) => m[1])
    found.push({flags, parts})
  }

  return found
}

/**
 * The inventory is keyed by colon-separated ids. A cited invocation may include fewer
 * words than the real id (if it is a topic) or more (if a value followed). Try the
 * longest prefix that resolves to a real command.
 */
function resolveCommandId(parts, inventory) {
  for (let n = Math.min(parts.length, 3); n >= 1; n--) {
    const id = parts.slice(0, n).join(':')
    if (inventory.has(id) || PENDING_COMMANDS.has(id)) return id
  }

  return null
}

const inventory = await loadInventory()

if (process.argv.includes('--list')) {
  for (const [id, flags] of [...inventory].sort((a, b) => a[0].localeCompare(b[0]))) {
    console.log(`${id}\n  ${[...flags].sort().join(' ')}`)
  }
  process.exit(0)
}

const files = await markdownFiles(skillsDir)
const problems = []
let checkedCommands = 0
let checkedFlags = 0

for (const file of files) {
  const markdown = await readFile(file, 'utf8')
  const rel = file.slice(repoRoot.length + 1)

  for (const {flags, parts} of extractInvocations(markdown)) {
    const id = resolveCommandId(parts, inventory)

    if (!id) {
      // Topic-only mentions such as `sc broker ...` are fine; flag anything that looks
      // like a real verb invocation but matches no command.
      const guess = parts.join(':')
      if (parts.length >= 2 && /:(create|delete|update|list|display|login|logout)$/.test(guess)) {
        problems.push(`${rel}: unknown command \`sc ${parts.join(' ')}\``)
      }

      continue
    }

    checkedCommands++

    if (PENDING_COMMANDS.has(id) && !inventory.has(id)) continue

    const known = inventory.get(id)
    for (const flag of flags) {
      checkedFlags++
      if (!known.has(flag) && !GLOBAL_FLAGS.has(flag)) {
        // oclif boolean flags support a --no-<flag> negation form.
        if (flag.startsWith('no-') && known.has(flag.slice(3))) continue
        problems.push(`${rel}: \`sc ${id.replaceAll(':', ' ')}\` has no flag --${flag}`)
      }
    }
  }
}

const pending = [...PENDING_COMMANDS].filter((id) => !inventory.has(id))
if (pending.length > 0) {
  console.log(`Note: ${pending.length} command(s) cited are not in the installed CLI yet:`)
  for (const id of pending) console.log(`  sc ${id.replaceAll(':', ' ')}`)
  console.log('')
}

if (problems.length === 0) {
  console.log(`No drift. Checked ${checkedCommands} invocation(s) and ${checkedFlags} flag use(s).`)
  process.exit(0)
}

console.error(`Found ${problems.length} problem(s):\n`)
for (const problem of [...new Set(problems)].sort()) console.error(`  ${problem}`)
process.exit(1)
