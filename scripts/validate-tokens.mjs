import { readFileSync, readdirSync, statSync, mkdtempSync, writeFileSync } from 'node:fs'
import { join, relative, extname, dirname, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

const PATTERNS = [
  /#[0-9a-fA-F]{3,8}\b/g,
  /\b(?:rgb|hsl)\([^)]*\)/g,
  /(?:^|[:\s,])\s*(?:white|black|red|blue|green)\b(?![-a-z])/gim,
]

export function findHardcodedColors(source) {
  return PATTERNS.flatMap((pattern) => [...source.matchAll(pattern)].map((m) => m[0].trim()))
}

// shortcut: translucent rgba()/hsla() overlays are allowed as alpha effects,
// not surfaces; upgrade when a theme needs to restyle those overlays.
function sourceFiles(dir, found = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) {
      if (name !== 'tokens' && name !== 'node_modules') sourceFiles(path, found)
    } else if (['.css', '.ts', '.tsx'].includes(extname(name))) {
      found.push(path)
    }
  }
  return found
}

export function validate(dirs) {
  const failures = []
  for (const dir of dirs) {
    for (const file of sourceFiles(dir)) {
      for (const color of findHardcodedColors(readFileSync(file, 'utf8'))) {
        failures.push(`${relative(dirname(dir), file)}: ${color}`)
      }
    }
  }
  return failures
}

export function validateTemp() {
  const dir = mkdtempSync(join(tmpdir(), 'medswift-tokens-'))
  writeFileSync(join(dir, 'bad.tsx'), 'const c = "#fff"')
  return validate([dir]).length === 1
}

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const failures = validate([join(ROOT, 'src'), join(ROOT, 'app')])
  if (failures.length) {
    console.error('Hardcoded colours (define a primitive token instead):')
    for (const failure of failures) console.error(`  ${failure}`)
    process.exitCode = 1
  } else {
    console.log('Token check passed.')
  }
}
