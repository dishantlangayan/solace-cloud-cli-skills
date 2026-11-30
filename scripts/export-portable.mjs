#!/usr/bin/env node
// Copies skills/ into <target>/.agents/skills/ for tools that read the Agent Skills
// convention directly (VS Code + GitHub Copilot, OpenAI Codex).
//
// Directories are prefixed with `solace-` because .agents/skills/ has no plugin
// namespace to keep skill names from colliding with other vendors' skills. The spec
// requires a skill's `name` to equal its directory name, so the frontmatter `name` is
// rewritten to match.
//
// Usage: node scripts/export-portable.mjs [target-dir]   (default: cwd)

import {access, cp, mkdir, readFile, readdir, rm, writeFile} from 'node:fs/promises'
import {dirname, join, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const PREFIX = 'solace-'

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const skillsDir = join(repoRoot, 'skills')
const target = resolve(process.argv[2] ?? process.cwd())
const outDir = join(target, '.agents', 'skills')

if (outDir.startsWith(skillsDir)) {
  console.error('Refusing to export into the source skills/ directory.')
  process.exit(1)
}

/**
 * Rewrites the frontmatter `name` so it matches the prefixed directory name, as the
 * Agent Skills spec requires. Everything else is passed through untouched.
 */
function renameInFrontmatter(markdown, newName) {
  if (!markdown.startsWith('---\n')) {
    throw new Error('SKILL.md does not start with YAML frontmatter')
  }

  const end = markdown.indexOf('\n---', 4)
  if (end === -1) throw new Error('unterminated YAML frontmatter')

  const frontmatter = markdown.slice(4, end)
  const rest = markdown.slice(end)

  if (!/^name:/m.test(frontmatter)) {
    throw new Error('frontmatter has no `name` field')
  }

  return `---\n${frontmatter.replace(/^name:.*$/m, `name: ${newName}`)}${rest}`
}

const entries = await readdir(skillsDir, {withFileTypes: true})
const candidates = entries.filter((e) => e.isDirectory()).map((e) => e.name)

// A directory without a SKILL.md is not a skill — skip it rather than failing the run.
const skills = []
for (const name of candidates) {
  try {
    await access(join(skillsDir, name, 'SKILL.md'))
    skills.push(name)
  } catch {
    console.warn(`  skipping ${name}: no SKILL.md`)
  }
}

if (skills.length === 0) {
  console.error(`No skills found in ${skillsDir}`)
  process.exit(1)
}

await mkdir(outDir, {recursive: true})

for (const skill of skills) {
  const exportedName = `${PREFIX}${skill}`
  const src = join(skillsDir, skill)
  const dest = join(outDir, exportedName)

  await rm(dest, {force: true, recursive: true})
  await cp(src, dest, {recursive: true})

  const skillFile = join(dest, 'SKILL.md')
  const markdown = await readFile(skillFile, 'utf8')
  await writeFile(skillFile, renameInFrontmatter(markdown, exportedName))

  console.log(`  ${skill} -> .agents/skills/${exportedName}`)
}

console.log(`\nExported ${skills.length} skill(s) to ${outDir}`)
console.log('Cursor and Kiro use different formats and are not handled by this script.')
