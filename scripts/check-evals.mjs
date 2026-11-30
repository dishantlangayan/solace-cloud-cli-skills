#!/usr/bin/env node
// Structural check on the eval suite. Cheap, offline, and always runnable — unlike
// `claude plugin eval`, which needs Claude Code >= 2.1.269 and spends money on agent runs.
//
// Catches the mistakes that make a case silently fail to load: a missing prompt, a case
// with no graders, frontmatter that isn't frontmatter, an unknown grader type, or a
// `name` that disagrees with its directory.
//
// Usage: node scripts/check-evals.mjs
// Exit codes: 0 = clean, 1 = problems found.

import {readdir, readFile, stat} from 'node:fs/promises'
import {dirname, join, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const GRADER_TYPES = new Set(['baseline', 'file_exists', 'llm', 'regex', 'tool_order', 'tool_used'])

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const evalsDir = join(repoRoot, 'evals')

const problems = []

async function exists(path) {
  try {
    await stat(path)
    return true
  } catch {
    return false
  }
}

function frontmatterOf(markdown) {
  if (!markdown.startsWith('---\n')) return null
  const end = markdown.indexOf('\n---', 4)
  if (end === -1) return null
  return markdown.slice(4, end)
}

const entries = await readdir(evalsDir, {withFileTypes: true})
const caseDirs = entries.filter((e) => e.isDirectory() && e.name !== 'results' && e.name !== 'mocks')

if (caseDirs.length === 0) {
  console.error(`No eval cases found in ${evalsDir}`)
  process.exit(1)
}

let graderCount = 0

for (const entry of caseDirs) {
  const name = entry.name
  const caseDir = join(evalsDir, name)
  const promptPath = join(caseDir, 'prompt.md')
  const hasPrompt = await exists(promptPath)
  const hasCaseYaml = await exists(join(caseDir, 'case.yaml'))

  if (!hasPrompt && !hasCaseYaml) {
    problems.push(`${name}: no prompt.md or case.yaml — this directory will not load as a case`)
  }

  if (hasPrompt) {
    const frontmatter = frontmatterOf(await readFile(promptPath, 'utf8'))
    if (frontmatter === null) {
      problems.push(`${name}/prompt.md: frontmatter must open with --- on line 1 and be terminated`)
    } else {
      const declared = frontmatter.match(/^name:\s*(\S+)/m)?.[1]
      if (!declared) problems.push(`${name}/prompt.md: missing \`name\``)
      else if (declared !== name) problems.push(`${name}/prompt.md: name \`${declared}\` != directory \`${name}\``)
    }
  }

  const gradersDir = join(caseDir, 'graders')
  const graders = (await exists(gradersDir))
    ? (await readdir(gradersDir)).filter((f) => f.endsWith('.md'))
    : []

  // A case with zero graders fails to load.
  if (graders.length === 0 && !hasCaseYaml) {
    problems.push(`${name}: no graders — a case with zero graders fails to load`)
  }

  for (const grader of graders) {
    graderCount++
    const frontmatter = frontmatterOf(await readFile(join(gradersDir, grader), 'utf8'))
    if (frontmatter === null) {
      problems.push(`${name}/graders/${grader}: frontmatter must open with --- on line 1 and be terminated`)
      continue
    }

    const type = frontmatter.match(/^type:\s*(\S+)/m)?.[1]
    if (!type) problems.push(`${name}/graders/${grader}: missing \`type\``)
    else if (!GRADER_TYPES.has(type)) {
      problems.push(`${name}/graders/${grader}: unknown type \`${type}\` (expected one of ${[...GRADER_TYPES].join(', ')})`)
    }

    // A tool_used grader on the Skill tool cannot pass in the no-plugin arm, so it is
    // excluded from scoring unless `arm: both`. A negative assertion therefore needs
    // both `arm: both` and an explicit max, or it silently proves nothing.
    if (type === 'tool_used' && /^\s*max:\s*0\s*$/m.test(frontmatter) && !/^\s*arm:\s*both\s*$/m.test(frontmatter)) {
      problems.push(`${name}/graders/${grader}: \`max: 0\` needs \`arm: both\` to be scored`)
    }
  }
}

if (problems.length === 0) {
  console.log(`Eval suite looks well-formed: ${caseDirs.length} case(s), ${graderCount} grader(s).`)
  process.exit(0)
}

console.error(`Found ${problems.length} problem(s):\n`)
for (const problem of problems) console.error(`  ${problem}`)
process.exit(1)
