import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const html = readFileSync('dist/index.html', 'utf8')
const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)]
if (!scripts.length || scripts.some(([tag]) => /^<script[^>]*\bsrc=/.test(tag)))
  throw Error('Expected an inline bundle')
const hashes = scripts.map(
  ([, code]) => "'sha256-" + createHash('sha256').update(code).digest('base64') + "'",
)
const policy = `<meta http-equiv="Content-Security-Policy" content="script-src ${hashes.join(' ')}; object-src 'none'; base-uri 'none'; form-action 'self'">`
writeFileSync('../backend/cloud.html', html.replace('<head>', '<head>' + policy))
