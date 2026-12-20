import fs from 'node:fs'
import path from 'node:path'

const roots = ['src', 'supabase', 'docs', 'public', 'index.html', 'AGENTS.md', 'README.md']
const exts = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs', '.json', '.sql', '.md', '.html', '.css', '.txt', '.toml'])

function walk(entry) {
  const full = path.resolve(entry)
  if (!fs.existsSync(full)) return []
  const stat = fs.statSync(full)
  if (stat.isFile()) return [full]
  const out = []
  for (const item of fs.readdirSync(full, { withFileTypes: true })) {
    if (item.name === 'node_modules' || item.name === 'dist' || item.name === '.git') continue
    const p = path.join(full, item.name)
    if (item.isDirectory()) out.push(...walk(p))
    else out.push(p)
  }
  return out
}

const files = roots.flatMap(walk).filter((f) => exts.has(path.extname(f).toLowerCase()) || path.basename(f) === 'index.html')
const problems = []

for (const file of files) {
  const buf = fs.readFileSync(file)
  // BOM
  if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
    problems.push(`${path.relative(process.cwd(), file)}: contains UTF-8 BOM`)
    continue
  }
  const text = buf.toString('utf8')
  // replacement char
  if (text.includes('\uFFFD')) {
    problems.push(`${path.relative(process.cwd(), file)}: contains Unicode replacement character (U+FFFD)`)
  }
  // 3+ consecutive question marks (likely corrupted Arabic/placeholder)
  const q = text.match(/\?{3,}/g)
  if (q) {
    problems.push(`${path.relative(process.cwd(), file)}: contains ${q.length} occurrence(s) of 3+ consecutive question marks`)
  }
  // Mojibake: UTF-8 Arabic decoded as Latin-1/CP1252 then re-encoded as UTF-8
  // Common lead chars: Ø (D8/D9), Ù (D9), Ã (C3), Â (C2) followed by control/latin-1 range
  const mojo = text.match(/[ØÙÃÂ][\u0080-\u00BF\u00C0-\u00FF]/g)
  if (mojo) {
    problems.push(`${path.relative(process.cwd(), file)}: contains possible mojibake (${mojo.length} sequence(s))`)
  }
}

if (problems.length) {
  console.error('Encoding check failed:')
  for (const p of problems) console.error(' - ' + p)
  process.exit(1)
}

console.log(`Encoding check passed (${files.length} files).`)
